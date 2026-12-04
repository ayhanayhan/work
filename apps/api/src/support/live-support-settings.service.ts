import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_SETTINGS } from './live-support-config';

@Injectable()
export class LiveSupportSettingsService {
  constructor(private readonly prisma: PrismaService) {}
  private async read(key:string):Promise<any>{return (await this.prisma.platformSetting.findUnique({where:{key}}))?.value;}
  private async write(key:string,value:any){await this.prisma.platformSetting.upsert({where:{key},create:{key,value},update:{value}});}
  async authorize(id:string,permission:string){
    const map=await this.read('superadmin_team_permissions');
    if(Array.isArray(map?.[id])&&!map[id].includes(permission))throw new ForbiddenException('Insufficient permission');
  }
  private text(v:unknown,max=2000){return typeof v==='string'?v.trim().slice(0,max):'';}
  private translations(v:any){const out:Record<string,string>={};for(const [k,x] of Object.entries(v||{})){if(/^[a-z]{2,3}(?:-[a-zA-Z]{2,8})?$/.test(k)&&typeof x==='string')out[k]=this.text(x);}return out;}
  async customerWaitMinutes(): Promise<number> {
    const minutes = (await this.read('live_support_settings'))?.customerWaitMinutes;
    return Number.isInteger(minutes) && minutes >= 1 && minutes <= 120
      ? minutes
      : DEFAULT_SETTINGS.customerWaitMinutes;
  }

  async settings(){
    const [stored,general,ai,agents]=await Promise.all([this.read('live_support_settings'),this.read('general'),this.read('ai_services'),this.prisma.superAdmin.findMany({where:{isActive:true},select:{id:true,name:true,email:true}})]);
    const settings={...DEFAULT_SETTINGS,...(stored||{}),ai:{...DEFAULT_SETTINGS.ai,...(stored?.ai||{})}};
    const models=Object.entries(ai?.services||{}).filter(([key,v]:[string,any])=>/text|chat|assistant/i.test(key)&&v?.enabled!==false&&v?.model).map(([key,v]:[string,any])=>({key,label:v.label,model:v.model}));
    return {settings,phone:this.text(general?.company?.phone,32),agents,models};
  }
  async saveSettings(body:any){
    const current=await this.settings();
    const timezone=this.text(body?.timezone,100);
    try{new Intl.DateTimeFormat('en',{timeZone:timezone}).format()}catch{throw new BadRequestException('Invalid timezone');}
    const hours=body?.hours;
    if(!Array.isArray(hours)||hours.length!==7||new Set(hours.map((h:any)=>h.day)).size!==7||hours.some((h:any)=>!Number.isInteger(h.day)||h.day<0||h.day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(h.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(h.end)||h.start>=h.end))throw new BadRequestException('Invalid business hours');
    const agentIds=Array.isArray(body.agentIds)?[...new Set<string>(body.agentIds.map(String))]:[];
    if(agentIds.some(id=>!current.agents.some(a=>a.id===id)))throw new BadRequestException('Invalid agent');
    const serviceKey=this.text(body.ai?.serviceKey,100);
    const provider = this.text(body.ai?.provider ?? current.settings.ai.provider, 50);
    const model = this.text(body.ai?.model ?? current.settings.ai.model, 200);
    const baseUrl = this.text(body.ai?.baseUrl ?? current.settings.ai.baseUrl, 500);
    const apiKeyRef = this.text(body.ai?.apiKeyRef ?? current.settings.ai.apiKeyRef, 255);
    const maxTokens = Number(body.ai?.maxTokens ?? current.settings.ai.maxTokens);
    if (baseUrl) {
      let url: URL;
      try {
        url = new URL(baseUrl);
      } catch {
        throw new BadRequestException('Geçerli bir API adresi girin.');
      }
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
        throw new BadRequestException('API adresi kimlik bilgisi içermeyen bir HTTPS adresi olmalıdır.');
      }
    }
    if (apiKeyRef && !/^projects\/[a-z0-9-]+\/secrets\/[a-zA-Z0-9_-]+(?:\/versions\/(?:latest|[1-9]\d*))?$/.test(apiKeyRef)) {
      throw new BadRequestException('Geçerli bir Secret Manager referansı girin.');
    }
    if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 128000) {
      throw new BadRequestException('Yanıt token sınırı 1 ile 128000 arasında olmalıdır.');
    }
    if (body.ai?.enabled && !model && !current.models.some(item => item.key === serviceKey)) {
      throw new BadRequestException('Bir model adı girin veya aktif bir metin servisi seçin.');
    }
    const customerWaitMinutes = Number(body.customerWaitMinutes ?? current.settings.customerWaitMinutes);
    if (!Number.isInteger(customerWaitMinutes) || customerWaitMinutes < 1 || customerWaitMinutes > 120) {
      throw new BadRequestException('Müşteri yanıt süresi 1–120 dakika olmalıdır.');
    }
    const maxConcurrent=Number(body.maxConcurrent),maxArticles=Number(body.ai?.maxArticles);
    if(!Number.isInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>50||!Number.isInteger(maxArticles)||maxArticles<1||maxArticles>10)throw new BadRequestException('Invalid limits');
    const value={enabled:body.enabled===true,timezone,hours:hours.map((h:any)=>({day:h.day,enabled:h.enabled===true,start:h.start,end:h.end})),agentIds,phoneEnabled:body.phoneEnabled===true,phoneOutsideHours:body.phoneOutsideHours===true,offlineEnabled:body.offlineEnabled===true,maxConcurrent,customerWaitMinutes,welcome:this.translations(body.welcome),offline:this.translations(body.offline),ai:{enabled:body.ai?.enabled===true,serviceKey,prompt:this.text(body.ai?.prompt,8000),maxArticles,provider,model,baseUrl,apiKeyRef,maxTokens}};
    await this.write('live_support_settings',value);return this.settings();
  }
  async publicPhone() {
    const general = await this.read('general');
    const phone = this.text(general?.company?.phone, 32).replace(/[\s().-]/g, '');
    return { phone: /^\+?[0-9]{7,15}$/.test(phone) ? phone : '' };
  }

  async availability() {
    const stored = await this.read('live_support_settings');
    const settings = { ...DEFAULT_SETTINGS, ...stored } as typeof DEFAULT_SETTINGS;
    const canConnect = settings.enabled && settings.agentIds.length > 0 && this.isOpen(settings);
    const activeAgent = canConnect && await this.prisma.superAdmin.findFirst({
      where: { id: { in: settings.agentIds }, isActive: true },
      select: { id: true },
    });
    return {
      live: Boolean(activeAgent),
      offline: settings.enabled && settings.offlineEnabled,
    };
  }

  isOpen(settings: typeof DEFAULT_SETTINGS) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: settings.timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts();
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      .indexOf(parts.find(part => part.type === 'weekday')?.value ?? '');
    const time = parts.filter(part => part.type === 'hour' || part.type === 'minute')
      .map(part => part.value).join(':');
    const hours = settings.hours.find(item => item.day === day);
    return Boolean(hours?.enabled && hours.start <= time && time < hours.end);
  }
}
