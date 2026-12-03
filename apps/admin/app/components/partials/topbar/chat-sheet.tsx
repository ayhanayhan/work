'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

import { LiveSupportConversation } from './live-support-conversation';

type Article = { id: string; question: string; answer: string };
type Topic = { id: string; title: string; parentId?: string | null; questions: Article[] };

const API = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const CONTACT = 'https://ticarti.com/contact';

export function ChatSheet({ trigger }: { trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [topicId, setTopicId] = useState('');
  const [childId, setChildId] = useState('');
  const [articleId, setArticleId] = useState('');
  const [reading, setReading] = useState(false);
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: 'no-store' as const };

    fetch(API + '/public/website/help', options)
      .then(async response => {
        if (!response.ok) throw new Error('Help request failed');
        const data = await response.json();
        if (!Array.isArray(data?.topics)) throw new Error('Missing help topics');
        if (controller.signal.aborted) return;
        setTopics(data.topics);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });

    fetch(API + '/public/live-support/phone', options)
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!controller.signal.aborted) {
          setPhone(typeof data?.phone === 'string' && /^\+?[0-9]{7,15}$/.test(data.phone) ? data.phone : '');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setPhone('');
      });

    return () => controller.abort();
  }, [open, attempt]);

  const roots = topics.filter(topic => !topic.parentId);
  const topic = roots.find(item => item.id === topicId);
  const children = topic ? topics.filter(item => item.parentId === topic.id) : [];
  const child = children.find(item => item.id === childId);
  const articles = child?.questions ?? topic?.questions ?? [];
  const article = articles.find(item => item.id === articleId);
  const answer = article?.answer.trim() ?? '';
  const introduction = answer.match(/^.+?[.!?…]+(?=\s|$)/)?.[0] ?? answer.split('\n')[0];
  const hasMore = introduction.length < answer.length;
  const showSupport = Boolean(article) || status === 'error' ||
    (status === 'ready' && (roots.length === 0 || Boolean(topic && articles.length === 0 && (child || !children.length))));

  function selectArticle(id: string) {
    setArticleId(id);
    setReading(false);
  }


  function selectTopic(id: string) {
    setTopicId(id);
    setChildId('');
    selectArticle('');
  }

  return (
    <Sheet open={open} onOpenChange={value => {
      if (value) {
        setStatus('loading');
        setPhone('');
        selectTopic('');
      }
      setOpen(value);
    }}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent className="sm:max-w-md">
        <SheetHeader><SheetTitle>Yardım ve Destek</SheetTitle></SheetHeader>
        <SheetBody className="scrollable-y-auto space-y-4">
          {status === 'loading' && <p role="status">Yardım konuları yükleniyor…</p>}
          {status === 'error' && (
            <div className="space-y-2">
              <p role="alert">Yardım konuları yüklenemedi.</p>
              <Button variant="outline" onClick={() => {
                setStatus('loading');
                setAttempt(value => value + 1);
              }}>Tekrar dene</Button>
            </div>
          )}
          {status === 'ready' && roots.length === 0 && <p>Yayında yardım kategorisi bulunamadı.</p>}
          {status === 'ready' && roots.length > 0 && (
            <section key={article?.id ?? child?.id ?? topic?.id ?? 'topics'}
              aria-label="Yardım konuları" className="space-y-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
              {topic && (
                <button type="button" className="text-sm font-medium text-primary hover:underline"
                  onClick={() => {
                    if (article) selectArticle('');
                    else if (child) setChildId('');
                    else selectTopic('');
                  }}>
                  ← Geri
                </button>
              )}
              <h2 className="text-base font-semibold">
                {article?.question ?? child?.title ?? topic?.title ?? 'Size nasıl yardımcı olabiliriz?'}
              </h2>
              {!topic && (
                <div className="grid gap-2">
                  {roots.map(item => (
                    <TopicButton key={item.id} title={item.title} onClick={() => selectTopic(item.id)} />
                  ))}
                </div>
              )}
              {topic && !child && !article && children.length > 0 && (
                <div className="grid gap-2" aria-label="Alt kategoriler" role="group">
                  {children.map(item => (
                    <TopicButton key={item.id} title={item.title} onClick={() => setChildId(item.id)} />
                  ))}
                </div>
              )}
              {topic && !article && articles.length > 0 && (
                <ul aria-label="Makaleler" className="grid gap-2">
                  {articles.map(item => (
                    <li key={item.id}>
                      <TopicButton title={item.question} onClick={() => selectArticle(item.id)} />
                    </li>
                  ))}
                </ul>
              )}
              {topic && (child || children.length === 0) && articles.length === 0 && (
                <p className="text-sm text-muted-foreground">Bu kategoride yayınlanmış makale bulunamadı.</p>
              )}
              {article && (
                <div className="space-y-2 rounded-2xl border border-border/50 bg-muted/20 p-4">
                  <p className="whitespace-pre-wrap break-words text-sm">{reading ? answer : introduction}</p>
                  {hasMore && (
                    <button type="button" aria-expanded={reading}
                      className="text-sm font-medium text-primary hover:underline"
                      onClick={() => setReading(value => !value)}>
                      {reading ? 'Daha az göster' : 'Devamını oku'}
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
          {open && showSupport && (
            <div className="space-y-3 border-t border-border/50 pt-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
              <h3 className="text-sm font-semibold">Daha fazla yardıma mı ihtiyacınız var?</h3>
              <LiveSupportConversation subject={article?.question ?? child?.title ?? topic?.title} />
              <div className="grid grid-cols-2 gap-2">
                <Button asChild><Link href="/support" onClick={() => setOpen(false)}>Destek talepleri</Link></Button>
                <Button variant="outline" asChild>
                  <a href={phone ? 'tel:' + phone : CONTACT}>{phone ? `Ara · ${phone}` : 'İletişim'}</a>
                </Button>
              </div>
            </div>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function TopicButton({ title, onClick }: {
  title: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick}
      className="w-full break-words rounded-xl border border-border/50 px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-muted">
      {title}
    </button>
  );
}
