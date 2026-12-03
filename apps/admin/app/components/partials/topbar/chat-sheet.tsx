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
            <label className="grid gap-1 text-sm">
              Kategori
              <select className="rounded-md border bg-background p-2" value={topicId}
                onChange={event => selectTopic(event.target.value)}>
                <option value="">Kategori seçin</option>
                {roots.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
          )}
          {status === 'ready' && children.length > 0 && (
            <label className="grid gap-1 text-sm">
              Alt kategori
              <select className="rounded-md border bg-background p-2" value={childId}
                onChange={event => {
                  setChildId(event.target.value);
                  setArticleId('');
                }}>
                <option value="">{topic?.questions.length ? 'Kategoriye ait makaleler' : 'Alt kategori seçin'}</option>
                {children.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
          )}
          {status === 'ready' && articles.length > 0 && (
            <label className="grid gap-1 text-sm">
              Makale
              <select className="rounded-md border bg-background p-2" value={articleId}
                onChange={event => setArticleId(event.target.value)}>
                <option value="">Makale seçin</option>
                {articles.map(item => <option key={item.id} value={item.id}>{item.question}</option>)}
              </select>
            </label>
          )}
          {status === 'ready' && (child || (topic && children.length === 0)) && articles.length === 0 && (
            <p>Bu kategoride yayınlanmış makale bulunamadı.</p>
          )}
          {status === 'ready' && article && (
            <article className="space-y-2 rounded-lg border p-4">
              <h3 className="text-sm font-semibold">{article.question}</h3>
              <p className="whitespace-pre-wrap break-words text-sm">{article.answer}</p>
            </article>
          )}
          {open && <LiveSupportConversation subject={article?.question ?? child?.title ?? topic?.title} />}
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button asChild><Link href="/support" onClick={() => setOpen(false)}>Destek talepleri</Link></Button>
            <Button variant="outline" asChild>
              <a href={phone ? 'tel:' + phone : CONTACT}>{phone ? 'Telefonla ara' : 'İletişim'}</a>
            </Button>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
