import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_SETTINGS, Category } from './live-support-config';
import starter = require('../website/data/help-starter.json');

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
  // The public website Help Center owns the category tree and article content.
  async categories(){
    const categories:Category[]=[];
    const articles:any[]=[];
    try{
      const service=this.prisma as PrismaService & {control?:()=>PrismaService};
      const db=typeof service.control==='function'?service.control():service;
      const row=await db.platformSetting.findUnique({where:{key:'marketing_help_center_v1'}});
      const raw=row?.value as any;
      const topics=Array.isArray(raw?.topics)?raw.topics:!row?starter:null;
      if(!Array.isArray(topics))throw new Error('Invalid Help Center data');
      const labels=(x:any,field:string):Record<string,string>=>{
        const out:Record<string,string>={};
        for(const [locale,v] of Object.entries(x.translations||{})){
          const t=typeof v==='string'?v:(v as any)?.[field];
          if(typeof t==='string'&&t.trim())out[locale]=t;
        }
        if(!out.tr&&typeof x[field]==='string')out.tr=x[field];
        return out;
      };
      const seen=new Set<string>();
      const hidden=new Set<string>();
      const walk=(rows:any[],parentId:string|null,depth:number)=>{
        if(depth>20)return;
        for(const c of rows){
          if(!c||typeof c.id!=='string'||seen.has(c.id))continue;
          seen.add(c.id);
          if(c.enabled===false||c.isActive===false){hidden.add(c.id);continue;}
          const articleIds:string[]=[];
          for(const a of Array.isArray(c.questions)?c.questions:[]){
            if(!a||a.enabled===false||typeof a.id!=='string'||typeof a.slug!=='string'||articles.some(v=>v.id===a.id))continue;
            const translations:Record<string,{title:string;body:string;summary:string}>={};
            for(const [l,v] of Object.entries(a.translations||{})){
              const t=v as any;if(!t||typeof t!=='object')continue;
              translations[l]={title:String(t.question||t.title||a.question||''),body:String(t.answer||t.body||''),summary:String(t.summary||'')};
            }
            if(!translations.tr)translations.tr={title:String(a.question||''),body:String(a.answer||''),summary:''};
            if(!Object.values(translations).some(t=>t.title&&t.body))continue;
            articles.push({id:a.id,slug:a.slug,categoryId:c.id,title:translations.tr.title,translations});
            articleIds.push(a.id);
          }
          categories.push({id:c.id,parentId:parentId|| (typeof c.parentId==='string'?c.parentId:null),translations:labels(c,'title'),enabled:true,sortOrder:Number(c.sortOrder||0),articleIds,prompt:''});
          const children=Array.isArray(c.children)?c.children:Array.isArray(c.subcategories)?c.subcategories:[];
          walk(children,c.id,depth+1);
        }
      };
      walk(topics,null,0);
      // Keep only nodes connected to a published root; hidden/orphan/cyclic descendants stay hidden.
      const visible=new Set<string>();for(let pass=0;pass<=categories.length;pass++){
        for(const c of categories)if(!hidden.has(c.id)&&(!c.parentId||visible.has(c.parentId)))visible.add(c.id);
      }
      return {categories:categories.filter(c=>visible.has(c.id)).sort((a,b)=>a.sortOrder-b.sortOrder),articles:articles.filter(a=>visible.has(a.categoryId)),articlesAvailable:true};
    }catch{return {categories:[],articles:[],articlesAvailable:false};}
  }
}
