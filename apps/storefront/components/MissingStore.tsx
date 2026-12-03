'use client';

import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import styles from './MissingStore.module.css';

const reserved=new Set(['www','login','superadmin','dev','api','admin','app','academy','checkout','master','marketing','developer']);
export async function availableMissingStoreSlug(error:unknown,hostname:string,preview:boolean):Promise<string>{
  const e=error as {status?:number;message?:string}|null;
  if(preview||e?.status!==404||e.message!=='Store not found')return '';
  const slug=/^([a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9]))\.ticarti\.com$/i.exec(hostname)?.[1]?.toLowerCase();
  if(!slug||reserved.has(slug))return '';
  try{
    const result=await api('/merchant-auth/subdomain-availability?subdomain='+encodeURIComponent(slug),{cache:'no-store'});
    return result?.available===true&&result?.slug===slug?slug:'';
  }catch{return ''}
}

const copy={
  tr:{language:'Türkçe',title:'Belki de sıradaki mağaza sizin.',description:'Aradığınız mağazayı bulamadık. Ancak kendi mağazanızı açmak ve satışa başlamak için doğru yerdesiniz.',cta:'Hemen Mağazanı Aç',home:'Ticarti.com’a dön',tagline:'Ticarti – Ticaretin yeni hali!',choose:'Dil seçin'},
  en:{language:'English',title:'Maybe the next store is yours.',description:'We couldn’t find the store you were looking for. But you’re in the right place to open your own store and start selling.',cta:'Open Your Store Now',home:'Back to Ticarti.com',tagline:'Ticarti – A new way to do commerce!',choose:'Choose language'},
  de:{language:'Deutsch',title:'Vielleicht ist der nächste Shop Ihrer.',description:'Wir konnten den gesuchten Shop nicht finden. Hier sind Sie jedoch genau richtig, um Ihren eigenen Shop zu eröffnen und mit dem Verkauf zu beginnen.',cta:'Jetzt Ihren Shop eröffnen',home:'Zurück zu Ticarti.com',tagline:'Ticarti – Handel neu gedacht!',choose:'Sprache wählen'},
  ru:{language:'Русский',title:'Возможно, следующий магазин — ваш.',description:'Мы не нашли магазин, который вы искали. Но здесь вы можете открыть собственный магазин и начать продавать.',cta:'Открыть свой магазин',home:'Вернуться на Ticarti.com',tagline:'Ticarti — торговля по-новому!',choose:'Выбрать язык'},
  ar:{language:'العربية',title:'ربما يكون المتجر القادم متجرك.',description:'لم نعثر على المتجر الذي تبحث عنه، لكنك في المكان المناسب لفتح متجرك الخاص والبدء في البيع.',cta:'افتح متجرك الآن',home:'العودة إلى Ticarti.com',tagline:'Ticarti – التجارة بأسلوب جديد!',choose:'اختر اللغة'},
  uk:{language:'Українська',title:'Можливо, наступний магазин — ваш.',description:'Ми не знайшли магазин, який ви шукали. Але тут ви можете відкрити власний магазин і почати продавати.',cta:'Відкрити свій магазин',home:'Повернутися на Ticarti.com',tagline:'Ticarti — торгівля по-новому!',choose:'Вибрати мову'},
  id:{language:'Bahasa Indonesia',title:'Mungkin toko berikutnya adalah milik Anda.',description:'Kami tidak menemukan toko yang Anda cari. Namun, di sinilah Anda dapat membuka toko sendiri dan mulai berjualan.',cta:'Buka Toko Anda Sekarang',home:'Kembali ke Ticarti.com',tagline:'Ticarti – Cara baru berdagang!',choose:'Pilih bahasa'},
  vi:{language:'Tiếng Việt',title:'Có lẽ cửa hàng tiếp theo là của bạn.',description:'Chúng tôi không tìm thấy cửa hàng bạn đang tìm. Nhưng đây là nơi phù hợp để mở cửa hàng của riêng bạn và bắt đầu bán hàng.',cta:'Mở cửa hàng ngay',home:'Quay lại Ticarti.com',tagline:'Ticarti – Cách kinh doanh mới!',choose:'Chọn ngôn ngữ'},
  bg:{language:'Български',title:'Може би следващият магазин е вашият.',description:'Не намерихме магазина, който търсите. Но сте на правилното място, за да отворите свой магазин и да започнете да продавате.',cta:'Отворете своя магазин',home:'Обратно към Ticarti.com',tagline:'Ticarti – Нов начин за търговия!',choose:'Изберете език'},
} as const;
type Lang=keyof typeof copy;
function supported(raw:string):Lang|null{
  const value=raw.toLowerCase().split('-')[0];
  return Object.prototype.hasOwnProperty.call(copy,value)?value as Lang:null;
}
export default function MissingStore({slug}:{slug:string}){
  const[lang,setLang]=useState<Lang>('tr');
  useEffect(()=>{
    const requested=new URLSearchParams(window.location.search).get('lang')||'';
    const detected=navigator.languages.map(supported).find(Boolean);
    setLang(supported(requested)||detected||'tr');
  },[]);
  useEffect(()=>{
    const previousTitle=document.title;
    document.title=copy[lang].title+' | Ticarti';
    return()=>{document.title=previousTitle};
  },[lang]);
  const t=copy[lang];
  const url='https://ticarti.com/ucretsiz-dene?subdomain='+encodeURIComponent(slug);
  return <main className={`ticarti-site ${styles.page}`} lang={lang} dir={lang==='ar'?'rtl':'ltr'}>
    <header className={styles.header}>
      <a className="ticarti-logo" href="https://ticarti.com/" dir="ltr">ticarti<span>.</span></a>
      <select className={styles.language} aria-label={t.choose} value={lang} onChange={e=>setLang(e.target.value as Lang)}>
        {(Object.keys(copy) as Lang[]).map(key=><option key={key} value={key}>{copy[key].language}</option>)}
      </select>
    </header>
    <section className={styles.content}>
      <div className={styles.illustration} aria-hidden="true">
        <svg viewBox="0 0 120 120" fill="none"><rect x="19" y="27" width="82" height="73" rx="9" stroke="currentColor" strokeWidth="3"/><path d="M14 44 23 21h74l9 23v9a12 12 0 0 1-23 5 12 12 0 0 1-23 0 12 12 0 0 1-23 0 12 12 0 0 1-23-5v-9Z" fill="#e2f5ed" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/><path d="M45 100V74h30v26M14 44h92" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/></svg>
      </div>
      <span className={styles.domain} dir="ltr">{slug}.ticarti.com</span>
      <h1>{t.title}</h1>
      <p>{t.description}</p>
      <a className="ticarti-btn primary large" href={url}>{t.cta}</a>
      <a className={styles.home} href="https://ticarti.com/">{t.home}</a>
    </section>
    <footer className={styles.footer}>{t.tagline}</footer>
  </main>;
}
