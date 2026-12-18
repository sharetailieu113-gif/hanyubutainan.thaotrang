import { useCallback, useEffect, useRef, useState } from 'react';

export interface Seg { sentence_id: string; audio_id: string; start_sec: number; end_sec: number | null }

// Phát từng câu theo mốc thời gian do người dùng xác nhận (không tự chia audio).
export function usePlayer(urls: Record<string, string>, segs: Record<string, Seg>, order: string[], notify: (m: string) => void) {
  const elRef = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef('');
  const mode = useRef<'seg' | 'full' | null>(null);
  const curRef = useRef<string | null>(null);
  const autoRef = useRef(false);
  const rateRef = useRef(1);
  const notifyRef = useRef(notify); notifyRef.current = notify;
  const urlsRef = useRef(urls); urlsRef.current = urls;
  const segsRef = useRef(segs); segsRef.current = segs;
  const orderRef = useRef(order); orderRef.current = order;
  const [cur, setCurState] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const [auto, setAutoState] = useState(false);

  const setCur = (id: string | null) => { curRef.current = id; setCurState(id); };
  const getEl = () => {
    if (!elRef.current) elRef.current = new Audio();
    return elRef.current;
  };

  const stop = useCallback(() => {
    const el = elRef.current;
    el?.pause();
    mode.current = null;
    setCur(null);
    setPlaying(false);
  }, []);

  const playSentence = useCallback((id: string): boolean => {
    const seg = segsRef.current[id];
    const url = seg && urlsRef.current[seg.audio_id];
    if (!seg || !url) { notifyRef.current('Câu này chưa có audio hoặc mốc thời gian.'); return false; }
    const el = getEl();
    mode.current = 'seg';
    const go = () => { el.currentTime = Number(seg.start_sec); el.playbackRate = rateRef.current; el.play().catch(() => notifyRef.current('Không phát được audio.')); };
    if (loaded.current !== url) {
      loaded.current = url;
      el.src = url;
      el.addEventListener('loadedmetadata', go, { once: true });
      el.load();
    } else go();
    setCur(id);
    return true;
  }, []);

  const advance = useCallback(() => {
    const id = curRef.current;
    if (autoRef.current && id) {
      const o = orderRef.current;
      for (let i = o.indexOf(id) + 1; i < o.length; i++) {
        if (segsRef.current[o[i]]) { playSentence(o[i]); return; }
      }
    }
    stop();
  }, [playSentence, stop]);

  useEffect(() => {
    const el = getEl();
    const onTime = () => {
      if (mode.current === 'seg') {
        const seg = curRef.current ? segsRef.current[curRef.current] : null;
        if (seg && seg.end_sec != null && el.currentTime >= Number(seg.end_sec) - 0.02) { el.pause(); advance(); }
      } else if (mode.current === 'full') {
        const t = el.currentTime;
        const hit = Object.values(segsRef.current).find((s) => t >= Number(s.start_sec) && (s.end_sec == null || t < Number(s.end_sec)));
        setCur(hit ? hit.sentence_id : null);
      }
    };
    const onEnded = () => { if (mode.current === 'seg') advance(); else stop(); };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('ended', onEnded);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.pause();
    };
  }, [advance, stop]);

  const playFull = useCallback((audioId: string) => {
    const url = urlsRef.current[audioId];
    if (!url) { notifyRef.current('Chưa có file audio.'); return; }
    const el = getEl();
    mode.current = 'full';
    const go = () => { el.currentTime = 0; el.playbackRate = rateRef.current; el.play().catch(() => notifyRef.current('Không phát được audio.')); };
    if (loaded.current !== url) { loaded.current = url; el.src = url; el.addEventListener('loadedmetadata', go, { once: true }); el.load(); } else go();
  }, []);

  // Phát lần lượt các câu đã có mốc (dùng khi không có file toàn bài hoặc để kiểm tra đồng bộ)
  const playSequence = useCallback(() => {
    const first = orderRef.current.find((id) => segsRef.current[id]);
    if (!first) { notifyRef.current('Chưa có câu nào được gán audio.'); return; }
    autoRef.current = true; setAutoState(true);
    playSentence(first);
  }, [playSentence]);

  const toggle = useCallback(() => {
    const el = getEl();
    if (el.paused) el.play().catch(() => {}); else el.pause();
  }, []);

  const setRate = (r: number) => { rateRef.current = r; setRateState(r); if (elRef.current) elRef.current.playbackRate = r; };
  const setAuto = (v: boolean) => { autoRef.current = v; setAutoState(v); };
  const audioEl = () => getEl();

  return { cur, playing, rate, auto, setRate, setAuto, playSentence, playFull, playSequence, toggle, stop, audioEl };
}
