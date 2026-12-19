import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Spinner } from './ui';
import { insert, rows, upsert, useAct, useQ } from '../lib/api';
import { useAuth } from '../lib/auth';
import { signedUrl, uploadFile } from '../lib/storage';
import { CATEGORY_LABEL } from '../lib/vocab';
import { autoDetect, decodeMono, detect, envelope, statsOf } from '../lib/splitAudio';
import { loadWordAudio } from '../lib/wordAudio';

interface Row { word: any; start: number | ''; end: number | '' }

export default function WordAudioEditor({ lessonId, words, onClose }: { lessonId: string; words: any[]; onClose: () => void }) {
  const act = useAct();
  const { userId } = useAuth();
  const tracks = useQ(['vocab-audios', lessonId], () => rows('audio_files', (q) => q.eq('lesson_id', lessonId).eq('kind', 'vocab')));

  const [audioId, setAudioId] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [buf, setBuf] = useState<{ samples: Float32Array; sr: number; duration: number } | null>(null);
  const [busy, setBusy] = useState('');
  const [cat, setCat] = useState('main');
  const [repeat, setRepeat] = useState(1);
  const [skip, setSkip] = useState(0);
  const [manualGap, setManualGap] = useState<number | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Record<string, { start?: number | ''; end?: number | '' }>>({});

  const list = useMemo(() => words.filter((w) => w._cat === cat && !excluded.has(w.id)), [words, cat, excluded]);
  const allInCat = useMemo(() => words.filter((w) => w._cat === cat), [words, cat]);
  const expected = skip + list.length * repeat;

  const env = useMemo(() => (buf ? envelope(buf.samples, buf.sr) : null), [buf]);
  const auto = useMemo(() => (env ? autoDetect(env, expected) : null), [env, expected]);
  const segs = useMemo(() => {
    if (!env || !auto) return [];
    return manualGap == null ? auto.segs : detect(env, manualGap, auto.ratio, statsOf(env));
  }, [env, auto, manualGap]);
  const gap = manualGap ?? auto?.minGap ?? 0.5;

  useEffect(() => { setEdits({}); }, [segs, list]);

  const rowsView: Row[] = list.map((w, i) => {
    const s = segs[skip + i * repeat];
    const e = edits[w.id] ?? {};
    return { word: w, start: e.start ?? (s ? s.start : ''), end: e.end ?? (s ? s.end : '') };
  });

  async function loadFromBuffer(ab: ArrayBuffer, url: string) {
    setBusy('Đang phân tích âm thanh…');
    try { setBuf(await decodeMono(ab)); setPreviewUrl(url); setManualGap(null); }
    catch { alert('Không đọc được file âm thanh này. Hãy thử MP3 hoặc WAV.'); }
    setBusy('');
  }

  async function onUpload(file: File) {
    setBusy('Đang tải lên…');
    const ab = await file.arrayBuffer();
    const a = await act(async () => {
      const path = await uploadFile(userId, `lessons/${lessonId}`, file);
      const [rec] = await insert('audio_files', { lesson_id: lessonId, storage_path: path, filename: file.name, mime: file.type, kind: 'vocab' });
      return rec;
    }, 'Đã tải track lên');
    if (a) { setAudioId(a.id); await loadFromBuffer(ab.slice(0), URL.createObjectURL(file)); } else setBusy('');
  }

  async function onPick(id: string) {
    setAudioId(id); setBuf(null);
    if (!id) return;
    const rec = (tracks.data ?? []).find((t: any) => t.id === id);
    if (!rec) return;
    setBusy('Đang tải track…');
    try {
      const url = await signedUrl(rec.storage_path);
      const ab = await (await fetch(url)).arrayBuffer();
      await loadFromBuffer(ab, url);
    } catch (e: any) { alert(e?.message ?? 'Không tải được track'); setBusy(''); }
  }

  const player = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<number>();
  function preview(start: number, end: number) {
    if (!previewUrl) return;
    if (!player.current) player.current = new Audio();
    const a = player.current;
    window.clearTimeout(timer.current);
    a.pause();
    const go = () => { a.currentTime = start; a.play().then(() => { timer.current = window.setTimeout(() => a.pause(), (end - start) * 1000 + 40); }).catch(() => {}); };
    if (a.src !== previewUrl) { a.src = previewUrl; a.addEventListener('loadedmetadata', go, { once: true }); a.load(); } else go();
  }
  useEffect(() => () => { window.clearTimeout(timer.current); player.current?.pause(); }, []);

  const usable = rowsView.filter((r) => r.start !== '' && r.end !== '' && Number(r.end) > Number(r.start));

  async function save() {
    if (!audioId || !usable.length) return;
    await act(async () => {
      await upsert('vocabulary_audio', usable.map((r) => ({ vocabulary_id: r.word.id, audio_id: audioId, start_sec: Number(r.start), end_sec: Number(r.end), updated_at: new Date().toISOString() })), 'vocabulary_id');
      await loadWordAudio(true);
    }, `Đã gán audio cho ${usable.length} từ`);
    onClose();
  }

  const toggleEx = (id: string) => setExcluded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const setEdit = (id: string, k: 'start' | 'end', v: string) => setEdits((e) => ({ ...e, [id]: { ...e[id], [k]: v === '' ? '' : Number(v) } }));

  return (
    <Modal title="Gán audio giáo trình cho từ mới" onClose={onClose} wide>
      <div className="space-y-4 text-sm">
        <p className="text-xs text-stone-500">Tải track nghe phần từ mới (ví dụ track 1.2). App tự tìm khoảng lặng để tách từng từ rồi ghép lần lượt với danh sách từ bên dưới. Bạn nghe thử và chỉnh giây nếu cần, rồi lưu.</p>

        <div className="flex flex-wrap items-center gap-2">
          <label className="btn btn-sm cursor-pointer">⬆ Tải track từ mới (MP3/WAV/M4A)
            <input type="file" accept="audio/*,.mp3,.wav,.m4a" hidden disabled={!!busy} onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} /></label>
          {(tracks.data ?? []).length > 0 && (
            <select className="input !w-auto" value={audioId} onChange={(e) => onPick(e.target.value)}>
              <option value="">— hoặc chọn track đã tải —</option>
              {(tracks.data ?? []).map((t: any) => <option key={t.id} value={t.id}>{t.filename}</option>)}
            </select>
          )}
        </div>
        {busy && <Spinner label={busy} />}

        {buf && !busy && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Nhóm từ có trong track</label>
                <select className="input" value={cat} onChange={(e) => { setCat(e.target.value); setExcluded(new Set()); }}>
                  {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div><label className="label">Mỗi từ được đọc</label>
                <select className="input" value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
                  <option value={1}>1 lần</option><option value={2}>2 lần (lấy lần đầu)</option><option value={3}>3 lần (lấy lần đầu)</option></select></div>
              <div><label className="label">Bỏ qua mấy đoạn đầu (câu dẫn)</label>
                <input type="number" min={0} className="input" value={skip} onChange={(e) => setSkip(Math.max(0, Number(e.target.value) || 0))} /></div>
            </div>

            <div className={`rounded-xl p-3 ${segs.length === expected ? 'bg-brand-50 text-brand-800 dark:bg-brand-900 dark:text-brand-100' : 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200'}`}>
              Tìm thấy <b>{segs.length}</b> đoạn, cần <b>{expected}</b> ({list.length} từ × {repeat} lần{skip ? ` + ${skip} đoạn bỏ qua` : ''}).
              {segs.length === expected ? ' Khớp! Hãy nghe thử vài từ rồi lưu.' : ' Chưa khớp: kéo thanh độ nhạy bên dưới, hoặc tích “bỏ qua” ở những từ không có trong track, hoặc đổi số lần đọc / số đoạn bỏ qua.'}
              <div className="mt-2 flex items-center gap-2"><span className="shrink-0 text-xs">Gộp khoảng lặng ngắn hơn: {gap.toFixed(2)}s</span>
                <input type="range" min={0.1} max={1.6} step={0.05} value={gap} onChange={(e) => setManualGap(Number(e.target.value))} className="w-full" />
                {manualGap != null && <button className="btn btn-sm shrink-0" onClick={() => setManualGap(null)}>Tự động</button>}</div>
            </div>

            <div className="space-y-1">
              {rowsView.map((r, i) => {
                const ok = r.start !== '' && r.end !== '' && Number(r.end) > Number(r.start);
                return (
                  <div key={r.word.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 dark:border-stone-700">
                    <span className="w-6 shrink-0 text-xs text-stone-400">{i + 1}</span>
                    <span className="hanzi w-16 shrink-0 text-xl">{r.word.hanzi}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-stone-500">{r.word.pinyin}</span>
                    <input type="number" step={0.05} min={0} className="input !w-20 !py-1" value={r.start} onChange={(e) => setEdit(r.word.id, 'start', e.target.value)} aria-label="Bắt đầu (giây)" />
                    <input type="number" step={0.05} min={0} className="input !w-20 !py-1" value={r.end} onChange={(e) => setEdit(r.word.id, 'end', e.target.value)} aria-label="Kết thúc (giây)" />
                    <button className="btn btn-sm" disabled={!ok} onClick={() => preview(Number(r.start), Number(r.end))}>▶</button>
                    <label className="flex items-center gap-1 text-xs"><input type="checkbox" onChange={() => toggleEx(r.word.id)} /> bỏ qua</label>
                  </div>
                );
              })}
              {allInCat.filter((w) => excluded.has(w.id)).map((w) => (
                <div key={w.id} className="flex items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2 text-stone-400 dark:border-stone-600">
                  <span className="hanzi w-16 text-xl">{w.hanzi}</span><span className="flex-1 text-xs">Đang bỏ qua (không có trong track)</span>
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked onChange={() => toggleEx(w.id)} /> bỏ qua</label>
                </div>
              ))}
              {list.length === 0 && <p className="text-stone-500">Nhóm này chưa có từ nào trong bài.</p>}
            </div>

            <div className="flex justify-end gap-2">
              <button className="btn" onClick={onClose}>Hủy</button>
              <button className="btn btn-primary" disabled={!usable.length} onClick={save}>Lưu audio cho {usable.length} từ</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
