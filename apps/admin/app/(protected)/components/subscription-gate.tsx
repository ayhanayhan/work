'use client';

import {createContext, useContext, useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {AlertTriangle, LockKeyhole} from 'lucide-react';
import {useAdminSession} from '@/app/components/AdminSession';

const API=process.env.NEXT_PUBLIC_API_URL||'/api/v1';
const PLANS='/account/billing/plans';
type Decision={restricted:boolean;reason:string;kind:'trial'|'paid';warning:boolean;daysRemaining:number|null;graceActive:boolean};
type StoredDecision={tenantId:string;decision:Decision};
// Kept at module scope so a client-side navigation never resets a verified state.
const verified=new Map<string,Decision>();
type GateContext={decision:Decision|null;loading:boolean;failed:boolean;noticeVisible:boolean;dismissNotice:()=>void;retry:()=>void};
const Context=createContext<GateContext|null>(null);
function useSubscriptionState(){const state=useContext(Context);if(!state)throw Error('SubscriptionGate is missing');return state;}
export function useSubscriptionNotice(){return useSubscriptionState().noticeVisible;}

export function SubscriptionGate({children}:{children:React.ReactNode}){
  const {session,refreshSession}=useAdminSession();
  const tenantId=session?.tenantId||'';
  const [stored,setStored]=useState<StoredDecision|null>(null);
  const [failedTenant,setFailedTenant]=useState('');
  const [dismissedTenant,setDismissedTenant]=useState('');
  const [retryCount,setRetryCount]=useState(0);
  const cached=tenantId?verified.get(tenantId)||null:null;
  const decision=stored?.tenantId===tenantId?stored.decision:cached;
  const failed=failedTenant===tenantId;
  useEffect(()=>{
    if(!session)return;
    let active=true;
    let running=false;
    const read=async()=>{
      if(running)return;
      running=true;
      try{
        const request=(token:string)=>fetch(`${API}/admin/billing/account`,{
          cache:'no-store',credentials:'include',headers:{authorization:`Bearer ${token}`,'x-tenant-id':session.tenantId}
        });
        let response=await request(session.accessToken);
        if(response.status===401){
          const refreshed=await refreshSession();
          if(!refreshed)throw Error('SESSION_EXPIRED');
          response=await request(refreshed.accessToken);
        }
        if(!response.ok)throw Error('BILLING_UNAVAILABLE');
        const data=await response.json();
        if(!data?.restriction||typeof data.restriction.restricted!=='boolean')throw Error('RESTRICTION_MISSING');
        if(active){
          verified.set(session.tenantId,data.restriction);
          setStored({tenantId:session.tenantId,decision:data.restriction});
          setFailedTenant('');
        }
      }catch{
        // Keep last verified decision instead of momentarily displaying a lock screen.
        if(active)setFailedTenant(session.tenantId);
      }finally{running=false;}
    };
    void read();
    const interval=setInterval(()=>void read(),60000);
    return()=>{active=false;clearInterval(interval);};
  },[session?.tenantId,session?.accessToken,refreshSession,retryCount]);
  const noticeVisible=Boolean(decision?.warning&&!decision.restricted&&dismissedTenant!==tenantId);
  const value=useMemo(()=>({
    decision,loading:!decision&&!failed,failed,noticeVisible,
    dismissNotice:()=>setDismissedTenant(tenantId),
    retry:()=>{setFailedTenant('');setRetryCount(x=>x+1);},
  }),[decision,failed,noticeVisible,tenantId]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function SubscriptionAnnouncement(){
  const {decision,noticeVisible,dismissNotice}=useSubscriptionState();
  if(!noticeVisible||!decision)return null;
  const copy=decision.graceActive?'Ek kullanım süreniz devam ediyor.':`${decision.kind==='trial'?'Deneme':'Lisans'} sürenizin bitmesine ${decision.daysRemaining??0} gün kaldı.`;
  return <div role="status" className="fixed inset-x-0 bottom-0 z-[60] flex min-h-12 w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-[#dfe86b] bg-[#F0F97b] px-10 py-2 text-center text-xs font-medium text-[#10271d] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:text-sm">
    <span className="flex min-w-0 items-center gap-2"><AlertTriangle className="hidden size-4 shrink-0 sm:block"/><span className="truncate">{copy}</span></span>
    <Link className="shrink-0 rounded-lg bg-[#10271d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#204c34]" href={PLANS}>Paketi Yenile</Link>
    <button type="button" onClick={dismissNotice} aria-label="Duyuruyu kapat" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#10271d] hover:bg-black/10">×</button>
  </div>;
}

export function SubscriptionGuardedContent({children}:{children:React.ReactNode}){
  const pathname=usePathname();
  const {decision,loading,failed,retry}=useSubscriptionState();
  const recovery=pathname.startsWith('/account/billing')||pathname.startsWith('/account/profile')||pathname.startsWith('/support')||pathname==='/setup';
  if(recovery)return <>{children}</>;
  // Unknown status is NEVER displayed as an expired license. Never render protected content before verification.
  if(!decision){return <div className="min-h-[55vh] px-6 py-6" aria-live="polite">
    {failed?<div className="mx-auto mt-16 max-w-md rounded-xl border bg-background p-7 text-center">
      <h2 className="text-lg font-semibold">Abonelik durumu doğrulanamadı</h2>
      <p className="mt-2 text-sm text-muted-foreground">Bağlantıyı kontrol edip yeniden deneyin.</p>
      <button onClick={retry} className="mt-5 rounded-lg bg-primary px-5 py-2 text-primary-foreground">Yeniden Dene</button>
    </div>:<div role="status" className="animate-pulse space-y-5" aria-label="Abonelik durumu kontrol ediliyor">
      <div className="h-8 w-48 rounded bg-muted"/>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[0,1,2].map(i=><div key={i} className="h-24 rounded-xl bg-muted"/>)}</div>
      <div className="h-64 rounded-xl bg-muted"/>
    </div>}
  </div>}
  if(!decision.restricted)return <>{children}</>;
  return <div className="relative min-h-[75vh] overflow-hidden bg-background">
    <div aria-hidden="true" className="pointer-events-none select-none blur-[8px] opacity-35 p-6">
      <div className="mb-6 h-10 w-40 rounded bg-muted"/><div className="grid grid-cols-3 gap-4">{[0,1,2].map(i=><div key={i} className="h-28 rounded-xl bg-muted"/>)}</div>
      <div className="mt-6 h-80 rounded-xl bg-muted"/>
    </div>
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/65 p-4" role="dialog" aria-modal="true" aria-label="Abonelik erişimi">
      <div className="w-full max-w-md rounded-xl border bg-background p-7 text-center shadow-2xl">
        <LockKeyhole className="mx-auto mb-4 size-9 text-primary"/>
        <h2 className="text-xl font-semibold">Abonelik süreniz sona erdi</h2>
        <p className="mt-3 text-sm text-muted-foreground">Mağazanızın lisansını yenilemek veya paket seçmek için devam edin.</p>
        <Link href={PLANS} className="mt-6 inline-flex w-full justify-center rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground">Paketleri Görüntüle</Link>
        <Link href="/support" className="mt-3 inline-flex w-full justify-center rounded-lg border px-4 py-3 font-semibold">Destek Talebi Oluştur</Link>
      </div>
    </div>
  </div>;
}
