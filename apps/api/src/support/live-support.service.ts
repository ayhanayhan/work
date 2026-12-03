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

  async merchantState(tenantId: string, userId: string) {
    const [availability, current] = await Promise.all([
      this.config.availability(),
      this.prisma.supportTicket.findFirst({
        where: { ...conversation, tenantId, createdById: userId },
        include: { messages },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { ...availability, conversation: current };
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
    await this.agent(agentId);
    const where: Prisma.SupportTicketWhereInput = filter === 'archive'
      ? { ...conversation, status: 'CLOSED', assignedTo: agentId }
      : filter === 'queue'
        ? { category: LIVE_CATEGORY, status: 'OPEN', assignedTo: null }
        : filter === 'offline'
          ? { category: OFFLINE_CATEGORY, status: 'OPEN', assignedTo: null }
          : { ...conversation, status: 'IN_PROGRESS', assignedTo: agentId };
    const items = await this.prisma.supportTicket.findMany({
      where,
      include: { tenant },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return { items };
  }

  async detail(agentId: string, id: string) {
    await this.agent(agentId);
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, ...conversation, OR: [{ assignedTo: agentId }, { assignedTo: null, status: 'OPEN' }] },
      include: { tenant, messages },
    });
    if (!ticket) throw new NotFoundException('Görüşme bulunamadı.');
    return ticket;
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

    const closing = input?.action === 'close';
    const body = text(input?.message, 4000);
    if (!closing && (input?.action !== 'reply' || !body)) throw new BadRequestException('Geçersiz işlem.');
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
