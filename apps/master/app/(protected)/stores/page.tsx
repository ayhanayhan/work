'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMasterSession } from '@/app/components/MasterSession';

type Store = { id:string; name:string; slug:string; publicSlug?:string; domain?:string|null; status:string; createdAt:string; trialEndsAt?:string|null; subscriptions?:Array<{status:string;currentPeriodEnd?:string|null;trialEndsAt?:string|null;plan?:{name?:string;title?:string}}>; _count?:{products:number;orders:number;customers:number;memberships:number} };
const formatDate=(v?:string|null)=>v?new Date(v).toLocaleDateString('tr-TR'):'—';
const statusLabel=(s:string)=>({ACTIVE:'Aktif',TRIAL:'Deneme',SUSPENDED:'Askıda',CANCELLED:'İptal'} as Record<string,string>)[s]||s;
export default function StoresPage(){
  const {request}=useMasterSession();
  const [stores,setStores]=useState<Store[]>([]);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('ALL');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const load=useCallback(async()=>{setLoading(true);setError('');try {const data=await request('/superadmin/tenants');if(!Array.isArray(data))throw new Error('Mağaza listesi alınamadı');setStores(data)}catch(e:any){setError(e?.message||'Mağazalar yüklenemedi')}finally{setLoading(false)}},[request]);
  useEffect(()=>{void load()},[load]);
  const filtered=useMemo(()=>stores.filter(x=>(filter==='ALL'||x.status===filter)&&[x.name,x.slug,x.publicSlug,x.domain].some(v=>(v||'').toLocaleLowerCase('tr').includes(search.toLocaleLowerCase('tr')))),[stores,search,filter]);
  const active=stores.filter(x=>x.status==='ACTIVE').length;
  const trial=stores.filter(x=>x.status==='TRIAL').length;
  return <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 md:px-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Mağazalar</h1><p className="mt-1 text-sm text-muted-foreground">Ticarti mağazaları ve abonelik durumları · 1 hesap, 1 mağaza</p></div><button onClick={()=>void load()} className="rounded-lg border bg-background px-4 py-2 text-sm font-medium hover:bg-muted" disabled={loading}>{loading?'Yükleniyor…':'Yenile'}</button></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{[{label:'Toplam mağaza',count:stores.length},{label:'Aktif',count:active},{label:'Deneme',count:trial}].map(x=><div key={x.label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{x.label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{x.count.toLocaleString('tr-TR')}</p></div>)}</div>
    <div className="rounded-xl border bg-card"><div className="flex flex-wrap gap-3 border-b p-4"><input aria-label="Mağaza ara" placeholder="Mağaza, alt alan adı veya domain ara" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-[240px] flex-1 rounded-lg border bg-background px-3 py-2 text-sm"/><select aria-label="Duruma göre filtrele" value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-lg border bg-background px-3 py-2 text-sm"><option value="ALL">Tüm durumlar</option><option value="ACTIVE">Aktif</option><option value="TRIAL">Deneme</option><option value="SUSPENDED">Askıda</option><option value="CANCELLED">İptal</option></select></div>
    {error&&<div role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-3">Mağaza</th><th className="px-5 py-3">Paket</th><th className="px-5 py-3">Durum</th><th className="px-5 py-3">Açılış</th><th className="px-5 py-3">Abonelik bitişi</th><th className="px-5 py-3">Ürün / Sipariş</th><th className="px-5 py-3"></th></tr></thead><tbody>{filtered.map(x=>{const sub=x.subscriptions?.[0];return <tr key={x.id} className="border-t hover:bg-muted/30"><td className="px-5 py-4"><Link className="font-semibold hover:underline" href={'/stores/'+encodeURIComponent(x.id)}>{x.name}</Link><p className="mt-1 text-xs text-muted-foreground">{x.domain||`${x.publicSlug||x.slug}.ticarti.com`}</p></td><td className="px-5 py-4">{sub?.plan?.name||sub?.plan?.title||'—'}</td><td className="px-5 py-4"><span className="rounded-md border px-2 py-1 text-xs">{statusLabel(x.status)}</span></td><td className="px-5 py-4">{formatDate(x.createdAt)}</td><td className="px-5 py-4">{formatDate(sub?.currentPeriodEnd||sub?.trialEndsAt||x.trialEndsAt)}</td><td className="px-5 py-4 tabular-nums">{x._count?.products??0} / {x._count?.orders??0}</td><td className="px-5 py-4"><Link className="font-medium text-primary hover:underline" href={'/stores/'+encodeURIComponent(x.id)}>Detay</Link></td></tr>})}</tbody></table></div>
    {!loading&&!error&&filtered.length===0&&<p className="p-8 text-center text-sm text-muted-foreground">{stores.length?'Filtreye uygun mağaza yok.':'Henüz mağaza kaydı yok.'}</p>}
    {loading&&<p className="p-8 text-center text-sm text-muted-foreground">Mağazalar yükleniyor…</p>}
    </div></div>;
}
