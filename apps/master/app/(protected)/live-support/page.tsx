'use client';
import {useEffect,useState,useRef} from 'react';
import {useMasterSession} from '@/app/components/MasterSession';
import {Container} from '@/components/common/container';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useSupportSound} from './support-sound';
import {ArrowLeft, Headphones, Search, Send} from 'lucide-react';
export default function Page(){
 const {request,restoring}=useMasterSession();const [items,setItems]=useState<any[]>([]),[selected,setSelected]=useState(''),[detail,setDetail]=useState<any>(null),[filter,setFilter]=useState('active'),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [refresh,setRefresh]=useState(0);
 const typingSent=useRef({id:'',at:0});
 const [notification,setNotification]=useState<string | null>(null);
 const known=useRef<Map<string,string> | null>(null);
 useSupportSound(notification);
 const end=useRef<HTMLDivElement>(null);
 const lastMessage=detail?.messages?.at(-1)?.id;
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'});},[lastMessage]);
 useEffect(()=>{
   if(restoring)return;
   let cancelled=false;
   let timer:ReturnType<typeof setTimeout>;
   async function load(){
     try{
       const [list,thread]=await Promise.all([
         request('/superadmin/live-support/conversations?filter='+filter),
         selected?request('/superadmin/live-support/conversations/'+encodeURIComponent(selected)):null,
       ]);
       if(!cancelled){
         const rows=list.items||[];
         const next=new Map<string,string>(rows.map((row:{id:string;latestMerchantMessageId?:string})=>
           [row.id,row.latestMerchantMessageId||'']));
         if(known.current){
           const incoming=rows.find((row:{id:string;latestMerchantMessageId?:string})=>
             row.latestMerchantMessageId && known.current?.get(row.id)!==row.latestMerchantMessageId);
           if(incoming) setNotification(incoming.latestMerchantMessageId);
         }else setNotification('');
         known.current=next;
         setItems(rows);setDetail(thread);
       }
     }catch(e:unknown){
       if(!cancelled){setDetail(null);setError(e instanceof Error?e.message:'Görüşmeler yüklenemedi.');}
     }finally{
       if(!cancelled)timer=setTimeout(load,2500);
     }
   }
   void load();
   return()=>{cancelled=true;clearTimeout(timer);};
 },[request,restoring,filter,selected,refresh]);
 async function act(action:string){if(!selected)return;setBusy(true);setError('');try{await request('/superadmin/live-support/conversations/'+encodeURIComponent(selected),{method:'PATCH',body:JSON.stringify({action,message:message.trim()})});if(action==='claim'){known.current=null;setFilter('active');}if(action==='close'){known.current=null;setFilter('archive');}if(action==='reply')setMessage('');setRefresh(value=>value+1)}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 function compose(value:string){
   setMessage(value);
   if(!selected || !value.trim())return;
   const now=Date.now();
   if(typingSent.current.id===selected && now-typingSent.current.at<3000)return;
   typingSent.current={id:selected,at:now};
   void request('/superadmin/live-support/conversations/'+encodeURIComponent(selected),{
     method:'PATCH',body:JSON.stringify({action:'typing'}),
   }).catch(()=>{});
 }
 const visibleItems=items.filter(item=>
   (item.subject+' '+(item.tenant?.name||'')).toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')));
 const statusLabels: Record<string,string>={OPEN:'Bekliyor',IN_PROGRESS:'Görüşmede',CLOSED:'Kapalı'};
 const tabs=[['active','Konuşmalar'],['queue','Bekleyenler'],['offline','Mesajlar'],['archive','Arşiv']];
 return (
   <Container className="space-y-4 pb-8">
     <h1 className="text-xl font-semibold">Canlı Destek</h1>
     {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
     <div className="grid overflow-hidden rounded-2xl border border-border/60 bg-background lg:h-[min(76vh,820px)] lg:min-h-[520px] lg:grid-cols-[320px_1fr]">
       <aside className={`min-h-0 min-w-0 flex-col border-border/60 lg:flex lg:border-e ${selected?'hidden':'flex'}`}>
         <div className="space-y-3 border-b border-border/60 p-4">
           <div role="group" aria-label="Görüşme filtreleri" className="grid grid-cols-2 gap-1 rounded-xl bg-muted/50 p-1">
             {tabs.map(([key,label])=>(
               <button key={key} type="button" aria-pressed={filter===key}
                 className="rounded-lg px-2 py-2 text-xs font-medium aria-pressed:bg-background aria-pressed:text-primary aria-pressed:shadow-sm"
                 onClick={()=>{if(filter===key)return;setError('');setItems([]);known.current=null;setFilter(key);setSelected('');setDetail(null);setMessage('');}}>
                 {label}
               </button>
             ))}
           </div>
           <div className="relative">
             <Search aria-hidden="true" className="absolute start-3 top-2.5 size-4 text-muted-foreground"/>
             <Input className="ps-9" aria-label="Konuşma ara" placeholder="Konuşma ara" value={query} onChange={e=>setQuery(e.target.value)}/>
           </div>
         </div>
         <div className="max-h-[50vh] space-y-1 overflow-y-auto p-2 lg:max-h-none lg:flex-1">
           {visibleItems.length===0&&<p className="p-4 text-center text-sm text-muted-foreground">Görüşme bulunamadı.</p>}
           {visibleItems.map(item=>(
             <button key={item.id} type="button" aria-pressed={selected===item.id}
               className="flex w-full items-start gap-3 rounded-xl p-3 text-start hover:bg-muted/50 aria-pressed:bg-primary/10"
               onClick={()=>{if(selected===item.id)return;setError('');setSelected(item.id);setDetail(null);setMessage('');}}>
               <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">{(item.tenant?.name||'?').slice(0,1)}</span>
               <span className="min-w-0 flex-1">
                 <span className="block truncate text-sm font-semibold">{item.tenant?.name||item.tenantId}</span>
                 <span className="block truncate text-xs text-muted-foreground">{item.subject}</span>
                 <span className="mt-1 block text-xs text-primary">{statusLabels[item.status]||item.status}</span>
               </span>
             </button>
           ))}
         </div>
       </aside>
       <section className={`min-h-[60vh] min-w-0 flex-col lg:min-h-0 lg:flex ${selected?'flex':'hidden'}`}>
         {selected&&(
           <header className="flex shrink-0 items-center gap-3 border-b border-border/60 px-4 py-3">
             <Button variant="ghost" size="sm" className="lg:hidden" aria-label="Görüşmelere dön"
               onClick={()=>{setSelected('');setDetail(null);setMessage('');}}><ArrowLeft className="size-4"/></Button>
             <div className="min-w-0 flex-1">
               <h2 className="truncate text-sm font-semibold">{detail?.tenant?.name||'Görüşme'}</h2>
               <p className="truncate text-xs text-muted-foreground">{detail?.subject}</p>
             </div>
             {detail?.status==='IN_PROGRESS'&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>void act('close')}>Sonlandır</Button>}
             {detail?.status==='OPEN'&&<Button size="sm" disabled={busy} onClick={()=>void act('claim')}>Üstlen</Button>}
           </header>
         )}
         {detail ? (
           <>
             <div role="log" aria-label="Görüşme mesajları" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-muted/20 p-4">
               {detail.messages?.map((item:{id:string;authorType:string;body:string;createdAt:string})=>(
                 <div key={item.id} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${item.authorType==='support'
                   ? 'self-end rounded-ee-sm bg-primary text-primary-foreground'
                   : 'self-start rounded-ss-sm border border-border/60 bg-background'}`}>
                   <p className="whitespace-pre-wrap break-words">{item.body}</p>
                   <time dateTime={item.createdAt} className="mt-1 block text-end text-[11px] opacity-75">
                     {new Date(item.createdAt).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}
                   </time>
                 </div>
               ))}
               <div ref={end}/>
             </div>
             {detail.typing&&<p role="status" className="px-4 py-2 text-xs text-muted-foreground">Müşteri yazıyor…</p>}
             {detail.review&&(
               <div className="space-y-1 border-t border-border/60 p-3 text-sm">
                 <p className="font-medium">Müşteri değerlendirmesi · {detail.review.stars}/5</p>
                 {detail.review.comment&&<p className="whitespace-pre-wrap break-words">{detail.review.comment}</p>}
               </div>
             )}
             {detail.status==='IN_PROGRESS'&&(
               <form className="flex shrink-0 items-end gap-2 border-t border-border/60 p-3"
                 onSubmit={event=>{event.preventDefault();if(!busy&&message.trim())void act('reply');}}>
                 <Textarea aria-label="Yanıtınız" placeholder="Yanıtınızı yazın" rows={2} maxLength={4000}
                   className="min-h-12 resize-none rounded-xl" value={message} onChange={event=>compose(event.target.value)}/>
                 <Button type="submit" disabled={busy||!message.trim()}><Send className="size-4"/> Gönder</Button>
               </form>
             )}
           </>
         ):(
           <div className="m-auto grid justify-items-center gap-2 p-6 text-sm text-muted-foreground">
             <Headphones className="size-7" aria-hidden="true"/>
             <p>{selected ? (error ? 'Görüşme yüklenemedi.' : 'Görüşme yükleniyor…') : 'Bir konuşma seçin.'}</p>
           </div>
         )}
       </section>
     </div>
   </Container>
 );
}
