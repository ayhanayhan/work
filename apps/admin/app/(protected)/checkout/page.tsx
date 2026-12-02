'use client';

import {Suspense,useCallback,useEffect,useMemo,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {CreditCard,LoaderCircle,ShieldCheck} from 'lucide-react';
import {useAdminSession} from '@/app/components/AdminSession';
import {AdminAddressForm,type AdminAddressValue} from '@/app/(protected)/components/admin-address-form';
import {Container} from '@/components/common/container';
import {Card,CardContent,CardHeader,CardHeading} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

const API=process.env.NEXT_PUBLIC_API_URL||'/api/v1';
type Kind='plan'|'theme';
const money=(n:number,currency='TRY')=>new Intl.NumberFormat('tr-TR',{style:'currency',currency}).format(n);
function CheckoutContent(){
 const router=useRouter(),query=useSearchParams();
 const kind:Kind=query.get('type')==='theme'?'theme':'plan';
 const id=query.get('id')||'',period=query.get('period')==='YEARLY'?'YEARLY':'MONTHLY';
 const {session,refreshSession}=useAdminSession();
 const [item,setItem]=useState<any>(null),[loading,setLoading]=useState(true),[submitting,setSubmitting]=useState(false),[error,setError]=useState('');
 const [buyer,setBuyer]=useState({name:'',phone:'',identityNumber:''});
 const [address,setAddress]=useState<AdminAddressValue>({country:'TR',city:'',district:'',address1:'',postalCode:''});
 const [consent,setConsent]=useState(false);
 const request=useCallback(async(path:string,init:RequestInit={})=>{
   if(!session)throw new Error('Oturum açmanız gerekiyor.');
   const run=(token:string)=>fetch(API+path,{credentials:'include',cache:'no-store',...init,headers:{authorization:'Bearer '+token,'x-tenant-id':session.tenantId,'content-type':'application/json',...(init.headers||{})}});
   let r=await run(session.accessToken);
   if(r.status===401){const fresh=await refreshSession();if(!fresh)throw new Error('Oturum sona erdi.');r=await run(fresh.accessToken)}
   const data=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(Array.isArray(data?.message)?data.message.join(', '):data?.message||'İşlem başarısız.');
   return data;
 },[session,refreshSession]);
 useEffect(()=>{let alive=true;if(!session||!id)return;setLoading(true);setError('');
   const catalog=kind==='plan'?request('/admin/billing/plans'):request('/admin/themes?storeId='+encodeURIComponent(session.storeId));
   Promise.all([catalog,request('/admin/billing/account'),request('/admin/store-settings/'+encodeURIComponent(session.storeId))]).then(([catalog,account,settings])=>{
     if(!alive)return;
     const entries=kind==='plan'?(catalog?.plans||[]):Array.isArray(catalog)?catalog:[];
     const found=entries.find((x:any)=>x.id===id);if(!found)throw new Error('Satın alınacak ürün bulunamadı.');
     setItem(found);
     const tenant=account?.tenant||{};
     setBuyer({name:String(tenant.companyName||tenant.name||session.storeName||''),phone:String(settings?.phone||tenant.phone||''),identityNumber:String(tenant.taxNumber||'')});
     const a=settings?.addresses?.[0]||{};
     setAddress({country:String(a.country||'TR'),city:String(a.city||''),district:String(a.district||''),address1:String(a.address1||tenant.addressText||''),postalCode:String(a.postalCode||'')});
   }).catch((e:any)=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});
   return()=>{alive=false};
 },[session?.tenantId,session?.storeId,id,kind,request]);
 const price=useMemo(()=>Number(kind==='plan'?(period==='YEARLY'?(item?.yearlyPrice??item?.monthlyPrice):item?.monthlyPrice):((item?.price??item?.basePrice)??0)),[kind,period,item]);
 const submit=async()=>{if(!item||submitting)return;setError('');
   if(!consent)return setError('Ödeme koşullarını okuyup onaylayın.');
   if(!buyer.name.trim()||!buyer.phone.trim()||!/^\d{10,11}$/.test(buyer.identityNumber.replace(/\D/g,'')))return setError('Ad, telefon ve 10 haneli VKN / 11 haneli TCKN bilgilerini tamamlayın.');
   if(!address.country||!address.city||!address.address1)return setError('Fatura adresi, ülke ve şehir gerekli.');
   if(!(price>0))return setError('Bu ürün ücretsiz görünüyor; ücretsiz etkinleştirme kendi sayfasından yapılmalıdır.');
   setSubmitting(true);
   try{
     const path=kind==='plan'?'/admin/billing/iyzico/checkout':'/admin/billing/iyzico/theme-checkout';
     const body={...(kind==='plan'?{planId:id,billing:period}:{themeId:id}),buyer:{...buyer,phone:buyer.phone,identityNumber:buyer.identityNumber.replace(/\D/g,''),address:address.address1,city:address.city,country:address.country,zipCode:address.postalCode}};
     const result=await request(path,{method:'POST',body:JSON.stringify(body)});
     if(typeof result.paymentUrl!=='string'||!result.paymentUrl.startsWith('https://'))throw new Error('iyzico ödeme bağlantısı üretilemedi.');
     window.location.assign(result.paymentUrl);
   }catch(e:any){setError(e?.message||'Ödeme başlatılamadı.');setSubmitting(false)}
 };
 if(!id)return <Container><div className="rounded-xl border p-8">Ödenecek ürün seçilmedi. <Link className="underline" href="/account/billing/plans">Paketlere dön</Link></div></Container>;
 return <Container width="fixed"><div className="mx-auto max-w-6xl py-8"><div className="mb-6 flex items-center gap-3"><ShieldCheck className="size-8 text-primary"/><div><h1 className="text-2xl font-semibold">Ticarti güvenli ödeme</h1><p className="text-sm text-muted-foreground">Mağaza aboneliği ve market alışverişleri için iyzico ödeme altyapısı</p></div></div>
 {error&&<div role="alert" className="mb-5 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
 {loading?<div className="grid min-h-56 place-items-center"><LoaderCircle className="size-8 animate-spin"/></div>:<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
 <Card><CardHeader><CardHeading>Fatura ve iletişim bilgileri</CardHeading></CardHeader><CardContent className="grid gap-5">
 <div className="grid gap-4 md:grid-cols-2"><label className="grid gap-1.5"><Label>Ad Soyad / Firma Yetkilisi</Label><Input autoComplete="name" value={buyer.name} onChange={e=>setBuyer(v=>({...v,name:e.target.value}))}/></label><label className="grid gap-1.5"><Label>Telefon (uluslararası kod ile)</Label><Input type="tel" autoComplete="tel" placeholder="+90 5..." value={buyer.phone} onChange={e=>setBuyer(v=>({...v,phone:e.target.value}))}/></label><label className="grid gap-1.5 md:col-span-2"><Label>VKN / TCKN</Label><Input inputMode="numeric" value={buyer.identityNumber} onChange={e=>setBuyer(v=>({...v,identityNumber:e.target.value}))}/></label></div>
 <div><h2 className="mb-3 font-medium">Fatura adresi</h2><AdminAddressForm value={address} onChange={setAddress} showContact={false} showCompany={false}/></div>
 <div className="rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground">Kart bilgilerinizi Ticarti toplamaz veya saklamaz. Ödeme ekranı iyzico tarafından sağlanır. Kayıtlı kart ve otomatik yenileme, iyzico hizmet yetkisi doğrulanıp etkinleştirildikten sonra sunulacaktır.</div>
 </CardContent></Card>
 <Card className="self-start"><CardHeader><CardHeading>Sipariş özeti</CardHeading></CardHeader><CardContent className="grid gap-4"><div className="flex justify-between gap-3"><div><p className="font-medium">{item?.name||'Ürün'}</p><p className="text-xs text-muted-foreground">{kind==='plan'?(period==='YEARLY'?'Yıllık abonelik':'Aylık abonelik'):'Tema lisansı'}</p></div><p className="font-semibold">{money(price,item?.currency||'TRY')}</p></div><div className="flex justify-between border-t pt-4 font-semibold"><span>Toplam</span><span>{money(price,item?.currency||'TRY')}</span></div>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>Ödeme koşullarını, hizmetin kapsamını ve bu alışverişin fatura bilgilerini inceledim ve onaylıyorum.</span></label>
 <Button disabled={submitting||!item||!consent} onClick={()=>void submit()} className="w-full">{submitting?<LoaderCircle className="size-4 animate-spin"/>:<CreditCard className="size-4"/>}iyzico ile ödemeye geç</Button>
 <Button variant="outline" onClick={()=>router.back()} disabled={submitting}>Geri dön</Button>
 </CardContent></Card></div>}
 </div></Container>;
}

export default function CheckoutPage(){return <Suspense fallback={<Container><div className="p-8 text-sm">Ödeme ekranı hazırlanıyor...</div></Container>}><CheckoutContent/></Suspense>}
