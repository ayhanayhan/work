'use client';

import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {ScreenLoader} from '@/components/common/screen-loader';
import {useAdminSession} from '@/app/components/AdminSession';

const API=process.env.NEXT_PUBLIC_API_URL||'/api/v1';

export function OnboardingGate({children}:{children:React.ReactNode}){
 const{session}=useAdminSession();const pathname=usePathname();const router=useRouter();const[ready,setReady]=useState(pathname==='/setup');const[error,setError]=useState('');const[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;if(!session){return}if(pathname==='/setup'){setReady(true);return}setReady(false);setError('');fetch(`${API}/admin/onboarding?storeId=${encodeURIComponent(session.storeId)}`,{credentials:'include',headers:{authorization:`Bearer ${session.accessToken}`,'x-tenant-id':session.tenantId}}).then(async r=>{const j=await r.json().catch(()=>({}));if(!active)return;if(!r.ok)throw new Error('Kurulum durumu kontrol edilemedi.');if(r.ok&&j?.required&&!j?.completed){if(pathname==='/checkout'&&j?.choice==='PAYMENT_PENDING'){setReady(true);return;}router.replace('/setup');return}setReady(true)}).catch(()=>{if(active)setError('Kurulum durumu alınamadı. Güvenliğiniz için panel açılmadı; tekrar deneyin.')});return()=>{active=false}},[session,pathname,router,retry]);
 return ready?<>{children}</>:error?<div className="mx-auto grid min-h-[60vh] max-w-lg place-content-center gap-4 p-6 text-center"><p role="alert" className="text-sm">{error}</p><button type="button" className="rounded-lg border px-4 py-2" onClick={()=>setRetry(v=>v+1)}>Tekrar dene</button></div>:<ScreenLoader/>;
}
