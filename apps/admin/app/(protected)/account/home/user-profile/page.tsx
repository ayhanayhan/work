'use client';
import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Container } from '@/components/common/container';
import { useAdminSession } from '@/app/components/AdminSession';
const API=process.env.NEXT_PUBLIC_API_URL||'/api/v1';
export default function ProfilePage(){
 const { session }=useAdminSession();
 const [user,setUser]=useState<{name:string;email:string}|null>(null);
 const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 useEffect(()=>{let active=true; setUser(null);setError(''); if(!session)return;
 fetch(API+'/merchant-auth/session',{credentials:'include',headers:{'x-auth-client':'merchant-admin'},cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Hesap bilgileri alınamadı.'); const j=await r.json();if(!j.user?.email)throw Error('Hesap bilgileri alınamadı.');if(active){setUser(j.user);setName(j.user.name||'')}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false};
 },[session?.tenantId,session?.accessToken]);
 async function save(e:React.FormEvent){e.preventDefault();if(!user||busy)return;setBusy(true);setError('');setNotice('');try{const r=await fetch(API+'/merchant-auth/profile',{method:'PATCH',credentials:'include',headers:{'content-type':'application/json','x-auth-client':'merchant-admin'},body:JSON.stringify({name:name.trim()})});if(!r.ok)throw Error('Profil kaydedilemedi.');const j=await r.json();setUser(j.user);setName(j.user.name||'');setNotice('Profil güncellendi.')}catch(e){setError(e instanceof Error?e.message:'Profil kaydedilemedi.')}finally{setBusy(false)}}
 return <Container><div className="mx-auto max-w-2xl grid gap-5"><h1 className="text-xl font-semibold">Profilim</h1><Card><CardHeader><CardTitle>Hesap bilgileri</CardTitle></CardHeader><CardContent><form onSubmit={save} className="grid gap-4">{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}{!user&&!error&&<p>Yükleniyor…</p>}{user&&<><Label htmlFor="profile-name">Ad soyad</Label><Input id="profile-name" value={name} onChange={e=>setName(e.target.value)} required maxLength={120}/><Label htmlFor="profile-email">E-posta</Label><Input id="profile-email" value={user.email} readOnly/><Label>Mağaza</Label><p>{session?.storeName}</p><Label>Yetki</Label><p>{session?.role}</p><div className="flex justify-end"><Button type="submit" disabled={busy||!name.trim()||name.trim()===(user.name||'')}>Kaydet</Button></div></>}</form></CardContent></Card><Card><CardHeader><CardTitle>Güvenlik</CardTitle></CardHeader><CardContent><a className="text-primary underline" href="https://login.ticarti.com/forgot-password">Parola sıfırlama</a></CardContent></Card></div></Container>
}
