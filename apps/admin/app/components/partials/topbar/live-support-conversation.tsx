'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAdminSession } from '@/app/components/AdminSession';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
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

  useEffect(() => {
    setConversation(null);
    setSeen(null);
    setMessage('');
    setLive(false);
    setOffline(false);
    setError('');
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
      } catch {
        if (!controller.signal.aborted) {
          setLive(false);
          setOffline(false);
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 5000);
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

  const latest = conversation?.messages.filter(item => item.authorType === 'support').at(-1)?.id ?? '';
  useEffect(() => {
    if (conversation && (visible || seen === null)) setSeen(latest);
  }, [conversation, latest, seen, visible]);

  return {
    conversation, message, setMessage, pending, error, send,
    available: Boolean(active || live || offline),
    canOpen: Boolean(conversation || live || offline),
    label: active ? 'Görüşmeye dön' : live ? 'Canlı desteğe bağlan' : offline ? 'Mesaj bırak' : 'Son görüşmeyi gör',
    unread: Boolean(!visible && latest && seen !== null && latest !== seen),
  };
}

export function LiveSupportConversation({ chat }: { chat: ReturnType<typeof useLiveSupport> }) {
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
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60">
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
      {chat.available && (
        <form onSubmit={chat.send} className="flex shrink-0 items-end gap-2 border-t border-border/60 p-3">
          <Textarea aria-label="Mesajınız" placeholder="Mesajınızı yazın" maxLength={4000} rows={2}
            className="min-h-12 resize-none rounded-xl" value={chat.message}
            onChange={event => chat.setMessage(event.target.value)} />
          <Button type="submit" mode="icon" aria-label="Gönder" disabled={chat.pending || !chat.message.trim()}>
            <Send className="size-4" />
          </Button>
        </form>
      )}
      {chat.error && <p role="alert" className="px-3 pb-3 text-sm text-destructive">{chat.error}</p>}
    </section>
  );
}
