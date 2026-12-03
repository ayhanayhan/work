'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAdminSession } from '@/app/components/AdminSession';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type Conversation = {
  id: string;
  category: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
  messages: { id: string; authorType: string; body: string }[];
};

const API = (process.env.NEXT_PUBLIC_API_URL || '/api/v1') + '/admin/live-support';

export function LiveSupportConversation({ subject }: { subject?: string }) {
  const { session } = useAdminSession();
  const token = session?.accessToken;
  const tenant = session?.tenantId;

  if (!token || !tenant) return null;
  return <ConversationForm key={tenant} token={token} tenant={tenant} subject={subject} />;
}

function ConversationForm({ subject, token, tenant }: { subject?: string; token: string; tenant: string }) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [live, setLive] = useState(false);
  const [offline, setOffline] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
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
    if (pending || !message.trim()) return;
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

  if (!live && !offline && !conversation && !error) return null;

  const label = active
    ? active.category === '__live_support_offline' ? 'Destek mesajı' : 'Canlı görüşme'
    : live ? 'Temsilciyle görüş' : 'Mesaj bırak';

  return (
    <section className="space-y-3 rounded-2xl border border-border/50 bg-muted/20 p-3">
      {!expanded && (live || offline || conversation) && <Button variant="outline" onClick={() => setExpanded(true)}>{!active && !live && !offline ? 'Son görüşmeyi gör' : label}</Button>}
      {expanded && conversation && (
        <div className="max-h-52 space-y-2 overflow-y-auto" role="log" aria-label="Görüşme mesajları">
          <p className="text-xs text-muted-foreground">
            {conversation.status === 'CLOSED' ? 'Görüşme kapatıldı.' :
              conversation.status === 'IN_PROGRESS' ? 'Destek ekibi görüşmeye katıldı.' :
              conversation.category === '__live_support_offline' ? 'Mesajınız alındı.' : 'Destek ekibi bekleniyor.'}
          </p>
          {conversation.messages.map(item => (
            <p key={item.id} className="whitespace-pre-wrap break-words rounded bg-muted p-2 text-sm">
              <strong>{item.authorType === 'support' ? 'Ticarti' : 'Siz'} </strong>{item.body}
            </p>
          ))}
        </div>
      )}
      {expanded && (active || live || offline) && (
        <form onSubmit={send} className="space-y-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
          <Textarea aria-label="Mesajınız" placeholder="Mesajınızı yazın" maxLength={4000}
            value={message} onChange={event => setMessage(event.target.value)} />
          <Button type="submit" disabled={pending || !message.trim()}>Gönder</Button>
        </form>
      )}
      {expanded && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
