import { useState } from 'react';
import VocabCard from './VocabCard';
import { Progress } from './ui';
import { useAct } from '../lib/api';
import { markLearned } from '../lib/vocab';
import { setProgress } from '../lib/progress';
import { useSessionTimer } from '../lib/session';

// Chế độ học từng từ một.
export default function StudyCards({ words, schedules, lessonId, onExit }: {
  words: any[]; schedules: Record<string, any>; lessonId?: string; onExit: () => void;
}) {
  const act = useAct();
  useSessionTimer('vocab', lessonId);
  const [i, setI] = useState(0);
  const [showPy, setShowPy] = useState(true);
  const [showMean, setShowMean] = useState(false);
  const [jump, setJump] = useState(false);
  const [marked, setMarked] = useState<Record<string, 'learned' | 'relearn'>>({});
  const w = words[i];
  if (!w) return null;

  const go = (n: number) => { setI(Math.max(0, Math.min(words.length - 1, n))); setShowMean(false); };

  async function mark(status: 'learned' | 'relearn') {
    const next: Record<string, 'learned' | 'relearn'> = { ...marked, [w.id]: status };
    const ok = await act(async () => {
      await markLearned(w.id, status);
      if (lessonId) {
        const learned = words.filter((x) => (next[x.id] ?? schedules[x.id]?.status) === 'learned').length;
        await setProgress(lessonId, 'vocab', learned >= words.length ? 'done' : 'doing', Math.round((learned / words.length) * 100));
      }
      return true;
    });
    if (ok) { setMarked(next); if (i < words.length - 1) go(i + 1); }
  }

  const cur = marked[w.id] ?? schedules[w.id]?.status;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button className="btn btn-sm" onClick={onExit}>← Danh sách</button>
        <div className="flex-1"><Progress value={((i + 1) / words.length) * 100} /></div>
        <button className="btn btn-sm" onClick={() => setJump(!jump)}>{i + 1}/{words.length}</button>
      </div>
      {jump && (
        <div className="card flex flex-wrap gap-2">
          {words.map((x, n) => (
            <button key={x.id} onClick={() => { go(n); setJump(false); }}
              className={`hanzi min-h-[44px] rounded-xl border px-3 text-lg ${n === i ? 'border-brand-600 bg-brand-50 dark:bg-brand-900' : 'border-stone-300 dark:border-stone-600'}`}>{x.hanzi}</button>
          ))}
        </div>
      )}
      <div className="card">
        <div className="mb-3 flex flex-wrap justify-center gap-2">
          <button className="btn btn-sm" onClick={() => setShowPy(!showPy)}>{showPy ? 'Ẩn' : 'Hiện'} pinyin</button>
          <button className="btn btn-sm" onClick={() => setShowMean(!showMean)}>{showMean ? 'Ẩn' : 'Hiện'} nghĩa & chi tiết</button>
          {cur && <span className={`chip ${cur === 'learned' ? 'chip-brand' : 'chip-warn'}`}>{cur === 'learned' ? 'Đã thuộc' : 'Cần học lại'}</span>}
        </div>
        <VocabCard v={w} showMeaning={showMean} showPinyin={showPy} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-danger" onClick={() => mark('relearn')}>↻ Cần học lại</button>
        <button className="btn btn-primary" onClick={() => mark('learned')}>✓ Đã thuộc</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button className="btn" onClick={() => go(i - 1)} disabled={i === 0}>← Từ trước</button>
        <button className="btn" onClick={() => go(i + 1)} disabled={i === words.length - 1}>Từ tiếp theo →</button>
      </div>
    </div>
  );
}
