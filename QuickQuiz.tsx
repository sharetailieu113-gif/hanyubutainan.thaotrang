import { useMemo, useState } from 'react';
import { insert, useAct } from '../lib/api';
import { markLearned } from '../lib/vocab';
import { shuffle } from '../lib/util';
import { playWord, useWordAudio } from '../lib/wordAudio';

type QType = 'zh2vi' | 'vi2zh' | 'py' | 'listen' | 'cloze';
interface Q { type: QType; word: any; options?: string[]; answer: string; prompt: string }

const TITLE: Record<QType, string> = {
  zh2vi: 'Nhìn chữ Hán, chọn nghĩa', vi2zh: 'Nhìn nghĩa, chọn chữ Hán', py: 'Điền pinyin có dấu thanh',
  listen: 'Nghe và chọn từ', cloze: 'Điền từ vào câu'
};

function build(words: any[], max: number): Q[] {
  const pick = (n: number, not: any, key: string) => shuffle(words.filter((w) => w.id !== not.id && w[key])).slice(0, n);
  const qs: Q[] = [];
  for (const w of shuffle(words).slice(0, max)) {
    const types: QType[] = [];
    if (w.meaning_vi && words.length >= 2) types.push('zh2vi', 'vi2zh');
    if (w.pinyin) types.push('py');
    if (words.length >= 2 && 'speechSynthesis' in window) types.push('listen');
    if (w.example_zh && w.example_zh.includes(w.hanzi) && words.length >= 2) types.push('cloze');
    if (!types.length) continue;
    const t = types[Math.floor(Math.random() * types.length)];
    if (t === 'zh2vi') qs.push({ type: t, word: w, prompt: w.hanzi, answer: w.meaning_vi, options: shuffle([w.meaning_vi, ...pick(3, w, 'meaning_vi').map((x) => x.meaning_vi)]) });
    else if (t === 'vi2zh') qs.push({ type: t, word: w, prompt: w.meaning_vi, answer: w.hanzi, options: shuffle([w.hanzi, ...pick(3, w, 'hanzi').map((x) => x.hanzi)]) });
    else if (t === 'py') qs.push({ type: t, word: w, prompt: w.hanzi, answer: w.pinyin });
    else if (t === 'listen') qs.push({ type: t, word: w, prompt: '🔊', answer: w.hanzi, options: shuffle([w.hanzi, ...pick(3, w, 'hanzi').map((x) => x.hanzi)]) });
    else qs.push({ type: 'cloze', word: w, prompt: w.example_zh.replace(w.hanzi, '＿＿'), answer: w.hanzi, options: shuffle([w.hanzi, ...pick(3, w, 'hanzi').map((x) => x.hanzi)]) });
  }
  return qs;
}

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

export default function QuickQuiz({ words, lessonId, onExit }: { words: any[]; lessonId?: string; onExit: () => void }) {
  const act = useAct();
  useWordAudio();
  const qs = useMemo(() => build(words, 10), [words]);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [res, setRes] = useState<{ q: Q; ok: boolean; given: string }[]>([]);
  const [done, setDone] = useState(false);

  if (qs.length === 0) return <div className="card">Chưa đủ dữ liệu từ vựng để tạo kiểm tra (cần ít nhất 2 từ có nghĩa hoặc pinyin). <button className="btn btn-sm ml-2" onClick={onExit}>Quay lại</button></div>;

  const q = qs[i];
  const answered = res.length > i;
  const last = res[i];

  function submit(given: string) {
    if (answered) return;
    const ok = q.type === 'py' ? norm(given) === norm(q.answer) : given === q.answer;
    setRes([...res, { q, ok, given }]);
    if (q.type === 'listen') playWord(q.word);
  }

  async function finish(all: typeof res) {
    setDone(true);
    const wrong = all.filter((r) => !r.ok).map((r) => r.q.word.id);
    await act(async () => {
      await insert('learning_sessions', { activity: 'quiz', lesson_id: lessonId ?? null, items: all.length, correct: all.length - wrong.length, detail: { wrong } });
      for (const id of wrong) await markLearned(id, 'relearn');
    });
  }

  if (done) {
    const wrong = res.filter((r) => !r.ok);
    return (
      <div className="card space-y-3">
        <h2>Kết quả: {res.length - wrong.length}/{res.length}</h2>
        {wrong.length === 0 ? <p>Tuyệt vời, không sai câu nào!</p> : (
          <>
            <p className="text-sm text-stone-500">Các từ sai đã được đưa vào danh sách cần ôn (đến hạn hôm nay).</p>
            {wrong.map((r, k) => <div key={k} className="rounded-xl border border-red-200 p-2 text-sm"><span className="hanzi text-lg">{r.q.word.hanzi}</span> {r.q.word.pinyin} – {r.q.word.meaning_vi}</div>)}
          </>
        )}
        <button className="btn btn-primary" onClick={onExit}>Xong</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><button className="btn btn-sm" onClick={onExit}>← Thoát</button><span className="text-sm text-stone-500">Câu {i + 1}/{qs.length}</span></div>
      <div className="card space-y-4 text-center">
        <div className="text-xs text-stone-500">{TITLE[q.type]}</div>
        {q.type === 'listen'
          ? <button className="btn btn-primary mx-auto text-2xl" onClick={() => playWord(q.word)}>🔊 Nghe</button>
          : <div className={`${q.type === 'vi2zh' ? 'text-2xl' : 'hanzi text-5xl'}`}>{q.prompt}</div>}
        {q.type === 'py' ? (
          <div className="mx-auto max-w-xs space-y-2">
            <input className="input text-center text-lg" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={answered} placeholder="vd: nǐ hǎo" onKeyDown={(e) => e.key === 'Enter' && submit(typed)} />
            {!answered && <button className="btn btn-primary w-full" onClick={() => submit(typed)}>Kiểm tra</button>}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options!.map((o) => {
              const state = !answered ? '' : o === q.answer ? 'border-green-600 bg-green-50 dark:bg-green-900/30' : o === last.given ? 'border-red-500 bg-red-50 dark:bg-red-900/30' : '';
              return <button key={o} disabled={answered} onClick={() => { submit(o); }} className={`btn ${q.type !== 'zh2vi' ? 'hanzi text-xl' : ''} ${state}`}>{o}</button>;
            })}
          </div>
        )}
        {answered && (
          <div className={`rounded-xl p-3 text-sm ${last.ok ? 'bg-green-50 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-200'}`}>
            {last.ok ? 'Chính xác!' : <>Đáp án: <b className={q.type === 'zh2vi' || q.type === 'py' ? '' : 'hanzi text-lg'}>{q.answer}</b></>}
            <div className="mt-1 text-stone-600 dark:text-stone-300"><span className="hanzi">{q.word.hanzi}</span> {q.word.pinyin} – {q.word.meaning_vi}</div>
          </div>
        )}
        {answered && (i < qs.length - 1
          ? <button className="btn btn-primary w-full" onClick={() => { setI(i + 1); setTyped(''); }}>Câu tiếp →</button>
          : <button className="btn btn-primary w-full" onClick={() => finish(res)}>Xem kết quả</button>)}
      </div>
    </div>
  );
}
