import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, ErrorBox, Progress, Spinner } from '../components/ui';
import VocabCard from '../components/VocabCard';
import { insert, rows, update, useAct, useQ } from '../lib/api';
import { applyRating, Rating, SrsState } from '../lib/srs';
import { addDays, shuffle, ymd } from '../lib/util';
import { playWord, useWordAudio } from '../lib/wordAudio';
import { useSessionTimer } from '../lib/session';

type Filter = 'due' | 'all' | 'book' | 'lesson' | 'hard' | 'forgot' | 'random';

export default function Review() {
  const act = useAct();
  useSessionTimer('review');
  useWordAudio();
  const [filter, setFilter] = useState<Filter>('due');
  const [book, setBook] = useState('');
  const [lesson, setLesson] = useState('');
  const [queue, setQueue] = useState<any[] | null>(null);
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [stats, setStats] = useState({ forget: 0, hard: 0, easy: 0 });

  const q = useQ(['review-data'], async () => {
    const [sched, vocab, lv, lessons, books] = await Promise.all([rows('review_schedules'), rows('vocabulary'), rows('lesson_vocabulary'), rows('lessons'), rows('books', (x) => x.order('volume'))]);
    return { sched, vocab: new Map(vocab.map((v: any) => [v.id, v])), lv, lessons, books };
  });

  const today = ymd();
  const pool = useMemo(() => {
    if (!q.data) return [];
    const { sched, lv, lessons } = q.data;
    const lessonBook = new Map(lessons.map((l: any) => [l.id, l.book_id]));
    const inLesson = (vid: string, pred: (x: any) => boolean) => lv.some((x: any) => x.vocabulary_id === vid && pred(x));
    let s = sched.filter((x: any) => q.data!.vocab.has(x.vocabulary_id));
    if (filter === 'due') s = s.filter((x: any) => x.due_date <= today);
    if (filter === 'book' && book) s = s.filter((x: any) => inLesson(x.vocabulary_id, (l) => lessonBook.get(l.lesson_id) === book));
    if (filter === 'lesson' && lesson) s = s.filter((x: any) => inLesson(x.vocabulary_id, (l) => l.lesson_id === lesson));
    if (filter === 'hard') s = s.filter((x: any) => x.status === 'relearn' || x.lapses > 0 || Number(x.ease) < 2.2);
    if (filter === 'forgot') s = s.filter((x: any) => x.last_rating === 'forget' || x.status === 'relearn');
    if (filter === 'random') s = shuffle(s).slice(0, 20);
    return s;
  }, [q.data, filter, book, lesson, today]);

  const dueCount = q.data?.sched.filter((x: any) => x.due_date <= today).length ?? 0;

  function start() {
    setQueue(filter === 'random' ? pool : shuffle(pool)); setI(0); setShow(false); setStats({ forget: 0, hard: 0, easy: 0 });
  }

  async function rate(r: Rating) {
    const card = queue![i];
    const wasDue = card.due_date <= today;
    const cur: SrsState = { step: card.step ?? 0, interval: card.interval_days ?? 1, ease: Number(card.ease ?? 2.5), reps: card.reps ?? 0, lapses: card.lapses ?? 0 };
    const next = wasDue ? applyRating(cur, r) : cur;
    const ok = await act(async () => {
      await insert('review_history', { vocabulary_id: card.vocabulary_id, rating: r, prev_interval: card.interval_days, new_interval: next.interval });
      if (wasDue) {
        await update('review_schedules', card.id, {
          step: next.step, interval_days: next.interval, ease: next.ease, reps: next.reps, lapses: next.lapses,
          due_date: addDays(today, next.interval), last_rating: r, status: r === 'forget' ? 'relearn' : 'learned', updated_at: new Date().toISOString()
        });
      }
      return true;
    });
    if (!ok) return;
    setStats((s) => ({ ...s, [r]: s[r] + 1 }));
    // Quên → hỏi lại một lần nữa ở cuối phiên
    if (r === 'forget' && wasDue) setQueue((qq) => [...qq!, { ...card, _again: true }]);
    setI(i + 1); setShow(false);
  }

  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} />;
  const d = q.data!;

  if (queue) {
    const card = queue[i];
    if (!card) {
      return (
        <div className="card space-y-3 text-center">
          <h2>Hoàn thành phiên ôn 🎉</h2>
          <p className="text-sm">Dễ: {stats.easy} · Khó: {stats.hard} · Quên: {stats.forget}</p>
          <button className="btn btn-primary" onClick={() => { setQueue(null); }}>Xong</button>
        </div>
      );
    }
    const v = d.vocab.get(card.vocabulary_id);
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3"><button className="btn btn-sm" onClick={() => setQueue(null)}>← Thoát</button><div className="flex-1"><Progress value={(i / queue.length) * 100} /></div><span className="text-sm text-stone-500">{i + 1}/{queue.length}</span></div>
        <div className="card min-h-[260px]">
          {!show ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-4">
              <div className="hanzi text-7xl">{v.hanzi}</div>
              <button className="btn btn-sm" onClick={() => playWord(v)}>🔊 Nghe</button>
              <p className="text-xs text-stone-500">Hãy tự nhớ nghĩa và pinyin trước khi lật thẻ.</p>
            </div>
          ) : <VocabCard v={v} />}
        </div>
        {!show ? <button className="btn btn-primary w-full" onClick={() => setShow(true)}>Hiện đáp án</button> : (
          <div className="grid grid-cols-3 gap-2">
            <button className="btn btn-danger" onClick={() => rate('forget')}>Quên<br /><span className="text-[10px] font-normal">ôn lại sớm</span></button>
            <button className="btn" onClick={() => rate('hard')}>Khó<br /><span className="text-[10px] font-normal">rút ngắn</span></button>
            <button className="btn btn-primary" onClick={() => rate('easy')}>Dễ<br /><span className="text-[10px] font-normal">kéo dài</span></button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1>Ôn tập hôm nay <span className="text-base text-stone-400">每日复习</span></h1>
      <div className="card text-center">
        <div className="text-4xl font-semibold text-brand-700 dark:text-brand-300">{dueCount}</div>
        <div className="text-sm text-stone-500">từ đến hạn hôm nay · {d.sched.length} từ trong hệ thống ôn tập</div>
      </div>
      <div className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          {([['due', 'Đến hạn'], ['all', 'Tất cả'], ['book', 'Theo sách'], ['lesson', 'Theo bài'], ['hard', 'Từ khó'], ['forgot', 'Từ đã quên'], ['random', 'Ngẫu nhiên (20)']] as [Filter, string][]).map(([k, l]) => (
            <button key={k} className={`btn btn-sm ${filter === k ? 'btn-primary' : ''}`} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {filter === 'book' && <select className="input" value={book} onChange={(e) => setBook(e.target.value)}><option value="">Chọn quyển…</option>{d.books.map((b: any) => <option key={b.id} value={b.id}>Quyển {b.volume}</option>)}</select>}
        {filter === 'lesson' && <select className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}><option value="">Chọn bài…</option>{d.lessons.map((l: any) => <option key={l.id} value={l.id}>{d.books.find((b: any) => b.id === l.book_id)?.volume ? `Q${d.books.find((b: any) => b.id === l.book_id).volume} · ` : ''}{l.title_zh || `bài ${l.number ?? ''}`}</option>)}</select>}
        <div className="text-sm">Sẽ ôn: <b>{pool.length}</b> từ</div>
        {filter !== 'due' && <p className="text-xs text-stone-500">Ôn ngoài lịch: kết quả được ghi vào lịch sử, nhưng chỉ từ đã đến hạn mới được cập nhật lịch ôn.</p>}
        <button className="btn btn-primary w-full" disabled={pool.length === 0} onClick={start}>Bắt đầu ôn</button>
      </div>
      {d.sched.length === 0 && <Empty title="Chưa có từ nào trong hệ thống ôn tập" hint="Khi bạn bấm “Đã thuộc” ở chế độ học từng từ, hoặc đưa từ từ Tra cứu/Sổ tay vào ôn tập, từ sẽ có lịch ôn riêng (ngày 1, 3, 7, 14, 30 rồi điều chỉnh theo kết quả).">
        <Link className="btn btn-primary" to="/giao-trinh">Đến Giáo trình</Link></Empty>}
    </div>
  );
}
