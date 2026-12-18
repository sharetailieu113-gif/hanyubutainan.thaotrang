import { useMemo, useState } from 'react';
import { pinyin as toPinyin } from 'pinyin-pro';
import { Empty, Field, Modal, Spinner } from './ui';
import SegmentEditor from './SegmentEditor';
import WordModal from './WordModal';
import { insert, remove, rows, update, upsert, useAct, useQ, useToast } from '../lib/api';
import { useAuth } from '../lib/auth';
import { removeFile, signedUrl, uploadFile } from '../lib/storage';
import { usePlayer, Seg } from '../lib/player';
import { isHan, parseLines } from '../lib/util';
import { useSettings } from '../lib/settings';

type Mode = 'py' | 'zh' | 'all';

function tokenize(s: string, words: Set<string>) {
  const a = Array.from(s);
  const out: { t: string; han: boolean }[] = [];
  let i = 0;
  while (i < a.length) {
    if (isHan(a[i])) {
      let found = 0;
      for (let L = Math.min(6, a.length - i); L >= 1; L--) {
        if (words.has(a.slice(i, i + L).join(''))) { found = L; break; }
      }
      const L = found || 1;
      out.push({ t: a.slice(i, i + L).join(''), han: true });
      i += L;
    } else {
      let j = i;
      while (j < a.length && !isHan(a[j])) j++;
      out.push({ t: a.slice(i, j).join(''), han: false });
      i = j;
    }
  }
  return out;
}

export default function TextTab({ lessonId }: { lessonId: string }) {
  const act = useAct();
  const toast = useToast();
  const { userId } = useAuth();
  const { settings } = useSettings();
  const [mode, setMode] = useState<Mode>('all');
  const [size, setSize] = useState(Math.round(settings.fontScale * 24));
  const [word, setWord] = useState<string | null>(null);
  const [bulk, setBulk] = useState<string | null>(null); // textId đang nhập hàng loạt
  const [bulkText, setBulkText] = useState('');
  const [editS, setEditS] = useState<any | null>(null);
  const [noteS, setNoteS] = useState<any | null>(null);
  const [seg, setSeg] = useState(false);
  const [busy, setBusy] = useState(false);

  const texts = useQ(['texts', lessonId], () => rows('lesson_texts', (q) => q.eq('lesson_id', lessonId).order('sort_order')));
  const sentences = useQ(['sentences', lessonId], () => rows('lesson_sentences', (q) => q.eq('lesson_id', lessonId).order('idx')));
  const audios = useQ(['audios', lessonId], () => rows('audio_files', (q) => q.eq('lesson_id', lessonId).order('created_at')));
  const segsQ = useQ(['segs', lessonId], async () => {
    const ids = (sentences.data ?? []).map((s: any) => s.id);
    if (!ids.length) return [];
    return rows('sentence_audio_segments', (q) => q.in('sentence_id', ids));
  }, sentences.isSuccess);
  const notes = useQ(['snotes', lessonId], async () => {
    const ids = (sentences.data ?? []).map((s: any) => s.id);
    if (!ids.length) return [];
    return rows('personal_notes', (q) => q.eq('target_type', 'sentence').in('target_id', ids));
  }, sentences.isSuccess);
  const vocab = useQ(['vocab-words'], () => rows('vocabulary'));
  const urlsQ = useQ(['audio-urls', (audios.data ?? []).map((a: any) => a.id).join(',')], async () => {
    const m: Record<string, string> = {};
    for (const a of audios.data ?? []) m[a.id] = await signedUrl(a.storage_path, 6 * 3600);
    return m;
  }, audios.isSuccess);

  const words = useMemo(() => new Set<string>((vocab.data ?? []).map((v: any) => v.hanzi)), [vocab.data]);
  const segMap = useMemo(() => Object.fromEntries((segsQ.data ?? []).map((s: any) => [s.sentence_id, s as Seg])), [segsQ.data]);
  const noteMap = useMemo(() => Object.fromEntries((notes.data ?? []).map((n: any) => [n.target_id, n])), [notes.data]);
  const order = useMemo(() => (sentences.data ?? []).map((s: any) => s.id), [sentences.data]);
  const urls = urlsQ.data ?? {};
  const player = usePlayer(urls, segMap, order, toast.err);
  const fullAudio = (audios.data ?? []).find((a: any) => a.kind === 'full');
  const showPy = mode !== 'zh';
  const showVi = mode === 'all';

  async function addText() {
    const n = (texts.data?.length ?? 0) + 1;
    await act(() => insert('lesson_texts', { lesson_id: lessonId, label: `课文 ${n}`, sort_order: n }), 'Đã thêm bài khóa');
  }

  async function importBulk(textId: string) {
    const lines = parseLines(bulkText).filter((l) => l[0]);
    if (!lines.length) return;
    const start = (sentences.data ?? []).filter((s: any) => s.text_id === textId).length;
    await act(() => insert('lesson_sentences', lines.map(([zh, py, vi], i) => {
      const auto = !py;
      return { text_id: textId, lesson_id: lessonId, idx: start + i, zh, pinyin: py || toPinyin(zh, { toneType: 'symbol' }), vi: vi || null, pinyin_verified: !auto };
    })), `Đã thêm ${lines.length} câu`);
    setBulk(null); setBulkText('');
  }

  async function uploadAudio(file: File, kind: 'full' | 'sentence', sentenceId?: string) {
    setBusy(true);
    await act(async () => {
      const path = await uploadFile(userId, `lessons/${lessonId}`, file);
      const [a] = await insert('audio_files', { lesson_id: lessonId, storage_path: path, filename: file.name, mime: file.type, kind });
      if (sentenceId) await upsert('sentence_audio_segments', { sentence_id: sentenceId, audio_id: a.id, start_sec: 0, end_sec: null }, 'sentence_id');
    }, 'Đã tải audio lên');
    setBusy(false);
  }

  async function delAudio(a: any) {
    if (!window.confirm(`Xóa file audio “${a.filename}”? Các câu đã gán sẽ mất audio.`)) return;
    await act(async () => { await removeFile(a.storage_path).catch(() => {}); await remove('audio_files', a.id); }, 'Đã xóa audio');
  }

  async function toggleFav(s: any) {
    const n = noteMap[s.id];
    await act(() => upsert('personal_notes', { target_type: 'sentence', target_id: s.id, body: n?.body ?? null, is_favorite: !n?.is_favorite, updated_at: new Date().toISOString() }, 'user_id,target_type,target_id'));
  }

  if (texts.isLoading || sentences.isLoading) return <Spinner />;

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển đọc */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {([['py', 'Hán + Pinyin'], ['zh', 'Chỉ chữ Hán'], ['all', 'Hán + Pinyin + Dịch']] as [Mode, string][]).map(([m, l]) => (
            <button key={m} className={`btn btn-sm ${mode === m ? 'btn-primary' : ''}`} onClick={() => setMode(m)}>{l}</button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-xs">Cỡ chữ
            <input type="range" min={16} max={44} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fullAudio && <button className="btn btn-sm btn-primary" onClick={() => player.playFull(fullAudio.id)}>▶ Nghe toàn bài</button>}
          <button className="btn btn-sm" onClick={player.playSequence}>▶ Phát lần lượt từng câu</button>
          <button className="btn btn-sm" onClick={player.toggle}>{player.playing ? '⏸ Tạm dừng' : '⏯ Tiếp tục'}</button>
          <button className="btn btn-sm" onClick={player.stop}>⏹ Dừng</button>
          <select className="input !min-h-[36px] !w-auto !py-0 text-xs" value={player.rate} onChange={(e) => player.setRate(Number(e.target.value))}>
            {[0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={r}>{r}x</option>)}
          </select>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={player.auto} onChange={(e) => player.setAuto(e.target.checked)} /> Tự chuyển câu kế</label>
        </div>
      </div>

      {/* Quản lý audio */}
      <div className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Audio bài khóa</h2>
          <div className="flex flex-wrap gap-2">
            <label className="btn btn-sm cursor-pointer">⬆ Tải audio toàn bài (MP3/WAV/M4A)
              <input type="file" accept="audio/*,.mp3,.wav,.m4a" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && uploadAudio(e.target.files[0], 'full')} /></label>
            <button className="btn btn-sm" onClick={() => setSeg(true)} disabled={!sentences.data?.length}>⏱ Gán audio cho từng câu</button>
          </div>
        </div>
        {busy && <Spinner label="Đang tải lên…" />}
        {(audios.data ?? []).length === 0 ? <p className="text-sm text-stone-500">Chưa có dữ liệu audio cho bài này.</p> : (
          <ul className="space-y-1 text-sm">
            {(audios.data ?? []).map((a: any) => (
              <li key={a.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{a.kind === 'full' ? '🎧' : '🔈'} {a.filename}</span>
                <button className="btn btn-sm btn-danger" onClick={() => delAudio(a)}>Xóa</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bài khóa */}
      {(texts.data ?? []).length === 0 ? (
        <Empty title="Chưa có bài khóa" hint="Thêm bài khóa rồi nhập câu (dán nhiều dòng theo dạng: 汉字 | pinyin | nghĩa tiếng Việt). Nội dung do bạn nhập từ giáo trình, ứng dụng không tự soạn.">
          <button className="btn btn-primary" onClick={addText}>+ Thêm bài khóa</button>
        </Empty>
      ) : (
        <>
          {(texts.data ?? []).map((t: any) => {
            const list = (sentences.data ?? []).filter((s: any) => s.text_id === t.id);
            return (
              <div key={t.id} className="card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="hanzi">{t.label}</h2>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => { setBulk(t.id); setBulkText(''); }}>+ Nhập câu</button>
                    <button className="btn btn-sm btn-danger" onClick={() => window.confirm('Xóa bài khóa này và mọi câu trong đó?') && act(() => remove('lesson_texts', t.id), 'Đã xóa')}>Xóa</button>
                  </div>
                </div>
                {list.length === 0 && <p className="text-sm text-stone-500">Chưa có câu nào.</p>}
                {list.map((s: any) => {
                  const n = noteMap[s.id];
                  const active = player.cur === s.id;
                  return (
                    <div key={s.id} className={`rounded-2xl border p-3 ${active ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-stone-200 dark:border-stone-700'}`}>
                      <div className="flex items-start gap-2">
                        <button className="btn btn-sm shrink-0" onClick={() => player.playSentence(s.id)} title={segMap[s.id] ? 'Nghe câu này' : 'Câu chưa có audio'} disabled={!segMap[s.id]}>🔊</button>
                        <div className="min-w-0 flex-1">
                          {s.speaker && <span className="chip mr-2">{s.speaker}</span>}
                          <div className="hanzi leading-relaxed" style={{ fontSize: size }}>
                            {tokenize(s.zh, words).map((tk, i) => tk.han
                              ? <button key={i} onClick={() => setWord(tk.t)} className={words.has(tk.t) ? 'underline decoration-brand-500 decoration-dotted underline-offset-4' : ''}>{tk.t}</button>
                              : <span key={i}>{tk.t}</span>)}
                          </div>
                          {showPy && s.pinyin && <div className="text-stone-500" style={{ fontSize: Math.max(13, size * 0.6) }}>{s.pinyin}{s.pinyin_verified === false && <span className="chip chip-warn ml-2">pinyin tự động, chưa kiểm</span>}</div>}
                          {showVi && s.vi && <div style={{ fontSize: Math.max(13, size * 0.6) }}>{s.vi}</div>}
                          {n?.body && <div className="mt-1 rounded-lg bg-amber-50 p-2 text-sm dark:bg-amber-900/20">📝 {n.body}</div>}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          <button className="btn btn-sm" onClick={() => toggleFav(s)} aria-label="Yêu thích">{n?.is_favorite ? '★' : '☆'}</button>
                          <button className="btn btn-sm" onClick={() => setNoteS(s)} aria-label="Ghi chú">📝</button>
                          <button className="btn btn-sm" onClick={() => setEditS(s)} aria-label="Sửa">✎</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
          <button className="btn" onClick={addText}>+ Thêm bài khóa (课文 mới)</button>
        </>
      )}

      {bulk && (
        <Modal title="Nhập câu bài khóa" onClose={() => setBulk(null)}>
          <p className="mb-2 text-xs text-stone-500">Mỗi dòng một câu: <code>汉字 | pinyin | nghĩa tiếng Việt</code>. Nếu bỏ trống pinyin, máy sẽ gợi ý và đánh dấu “chưa kiểm” để bạn đối chiếu với sách.</p>
          <textarea className="input hanzi" rows={10} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder="你好！ | Nǐ hǎo! | Xin chào!" />
          <div className="mt-3 flex justify-end gap-2"><button className="btn" onClick={() => setBulk(null)}>Hủy</button><button className="btn btn-primary" onClick={() => importBulk(bulk)}>Lưu</button></div>
        </Modal>
      )}
      {editS && <SentenceEdit s={editS} onClose={() => setEditS(null)} onAudio={(f) => uploadAudio(f, 'sentence', editS.id)} />}
      {noteS && <NoteEdit s={noteS} note={noteMap[noteS.id]} onClose={() => setNoteS(null)} />}
      {word && <WordModal token={word} onClose={() => setWord(null)} />}
      {seg && <SegmentEditor sentences={sentences.data ?? []} audios={audios.data ?? []} urls={urls} segs={segMap} onClose={() => setSeg(false)} />}
    </div>
  );
}

function SentenceEdit({ s, onClose, onAudio }: { s: any; onClose: () => void; onAudio: (f: File) => void }) {
  const act = useAct();
  const [f, setF] = useState({ speaker: s.speaker ?? '', zh: s.zh, pinyin: s.pinyin ?? '', vi: s.vi ?? '' });
  return (
    <Modal title="Sửa câu" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Người nói (nếu là hội thoại)"><input className="input" value={f.speaker} onChange={(e) => setF({ ...f, speaker: e.target.value })} /></Field>
        <Field label="Tiếng Trung"><textarea className="input hanzi" rows={2} value={f.zh} onChange={(e) => setF({ ...f, zh: e.target.value })} /></Field>
        <Field label="Pinyin"><textarea className="input" rows={2} value={f.pinyin} onChange={(e) => setF({ ...f, pinyin: e.target.value })} /></Field>
        <Field label="Dịch tiếng Việt"><textarea className="input" rows={2} value={f.vi} onChange={(e) => setF({ ...f, vi: e.target.value })} /></Field>
        <label className="btn btn-sm cursor-pointer">⬆ Tải audio riêng cho câu này
          <input type="file" accept="audio/*" hidden onChange={(e) => { if (e.target.files?.[0]) { onAudio(e.target.files[0]); onClose(); } }} /></label>
        <div className="flex justify-between gap-2">
          <button className="btn btn-danger" onClick={async () => { if (window.confirm('Xóa câu này?')) { await act(() => remove('lesson_sentences', s.id), 'Đã xóa câu'); onClose(); } }}>Xóa câu</button>
          <div className="flex gap-2"><button className="btn" onClick={onClose}>Hủy</button>
            <button className="btn btn-primary" onClick={async () => { await act(() => update('lesson_sentences', s.id, { speaker: f.speaker || null, zh: f.zh, pinyin: f.pinyin || null, vi: f.vi || null, pinyin_verified: true }), 'Đã lưu'); onClose(); }}>Lưu</button></div>
        </div>
      </div>
    </Modal>
  );
}

function NoteEdit({ s, note, onClose }: { s: any; note?: any; onClose: () => void }) {
  const act = useAct();
  const [body, setBody] = useState(note?.body ?? '');
  return (
    <Modal title="Ghi chú cho câu" onClose={onClose}>
      <div className="hanzi mb-2 text-lg">{s.zh}</div>
      <textarea className="input" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="mt-3 flex justify-end gap-2"><button className="btn" onClick={onClose}>Hủy</button>
        <button className="btn btn-primary" onClick={async () => { await act(() => upsert('personal_notes', { target_type: 'sentence', target_id: s.id, body: body || null, is_favorite: note?.is_favorite ?? false, updated_at: new Date().toISOString() }, 'user_id,target_type,target_id'), 'Đã lưu ghi chú'); onClose(); }}>Lưu</button></div>
    </Modal>
  );
}
