'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAdminSession } from '@/app/components/AdminSession';
import { Send, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSupportSound } from './support-sound';
import { Textarea } from '@/components/ui/textarea';

type Conversation = {
  id: string;
  category: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
  messages: { id: string; authorType: string; body: string; createdAt?: string }[];
};

const API = (process.env.NEXT_PUBLIC_API_URL || '/api/v1') + '/admin/live-support';

export function useLiveSupport(subject: string | undefined, visible: boolean) {
  const { session } = useAdminSession();
  const token = session?.accessToken;
  const tenant = session?.tenantId;
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [live, setLive] = useState(false);
  const [offline, setOffline] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [typing, setTyping] = useState(false);
  const [review, setReview] = useState<{ stars: number; comment: string } | null>(null);
  const typingSent = useRef(0);

  useEffect(() => {
    setConversation(null);
    setSeen(null);
    setMessage('');
    setLive(false);
    setOffline(false);
    setError('');
    setDeadline(null);
    setTyping(false);
    setReview(null);
  }, [tenant]);

  useEffect(() => {
    if (!token || !tenant || pending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const response = await fetch(API, {
          cache: 'no-store',
          credentials: 'include',
          headers: { authorization: 'Bearer ' + token, 'x-tenant-id': tenant },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Görüşme durumu alınamadı.');
        const data = await response.json();
        if (controller.signal.aborted) return;
        setLive(data.live === true);
        setOffline(data.offline === true);
        setConversation(data.conversation ?? null);
        setDeadline(data.deadline ?? null);
        setTyping(data.typing === true);
        setReview(data.review ?? null);
      } catch {
        if (!controller.signal.aborted) {
          setLive(false);
          setOffline(false);
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 2500);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, tenant, refresh, pending]);

  const active = conversation && conversation.status !== 'CLOSED' ? conversation : null;
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !tenant || pending || !message.trim()) return;
    setPending(true);
    setError('');
    try {
      const url = active ? API + '/' + encodeURIComponent(active.id) + '/messages' : API;
      const response = await fetch(url, {
        credentials: 'include',
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          'x-tenant-id': tenant,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ message: message.trim(), subject }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Mesaj gönderilemedi.');
      setMessage('');
      if (!active) setConversation(data);
      setRefresh(value => value + 1);
    } catch (problem) {
      setRefresh(value => value + 1);
      setError(problem instanceof Error ? problem.message : 'Mesaj gönderilemedi.');
    } finally {
      setPending(false);
    }
  }

  async function action(action: 'continue' | 'close' | 'rate' | 'typing', rating?: { stars: number; comment: string }) {
    if (!conversation || !token || !tenant || (pending && action !== 'typing')) return false;
    const quiet = action === 'typing';
    if (!quiet) {
      setPending(true);
      setError('');
    }
    try {
      const response = await fetch(API + '/' + encodeURIComponent(conversation.id), {
        method: 'PATCH', credentials: 'include',
        headers: { authorization: 'Bearer ' + token, 'x-tenant-id': tenant, 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...rating }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'İşlem tamamlanamadı.');
      if (action === 'close') {
        setConversation(current => current ? { ...current, status: 'CLOSED' } : current);
        setDeadline(null);
      }
      if (action === 'continue') setDeadline(null);
      if (action === 'rate') setReview(data);
      return true;
    } catch (problem) {
      if (!quiet) setError(problem instanceof Error ? problem.message : 'İşlem tamamlanamadı.');
      return false;
    } finally {
      if (!quiet) {
        setPending(false);
        setRefresh(value => value + 1);
      }
    }
  }

  function compose(value: string) {
    setMessage(value);
    if (active && value.trim() && Date.now() - typingSent.current >= 3000) {
      typingSent.current = Date.now();
      void action('typing');
    }
  }

  const latest = conversation?.messages.filter(item => item.authorType === 'support').at(-1)?.id ?? '';
  useSupportSound(conversation ? latest : null);
  useEffect(() => {
    if (conversation && (visible || seen === null)) setSeen(latest);
  }, [conversation, latest, seen, visible]);

  return {
    conversation, message, compose, pending, error, send, deadline, typing, review, action,
    available: Boolean(active || live || offline),
    canOpen: Boolean(conversation || live || offline),
    label: active || live ? 'Canlı desteğe bağlan' : offline ? 'Mesaj bırak' : 'Son görüşmeyi gör',
    unread: Boolean(!visible && latest && seen !== null && latest !== seen),
  };
}

export function LiveSupportConversation({ chat, confirming, cancelClose }: {
  chat: ReturnType<typeof useLiveSupport>;
  confirming: boolean;
  cancelClose: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  useEffect(() => {
    if (!chat.deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [chat.deadline]);
  const seconds = chat.deadline === null ? null : Math.max(0, Math.ceil((chat.deadline - now) / 1000));
  const closed = chat.conversation?.status === 'CLOSED';
  const warning = !closed && seconds !== null && seconds <= 60;
  const blocked = !closed && (confirming || warning);
  const end = useRef<HTMLDivElement>(null);
  const thread = chat.conversation;
  const lastMessage = thread?.messages.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [lastMessage]);

  const status = thread?.status === 'CLOSED' ? 'Görüşme kapatıldı' :
    thread?.status === 'IN_PROGRESS' ? 'Temsilci görüşmede' :
    thread?.category === '__live_support_offline' ? 'Mesajınız alındı' :
    thread ? 'Temsilci bekleniyor' : 'Destek ekibine bir mesaj yazın';

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60">
      <div inert={blocked} className={`flex min-h-0 flex-1 flex-col ${blocked ? 'select-none blur-sm' : ''}`}>
      <div className="border-b border-border/60 px-4 py-3">
        <p className="text-sm font-semibold">Ticarti Destek</p>
        <p className="text-xs text-muted-foreground" role="status">{status}</p>
      </div>
      <div role="log" aria-label="Görüşme mesajları" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-muted/20 p-4">
        {thread?.messages.map(item => {
          const fromSupport = item.authorType === 'support';
          return (
            <div key={item.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${fromSupport
              ? 'self-start rounded-ss-sm border border-border/60 bg-background'
              : 'self-end rounded-ee-sm bg-primary text-primary-foreground'}`}>
              <p className="whitespace-pre-wrap break-words">{item.body}</p>
              {item.createdAt && <time dateTime={item.createdAt} className="mt-1 block text-end text-[11px] opacity-75">
                {new Date(item.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              </time>}
            </div>
          );
        })}
        <div ref={end}/>
      </div>
      {!closed && chat.typing && <p role="status" className="px-4 py-2 text-xs text-muted-foreground">Temsilci yazıyor…</p>}
      {closed && (chat.review ? <p role="status" className="border-t p-4 text-sm">Değerlendirmeniz alındı. Teşekkür ederiz.</p> : (
        <form className="space-y-3 border-t p-4" onSubmit={event => {
          event.preventDefault();
          if (stars) void chat.action('rate', { stars, comment });
        }}>
          <p className="text-sm font-medium">Görüşmeyi değerlendirin</p>
          <div role="group" aria-label="Yıldız puanı" className="flex gap-2">
            {[1, 2, 3, 4, 5].map(value => (
              <button key={value} type="button" aria-label={`${value} yıldız`} aria-pressed={stars === value}
                onClick={() => setStars(value)} className="rounded p-1 text-amber-500">
                <Star className={`size-6 ${stars >= value ? 'fill-current' : ''}`} />
              </button>
            ))}
          </div>
          <Textarea aria-label="Yorumunuz" placeholder="Yorumunuz (isteğe bağlı)" rows={2}
            maxLength={1000} value={comment} onChange={event => setComment(event.target.value)} />
          <Button type="submit" disabled={!stars || chat.pending}>Değerlendirmeyi gönder</Button>
        </form>
      ))}
      {!closed && chat.available && (
        <form onSubmit={chat.send} className="flex shrink-0 items-end gap-2 border-t border-border/60 p-3">
          <Textarea aria-label="Mesajınız" placeholder="Mesajınızı yazın" maxLength={4000} rows={2}
            className="min-h-12 resize-none rounded-xl" value={chat.message}
            onChange={event => chat.compose(event.target.value)} />
          <Button type="submit" mode="icon" aria-label="Gönder" disabled={chat.pending || !chat.message.trim()}>
            <Send className="size-4" />
          </Button>
        </form>
      )}
      </div>
      {blocked && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/75 p-5 text-center">
          <p className="font-semibold">{confirming ? 'Görüşmeyi bitirmek istiyor musunuz?' : 'Görüşme yakında kapanacak'}</p>
          {!confirming && <p role="timer" className="text-6xl font-semibold tabular-nums">{seconds}</p>}
          <div className="flex flex-wrap justify-center gap-2">
            <Button disabled={chat.pending || (!confirming && seconds === 0)} onClick={() => {
              if (confirming) cancelClose();
              else void chat.action('continue');
            }}>Devam et</Button>
            <Button variant="outline" disabled={chat.pending} onClick={async () => {
              if (await chat.action('close')) cancelClose();
            }}>Görüşmeyi bitir</Button>
          </div>
        </div>
      )}
      {chat.error && <p role="alert" className="px-3 pb-3 text-sm text-destructive">{chat.error}</p>}
    </section>
  );
}
