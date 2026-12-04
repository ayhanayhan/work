'use client';

import { useEffect, useRef } from 'react';

export function useSupportSound(messageId: string | null) {
  const previous = useRef<string | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    function unlock() {
      if (!window.AudioContext) return;
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    }
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (audio.current) void audio.current.close().catch(() => {});
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    const old = previous.current;
    previous.current = messageId;
    const context = audio.current;
    if (old === null || !messageId || old === messageId || context?.state !== 'running') return;
    const start = context.currentTime;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.setValueAtTime(740, start);
    tone.frequency.setValueAtTime(980, start + 0.08);
    volume.gain.setValueAtTime(0.08, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.19);
  }, [messageId]);
}
