'use client';
import {useCallback,useEffect,useState} from 'react';
import {useMasterSession} from '@/app/components/MasterSession';
type Row=Record<string,any>;
type Feature={code:string;title:string;categoryId:string;valueType:string;baseEnabled:boolean;baseValue:string;overrideEnabled:boolean|null;overrideValue:string|null;effectiveEnabled:boolean;effectiveValue:string};
export function StorePlanSettings({id}:{id:string}){
  const {request}=useMasterSession();const [data,setData]=useState<Row|null>(null);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [reason,setReason]=useState('');
  const [limits,setLimits]=useState<Record<string,string>>({});const [features,setFeatures]=useState<Record<string,string>>({});const [filter,setFilter]=useState('');
  const load=useCallback(async()=>{try{const r=await request(`/superadmin/tenants/${encodeURIComponent(id)}/plan-overrides`);setData(r);setLimits({});setFeatures({});setError('')}catch(e:any){setError(e?.message||'Paket bilgileri alınamadı')}},[id,request]);
  useEffect(()=>{void load()},[load]);
  const save=async()=>{
    const patchLimits:Row={};const patchFeatures:Row={};
    for(const [k,v] of Object.entries(limits)){
      if(v==='inherit')patchLimits[k]=null;
      else {if(!/^\d+$/.test(v)){setError('Limit negatif olmayan tam sayı olmalı');return;}patchLimits[k]=Number(v);}
    }
    for(const [k,v] of Object.entries(features)){
      if(v==='inherit')patchFeatures[k]=null;
      else patchFeatures[k]={enabled:v==='on'};
    }
    if(!Object.keys(patchLimits).length&&!Object.keys(patchFeatures).length){setError('Kaydedilecek değişiklik yok');return;}
    if(reason.trim().length<8){setError('En az 8 karakterlik işlem gerekçesi yazın');return;}
    if(!window.confirm('Bu mağazanın paket haklarını ve limitlerini değiştirmeyi onaylıyor musunuz?'))return;
    setBusy(true);setError('');setNotice('');try{
      await request(`/superadmin/tenants/${encodeURIComponent(id)}/plan-overrides`,{method:'PATCH',body:JSON.stringify({reason:reason.trim(),limits:patchLimits,features:patchFeatures})});
      setNotice('Mağazaya özel paket istisnaları kaydedildi.');setReason('');await load();
    }catch(e:any){setError(e?.message||'Kaydetme başarısız')}finally{setBusy(false)}
  };
  const names:Record<string,string>={maxStaff:'Personel sayısı',maxProducts:'Ürün sayısı',maxOrdersPerMonth:'Aylık sipariş sayısı'};
  const shown:Feature[]=(data?.features||[]).filter((x:Feature)=>`${x.title} ${x.code}`.toLocaleLowerCase('tr').includes(filter.toLocaleLowerCase('tr')));
  return <div className="space-y-5">
    <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="text-lg font-semibold">Mağazaya özel paket yetkileri</h2><p className="text-sm text-muted-foreground">Ana paketi değiştirmeden yalnızca bu mağazanın haklarını düzenleyin. Varsayılan seçeneği paketten devralır. İşlemler kayıt altına alınır.</p>
      <div className="rounded-lg bg-muted/40 p-4 text-sm">Mevcut paket: <strong>{data?.plan?.name||'Paket bulunamadı'}</strong> <span className="ml-2 text-muted-foreground">{data?.plan?.code||''}</span></div>
      {error&&<p role="alert" className="rounded-lg border border-red-300 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="rounded-lg border p-3 text-sm">{notice}</p>}
      {!data?.plan&&<p className="text-sm text-amber-700">Önce mağazaya bir paket atanmalıdır.</p>}
    </section>
    {data?.plan&&<><section className="rounded-xl border bg-card p-5 space-y-3"><h3 className="font-semibold">Kullanım limitleri</h3><div className="grid gap-3 md:grid-cols-3">{Object.entries(names).map(([k,title])=>{const v=data?.limits?.[k];return <label key={k} className="grid gap-1 text-sm"><span className="font-medium">{title}</span><span className="text-xs text-muted-foreground">Paket: {v?.base??'Sınırsız'} · Etkin: {v?.effective??'Sınırsız'}</span><input className="rounded-lg border bg-background px-3 py-2" type="number" min={k==='maxStaff'?1:0} max={1000000} value={limits[k]!==undefined?(limits[k]==='inherit'?'':limits[k]):(v?.override??'')} onChange={e=>setLimits(old=>({...old,[k]:e.target.value===''?'inherit':e.target.value}))} placeholder="Paket değerini kullan"/><button type="button" className="text-left text-xs text-primary underline" onClick={()=>setLimits(old=>({...old,[k]:'inherit'}))}>Paket limitine dön</button></label>})}</div><p className="text-xs text-muted-foreground">Aylık sipariş için 0 girilirse yeni siparişler engellenir; limitsiz paket hakkını korumak için varsayılana dönün.</p></section>
    <section className="rounded-xl border bg-card p-5 space-y-3"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">Paket özellikleri</h3><p className="text-xs text-muted-foreground">Açık / Kapalı / Paketten devral</p></div><input aria-label="Özellik ara" className="rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Özellik ara" value={filter} onChange={e=>setFilter(e.target.value)}/></div><div className="max-h-[650px] overflow-y-auto divide-y">{shown.map(f=><div className="flex flex-wrap items-center justify-between gap-3 py-3" key={f.code}><div><div className="text-sm font-medium">{f.title}</div><div className="text-xs text-muted-foreground">{f.code} · Paket: {f.baseEnabled?'Açık':'Kapalı'} · Etkin: {f.effectiveEnabled?'Açık':'Kapalı'}</div></div><select aria-label={`${f.title} yetkisi`} className="rounded-lg border bg-background px-3 py-2 text-sm" value={features[f.code]??(f.overrideEnabled===null?'inherit':f.overrideEnabled?'on':'off')} onChange={e=>setFeatures(old=>({...old,[f.code]:e.target.value}))}><option value="inherit">Paketten devral</option><option value="on">Açık</option><option value="off">Kapalı</option></select></div>)}{!shown.length&&<p className="py-4 text-sm text-muted-foreground">Eşleşen özellik yok.</p>}</div><p className="text-xs text-amber-700">Özellik istisnaları burada kaydedilir. İlgili modülde sunucu tarafı yetki kontrolü olmayan özellikler için ayrıca entegrasyon gerekir.</p></section>
    <section className="rounded-xl border bg-card p-5 space-y-3"><label className="grid gap-1 text-sm font-medium">Değişiklik gerekçesi<textarea className="rounded-lg border bg-background p-3" maxLength={500} rows={2} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Örnek: kurumsal müşteriye özel kampanya kapsamında 10000 ürün limiti"/></label><button type="button" disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50" onClick={()=>void save()}>{busy?'Kaydediliyor…':'Paket istisnalarını kaydet'}</button></section></>}
  </div>;
}
