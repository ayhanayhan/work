'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ShieldCheck,CreditCard,RefreshCw,AlertTriangle} from 'lucide-react';
import {useMasterSession} from '@/app/components/MasterSession';
import {Container} from '@/components/common/container';
import {Card,CardContent,CardHeader,CardHeading} from '@/components/ui/card';
import {Button} from '@/components/ui/button';

type Config={provider:string;environment:'SANDBOX'|'PRODUCTION';apiKeyConfigured:boolean;secretKeyConfigured:boolean;configured:boolean;callbackBaseConfigured:boolean;callbackBase:string|null;callbackPath:string;cardVaultEnabled:boolean;recurringEnabled:boolean;contracts:Array<{key:string;label:string;contentKey:string;placements:string[]}>};
export default function IyzicoSettingsPage(){
 const {request,restoring}=useMasterSession();
 const [data,setData]=useState<Config|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const reload=async()=>{setError('');setLoading(true);try{setData(await request('/superadmin/billing/iyzico/config'))}catch(e:any){setError(e.message||'iyzico ayarları alınamadı')}finally{setLoading(false)}};
 useEffect(()=>{if(!restoring)void reload()},[restoring]);
 const state=(ok:boolean)=>ok?'Tanımlı':'Eksik';
 return <Container width="fixed"><div className="mx-auto max-w-5xl space-y-6 py-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="flex items-center gap-3 text-2xl font-semibold"><CreditCard className="size-7"/> iyzico — Platform ödemeleri</h1><p className="mt-2 text-sm text-muted-foreground">Ticarti abonelikleri, temalar, eklentiler ve kredi ürünleri için merkezi ödeme sağlayıcısı</p></div><Button variant="outline" disabled={loading} onClick={()=>void reload()}><RefreshCw className="size-4"/>Yenile</Button></div>
 {error&&<div role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">{error}</div>}
 {loading?<div className="rounded-xl border p-8">Yapılandırma kontrol ediliyor...</div>:data&&<><div className="grid gap-4 md:grid-cols-3"><Card><CardHeader><CardHeading>API bağlantısı</CardHeading></CardHeader><CardContent><strong>{state(data.configured)}</strong><p className="mt-2 text-xs text-muted-foreground">API Key: {state(data.apiKeyConfigured)} · Secret Key: {state(data.secretKeyConfigured)}</p></CardContent></Card><Card><CardHeader><CardHeading>Ortam</CardHeading></CardHeader><CardContent><strong>{data.environment==='SANDBOX'?'Sandbox / Test':'Canlı / Production'}</strong><p className="mt-2 text-xs text-muted-foreground">Ödeme isteği yalnızca sunucudan iletilir.</p></CardContent></Card><Card><CardHeader><CardHeading>Callback adresi</CardHeading></CardHeader><CardContent><strong>{state(data.callbackBaseConfigured)}</strong><p className="mt-2 break-all text-xs text-muted-foreground">{data.callbackBase?data.callbackBase+data.callbackPath:'PUBLIC_API_URL tanımlanmamış'}</p></CardContent></Card></div>
 <Card><CardHeader><CardHeading><ShieldCheck className="mr-2 inline size-5"/> Entegrasyon güvenliği</CardHeading></CardHeader><CardContent className="space-y-3 text-sm"><p>API Key ve Secret Key değerleri güvenlik nedeniyle bu ekranda gösterilmez. Yetkili operasyon ekibi bunları Google Cloud Secret Manager / Cloud Run üzerinden günceller.</p><p>Kart saklama: <strong>{data.cardVaultEnabled?'Etkin':'Henüz etkinleştirilmedi'}</strong></p><p>Otomatik yenileme: <strong>{data.recurringEnabled?'Etkin':'Henüz etkinleştirilmedi'}</strong></p><div className="rounded-lg border border-amber-300 p-3"><AlertTriangle className="mr-2 inline size-4"/> Kayıtlı kart ve yinelenen tahsilat için iyzico Subscription / Card Storage servislerinin ayrıca etkinleştirilmesi ve webhook mutabakatı gerekir.</div></CardContent></Card>
 <Card><CardHeader><CardHeading>Ödeme sözleşmeleri</CardHeading></CardHeader><CardContent className="space-y-3">{data.contracts.length?data.contracts.map(x=><div className="rounded-lg border p-3" key={x.key}><p className="font-medium">{x.label}</p><p className="text-xs text-muted-foreground">İçerik: {x.contentKey} · Gösterim: {x.placements.join(', ')}</p></div>):<p className="text-sm text-destructive">Checkout için aktif bir sözleşme eşleştirmesi bulunmuyor. Üretim tahsilatına açılmadan önce ödeme sözleşmelerini eşleştirin.</p>}<Button variant="outline" asChild><Link href="/settings/contracts">Sözleşme eşleştirmelerini düzenle</Link></Button></CardContent></Card></>}
 </div></Container>;
}
