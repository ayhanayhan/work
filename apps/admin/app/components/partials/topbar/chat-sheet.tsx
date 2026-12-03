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

  function selectTopic(id: string) {
    setTopicId(id);
    setChildId('');
    setArticleId('');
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
            <section aria-labelledby="help-topics" className="space-y-3">
              <h2 id="help-topics" className="text-base font-semibold">Size nasıl yardımcı olabiliriz?</h2>
              <div className="grid grid-cols-2 gap-2">
                {roots.map(item => (
                  <TopicButton key={item.id} title={item.title} selected={topicId === item.id}
                    onClick={() => selectTopic(topicId === item.id ? '' : item.id)} />
                ))}
              </div>
            </section>
          )}
          {status === 'ready' && topic && (
            <section aria-label={topic.title} className="space-y-3 border-t pt-4">
              {children.length > 0 && (
                <div className="grid grid-cols-2 gap-2" aria-label="Alt kategoriler" role="group">
                  {children.map(item => (
                    <TopicButton key={item.id} title={item.title} selected={childId === item.id}
                      onClick={() => {
                        setChildId(childId === item.id ? '' : item.id);
                        setArticleId('');
                      }} />
                  ))}
                </div>
              )}
              {articles.length > 0 && (
                <ul aria-label="Makaleler" className="divide-y overflow-hidden rounded-xl border">
                  {articles.map(item => (
                    <li key={item.id}>
                      <button type="button" aria-expanded={articleId === item.id}
                        onClick={() => setArticleId(articleId === item.id ? '' : item.id)}
                        className="w-full break-words px-3 py-3 text-left text-sm font-medium hover:bg-muted aria-expanded:bg-muted">
                        {item.question}
                      </button>
                      {articleId === item.id && (
                        <p className="whitespace-pre-wrap break-words px-3 py-3 text-sm">{item.answer}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(child || children.length === 0) && articles.length === 0 && (
                <p className="text-sm text-muted-foreground">Bu kategoride yayınlanmış makale bulunamadı.</p>
              )}
            </section>
          )}
          {open && <LiveSupportConversation subject={article?.question ?? child?.title ?? topic?.title} />}
          <div className="grid grid-cols-2 gap-2 border-t pt-4">
            <Button asChild><Link href="/support" onClick={() => setOpen(false)}>Destek talepleri</Link></Button>
            <Button variant="outline" asChild>
              <a href={phone ? 'tel:' + phone : CONTACT}>{phone || 'İletişim'}</a>
            </Button>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

function TopicButton({ title, selected, onClick }: {
  title: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className="min-w-0 break-words rounded-xl border px-3 py-2.5 text-left text-sm font-medium hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary">
      {title}
    </button>
  );
}
