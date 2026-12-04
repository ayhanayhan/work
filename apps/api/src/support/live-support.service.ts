import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LiveSupportSettingsService } from './live-support-settings.service';

export const LIVE_CATEGORY = '__live_support';
export const OFFLINE_CATEGORY = '__live_support_offline';
export const CONVERSATION_CATEGORIES = [LIVE_CATEGORY, OFFLINE_CATEGORY];
const conversation = { category: { in: CONVERSATION_CATEGORIES } };
const active = { status: { in: ['OPEN', 'IN_PROGRESS'] as ('OPEN' | 'IN_PROGRESS')[] } };
const messages = { where: { isInternal: false }, orderBy: { createdAt: 'asc' as const } };
const lastPublicMessage = { ...messages, orderBy: { createdAt: 'desc' as const }, take: 1 };
const warningMs = 60_000;
type TicketActivity = { id: string; status: string; updatedAt: Date; messages: { authorType: string }[] };

const tenant = { select: { name: true } };

function text(value: unknown, limit: number) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

@Injectable()
export class LiveSupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: LiveSupportSettingsService,
  ) {}

  private deadline(ticket: TicketActivity, minutes: number) {
    if (ticket.status !== 'IN_PROGRESS' || ticket.messages.at(-1)?.authorType !== 'support') return null;
    return ticket.updatedAt.getTime() + minutes * 60_000 + warningMs;
  }

  private async expire(ticket: TicketActivity, minutes: number) {
    const deadline = this.deadline(ticket, minutes);
    if (deadline === null || deadline > Date.now()) return false;
    const result = await this.prisma.supportTicket.updateMany({
      where: { id: ticket.id, status: 'IN_PROGRESS', updatedAt: ticket.updatedAt },
      data: { status: 'CLOSED' },
    });
    return result.count === 1;
  }

  private metadataKey(id: string, kind: 'merchant-typing' | 'support-typing' | 'review') {
    return `live_support:${id}:${kind}`;
  }

  private async typing(id: string, side: 'merchant-typing' | 'support-typing') {
    const key = this.metadataKey(id, side);
    const value = Date.now() + 7_000;
    await this.prisma.platformSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  private async readTyping(id: string, side: 'merchant-typing' | 'support-typing') {
    const record = await this.prisma.platformSetting.findUnique({ where: { key: this.metadataKey(id, side) } });
    return typeof record?.value === 'number' && record.value > Date.now();
  }

  async merchantAction(tenantId: string, userId: string, id: string,
    input: { action?: unknown; stars?: unknown; comment?: unknown }) {
    const owner = { id, tenantId, createdById: userId, ...conversation };
    const ticket = await this.prisma.supportTicket.findFirst({ where: owner, include: { messages } });
    if (!ticket) throw new NotFoundException('Görüşme bulunamadı.');
    if (input?.action === 'rate') {
      const stars = input.stars;
      if (ticket.status !== 'CLOSED' || typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) {
        throw new BadRequestException('Kapalı görüşme için 1–5 arası yıldız seçin.');
      }
      const key = this.metadataKey(id, 'review');
      const value = { stars, comment: text(input.comment, 1000) };
      return (await this.prisma.platformSetting.upsert({ where: { key }, create: { key, value }, update: {} })).value;
    }
    if (input?.action === 'close') {
      await this.prisma.supportTicket.updateMany({ where: { ...owner, ...active }, data: { status: 'CLOSED' } });
      return { ok: true };
    }
    if (ticket.status === 'CLOSED') throw new ConflictException('Görüşme kapatıldı.');
    if (input?.action === 'typing') {
      await this.typing(id, 'merchant-typing');
      return { ok: true };
    }
    if (input?.action !== 'continue') throw new BadRequestException('Geçersiz işlem.');
    if (await this.expire(ticket, await this.config.customerWaitMinutes())) throw new ConflictException('Yanıt süresi doldu.');
    const result = await this.prisma.supportTicket.updateMany({
      where: { ...owner, status: 'IN_PROGRESS', updatedAt: ticket.updatedAt },
      data: { updatedAt: new Date() },
    });
    if (!result.count) throw new ConflictException('Görüşme güncellendi. Lütfen tekrar deneyin.');
    return { ok: true };
  }

  async merchantState(tenantId: string, userId: string) {
    const [availability, current, minutes] = await Promise.all([
      this.config.availability(),
      this.prisma.supportTicket.findFirst({
        where: { ...conversation, tenantId, createdById: userId },
        include: { messages },
        orderBy: { createdAt: 'desc' },
      }),
      this.config.customerWaitMinutes(),
    ]);
    if (!current) return { ...availability, conversation: null };
    const deadline = this.deadline(current, minutes);
    const expired = await this.expire(current, minutes);
    const closed = expired || current.status === 'CLOSED';
    const review = closed ? await this.prisma.platformSetting.findUnique({
      where: { key: this.metadataKey(current.id, 'review') },
    }) : null;
    return {
      ...availability,
      conversation: expired ? { ...current, status: 'CLOSED' } : current,
      deadline: closed ? null : deadline,
      typing: !closed && await this.readTyping(current.id, 'support-typing'),
      review: review?.value ?? null,
    };
  }

  async start(tenantId: string, userId: string, body: { message?: unknown; subject?: unknown }) {
    const message = text(body?.message, 4000);
    if (!message) throw new BadRequestException('Mesajınızı yazın.');
    const { live, offline } = await this.config.availability();
    if (!live && !offline) throw new ConflictException('Bu destek kanalı şu anda kapalı.');
    return this.serializable(async tx => {
      const existing = await tx.supportTicket.findFirst({
        where: { ...conversation, ...active, tenantId, createdById: userId },
        include: { messages },
      });
      if (existing) throw new ConflictException('Zaten açık bir görüşmeniz var.');
      return tx.supportTicket.create({
        data: {
          tenantId,
          createdById: userId,
          subject: text(body?.subject, 200) || 'Canlı destek',
          category: live ? LIVE_CATEGORY : OFFLINE_CATEGORY,
          messages: { create: { userId, authorType: 'merchant', body: message } },
        },
        include: { messages },
      });
    });
  }

  async reply(tenantId: string, userId: string, id: string, value: unknown) {
    const body = text(value, 4000);
    if (!body) throw new BadRequestException('Mesajınızı yazın.');
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, tenantId, createdById: userId, ...conversation, ...active },
      include: { messages },
    });
    if (!ticket) throw new NotFoundException('Açık görüşme bulunamadı.');
    if (await this.expire(ticket, await this.config.customerWaitMinutes())) throw new ConflictException('Yanıt süresi doldu.');
    return this.prisma.$transaction(async tx => {
      const updated = await tx.supportTicket.updateMany({
        where: { id, tenantId, createdById: userId, ...conversation, ...active },
        data: { updatedAt: new Date() },
      });
      if (!updated.count) throw new NotFoundException('Açık görüşme bulunamadı.');
      return tx.supportMessage.create({ data: { ticketId: id, userId, body, authorType: 'merchant' } });
    });
  }

  private async agent(id: string) {
    const [{ settings, agents }] = await Promise.all([
      this.config.settings(),
      this.config.authorize(id, 'support'),
    ]);
    if (!agents.some(agent => agent.id === id) || !settings.agentIds.includes(id)) {
      throw new ForbiddenException('Canlı destek ekibine atanmadınız.');
    }
    return settings;
  }

  async list(agentId: string, filter: string) {
    const settings = await this.agent(agentId);
    const where: Prisma.SupportTicketWhereInput = filter === 'archive'
      ? { ...conversation, status: 'CLOSED', assignedTo: agentId }
      : filter === 'queue'
        ? { category: LIVE_CATEGORY, status: 'OPEN', assignedTo: null }
        : filter === 'offline'
          ? { category: OFFLINE_CATEGORY, status: 'OPEN', assignedTo: null }
          : { ...conversation, status: 'IN_PROGRESS', assignedTo: agentId };
    const items = await this.prisma.supportTicket.findMany({
      where,
      include: { tenant, messages: lastPublicMessage },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    const expired = await Promise.all(items.map(item => this.expire(item, settings.customerWaitMinutes)));
    return {
      items: items.flatMap(({ messages: recent, ...item }, index) => expired[index] ? [] : [{
        ...item,
        latestMerchantMessageId: recent[0]?.authorType === 'merchant' ? recent[0].id : null,
      }]),
    };
  }

  async detail(agentId: string, id: string) {
    const settings = await this.agent(agentId);
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, ...conversation, OR: [{ assignedTo: agentId }, { assignedTo: null, status: 'OPEN' }] },
      include: { tenant, messages },
    });
    if (!ticket) throw new NotFoundException('Görüşme bulunamadı.');
    const expired = await this.expire(ticket, settings.customerWaitMinutes);
    const closed = expired || ticket.status === 'CLOSED';
    const review = closed ? await this.prisma.platformSetting.findUnique({
      where: { key: this.metadataKey(id, 'review') },
    }) : null;
    return {
      ...ticket, status: closed ? 'CLOSED' : ticket.status,
      typing: !closed && await this.readTyping(id, 'merchant-typing'),
      review: review?.value ?? null,
    };
  }

  async act(agentId: string, id: string, input: { action?: unknown; message?: unknown }) {
    const settings = await this.agent(agentId);
    if (input?.action === 'claim') {
      return this.serializable(async tx => {
        const count = await tx.supportTicket.count({
          where: { ...conversation, assignedTo: agentId, status: 'IN_PROGRESS' },
        });
        if (count >= settings.maxConcurrent) throw new ConflictException('Eş zamanlı görüşme sınırına ulaşıldı.');
        const changed = await tx.supportTicket.updateMany({
          where: { id, ...conversation, status: 'OPEN', assignedTo: null },
          data: { assignedTo: agentId, status: 'IN_PROGRESS' },
        });
        if (!changed.count) throw new ConflictException('Görüşme artık bekleme listesinde değil.');
        return { ok: true };
      });
    }

    if (input?.action === 'typing') {
      const assigned = await this.prisma.supportTicket.findFirst({
        where: { id, ...conversation, assignedTo: agentId, status: 'IN_PROGRESS' },
        select: { id: true },
      });
      if (!assigned) throw new NotFoundException('Açık görüşme bulunamadı.');
      await this.typing(id, 'support-typing');
      return { ok: true };
    }
    const closing = input?.action === 'close';
    const body = text(input?.message, 4000);
    if (!closing && (input?.action !== 'reply' || !body)) throw new BadRequestException('Geçersiz işlem.');
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, ...conversation, assignedTo: agentId, status: 'IN_PROGRESS' },
      include: { messages },
    });
    if (!ticket || await this.expire(ticket, settings.customerWaitMinutes)) {
      throw new ConflictException('Görüşme kapatıldı veya artık size atanmamış.');
    }
    return this.prisma.$transaction(async tx => {
      const changed = await tx.supportTicket.updateMany({
        where: { id, ...conversation, assignedTo: agentId, status: 'IN_PROGRESS' },
        data: closing ? { status: 'CLOSED' } : { updatedAt: new Date() },
      });
      if (!changed.count) throw new ConflictException('Görüşmeyi önce üstlenin.');
      if (!closing) await tx.supportMessage.create({
        data: { ticketId: id, superAdminId: agentId, authorType: 'support', body },
      });
      return { ok: true };
    });
  }

  private async serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Görüşme güncellendi. Lütfen tekrar deneyin.');
      }
      throw error;
    }
  }
}
