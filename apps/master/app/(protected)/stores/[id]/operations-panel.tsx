'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {useMasterSession} from '@/app/components/MasterSession';

type Row=Record<string,any>;
const date=(value:any)=>value?new Date(value).toLocaleString('tr-TR'):'—';
const amount=(value:any,currency='TRY')=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:currency||'TRY'}).format(Number(value||0));
export function StoreOperations({id,store,onRefresh,section='subscription'}:{id:string;store:Row;onRefresh:()=>Promise<void>;section?:'subscription'|'finance'|'support'|'logs'}){
  const {request}=useMasterSession();
  const [info,setInfo]=useState<Row|null>(null);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);const [days,setDays]=useState(7);const [reason,setReason]=useState('');const [editMode,setEditMode]=useState<'days'|'date'>('days');const [endDate,setEndDate]=useState('');
  const [support,setSupport]=useState<boolean>((store.settings?.platform?.expirySupportEnabled)!==false);
  const load=useCallback(async()=>{try{setInfo(await request(`/superadmin/tenants/${encodeURIComponent(id)}/operations`));setError('')}catch(e:any){setError(e?.message||'Mağaza işlemleri yüklenemedi')}},[request,id]);
  useEffect(()=>{void load()},[load]);
  useEffect(()=>{setSupport(store.settings?.platform?.expirySupportEnabled!==false)},[store.settings]);
  const send=async(action:'EXTEND'|'SET_END_DATE'|'SUSPEND'|'RESTORE'|'SUPPORT_TOGGLE',enabled?:boolean)=>{
    if(reason.trim().length<8){setError('Lütfen en az 8 karakterlik işlem gerekçesi yazın.');return}
    const verb={EXTEND:`abonelik süresine ${days} gün eklemeyi`,SET_END_DATE:`abonelik bitişini ${endDate} olarak değiştirmeyi (bu işlem süreyi kısaltabilir veya erişimin sona ermesine yol açabilir)`,SUSPEND:'mağazayı askıya almayı',RESTORE:'mağazanın askısını kaldırmayı',SUPPORT_TOGGLE:'destek butonu ayarını değiştirmeyi'}[action];
    if(action==='SET_END_DATE'&&!/^\d{4}-\d{2}-\d{2}$/.test(endDate)){setError('Geçerli bir bitiş tarihi seçin.');return}
    if(!window.confirm(`${verb} onaylıyor musunuz?`))return;
    setBusy(true);setError('');setNotice('');
    try{
      await request(`/superadmin/tenants/${encodeURIComponent(id)}/operations`,{method:'POST',body:JSON.stringify({action,reason:reason.trim(),...(action==='EXTEND'?{days}:{}),...(action==='SET_END_DATE'?{endDate}:{}),...(action==='SUPPORT_TOGGLE'?{enabled}:{})})});
      setNotice('İşlem başarıyla kaydedildi ve denetim kaydına eklendi.');setReason('');
      await Promise.all([load(),onRefresh()]);
    }catch(e:any){setError(e?.message||'İşlem gerçekleştirilemedi')}finally{setBusy(false)}
  };
  const sub=info?.subscription;
  return <div className="space-y-5">
    {section==='subscription'&&<section className="rounded-xl border bg-card p-5 space-y-4">
      <div><h2 className="text-lg font-semibold">Mağaza yönetimi ve abonelik işlemleri</h2><p className="text-sm text-muted-foreground">Tüm değişiklikler gerekçesiyle birlikte denetim kaydına yazılır. Süre uzatma ödeme kaydı oluşturmaz.</p></div>
      {error&&<div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {notice&&<div role="status" className="rounded-lg border p-3 text-sm">{notice}</div>}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Mağaza durumu</div><div className="mt-1 font-semibold">{store.status}</div></div>
        <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Paket</div><div className="mt-1 font-semibold">{sub?.plan?.name||'—'}</div></div>
        <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Bitiş tarihi</div><div className="mt-1 font-semibold">{date(sub?.status==='TRIAL'?sub?.trialEndsAt||store.trialEndsAt:sub?.currentPeriodEnd||store.trialEndsAt)}</div></div>
      </div>
      <label className="grid gap-1 text-sm">İşlem gerekçesi (zorunlu)<textarea className="w-full rounded-lg border bg-background p-3" rows={2} maxLength={500} placeholder="Örn. müşteri talebi doğrultusunda 7 gün ek süre" value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <div className="flex flex-wrap gap-2"><button className={`rounded-lg border px-3 py-2 text-sm ${editMode==='days'?'bg-muted font-semibold':''}`} onClick={()=>setEditMode('days')}>Gün ekle</button><button className={`rounded-lg border px-3 py-2 text-sm ${editMode==='date'?'bg-muted font-semibold':''}`} onClick={()=>setEditMode('date')}>Tarih belirle / kısalt</button></div>
      <div className="flex flex-wrap items-end gap-3">
        {editMode==='days'?<><label className="grid gap-1 text-sm">Ek süre (gün)<input type="number" min={1} max={365} className="w-28 rounded-lg border bg-background px-3 py-2" value={days} onChange={e=>setDays(Number(e.target.value))}/></label>
        <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={busy||store.status==='SUSPENDED'||store.status==='CANCELLED'||days<1||days>365} onClick={()=>void send('EXTEND')}>Süre uzat</button></>:<><label className="grid gap-1 text-sm">Yeni bitiş tarihi<input type="date" className="rounded-lg border bg-background px-3 py-2" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label><button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={busy||!endDate||store.status==='CANCELLED'} onClick={()=>void send('SET_END_DATE')}>Bitiş tarihini kaydet</button></>}
        
        {store.status!=='SUSPENDED'?<button className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50" disabled={busy||store.status==='CANCELLED'} onClick={()=>void send('SUSPEND')}>Mağazayı askıya al</button>:<button className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50" disabled={busy} onClick={()=>void send('RESTORE')}>Askıdan çıkar</button>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div><div className="font-semibold text-sm">Abonelik bittiğinde desteğe yönlendir</div><p className="text-xs text-muted-foreground">Mağaza panelindeki abonelik kilit ekranında “Destek Talebi Oluştur” bağlantısını gösterir. Adres: /support</p></div>
        <button disabled={busy} className="rounded-lg border px-4 py-2 text-sm font-semibold" onClick={()=>void send('SUPPORT_TOGGLE',!support)}>{support?'Açık · Kapat':'Kapalı · Aç'}</button>
      </div>
    </section>}
    {section==='finance'&&<><section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Paket ödeme geçmişi</h2><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b"><th className="py-3">Tarih</th><th>Paket</th><th>Tutar</th><th>Durum</th><th>Sağlayıcı</th><th>Sağlayıcı işlem ID</th></tr></thead><tbody>{(info?.payments||[]).map((p:Row)=><tr key={p.id} className="border-b"><td className="py-3">{date(p.paidAt||p.createdAt)}</td><td>{p.plan?.name||'—'}</td><td>{amount(p.amount,p.currency)}</td><td>{p.status}</td><td>{p.provider}</td><td className="font-mono text-xs">{p.providerPaymentId||'—'}</td></tr>)}</tbody></table>{info&&!info.payments?.length&&<p className="py-4 text-sm text-muted-foreground">Ödeme kaydı bulunamadı.</p>}</div></section>
    <section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Faturalar</h2><div className="overflow-x-auto"><table className="w-full min-w-[550px] text-left text-sm"><thead><tr className="border-b"><th className="py-3">Fatura</th><th>Kesilme tarihi</th><th>Tutar</th><th>Durum</th></tr></thead><tbody>{(info?.invoices||[]).map((x:Row)=><tr key={x.id} className="border-b"><td className="py-3">{x.invoiceNumber}</td><td>{date(x.issuedAt)}</td><td>{amount(x.total,x.currency)}</td><td>{x.status}</td></tr>)}</tbody></table>{info&&!info.invoices?.length&&<p className="py-4 text-sm text-muted-foreground">Fatura bulunamadı.</p>}</div></section>
    </>}
    {section==='support'&&<section className="rounded-xl border bg-card p-5"><div className="flex justify-between gap-3"><h2 className="text-lg font-semibold">Destek talepleri</h2><Link href="/support" className="text-sm font-semibold text-primary hover:underline">Destek merkezine git</Link></div><div className="mt-3 divide-y">{(info?.tickets||[]).map((t:Row)=><div className="flex justify-between gap-3 py-3 text-sm" key={t.id}><span>{t.subject}</span><span className="text-muted-foreground">{t.status} · {date(t.updatedAt)}</span></div>)}{info&&!info.tickets?.length&&<p className="py-4 text-sm text-muted-foreground">Bu mağazanın destek talebi yok.</p>}</div></section>}
    {section==='logs'&&<section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Hatalar ve işlem kayıtları</h2><p className="mt-1 text-xs text-muted-foreground">ERP / kargo hataları ve son 100 denetim kaydı. Cloud Run uygulama logları bu listeye dahil değildir.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2"><div className="rounded-lg border p-3"><div className="font-semibold text-sm">ERP hataları ({info?.errors?.erp?.length||0})</div>{(info?.errors?.erp||[]).map((e:Row)=><p className="mt-2 break-words text-xs" key={e.id}>{date(e.createdAt)} · {e.provider||e.kind||'ERP'} · {e.error||e.status}</p>)}</div><div className="rounded-lg border p-3"><div className="font-semibold text-sm">Kargo bağlantı hataları ({info?.errors?.shipping?.length||0})</div>{(info?.errors?.shipping||[]).map((e:Row)=><p className="mt-2 text-xs" key={e.id}>{e.provider} · {e.lastError||e.status} · {date(e.updatedAt)}</p>)}</div></div>
      <div className="mt-3 rounded-lg border p-3"><div className="font-semibold text-sm">Webhook hataları ({info?.errors?.webhooks?.length||0})</div>{(info?.errors?.webhooks||[]).map((e:Row)=><p className="mt-2 break-words text-xs" key={e.id}>{date(e.createdAt)} · {e.event} · HTTP {e.statusCode??'—'} · {e.lastError||'—'}</p>)}</div>
      <div className="mt-4 max-h-80 overflow-auto divide-y rounded-lg border">{(info?.audit||[]).map((a:Row)=><div className="grid gap-1 px-3 py-2 text-xs md:grid-cols-[180px_1fr_120px]" key={a.id}><span>{date(a.createdAt)}</span><span className="font-medium">{a.action} · {a.resource}</span><span>HTTP {a.statusCode}</span>{a.metadata?.reason&&<span className="md:col-span-3 text-muted-foreground">Gerekçe: {String(a.metadata.reason)}</span>}</div>)}{info&&!info.audit?.length&&<p className="p-4 text-sm text-muted-foreground">Denetim kaydı bulunamadı.</p>}</div>
    </section>}
  </div>;
}
