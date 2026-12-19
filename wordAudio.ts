import { useEffect, useState } from 'react';
import { rows } from './api';
import { signedUrl } from './storage';
import { speak } from './util';

// Audio từng từ mới: cắt từ track nghe của giáo trình. Từ nào chưa có thì dùng giọng máy.
interface WSeg { vocabulary_id: string; audio_id: string; start_sec: number; end_sec: number }

let segs = new Map<string, WSeg>();
let urls = new Map<string, { url: string; exp: number }>();
let state: 'idle' | 'loading' | 'ready' = 'idle';
let inflight: Promise<void> | null = null;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

export function loadWordAudio(force = false): Promise<void> {
  if (!force && state === 'ready') return Promise.resolve();
  if (inflight) return inflight;
  state = 'loading';
  inflight = (async () => {
    try {
      let list: WSeg[] = [];
      try { list = await rows<WSeg>('vocabulary_audio'); } catch { list = []; } // chưa chạy SQL 002 → coi như chưa có audio
      const ids = Array.from(new Set(list.map((s) => s.audio_id)));
      const files = ids.length ? await rows('audio_files', (q) => q.in('id', ids)) : [];
      const next = new Map<string, { url: string; exp: number }>();
      await Promise.all(files.map(async (f: any) => {
        try { next.set(f.id, { url: await signedUrl(f.storage_path, 6 * 3600), exp: Date.now() + 5.5 * 3600 * 1000 }); } catch { /* bỏ qua file lỗi */ }
      }));
      segs = new Map(list.map((s) => [s.vocabulary_id, s]));
      urls = next;
      state = 'ready';
    } catch {
      state = 'idle';
    } finally {
      inflight = null;
      notify();
    }
  })();
  return inflight;
}

let el: HTMLAudioElement | null = null;
let curUrl = '';
let timer: number | undefined;
let token = 0;

export function playWord(v: { id?: string; hanzi: string }) {
  const s = v.id ? segs.get(v.id) : undefined;
  const u = s ? urls.get(s.audio_id) : undefined;
  if (!s || !u || u.exp < Date.now()) {
    if (s && state === 'ready') loadWordAudio(true); // link hết hạn → làm mới cho lần sau
    speak(v.hanzi);
    return;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (!el) el = new Audio();
  const a = el;
  window.clearTimeout(timer);
  a.pause();
  const my = ++token;
  const start = Number(s.start_sec), end = Number(s.end_sec);
  const go = () => {
    if (my !== token) return;
    a.currentTime = start;
    a.play().then(() => { if (my === token) timer = window.setTimeout(() => a.pause(), Math.max(80, (end - start) * 1000) + 40); }).catch(() => speak(v.hanzi));
  };
  if (curUrl !== u.url) { curUrl = u.url; a.src = u.url; a.addEventListener('loadedmetadata', go, { once: true }); a.load(); } else go();
}

export function useWordAudio() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    if (state === 'idle') loadWordAudio();
    return () => { subs.delete(f); };
  }, []);
  return { has: (id?: string) => !!id && segs.has(id), play: playWord };
}
