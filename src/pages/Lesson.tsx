import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ErrorBox, Spinner, Tabs } from '../components/ui';
import TextTab from '../components/TextTab';
import VocabTab from '../components/VocabTab';
import GrammarList from '../components/GrammarList';
import ExerciseTab from '../components/ExerciseTab';
import { rows, useAct, useQ } from '../lib/api';
import { SECTIONS, Section, setProgress } from '../lib/progress';
import { useSessionTimer } from '../lib/session';

export default function Lesson() {
  const { lessonId = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('p') as Section) || 'text';
  const act = useAct();
  useSessionTimer(tab === 'vocab' ? 'vocab-view' : tab, lessonId);

  const lesson = useQ(['lesson', lessonId], async () => (await rows('lessons', (q) => q.eq('id', lessonId)))[0]);
  const book = useQ(['lesson-book', lesson.data?.book_id], async () => (await rows('books', (q) => q.eq('id', lesson.data.book_id)))[0], !!lesson.data);
  const prog = useQ(['progress', lessonId], () => rows('study_progress', (q) => q.eq('lesson_id', lessonId)));

  // Mở một phần lần đầu → đánh dấu "đang học"
  useEffect(() => {
    if (!prog.isSuccess) return;
    const p = prog.data.find((x: any) => x.section === tab);
    if (!p) setProgress(lessonId, tab, 'doing', 0).catch(() => {});
  }, [tab, prog.isSuccess]); // eslint-disable-line

  if (lesson.isLoading) return <Spinner />;
  if (lesson.error) return <ErrorBox error={lesson.error} />;
  if (!lesson.data) return <ErrorBox error="Không tìm thấy bài học" />;
  const l = lesson.data;
  const status = (s: Section) => prog.data?.find((x: any) => x.section === s)?.status ?? 'todo';
  const cur = prog.data?.find((x: any) => x.section === tab);

  return (
    <div className="space-y-4">
      <div>
        <Link to={`/sach/${l.book_id}`} className="text-sm text-brand-700 underline">← {book.data?.title ?? 'Quyển sách'}</Link>
        <h1 className="hanzi mt-1">{l.number != null ? `第${l.number}课 ` : ''}{l.title_zh}</h1>
        {l.title_vi && <div className="text-stone-500">{l.title_vi}</div>}
      </div>
      <Tabs value={tab} onChange={(v) => setSp({ p: v })}
        items={SECTIONS.map((s) => ({ id: s.id, label: <span>{s.zh} <span className="text-xs">{status(s.id) === 'done' ? '✅' : status(s.id) === 'doing' ? '🟡' : ''}</span><span className="hidden text-xs sm:inline"> {s.vi}</span></span> }))} />
      <div className="flex items-center justify-end gap-2 text-sm">
        <span className="text-stone-500">Phần này: {status(tab) === 'done' ? 'đã hoàn thành' : status(tab) === 'doing' ? 'đang học' : 'chưa học'}{cur?.percent ? ` (${cur.percent}%)` : ''}</span>
        <button className="btn btn-sm" onClick={() => act(() => setProgress(lessonId, tab, status(tab) === 'done' ? 'doing' : 'done', status(tab) === 'done' ? cur?.percent ?? 0 : 100), 'Đã cập nhật tiến độ')}>
          {status(tab) === 'done' ? 'Bỏ đánh dấu hoàn thành' : '✓ Đánh dấu hoàn thành'}
        </button>
      </div>
      {tab === 'text' && <TextTab lessonId={lessonId} />}
      {tab === 'vocab' && <VocabTab lessonId={lessonId} />}
      {tab === 'grammar' && <GrammarList lessonId={lessonId} />}
      {tab === 'exercise' && <ExerciseTab lessonId={lessonId} />}
    </div>
  );
}
