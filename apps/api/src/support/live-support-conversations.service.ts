import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LiveSupportSettingsService } from './live-support-settings.service';
import { Category, LiveSettings } from './live-support-config';

const PREFIX='live-support:';
const closed=['CLOSED','RESOLVED'];
const publicMessages={where:{isInternal:false},orderBy:{createdAt:'asc' as const},take:500};
@Injectable()
export class LiveSupportConversationsService {
 constructor(private readonly prisma:PrismaService,private readonly config:LiveSupportSettingsService){}
 private db(){const p=this.prisma as PrismaService & {control?:()=>PrismaService};return typeof p.control==='function'?p.control():p;}
 private text(v:unknown,max=4000){if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw new BadRequestException('Invalid message');return v.trim();}
 private local(v:Record<string,string>,locale:string){return v?.[locale]||v?.[locale.split('-')[0]]||v?.tr||v?.en||Object.values(v||{})[0]||'';}
 private isOpen(s:LiveSettings){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:s.timezone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
  const get=(key:string)=>parts.find(p=>p.type===key)?.value||'';
  const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(get('weekday'));
  const h=s.hours.find(x=>x.day===day);const time=get('hour')+':'+get('minute');
  return s.enabled&&!!h?.enabled&&time>=h.start&&time<h.end;
 }
 private async context(locale:string){
  const [cfg,cat]=await Promise.all([this.config.settings(),this.config.categories()]);
  const settings:LiveSettings=cfg.settings;
  const categories:Category[]=cat.categories;
  const map=await this.db().platformSetting.findUnique({where:{key:'superadmin_team_permissions'}});
  const permissions=map?.value as Record<string,unknown>|undefined;
  const agents=cfg.agents.filter((a:any)=>settings.agentIds.includes(a.id)&&(!Array.isArray(permissions?.[a.id])||(permissions![a.id] as string[]).includes('support')));
  const open=this.isOpen(settings)&&agents.length>0;
  const active=categories.filter(c=>c.enabled&&(!c.parentId||categories.some(p=>p.id===c.parentId&&p.enabled)));
  return {settings,open,agents,active,cat,locale,phone:cfg.phone};
 }
 async options(locale:string){
  const c=await this.context(locale);
  return {enabled:c.settings.enabled,liveAvailable:c.open,offlineAvailable:c.settings.enabled&&c.settings.offlineEnabled,phone:c.settings.enabled&&c.settings.phoneEnabled&&(c.open||c.settings.phoneOutsideHours)?c.phone:null,welcome:this.local(c.settings.welcome,locale),offline:this.local(c.settings.offline,locale),categories:c.active.map(x=>({id:x.id,parentId:x.parentId,title:this.local(x.translations,locale)}))};
 }
 async articles(id:string,locale:string){
  const c=await this.context(locale);const category=c.active.find(x=>x.id===id);
  if(!c.settings.enabled||!category)throw new NotFoundException('Category not found');
  return {articles:c.cat.articles.filter((a:any)=>category.articleIds.includes(a.id)).slice(0,c.settings.ai.maxArticles).map((a:any)=>{const t=a.translations?.[locale]||a.translations?.[locale.split('-')[0]];return {id:a.id,slug:a.slug,title:t?.title||a.title,summary:t?.summary||''};})};
 }
 private where(){return {category:{startsWith:PREFIX}};}
 async merchantList(tenantId:string,userId:string){
  return {items:await this.db().supportTicket.findMany({where:{...this.where(),tenantId,createdById:userId},select:{id:true,subject:true,status:true,assignedTo:true,updatedAt:true},orderBy:{updatedAt:'desc'},take:100})};
 }
 async merchantDetail(tenantId:string,userId:string,id:string){
  const row=await this.db().supportTicket.findFirst({where:{...this.where(),id,tenantId,createdById:userId},include:{messages:publicMessages}});
  if(!row)throw new NotFoundException();return row;
 }
 async create(tenantId:string,userId:string,b:any){
  const locale=typeof b?.locale==='string'?b.locale.slice(0,20):'tr';
  const c=await this.context(locale);const category=c.active.find(x=>x.id===b?.categoryId);
  if(!c.settings.enabled||!category)throw new ForbiddenException('Live support unavailable');
  const mode=b?.mode;
  if(mode!=='live'&&mode!=='offline')throw new BadRequestException('Invalid support mode');
  if(mode==='live'&&!c.open||mode==='offline'&&!c.settings.offlineEnabled)throw new ForbiddenException('Selected support mode unavailable');
  const message=this.text(b?.message);
  return this.db().$transaction(async tx=>{
   const existing=await tx.supportTicket.findFirst({where:{...this.where(),tenantId,createdById:userId,status:{notIn:['CLOSED','RESOLVED']}}});
   if(existing)throw new ConflictException('An open conversation already exists');
   const row=await tx.supportTicket.create({data:{tenantId,createdById:userId,subject:this.local(category.translations,locale)||category.id,category:PREFIX+mode+':'+category.id,priority:'NORMAL',messages:{create:{userId,authorType:'merchant',body:message}}}});
   await tx.$executeRaw`UPDATE "SupportTicket" SET "channel" = 'LIVE_SUPPORT' WHERE "id" = ${row.id}`;
   return row;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 async merchantAct(tenantId:string,userId:string,id:string,b:any){
  return this.db().$transaction(async tx=>{
   const row=await tx.supportTicket.findFirst({where:{...this.where(),id,tenantId,createdById:userId}});
   if(!row)throw new NotFoundException();if(closed.includes(row.status))throw new ConflictException('Conversation closed');
   if(b?.action==='close')return tx.supportTicket.update({where:{id},data:{status:'CLOSED'}});
   if(b?.action!=='reply')throw new BadRequestException('Invalid action');
   const body=this.text(b.message);
   await tx.supportMessage.create({data:{ticketId:id,userId,authorType:'merchant',body}});
   return tx.supportTicket.update({where:{id},data:{updatedAt:new Date()}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 async masterList(agent:string,filter:string){
  await this.config.authorize(agent,'support');
  const where:Prisma.SupportTicketWhereInput={...this.where()};
  if(filter==='archive')where.status={in:['CLOSED','RESOLVED']};
  else{
   where.status={notIn:['CLOSED','RESOLVED']};
   if(filter==='active')where.assignedTo={not:null};
   else if(filter==='queue'){where.assignedTo=null;where.category={startsWith:PREFIX+'live:'};}
   else if(filter==='offline'){where.assignedTo=null;where.category={startsWith:PREFIX+'offline:'};}
   else throw new BadRequestException('Invalid filter');
  }
  return {items:await this.db().supportTicket.findMany({where,include:{tenant:{select:{id:true,name:true}}},orderBy:{updatedAt:'desc'},take:200})};
 }
 async masterDetail(agent:string,id:string){
  await this.config.authorize(agent,'support');
  const row=await this.db().supportTicket.findFirst({where:{...this.where(),id},include:{tenant:{select:{id:true,name:true}},messages:publicMessages}});
  if(!row)throw new NotFoundException();return row;
 }
 async masterAct(agent:string,id:string,b:any){
  await this.config.authorize(agent,'support');
  const c=await this.context('tr');
  if(!c.agents.some((a:any)=>a.id===agent))throw new ForbiddenException('Not an assigned support agent');
  return this.db().$transaction(async tx=>{
   const row=await tx.supportTicket.findFirst({where:{...this.where(),id}});
   if(!row)throw new NotFoundException();if(closed.includes(row.status))throw new ConflictException('Conversation closed');
   if(b?.action==='claim'){
    if(row.assignedTo===agent)return row;
    if(row.assignedTo)throw new ConflictException('Conversation already assigned');
    const count=await tx.supportTicket.count({where:{...this.where(),assignedTo:agent,status:{notIn:['CLOSED','RESOLVED']}}});
    if(count>=c.settings.maxConcurrent)throw new ConflictException('Conversation limit reached');
    return tx.supportTicket.update({where:{id},data:{assignedTo:agent,status:'IN_PROGRESS'}});
   }
   if(row.assignedTo!==agent)throw new ForbiddenException('Claim conversation first');
   if(b?.action==='close')return tx.supportTicket.update({where:{id},data:{status:'CLOSED'}});
   if(b?.action!=='reply')throw new BadRequestException('Invalid action');
   const body=this.text(b.message);
   await tx.supportMessage.create({data:{ticketId:id,superAdminId:agent,authorType:'support',body}});
   return tx.supportTicket.update({where:{id},data:{updatedAt:new Date(),status:'IN_PROGRESS'}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
}
