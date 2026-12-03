'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { toAbsoluteUrl } from '@/lib/helpers';

const API = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const IconContext = createContext<string | null>(null);

export function AdminBrandIconProvider({ children }: { children: ReactNode }) {
  const [icon, setIcon] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const preload = (url: string) => new Promise<string>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(url);
      image.onerror = () => reject(new Error('Brand icon unavailable'));
      image.src = url;
    });

    async function load() {
      let configured = '';
      try {
        const response = await fetch(`${API}/platform/branding`, {
          credentials: 'include',
          signal: controller.signal,
        });
        if (response.ok) {
          const data = await response.json();
          configured = typeof data?.branding?.iconUrl === 'string' ? data.branding.iconUrl.trim() : '';
        }
      } catch {}
      if (!live) return;
      if (configured) {
        try {
          const url = await preload(configured);
          if (live) setIcon(url);
          return;
        } catch {}
      }
      if (!live) return;
      try {
        const url = await preload(toAbsoluteUrl('/brand/ticarti-icon.svg'));
        if (live) setIcon(url);
      } catch {}
    }

    void load();
    return () => { live = false; controller.abort(); };
  }, []);

  useEffect(() => {
    if (!icon) return;
    const links = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    if (links.length) {
      for (const link of links) {
        link.href = icon;
        link.removeAttribute('type');
        link.removeAttribute('sizes');
      }
    } else {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = icon;
      document.head.appendChild(link);
    }
  }, [icon]);

  return <IconContext.Provider value={icon}>{children}</IconContext.Provider>;
}

export function useAdminBrandIcon() {
  return useContext(IconContext);
}
