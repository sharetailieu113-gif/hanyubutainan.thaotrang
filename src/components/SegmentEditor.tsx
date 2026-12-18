import { useEffect, useRef, useState } from 'react';
import { Modal } from './ui';
import { upsert, useAct } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { Seg } from '../lib/player';

// Công cụ chỉnh mốc thời gian bắt đầu/kết thúc của từng câu trên một file audio dài.
export default function SegmentEditor({ sentences, audios, urls, segs, onClose }: {
  sentences: any[]; audios: any[]; urls: Record<string, string>; segs: Record<string, Seg>; onClose: () => void;
}) {
  const act = useAct();
  const player = useRef<HTMLAudioElement>(null);
  const [audioId, setAudioId] = useState(audios[0]?.id ?? '');
  const [sel, setSel] = useState<string>(sentences[0]?.id ?? '');
  const [start, setStart] = useState('0');
  const [end, setEnd] = useState('');
  const [now, setNow] = useState(0);
  const stopAt = useRef<number | null>(null);

  useEffect(() => {
    const s = segs[sel];
    if (s) { setAudioId(s.audio_id); setStart(String(s.start_sec)); setEnd(s.end_sec == null ? '' : String(s.end_sec)); }
    else { setStart('0'); setEnd(''); }
  }, [sel, segs]);

  const el = () => player.current!;
  const onTime = () => {
    setNow(el().currentTime);
    if (stopAt.current != null && el().currentTime >= stopAt.current) { el().pause(); stopAt.current = null; }
  };
  const test = () => {
    el().currentTime = Number(start) || 0;
    stopAt.current = end !== '' ? Number(end) : null;
    el().play();
  };
  const nudge = (which: 'start' | 'end', d: number) => {
    if (which === 'start') setStart(String(Math.max(0, +((Number(start) || 0) + d).toFixed(2))));
    else setEnd(String(Math.max(0, +((Number(end) || 0) + d).toFixed(2))));
  };
  const valid = Number(start) >= 0 && (end === '' || Number(end) > Number(start));

  async function save() {
    if (!audioId) return;
    await act(() => upsert('sentence_audio_segments',
      { sentence_id: sel, audio_id: audioId, start_sec: Number(start) || 0, end_sec: end === '' ? null : Number(end), updated_at: new Date().toISOString() },
      'sentence_id'), 'Đã lưu mốc thời gian');
    const i = sentences.findIndex((s) => s.id === sel);
    if (sentences[i + 1]) {
      setSel(sentences[i + 1].id);
      // gợi ý: câu kế tiếp bắt đầu từ chỗ câu này kết thúc (người dùng vẫn phải nghe và xác nhận)
    }
  }
  async function clear() {
    const s = segs[sel];
    if (s) await act(async () => { const { error } = await supabase.from('sentence_audio_segments').delete().eq('sentence_id', sel); if (error) throw new Error(error.message); }, 'Đã gỡ audio khỏi câu');
  }

  return (
    <Modal title="Gán audio cho từng câu" onClose={onClose} wide>
      {audios.length === 0 ? <p className="text-sm text-stone-500">Hãy tải file audio của bài lên trước.</p> : (
        <div className="space-y-3">
          <select className="input" value={audioId} onChange={(e) => setAudioId(e.target.value)}>
            {audios.map((a) => <option key={a.id} value={a.id}>{a.filename}</option>)}
          </select>
          <audio ref={player} src={urls[audioId]} controls className="w-full" onTimeUpdate={onTime} preload="metadata" />
          <div className="text-center text-sm">Vị trí hiện tại: <b>{now.toFixed(2)}s</b></div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Bắt đầu (giây)</label>
              <input className="input" inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} />
              <div className="mt-1 flex gap-1"><button className="btn btn-sm" onClick={() => nudge('start', -0.1)}>−0.1</button><button className="btn btn-sm" onClick={() => nudge('start', 0.1)}>+0.1</button><button className="btn btn-sm flex-1" onClick={() => setStart(now.toFixed(2))}>Lấy vị trí hiện tại</button></div>
            </div>
            <div>
              <label className="label">Kết thúc (trống = hết file)</label>
              <input className="input" inputMode="decimal" value={end} onChange={(e) => setEnd(e.target.value)} />
              <div className="mt-1 flex gap-1"><button className="btn btn-sm" onClick={() => nudge('end', -0.1)}>−0.1</button><button className="btn btn-sm" onClick={() => nudge('end', 0.1)}>+0.1</button><button className="btn btn-sm flex-1" onClick={() => setEnd(now.toFixed(2))}>Lấy vị trí hiện tại</button></div>
            </div>
          </div>
          {!valid && <p className="text-xs text-red-600">Mốc kết thúc phải lớn hơn mốc bắt đầu.</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={test} disabled={!valid}>▶ Nghe thử đoạn này</button>
            <button className="btn btn-primary" onClick={save} disabled={!valid || !sel}>Lưu mốc cho câu đang chọn</button>
            {segs[sel] && <button className="btn btn-danger" onClick={clear}>Gỡ audio khỏi câu</button>}
          </div>

          <div className="label">Chọn câu (✓ = đã gán audio)</div>
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {sentences.map((s) => (
              <button key={s.id} onClick={() => setSel(s.id)}
                className={`flex w-full items-start gap-2 rounded-xl border p-2 text-left text-sm ${sel === s.id ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/40' : 'border-stone-200 dark:border-stone-700'}`}>
                <span>{segs[s.id] ? '✓' : '○'}</span>
                <span className="hanzi flex-1">{s.zh}</span>
                {segs[s.id] && <span className="shrink-0 text-xs text-stone-500">{Number(segs[s.id].start_sec).toFixed(1)}–{segs[s.id].end_sec == null ? '…' : Number(segs[s.id].end_sec).toFixed(1)}s</span>}
              </button>
            ))}
          </div>
          <p className="text-xs text-stone-500">Ứng dụng không tự chia audio. Hãy nghe, đặt mốc cho từng câu, rồi dùng “Nghe toàn bài” ở trang bài khóa để kiểm tra đồng bộ.</p>
        </div>
      )}
    </Modal>
  );
}
