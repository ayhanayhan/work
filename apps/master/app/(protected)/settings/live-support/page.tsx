'use client';
import {useEffect,useState} from 'react';
import {useMasterSession} from '@/app/components/MasterSession';
import {Container} from '@/components/common/container';
import {Button} from '@/components/ui/button';
import {Card,CardContent,CardHeader,CardHeading} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {type LiveSettings} from '../../live-support/config';
type PlatformLocale={locale:string;label:string;isDefault:boolean};

const days=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
const AI_PROVIDERS = [
  { id: 'openai', label: 'OpenAI (ChatGPT)', baseUrl: 'https://api.openai.com/v1' },
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com' },
  { id: 'anthropic', label: 'Anthropic (Claude)', baseUrl: 'https://api.anthropic.com/v1' },
  { id: 'google', label: 'Google (Gemini)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'xai', label: 'xAI (Grok)', baseUrl: 'https://api.x.ai/v1' },
  { id: 'mistral', label: 'Mistral AI', baseUrl: 'https://api.mistral.ai/v1' },
];

export default function Page(){
 const {request,restoring}=useMasterSession();
 const [data,setData]=useState<LiveSettings|null>(null),[agents,setAgents]=useState<any[]>([]),[models,setModels]=useState<any[]>([]),[phone,setPhone]=useState(''),[locales,setLocales]=useState<PlatformLocale[]>([]),[lang,setLang]=useState<string>(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(restoring)return;let active=true;Promise.all([request('/superadmin/live-support/settings'),request('/superadmin/platform-locales')]).then(([x,available])=>{if(active){if(!Array.isArray(available)||!available.length)throw new Error('Aktif platform dili bulunamadı.');setLocales(available);setLang(current=>available.some(l=>l.locale===current)?current:(available.find(l=>l.isDefault)||available[0]).locale);setData(x.settings);setAgents(x.agents||[]);setModels(x.models||[]);setPhone(x.phone||'')}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[request,restoring]);
 const patch=(x:Partial<LiveSettings>)=>setData(d=>d?{...d,...x}:d);
 async function save(){if(!data)return;setBusy(true);setError('');setNotice('');try{const x=await request('/superadmin/live-support/settings',{method:'PATCH',body:JSON.stringify(data)});setData(x.settings);setNotice('Ayarlar kaydedildi.')}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 if(!data)return <Container><h1 className="text-xl font-semibold">Canlı Destek Ayarları</h1><p className="mt-4 text-sm">{error||'Yükleniyor...'}</p></Container>;
 return <Container className="grid gap-5 pb-10"><div className="flex justify-between items-center"><h1 className="text-xl font-semibold">Canlı Destek Ayarları</h1><Button disabled={busy} onClick={()=>void save()}>Kaydet</Button></div>{error&&<p className="text-destructive">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <Card><CardHeader><CardHeading>Çalışma saatleri</CardHeading></CardHeader><CardContent className="grid gap-4"><label><input type="checkbox" checked={data.enabled} onChange={e=>patch({enabled:e.target.checked})}/> Canlı destek aktif</label><label>Saat dilimi<Input value={data.timezone} onChange={e=>patch({timezone:e.target.value})}/></label>{data.hours.map((h,i)=><div key={h.day} className="flex gap-3 items-center"><label className="w-32"><input type="checkbox" checked={h.enabled} onChange={e=>patch({hours:data.hours.map((r,j)=>j===i?{...r,enabled:e.target.checked}:r)})}/> {days[h.day]}</label>{(['start','end'] as const).map(k=><Input key={k} type="time" value={h[k]} onChange={e=>patch({hours:data.hours.map((r,j)=>j===i?{...r,[k]:e.target.value}:r)})}/>)}</div>)}</CardContent></Card>
 <Card><CardHeader><CardHeading>Destek ekibi ve kanallar</CardHeading></CardHeader><CardContent className="grid gap-3">{agents.map(a=><label key={a.id}><input type="checkbox" checked={data.agentIds.includes(a.id)} onChange={e=>patch({agentIds:e.target.checked?[...data.agentIds,a.id]:data.agentIds.filter(id=>id!==a.id)})}/> {a.name||a.email}</label>)}<label>Eş zamanlı görüşme sınırı<Input type="number" min={1} max={50} value={data.maxConcurrent} onChange={e=>patch({maxConcurrent:Number(e.target.value)})}/></label><label><input type="checkbox" checked={data.offlineEnabled} onChange={e=>patch({offlineEnabled:e.target.checked})}/> Destek mesajı bırakma</label><p>Destek telefonu — {phone||'Numara tanımlanmamış'}</p><a href="/settings/general" className="text-primary">Telefon numarasını Genel Ayarlar'da düzenle</a></CardContent></Card>
 <Card><CardHeader><CardHeading>Müşteri yanıt süresi</CardHeading></CardHeader><CardContent className="grid gap-2">
   <label className="grid gap-2">Yanıt bekleme süresi (dakika)
     <Input type="number" min={1} max={120} value={data.customerWaitMinutes ?? 5}
       onChange={event=>patch({customerWaitMinutes:Number(event.target.value)})}/>
   </label>
   <p className="text-sm text-muted-foreground">Bekleme süresinden sonra 60 saniyelik geri sayım başlar. Müşteri devam etmezse görüşme kapanır.</p>
 </CardContent></Card>
 <Card><CardHeader><CardHeading>Çok dilli mesajlar</CardHeading></CardHeader><CardContent className="grid gap-3"><select className="border rounded p-2 bg-background" value={lang} onChange={e=>setLang(e.target.value)}>{locales.map(l=><option key={l.locale} value={l.locale}>{l.label}</option>)}</select><label>Karşılama mesajı<Textarea value={data.welcome[lang]||''} onChange={e=>patch({welcome:{...data.welcome,[lang]:e.target.value}})}/></label><label>Mesai dışı mesajı<Textarea value={data.offline[lang]||''} onChange={e=>patch({offline:{...data.offline,[lang]:e.target.value}})}/></label></CardContent></Card>
 <Card>
   <CardHeader><CardHeading>Yapay Zeka</CardHeading></CardHeader>
   <CardContent className="grid gap-4">
     <label><input type="checkbox" checked={data.ai.enabled}
       onChange={event => patch({ ai: { ...data.ai, enabled: event.target.checked } })}/> AI desteği aktif</label>
     <p className="text-sm text-muted-foreground">
       Canlı temsilci, destek talebi ve telefon kanalları AI kapalıyken de kullanılabilir.
     </p>
     <label className="grid gap-2">AI sağlayıcısı
       <select className="w-full rounded border bg-background p-2"
         value={data.ai.provider || (data.ai.serviceKey ? 'master' : 'custom')}
         onChange={event => {
           const provider = event.target.value;
           const preset = AI_PROVIDERS.find(item => item.id === provider);
           patch({ ai: {
             ...data.ai, provider, serviceKey: '', model: '', baseUrl: preset?.baseUrl ?? '', apiKeyRef: '',
           } });
         }}>
         {AI_PROVIDERS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
         {models.length > 0 && <option value="master">Mevcut Master AI servisi</option>}
         <option value="custom">Özel API</option>
       </select>
     </label>
     {(data.ai.provider === 'master' || (!data.ai.provider && data.ai.serviceKey)) && (
       <label className="grid gap-2">Master AI servisi
         <select className="w-full rounded border bg-background p-2" value={data.ai.serviceKey}
           onChange={event => patch({ ai: { ...data.ai, serviceKey: event.target.value } })}>
           <option value="">Model seçin</option>
           {models.map(model => <option key={model.key} value={model.key}>{model.label} — {model.model}</option>)}
         </select>
       </label>
     )}
     <div className="grid gap-4 md:grid-cols-2">
       <label className="grid gap-2">Model adı
         <Input value={data.ai.model ?? ''} placeholder={models.find(model => model.key === data.ai.serviceKey)?.model}
           onChange={event => patch({ ai: { ...data.ai, model: event.target.value } })}/>
       </label>
       <label className="grid gap-2">Yanıt token sınırı
         <Input type="number" min={1} max={128000} value={data.ai.maxTokens ?? 1024}
           onChange={event => patch({ ai: { ...data.ai, maxTokens: Number(event.target.value) } })}/>
       </label>
       <label className="grid gap-2">API adresi
         <Input type="url" value={data.ai.baseUrl ?? ''}
           onChange={event => patch({ ai: { ...data.ai, baseUrl: event.target.value } })}/>
       </label>
       <label className="grid gap-2">API anahtarı referansı (Secret Manager)
         <Input value={data.ai.apiKeyRef ?? ''} placeholder="projects/wedidit-64fae/secrets/ticarti-live-support-api-key"
           onChange={event => patch({ ai: { ...data.ai, apiKeyRef: event.target.value } })}/>
       </label>
     </div>
     <label className="grid gap-2">Genel sistem promptu
       <Textarea rows={7} value={data.ai.prompt}
         onChange={event => patch({ ai: { ...data.ai, prompt: event.target.value } })}/>
     </label>
     <label className="grid gap-2">Makale sınırı
       <Input type="number" min={1} max={10} value={data.ai.maxArticles}
         onChange={event => patch({ ai: { ...data.ai, maxArticles: Number(event.target.value) } })}/>
     </label>
   </CardContent>
 </Card></Container>;
}
