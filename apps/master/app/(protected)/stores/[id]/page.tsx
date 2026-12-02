'use client';

import {useCallback,useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import Link from 'next/link';
import {StoreOperations} from './operations-panel';
import {useMasterSession} from '@/app/components/MasterSession';

type AnyRecord=Record<string,any>;
const date=(x:any)=>x?new Date(x).toLocaleString('tr-TR'):'—';
const money=(n:any,c='TRY')=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:c||'TRY'}).format(Number(n||0));
const label=(x:any)=>x===null||x===undefined||x===''?'—':String(x);
function DataRow({name,value}:{name:string;value:any}){return <div className="flex items-start justify-between gap-3 border-b py-3 last:border-b-0"><span className="text-sm text-muted-foreground">{name}</span><span className="max-w-[65%] break-all text-right text-sm font-medium">{label(value)}</span></div>}
export default function StoreDetailPage(){
  const params=useParams();const id=String(params.id||'');const {request}=useMasterSession();
  const [tab,setTab]=useState<'overview'|'subscription'|'finance'|'support'|'logs'|'team'>('overview');const [store,setStore]=useState<AnyRecord|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
  const load=useCallback(async()=>{if(!id)return;setLoading(true);setError('');try{const data=await request('/superadmin/tenants/'+encodeURIComponent(id));setStore(data)}catch(e:any){setError(e?.message||'Mağaza bulunamadı')}finally{setLoading(false)}},[id,request]);
  useEffect(()=>{void load()},[load]);
  const owners=(store?.memberships||[]).filter((m:AnyRecord)=>m.role==='OWNER');
  return <div className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 md:px-8"><div className="flex items-center justify-between gap-3"><div><Link href="/stores" className="text-sm text-muted-foreground hover:underline">← Mağazalar</Link><h1 className="mt-2 text-2xl font-semibold">{store?.name||'Mağaza detayı'}</h1><p className="mt-1 text-sm text-muted-foreground">{store?.domain|| (store?`${store.publicSlug||store.slug}.ticarti.com`:'Mağaza bilgileri')}</p></div><button disabled={loading} onClick={()=>void load()} className="rounded-lg border bg-background px-4 py-2 text-sm font-medium">Yenile</button></div>
  {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</div>}
  {loading&&<p className="text-sm text-muted-foreground">Bilgiler yükleniyor…</p>}
  {store&&<>
  <nav aria-label="Mağaza detay sekmeleri" className="flex gap-2 overflow-x-auto border-b pb-2">{([{id:'overview',title:'Genel'},{id:'subscription',title:'Abonelik ve işlemler'},{id:'finance',title:'Ödemeler ve faturalar'},{id:'support',title:'Destek'},{id:'logs',title:'Hatalar ve kayıtlar'},{id:'team',title:'Personel'}] as const).map(item=><button key={item.id} type="button" aria-current={tab===item.id?'page':undefined} onClick={()=>setTab(item.id)} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium ${tab===item.id?'bg-primary text-primary-foreground':'border bg-background hover:bg-muted'}`}>{item.title}</button>)}</nav>
  {tab==='overview'&&<>  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2"><section className="rounded-xl border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">Genel bilgiler</h2><DataRow name="Mağaza durumu" value={store.status}/><DataRow name="Ürün sayısı" value={store._count?.products??0}/><DataRow name="Sipariş sayısı" value={store._count?.orders??0}/><DataRow name="Müşteri sayısı" value={store._count?.customers??0}/><DataRow name="Mağaza ID" value={store.id}/><DataRow name="Mağaza adı" value={store.name}/><DataRow name="Alt alan adı" value={`${store.publicSlug||store.slug}.ticarti.com`}/><DataRow name="Özel alan adı" value={store.domain}/><DataRow name="Kuruluş tarihi" value={date(store.createdAt)}/><DataRow name="Deneme bitişi" value={date(store.trialEndsAt)}/><DataRow name="Para birimi" value={store.currency}/><DataRow name="Dil" value={store.locale}/><DataRow name="Saat dilimi" value={store.timezone}/></section>
  <section className="rounded-xl border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">Hesap sahibi ve şirket</h2>{owners.length!==1&&<div className="mb-3 rounded-lg border border-amber-300 p-3 text-sm text-amber-700">Bu mağazada {owners.length} sahip üyeliği bulundu. Tek sahip kuralı için veri kontrolü gerekli.</div>}{owners.map((m:AnyRecord)=><div key={m.id} className="mb-4 rounded-lg bg-muted/40 p-3"><DataRow name="Sahip" value={m.user?.name}/><DataRow name="E-posta" value={m.user?.email}/><DataRow name="Kullanıcı ID" value={m.userId}/></div>)}<DataRow name="Şirket" value={store.companyName}/><DataRow name="Vergi numarası" value={store.taxNumber}/><DataRow name="Vergi dairesi" value={store.taxOffice}/><DataRow name="Telefon" value={store.phone}/><DataRow name="İletişim e-postası" value={store.email}/><DataRow name="Adres" value={store.addressText}/><p className="mt-4 text-xs text-muted-foreground">Personel üyelikleri mağaza sahipliği oluşturmaz.</p></section></div>
</>}
  {tab==='subscription'&&<>  <section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Abonelik geçmişi</h2><p className="mb-4 mt-1 text-sm text-muted-foreground">Paket başlangıcı, dönem sonu ve iptal durumu. Yenileme mevcut mağaza üzerinden yapılır.</p><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="py-3">Paket</th><th>Durum</th><th>Başlangıç</th><th>Dönem sonu</th><th>İptal planı</th></tr></thead><tbody>{(store.subscriptions||[]).map((s:AnyRecord)=><tr key={s.id} className="border-b last:border-0"><td className="py-3">{s.plan?.name||s.plan?.title||s.planId}</td><td>{s.status}</td><td>{date(s.currentPeriodStart||s.startsAt)}</td><td>{date(s.currentPeriodEnd||s.trialEndsAt)}</td><td>{s.cancelAtPeriodEnd?'Dönem sonunda':'Hayır'}</td></tr>)}</tbody></table>{!store.subscriptions?.length&&<p className="py-5 text-sm text-muted-foreground">Abonelik kaydı yok.</p>}</div></section>
<StoreOperations id={id} store={store} onRefresh={load} section="subscription"/></>}
  {tab==='finance'&&<StoreOperations id={id} store={store} onRefresh={load} section="finance"/>}
  {tab==='support'&&<StoreOperations id={id} store={store} onRefresh={load} section="support"/>}
  {tab==='logs'&&<StoreOperations id={id} store={store} onRefresh={load} section="logs"/>}
  {tab==='team'&&  <section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Mağaza personeli</h2><div className="mt-3 divide-y">{(store.memberships||[]).map((m:AnyRecord)=><div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-medium">{m.user?.name||m.user?.email||m.userId}</p><p className="text-muted-foreground">{m.user?.email}</p></div><span className="rounded-md border px-2 py-1 text-xs">{m.role}</span></div>)}</div></section>
}
  </>}</div>;
}
