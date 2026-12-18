import { useMemo, useState } from 'react';
import { Empty, ErrorBox, Modal, Spinner } from '../components/ui';
import VocabCard from '../components/VocabCard';
import VocabForm from '../components/VocabForm';
import { remove, rows, useAct, useQ } from '../lib/api';
import { addToReview, markLearned } from '../lib/vocab';
import { mastery } from '../lib/srs';
import { download, fmtDate, fold } from '../lib/util';

const M: Record<string, { l: string; c: string }> = {
  new: { l: 'Chưa học', c: '' }, weak: { l: 'Cần củng cố', c: 'chip-warn' }, learning: { l: 'Đang học', c: '' }, good: { l: 'Nhớ tốt', c: 'chip-brand' }
};

export default function Notebook() {
  const act = useAct();
  const [search, setSearch] = useState('');
  const [book, setBook] = useState('');
  const [lesson, setLesson] = useState('');
  const [topic, setTopic] = useState('');
  const [mas, setMas] = useState('');
  const [detail, setDetail] = useState<any | null>(null);
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  const [hist, setHist] = useState<any[] | null>(null);

  const q = useQ(['notebook'], async () => {
    const [vocab, lv, lessons, books, sched] = await Promise.all([
      rows('vocabulary', (x) => x.order('created_at', { ascending: false })), rows('lesson_vocabulary'), rows('lessons'), rows('books', (x) => x.order('volume')), rows('review_schedules')
    ]);
    return { vocab, lv, lessons, books, sched: Object.fromEntries(sched.map((s: any) => [s.vocabulary_id, s])) as Record<string, any> };
  });

  const list = useMemo(() => {
    if (!q.data) return [];
    const { vocab, lv, lessons, sched } = q.data;
    const lessonBook = new Map(lessons.map((l: any) => [l.id, l.book_id]));
    const occ = new Map<string, any[]>();
    lv.forEach((x: any) => { const a = occ.get(x.vocabulary_id) ?? []; a.push(x); occ.set(x.vocabulary_id, a); });
    const f = fold(search);
    return vocab.filter((w: any) => {
      const o = occ.get(w.id) ?? [];
      if (f && !(w.hanzi.includes(search) || fold(w.pinyin).includes(f) || fold(w.meaning_vi).includes(f) || fold(w.han_viet).includes(f))) return false;
      if (book && !o.some((x) => lessonBook.get(x.lesson_id) === book)) return false;
      if (lesson && !o.some((x) => x.lesson_id === lesson)) return false;
      if (topic && w.topic !== topic) return false;
      if (mas && mastery(sched[w.id]) !== mas) return false;
      return true;
    }).map((w: any) => ({ ...w, _occ: occ.get(w.id) ?? [] }));
  }, [q.data, search, book, lesson, topic, mas]);

  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} />;
  const d = q.data!;
  const topics = Array.from(new Set(d.vocab.map((w: any) => w.topic).filter(Boolean))) as string[];
  const lessonName = (id: string) => { const l = d.lessons.find((x: any) => x.id === id); const b = d.books.find((x: any) => x.id === l?.book_id); return `Q${b?.volume ?? '?'} · ${l?.title_zh || `bài ${l?.number ?? ''}`}`; };

  function exportCsv() {
    const head = ['hanzi', 'pinyin', 'han_viet', 'meaning_vi', 'pos', 'example_zh', 'example_vi', 'topic', 'note'];
    const esc = (s: any) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    download('so-tay-tu-vung.csv', '\ufeff' + [head.join(','), ...list.map((w: any) => [w.hanzi, w.pinyin, w.han_viet, w.meaning_vi, w.pos, w.example_zh, w.example_vi, w.topic, w.personal_note].map(esc).join(','))].join('\n'), 'text/csv');
  }

  async function showHistory(w: any) {
    setHist(await rows('review_history', (x) => x.eq('vocabulary_id', w.id).order('created_at', { ascending: false })));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>Sổ tay từ vựng <span className="text-base text-stone-400">生词本</span></h1>
        <div className="flex gap-2"><button className="btn btn-sm" onClick={exportCsv} disabled={!list.length}>⬇ Xuất CSV</button><button className="btn btn-sm btn-primary" onClick={() => setEdit('new')}>+ Thêm từ</button></div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <input className="input col-span-2" placeholder="Tìm chữ Hán / pinyin / nghĩa" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" value={book} onChange={(e) => { setBook(e.target.value); setLesson(''); }}><option value="">Mọi quyển</option>{d.books.map((b: any) => <option key={b.id} value={b.id}>Quyển {b.volume}</option>)}</select>
        <select className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}><option value="">Mọi bài</option>{d.lessons.filter((l: any) => !book || l.book_id === book).map((l: any) => <option key={l.id} value={l.id}>{lessonName(l.id)}</option>)}</select>
        <select className="input" value={mas} onChange={(e) => setMas(e.target.value)}><option value="">Mọi mức nhớ</option>{Object.entries(M).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select>
        {topics.length > 0 && <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">Mọi chủ đề</option>{topics.map((t) => <option key={t}>{t}</option>)}</select>}
      </div>
      <div className="text-sm text-stone-500">{list.length}/{d.vocab.length} từ</div>
      {d.vocab.length === 0 ? <Empty title="Sổ tay trống" hint="Từ sẽ xuất hiện ở đây khi bạn nhập từ mới trong bài học hoặc lưu từ từ mục Tra cứu." />
        : list.slice(0, 300).map((w: any) => {
          const m = M[mastery(d.sched[w.id])];
          return (
            <button key={w.id} onClick={() => setDetail(w)} className="card flex w-full items-center gap-3 text-left">
              <span className="hanzi w-20 shrink-0 text-2xl">{w.hanzi}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm">{w.pinyin}{w.han_viet ? ` · ${w.han_viet}` : ''}</span><span className="block truncate text-sm text-stone-500">{w.meaning_vi}</span></span>
              <span className={`chip shrink-0 ${m.c}`}>{m.l}</span>
            </button>
          );
        })}
      {list.length > 300 && <p className="text-center text-xs text-stone-500">Hiển thị 300 từ đầu, hãy lọc để thu hẹp.</p>}

      {detail && (
        <Modal title="Chi tiết từ" onClose={() => setDetail(null)} wide>
          <VocabCard v={detail} />
          <div className="mt-4 space-y-1 text-sm"><div className="label">Xuất hiện trong ({detail._occ.length})</div>
            {detail._occ.length === 0 ? <span className="text-stone-500">Từ tự thêm, chưa gắn với bài nào.</span> : detail._occ.map((o: any) => <div key={o.id}>{lessonName(o.lesson_id)} <span className="chip">{o.category}</span></div>)}
            <div className="text-xs text-stone-500">Ngày thêm: {fmtDate(detail.created_at)} · Ôn kế tiếp: {fmtDate(d.sched[detail.id]?.due_date)}</div></div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button className="btn btn-sm" onClick={() => showHistory(detail)}>Lịch sử ôn</button>
            <button className="btn btn-sm" onClick={() => act(() => markLearned(detail.id, 'learned'), 'Đã đánh dấu đã thuộc')}>✓ Đã thuộc</button>
            <button className="btn btn-sm" onClick={() => act(() => markLearned(detail.id, 'relearn'), 'Đã đánh dấu chưa thuộc')}>↻ Chưa thuộc</button>
            <button className="btn btn-sm" onClick={() => act(() => addToReview(detail.id), 'Đã đưa vào ôn tập')}>+ Ôn tập</button>
            <button className="btn btn-sm" onClick={() => { setEdit(detail); setDetail(null); }}>Sửa</button>
            <button className="btn btn-sm btn-danger" onClick={async () => { if (window.confirm('Xóa từ khỏi sổ tay? Từ sẽ bị gỡ khỏi mọi bài và lịch ôn.')) { await act(() => remove('vocabulary', detail.id), 'Đã xóa từ'); setDetail(null); } }}>Xóa</button>
          </div>
        </Modal>
      )}
      {edit && <Modal title={edit === 'new' ? 'Thêm từ' : 'Sửa từ'} onClose={() => setEdit(null)} wide><VocabForm initial={edit === 'new' ? { content_origin: 'user' } : edit} onDone={() => setEdit(null)} /></Modal>}
      {hist && <Modal title="Lịch sử ôn tập" onClose={() => setHist(null)}>{hist.length === 0 ? <p className="text-sm text-stone-500">Chưa có lần ôn nào.</p> : hist.map((h: any) => <div key={h.id} className="text-sm">{fmtDate(h.created_at)} · {h.rating === 'easy' ? 'Dễ' : h.rating === 'hard' ? 'Khó' : 'Quên'} · khoảng cách {h.prev_interval ?? '—'}→{h.new_interval} ngày</div>)}</Modal>}
    </div>
  );
}
