import { useState } from 'react';
import { Empty, Field, Modal, Spinner } from './ui';
import { insert, remove, rows, update, useAct, useQ } from '../lib/api';
import { parseLines } from '../lib/util';

const FIELDS: [string, string, boolean?][] = [
  ['structure', 'Cấu trúc'], ['formula', 'Công thức'], ['meaning', 'Ý nghĩa', true], ['usage', 'Cách sử dụng', true],
  ['conditions', 'Điều kiện sử dụng', true], ['context', 'Ngữ cảnh', true], ['comparison', 'So sánh với cấu trúc tương tự', true],
  ['vn_errors', 'Lỗi thường gặp của người Việt', true], ['practice', 'Bài tập vận dụng', true]
];
export const CONTRAST_TOPICS = ['是 và 有', '的、得、地', '会、能、可以', '再 và 又', '了、过、着', '才 và 就', '虽然 và 但是', '因为 và 所以'];

// Dùng cho điểm ngữ pháp của một bài (lessonId) hoặc mục so sánh độc lập (kind='contrast').
export default function GrammarList({ lessonId, kind = 'point' }: { lessonId?: string; kind?: 'point' | 'contrast' }) {
  const act = useAct();
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  const [seed, setSeed] = useState('');
  const q = useQ(['grammar', lessonId ?? kind], () => rows('grammar_points', (x) => {
    x = x.eq('kind', kind);
    return lessonId ? x.eq('lesson_id', lessonId).order('sort_order') : x.order('sort_order');
  }));
  if (q.isLoading) return <Spinner />;
  const list = q.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { setSeed(''); setEdit('new'); }}>+ Thêm {kind === 'contrast' ? 'chủ đề so sánh' : 'điểm ngữ pháp'}</button></div>
      {list.length === 0 && (
        <Empty title={kind === 'contrast' ? 'Chưa có chủ đề so sánh' : 'Chưa có điểm ngữ pháp cho bài này'}
          hint={kind === 'contrast' ? 'Chọn một chủ đề gợi ý để bắt đầu, nội dung do bạn nhập hoặc chép từ giáo trình.' : 'Nhập điểm ngữ pháp đúng như sách, rồi bổ sung giải thích tiếng Việt.'}>
          {kind === 'contrast' && CONTRAST_TOPICS.map((t) => <button key={t} className="btn btn-sm hanzi" onClick={() => { setSeed(t); setEdit('new'); }}>{t}</button>)}
        </Empty>
      )}
      {list.map((g: any) => (
        <div key={g.id} className="card space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h2 className="hanzi">{g.title}</h2>
            <div className="flex gap-2">{g.level && <span className="chip">{g.level}</span>}<button className="btn btn-sm" onClick={() => setEdit(g)}>Sửa</button></div>
          </div>
          {FIELDS.map(([k, l]) => g[k] ? <div key={k}><div className="label">{l}</div><p className="hanzi whitespace-pre-wrap text-sm">{g[k]}</p></div> : null)}
          {Array.isArray(g.examples) && g.examples.length > 0 && (
            <div><div className="label">Ví dụ</div>
              <div className="space-y-2">{g.examples.map((e: any, i: number) => (
                <div key={i} className="rounded-xl bg-stone-50 p-3 dark:bg-stone-900/40">
                  <div className="hanzi text-lg">{e.zh}</div>{e.pinyin && <div className="text-sm text-stone-500">{e.pinyin}</div>}
                  {e.vi && <div className="text-sm">{e.vi}</div>}{e.analysis && <div className="mt-1 text-xs text-brand-700 dark:text-brand-300">Phân tích: {e.analysis}</div>}
                </div>))}</div>
            </div>
          )}
        </div>
      ))}
      {edit && <Modal title={edit === 'new' ? 'Thêm ngữ pháp' : 'Sửa ngữ pháp'} onClose={() => setEdit(null)} wide>
        <GrammarForm g={edit === 'new' ? null : edit} seed={seed} lessonId={lessonId} kind={kind} onDone={() => setEdit(null)} act={act} />
      </Modal>}
    </div>
  );
}

function GrammarForm({ g, seed, lessonId, kind, onDone, act }: { g: any; seed: string; lessonId?: string; kind: string; onDone: () => void; act: ReturnType<typeof useAct> }) {
  const [f, setF] = useState<Record<string, any>>({
    title: seed, level: '', ...(g ?? {}),
    ex: (g?.examples ?? []).map((e: any) => [e.zh, e.pinyin ?? '', e.vi ?? '', e.analysis ?? ''].join(' | ')).join('\n')
  });
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));
  async function save() {
    if (!f.title?.trim()) return;
    const rec: any = { title: f.title.trim(), level: f.level || null, kind };
    FIELDS.forEach(([k]) => (rec[k] = f[k] || null));
    rec.examples = parseLines(f.ex).filter((l) => l[0]).map(([zh, pinyin, vi, analysis]) => ({ zh, pinyin, vi, analysis }));
    await act(async () => {
      if (g) await update('grammar_points', g.id, rec);
      else await insert('grammar_points', { ...rec, lesson_id: lessonId ?? null });
    }, 'Đã lưu ngữ pháp');
    onDone();
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2"><Field label="Tiêu đề *"><input className="input hanzi" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field></div>
        <Field label="Trình độ"><input className="input" placeholder="HSK1…" value={f.level ?? ''} onChange={(e) => set('level', e.target.value)} /></Field>
      </div>
      {FIELDS.map(([k, l, long]) => <Field key={k} label={l}>{long ? <textarea className="input" rows={2} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} /> : <input className="input" value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}</Field>)}
      <Field label="Ví dụ – mỗi dòng: tiếng Trung | pinyin | dịch | phân tích thành phần câu"><textarea className="input hanzi" rows={5} value={f.ex} onChange={(e) => set('ex', e.target.value)} /></Field>
      <div className="flex justify-between">
        {g ? <button className="btn btn-danger" onClick={async () => { if (window.confirm('Xóa mục này?')) { await act(() => remove('grammar_points', g.id), 'Đã xóa'); onDone(); } }}>Xóa</button> : <span />}
        <div className="flex gap-2"><button className="btn" onClick={onDone}>Hủy</button><button className="btn btn-primary" onClick={save}>Lưu</button></div>
      </div>
    </div>
  );
}
