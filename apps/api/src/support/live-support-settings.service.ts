import { BadRequestException, ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_SETTINGS, DEMO_CATEGORIES } from './live-support-config';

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
  async settings(){
    const [stored,general,ai,agents]=await Promise.all([this.read('live_support_settings'),this.read('general'),this.read('ai_services'),this.prisma.superAdmin.findMany({where:{isActive:true},select:{id:true,name:true,email:true}})]);
    const settings={...DEFAULT_SETTINGS,...(stored||{}),ai:{...DEFAULT_SETTINGS.ai,...(stored?.ai||{})}};
    const models=Object.entries({text:{label:'Metin ve asistan',enabled:true,model:'gpt-4.1-mini',...(ai?.services?.text||{})},...(ai?.services||{})}).filter(([key,v]:[string,any])=>/^(text|chat|assistant)$/i.test(key)&&v?.enabled!==false&&v?.model).map(([key,v]:[string,any])=>({key,label:v.label,model:v.model}));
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
    if(body.ai?.enabled&&!current.models.some(m=>m.key===serviceKey))throw new BadRequestException('Select an active text model');
    const maxConcurrent=Number(body.maxConcurrent),maxArticles=Number(body.ai?.maxArticles);
    if(!Number.isInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>50||!Number.isInteger(maxArticles)||maxArticles<1||maxArticles>10)throw new BadRequestException('Invalid limits');
    const value={enabled:body.enabled===true,timezone,hours:hours.map((h:any)=>({day:h.day,enabled:h.enabled===true,start:h.start,end:h.end})),agentIds,phoneEnabled:body.phoneEnabled===true,phoneOutsideHours:body.phoneOutsideHours===true,offlineEnabled:body.offlineEnabled===true,maxConcurrent,welcome:this.translations(body.welcome),offline:this.translations(body.offline),ai:{enabled:body.ai?.enabled===true,serviceKey,prompt:this.text(body.ai?.prompt,8000),maxArticles}};
    await this.write('live_support_settings',value);return this.settings();
  }
  // Read the existing Help Center only; never create or modify its tables.
  private async publishedArticles(){
    type Row={id:string;slug:string;translations:Record<string,{title?:string}>};
    const service=this.prisma as PrismaService & {control?:()=>PrismaService};
    const db=typeof service.control==='function'?service.control():service;
    const rows=await db.$queryRaw<Row[]>`SELECT "id", "slug", "translations" FROM "HelpArticle" WHERE "status" = 'PUBLISHED' ORDER BY "sortOrder" ASC, "updatedAt" DESC`;
    return rows.map(r=>({id:r.id,slug:r.slug,title:r.translations?.tr?.title||r.translations?.en?.title||r.slug,translations:r.translations||{}}));
  }
  async categories(){
    const stored=await this.read('live_support_categories');
    const categories=Array.isArray(stored)?stored:DEMO_CATEGORIES;
    try{return {categories,articles:await this.publishedArticles(),articlesAvailable:true};}
    catch{return {categories,articles:[],articlesAvailable:false};}
  }
  async saveCategories(body:any){
    if(!Array.isArray(body?.categories)||body.categories.length>200)throw new BadRequestException('Invalid categories');
    const rows=body.categories.map((x:any,i:number)=>({id:this.text(x.id,100),parentId:x.parentId?this.text(x.parentId,100):null,translations:this.translations(x.translations),enabled:x.enabled===true,sortOrder:i,articleIds:Array.isArray(x.articleIds)?x.articleIds.map((id:any)=>this.text(id,100)).filter(Boolean).slice(0,50):[],prompt:this.text(x.prompt,8000)}));
    if(rows.some((x:any)=>!x.id||!Object.keys(x.translations).length)||new Set(rows.map((x:any)=>x.id)).size!==rows.length||rows.some((x:any)=>x.parentId&&!rows.some((p:any)=>p.id===x.parentId&&!p.parentId)))throw new BadRequestException('Invalid category tree');
    const stored=await this.read('live_support_categories');
    const previous=Array.isArray(stored)?stored:DEMO_CATEGORIES;
    const additions=rows.flatMap((row:any)=>row.articleIds.filter((id:string)=>!previous.find((p:any)=>p.id===row.id)?.articleIds?.includes(id)));
    if(additions.length){
      const published=await this.publishedArticles().catch(()=>{throw new ServiceUnavailableException('Help Center is unavailable');});
      const allowed=new Set(published.map(x=>x.id));
      if(additions.some((id:string)=>!allowed.has(id)))throw new BadRequestException('Only published Help Center articles can be linked');
    }
    await this.write('live_support_categories',rows);return this.categories();
  }
}
