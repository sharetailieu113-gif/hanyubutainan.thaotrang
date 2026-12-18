import { useState } from 'react';
import { Empty, Field, Modal, Spinner, Tabs } from './ui';
import { insert, remove, rows, update, useAct, useQ } from '../lib/api';
import { useAuth } from '../lib/auth';
import { uploadFile, useSignedUrl } from '../lib/storage';
import { setProgress } from '../lib/progress';
import { useSessionTimer } from '../lib/session';
import { fmtDate, parseLines } from '../lib/util';

const norm = (s: string) => s.replace(/[\s，。！？、,.!?；;：:]/g, '').toLowerCase();
export const isRight = (q: any, given: string) =>
  (q.answer ?? '').split('/').some((a: string) => norm(a) === norm(given)) && norm(given) !== '';

function QImage({ path }: { path: string }) {
  const { data } = useSignedUrl(path);
  return data ? <img src={data} alt="Hình minh họa" className="max-h-60 rounded-xl" /> : null;
}

export default function ExerciseTab({ lessonId }: { lessonId: string }) {
  const act = useAct();
  const [origin, setOrigin] = useState<'book' | 'extra'>('book');
  const [doing, setDoing] = useState<any | null>(null);
  const [managing, setManaging] = useState<any | null>(null);
  const exs = useQ(['exercises', lessonId], () => rows('exercises', (q) => q.eq('lesson_id', lessonId).order('sort_order')));
  const attempts = useQ(['attempts', lessonId], async () => {
    const ids = (exs.data ?? []).map((e: any) => e.id);
    return ids.length ? rows('exercise_attempts', (q) => q.in('exercise_id', ids).order('created_at', { ascending: false })) : [];
  }, exs.isSuccess);

  if (exs.isLoading) return <Spinner />;
  if (doing) return <DoExercise ex={doing} lessonId={lessonId} onExit={() => setDoing(null)} />;
  const list = (exs.data ?? []).filter((e: any) => e.origin === origin);

  async function addSet() {
    const title = window.prompt('Tên bài tập (ví dụ: 练习一 / 完成对话)');
    if (title) await act(() => insert('exercises', { lesson_id: lessonId, title, origin, sort_order: (exs.data?.length ?? 0) + 1 }), 'Đã thêm bài tập');
  }

  return (
    <div className="space-y-4">
      <Tabs value={origin} onChange={setOrigin} items={[{ id: 'book', label: 'Bài tập trong sách' }, { id: 'extra', label: '额外练习 (bổ sung)' }]} />
      {origin === 'extra' && <p className="text-xs text-stone-500">Bài tập bổ sung do bạn tự thêm, được tách riêng khỏi bài tập gốc của sách.</p>}
      <div className="flex justify-end"><button className="btn btn-primary" onClick={addSet}>+ Thêm bộ bài tập</button></div>
      {list.length === 0 && <Empty title="Chưa có bài tập" hint="Nhập đúng đề, thứ tự và phương án như trong sách. Ứng dụng không tự thay bằng bài do AI soạn." />}
      {list.map((e: any) => {
        const att = (attempts.data ?? []).filter((a: any) => a.exercise_id === e.id);
        return (
          <div key={e.id} className="card space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="hanzi">{e.title}</h2>
              <div className="flex gap-2"><button className="btn btn-sm" onClick={() => setManaging(e)}>Quản lý câu hỏi</button><button className="btn btn-sm btn-primary" onClick={() => setDoing(e)}>Làm bài</button></div>
            </div>
            {att.length > 0 && <div className="text-sm text-stone-500">Lần gần nhất: {att[0].score}/{att[0].total} ({fmtDate(att[0].created_at)}) · {att.length} lần làm</div>}
          </div>
        );
      })}
      {managing && <Manage ex={managing} onClose={() => setManaging(null)} />}
    </div>
  );
}

function Manage({ ex, onClose }: { ex: any; onClose: () => void }) {
  const act = useAct();
  const { userId } = useAuth();
  const [bulk, setBulk] = useState('');
  const qs = useQ(['questions', ex.id], () => rows('exercise_questions', (q) => q.eq('exercise_id', ex.id).order('idx')));

  async function importBulk() {
    const lines = parseLines(bulk).filter((l) => l[0]);
    const start = qs.data?.length ?? 0;
    await act(() => insert('exercise_questions', lines.map(([prompt, opts, answer, explanation, kind], i) => {
      const options = opts ? opts.split(';').map((x) => x.trim()).filter(Boolean) : [];
      const k = ['choice', 'fill', 'free'].includes(kind) ? kind : options.length ? 'choice' : answer ? 'fill' : 'free';
      return { exercise_id: ex.id, idx: start + i, prompt, kind: k, options, answer: answer || null, explanation: explanation || null };
    })), `Đã thêm ${lines.length} câu`);
    setBulk('');
  }
  async function img(q: any, file: File) {
    await act(async () => update('exercise_questions', q.id, { image_path: await uploadFile(userId, `exercises/${ex.id}`, file) }), 'Đã gắn hình');
  }

  return (
    <Modal title={`Câu hỏi – ${ex.title}`} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="space-y-2">
          {(qs.data ?? []).map((q: any) => (
            <div key={q.id} className="rounded-xl border border-stone-200 p-3 text-sm dark:border-stone-700">
              <div className="flex justify-between gap-2"><div><b>{q.idx + 1}.</b> <span className="hanzi">{q.prompt}</span></div><span className="chip">{q.kind}</span></div>
              {q.options?.length > 0 && <div className="hanzi text-stone-500">{q.options.join('  ·  ')}</div>}
              <div className="text-xs text-stone-500">Đáp án: {q.answer ?? '—'}</div>
              {q.image_path && <QImage path={q.image_path} />}
              <div className="mt-2 flex gap-2">
                <label className="btn btn-sm cursor-pointer">🖼 Hình<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && img(q, e.target.files[0])} /></label>
                <button className="btn btn-sm" onClick={async () => { const p = window.prompt('Sửa đề bài', q.prompt); if (p) await act(() => update('exercise_questions', q.id, { prompt: p }), 'Đã sửa'); }}>Sửa đề</button>
                <button className="btn btn-sm" onClick={async () => { const p = window.prompt('Sửa đáp án (nhiều đáp án cách nhau bằng /)', q.answer ?? ''); if (p !== null) await act(() => update('exercise_questions', q.id, { answer: p || null }), 'Đã sửa'); }}>Sửa đáp án</button>
                <button className="btn btn-sm btn-danger" onClick={() => act(() => remove('exercise_questions', q.id), 'Đã xóa')}>Xóa</button>
              </div>
            </div>
          ))}
        </div>
        <Field label="Nhập câu hỏi – mỗi dòng: đề bài | phương án A;B;C;D | đáp án | giải thích | (choice/fill/free)">
          <textarea className="input hanzi" rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder="他___中国人。 | 是;有;在;的 | 是 | 是 dùng để nối danh từ" />
        </Field>
        <p className="text-xs text-stone-500">Có phương án → trắc nghiệm; chỉ có đáp án → điền; ghi “free” ở cột cuối → tự luận (đối chiếu đáp án tham khảo).</p>
        <div className="flex justify-between">
          <button className="btn btn-danger" onClick={async () => { if (window.confirm('Xóa cả bộ bài tập này?')) { await act(() => remove('exercises', ex.id), 'Đã xóa'); onClose(); } }}>Xóa bộ bài tập</button>
          <button className="btn btn-primary" onClick={importBulk} disabled={!bulk.trim()}>Thêm câu hỏi</button>
        </div>
      </div>
    </Modal>
  );
}

function DoExercise({ ex, lessonId, onExit }: { ex: any; lessonId: string; onExit: () => void }) {
  const act = useAct();
  useSessionTimer('exercise', lessonId);
  const qs = useQ(['questions', ex.id], () => rows('exercise_questions', (q) => q.eq('exercise_id', ex.id).order('idx')));
  const [ans, setAns] = useState<Record<string, string>>({});
  const [self, setSelf] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState(false);
  if (qs.isLoading) return <Spinner />;
  const list = qs.data ?? [];

  const correct = (q: any) => (q.kind === 'free' ? !!self[q.id] : isRight(q, ans[q.id] ?? ''));

  async function submit() {
    setDone(true);
    const wrong = list.filter((q: any) => !correct(q)).map((q: any) => q.id);
    await act(async () => {
      await insert('exercise_attempts', { exercise_id: ex.id, score: list.length - wrong.length, total: list.length, wrong, answers: ans });
      await insert('learning_sessions', { activity: 'exercise', lesson_id: lessonId, items: list.length, correct: list.length - wrong.length });
      await setProgress(lessonId, 'exercise', 'doing', 50);
    }, 'Đã lưu kết quả');
  }

  const score = list.filter(correct).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><button className="btn btn-sm" onClick={onExit}>← Quay lại</button><h2 className="hanzi">{ex.title}</h2><span /></div>
      {list.length === 0 && <Empty title="Bộ bài tập chưa có câu hỏi" />}
      {list.map((q: any) => {
        const ok = done && correct(q);
        return (
          <div key={q.id} className={`card space-y-2 ${done ? (ok ? 'border-green-500' : 'border-red-400') : ''}`}>
            <div><b>{q.idx + 1}.</b> <span className="hanzi text-lg">{q.prompt}</span></div>
            {q.image_path && <QImage path={q.image_path} />}
            {q.kind === 'choice' && (
              <div className="grid gap-2 sm:grid-cols-2">{q.options.map((o: string) => (
                <button key={o} disabled={done} onClick={() => setAns({ ...ans, [q.id]: o })}
                  className={`btn hanzi justify-start ${ans[q.id] === o ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/40' : ''}`}>{o}</button>))}</div>
            )}
            {q.kind === 'fill' && <input className="input hanzi" disabled={done} value={ans[q.id] ?? ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} />}
            {q.kind === 'free' && <textarea className="input hanzi" rows={3} disabled={done} value={ans[q.id] ?? ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} />}
            {done && (
              <div className="rounded-xl bg-stone-50 p-3 text-sm dark:bg-stone-900/40">
                {q.kind !== 'free' && <div>{ok ? '✅ Đúng' : '❌ Sai'} · Đáp án: <b className="hanzi">{q.answer ?? '—'}</b></div>}
                {q.kind === 'free' && (<><div>Đáp án tham khảo: <b className="hanzi">{q.answer ?? '(sách không có đáp án)'}</b></div>
                  <label className="mt-1 flex items-center gap-2"><input type="checkbox" checked={!!self[q.id]} onChange={(e) => setSelf({ ...self, [q.id]: e.target.checked })} /> Tôi tự đánh giá là đúng</label></>)}
                {q.explanation && <div className="mt-1 text-stone-600 dark:text-stone-300">Giải thích: {q.explanation}</div>}
              </div>
            )}
          </div>
        );
      })}
      {list.length > 0 && !done && <button className="btn btn-primary w-full" onClick={submit}>Nộp bài & chấm điểm</button>}
      {done && <div className="card text-center"><div className="text-2xl font-semibold">{score}/{list.length}</div><p className="text-sm text-stone-500">Câu tự luận: tích ô tự đánh giá để cập nhật điểm hiển thị (điểm đã lưu tính theo lúc nộp).</p><button className="btn btn-primary mt-2" onClick={onExit}>Xong</button></div>}
    </div>
  );
}
