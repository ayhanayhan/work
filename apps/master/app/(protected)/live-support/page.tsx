'use client';
import {useEffect,useState,useCallback} from 'react';
import {useMasterSession} from '@/app/components/MasterSession';
import {Container} from '@/components/common/container';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Card,CardContent} from '@/components/ui/card';
export default function Page(){
 const {request,restoring}=useMasterSession();const [items,setItems]=useState<any[]>([]),[selected,setSelected]=useState(''),[detail,setDetail]=useState<any>(null),[filter,setFilter]=useState('active'),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [refresh,setRefresh]=useState(0);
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
       if(!cancelled){setItems(list.items||[]);setDetail(thread);}
     }catch(e:unknown){
       if(!cancelled){setDetail(null);setError(e instanceof Error?e.message:'Görüşmeler yüklenemedi.');}
     }finally{
       if(!cancelled)timer=setTimeout(load,5000);
     }
   }
   void load();
   return()=>{cancelled=true;clearTimeout(timer);};
 },[request,restoring,filter,selected,refresh]);
 async function act(action:string){if(!selected)return;setBusy(true);setError('');try{await request('/superadmin/live-support/conversations/'+encodeURIComponent(selected),{method:'PATCH',body:JSON.stringify({action,message:message.trim()})});if(action==='claim')setFilter('active');if(action==='close')setFilter('archive');if(action==='reply')setMessage('');setRefresh(value=>value+1)}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 return <Container className="grid gap-4 pb-10"><h1 className="text-xl font-semibold">Canlı Destek</h1>{error&&<p className="text-destructive">{error}</p>}<div className="grid gap-4 lg:grid-cols-[320px_1fr]"><Card><CardContent className="grid gap-3 p-4"><div className="flex flex-wrap gap-1">{[['active','Konuşmalar'],['queue','Bekleyenler'],['offline','Mesajlar'],['archive','Arşiv']].map(([k,v])=><Button key={k} size="sm" variant={filter===k?'primary':'outline'} onClick={()=>{setError('');setItems([]);setFilter(k);setSelected('');setDetail(null)}}>{v}</Button>)}</div><Input placeholder="Konuşma ara" value={query} onChange={e=>setQuery(e.target.value)}/>{items.filter(x=>(x.subject+' '+(x.tenant?.name||'')).toLowerCase().includes(query.toLowerCase())).map(x=><button key={x.id} className={'text-start rounded border p-3 '+(selected===x.id?'bg-muted':'')} onClick={()=>{setError('');setSelected(x.id);setDetail(null);setMessage('')}}><div className="font-medium">{x.tenant?.name||x.tenantId}</div><div className="text-sm">{x.subject}</div><small>{x.status}</small></button>)}</CardContent></Card><Card><CardContent className="flex flex-col min-h-[65vh] gap-4 p-5">{detail?<><div className="flex justify-between"><div><h2 className="font-semibold">{detail.tenant?.name}</h2><p className="text-sm">{detail.subject}</p></div>{detail.status==='IN_PROGRESS'&&<Button variant="outline" disabled={busy} onClick={()=>void act('close')}>Sonlandır</Button>}</div><div className="flex-1 overflow-y-auto max-h-[52vh] grid content-start gap-3">{detail.messages?.map((m:any)=><div key={m.id} className={'max-w-[85%] rounded-lg p-3 whitespace-pre-wrap break-words '+(m.authorType==='support'?'ms-auto bg-primary text-primary-foreground':'me-auto bg-muted')}><div>{m.body}</div><small>{new Date(m.createdAt).toLocaleString()}</small></div>)}</div>{detail.status==='OPEN'&&<Button variant="outline" disabled={busy} onClick={()=>void act('claim')}>Görüşmeyi üstlen</Button>}{detail.status==='IN_PROGRESS'&&<><Textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Mesajınızı yazın"/><Button disabled={busy||!message.trim()} onClick={()=>void act('reply')}>Gönder</Button></>}</>:<p className="m-auto text-muted-foreground">Konuşma seçin.</p>}</CardContent></Card></div></Container>
}
