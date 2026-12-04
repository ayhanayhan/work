'use client';

import Link from 'next/link';
import { MessageCircle, Phone, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

import { LiveSupportConversation, useLiveSupport } from './live-support-conversation';

type Article = { id: string; question: string; answer: string };
type Topic = { id: string; title: string; parentId?: string | null; questions: Article[] };

const API = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export function ChatSheet({ trigger }: { trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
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

    return () => controller.abort();
  }, [open, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(API + '/public/live-support/phone', { signal: controller.signal, cache: 'no-store' })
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
  }, [open]);

  const roots = topics.filter(topic => !topic.parentId);
  const topic = roots.find(item => item.id === topicId);
  const children = topic ? topics.filter(item => item.parentId === topic.id) : [];
  const child = children.find(item => item.id === childId);
  const articles = child?.questions ?? topic?.questions ?? [];
  const article = articles.find(item => item.id === articleId);
  const chat = useLiveSupport(article?.question ?? child?.title ?? topic?.title, open && chatOpen);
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

  const phoneLink = phone ? (
    <a href={`tel:${phone}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
      <Phone className="size-4" aria-hidden="true" />{phone}
    </a>
  ) : null;

  return (
    <Sheet open={open} onOpenChange={value => {
      if (!value && chatOpen && chat.conversation && chat.conversation.status !== 'CLOSED') {
        setConfirming(true);
        return;
      }
      if (!value) {
        setChatOpen(false);
        setConfirming(false);
      }
      if (value && !chatOpen) {
        setStatus('loading');
        selectTopic('');
      }
      setOpen(value);
    }}>
      <span className="relative inline-flex">
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        {chat.unread && <UnreadDot />}
      </span>
      <SheetContent close={!chatOpen} className="flex h-[100dvh] w-full flex-col gap-3 sm:max-w-md">
        <SheetHeader className="shrink-0 pe-16">
          <SheetTitle>{chatOpen ? 'Canlı Destek' : 'Yardım ve Destek'}</SheetTitle>
          {phoneLink}
        </SheetHeader>
        {chatOpen ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200">
            <button type="button" aria-label="Sohbeti kapat"
              onClick={() => {
                if (chat.conversation && chat.conversation.status !== 'CLOSED') setConfirming(true);
                else { setChatOpen(false); setOpen(false); }
              }}
              className="absolute end-5 top-3 rounded p-1 hover:bg-muted"><X className="size-4" /></button>
            <LiveSupportConversation key={chat.conversation?.id ?? 'new'} chat={chat}
              confirming={confirming} cancelClose={() => setConfirming(false)} />
          </div>
        ) : <SheetBody className="min-h-0 flex-1 space-y-4 overflow-y-auto">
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
          {open && (showSupport || chat.conversation) && (
            <div className="space-y-3 border-t border-border/50 pt-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
              <h3 className="text-sm font-semibold">Daha fazla yardıma mı ihtiyacınız var?</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {chat.canOpen && <Button variant="outline" onClick={() => setChatOpen(true)}>
                  <MessageCircle className="size-4" /> {chat.label}
                </Button>}
                <Button asChild><Link href="/support" onClick={() => setOpen(false)}>Destek talepleri</Link></Button>
              </div>
            </div>
          )}
        </SheetBody>}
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


function UnreadDot() {
  return <span role="status" className="pointer-events-none absolute -end-0.5 -top-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-background motion-safe:animate-pulse">
    <span className="sr-only">Yeni destek yanıtı</span>
  </span>;
}
