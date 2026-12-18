import { Link } from 'react-router-dom';
import { Empty, ErrorBox, Progress, Spinner } from '../components/ui';
import { insert, useAct } from '../lib/api';
import { lessonPercent, useCore } from '../lib/core';
import { useSignedUrl } from '../lib/storage';
import { fmtDate } from '../lib/util';

function Cover({ path, vol }: { path?: string | null; vol: number }) {
  const { data } = useSignedUrl(path);
  return data
    ? <img src={data} alt={`Bìa quyển ${vol}`} className="h-36 w-28 shrink-0 rounded-xl object-cover shadow" />
    : <div className="flex h-36 w-28 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-4xl text-brand-700 shadow dark:bg-brand-900 dark:text-brand-200"><span className="hanzi">{vol}</span></div>;
}

export default function Library() {
  const { core, isLoading, error } = useCore();
  const act = useAct();
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!core) return null;

  if (core.books.length === 0) {
    return (
      <div className="space-y-4">
        <h1>Tủ sách <span className="text-base text-stone-400">我的书架</span></h1>
        <Empty title="Chưa có quyển sách nào" hint="Tạo 6 quyển Giáo trình Hán ngữ 3.0 để bắt đầu nhập tài liệu.">
          <button className="btn btn-primary" onClick={() => act(() => insert('books', [1, 2, 3, 4, 5, 6].map((v) => ({ volume: v, title: `Giáo trình Hán ngữ 3.0 – Quyển ${v}` }))), 'Đã tạo 6 quyển')}>Tạo 6 quyển</button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>Tủ sách <span className="text-base text-stone-400">我的书架</span></h1>
        <Link className="btn btn-sm" to="/giao-trinh/so-sanh">So sánh ngữ pháp dễ nhầm</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {core.books.map((b: any) => {
          const lessons = core.lessons.filter((l: any) => l.book_id === b.id);
          const ids = new Set(lessons.map((l: any) => l.id));
          const vocabCount = new Set(core.lv.filter((x: any) => ids.has(x.lesson_id)).map((x: any) => x.vocabulary_id)).size;
          const pct = lessons.length ? Math.round(lessons.reduce((a: number, l: any) => a + lessonPercent(core, l.id), 0) / lessons.length) : 0;
          const prog = core.progress.filter((p: any) => ids.has(p.lesson_id)).sort((a: any, b: any) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''));
          const lastLesson = prog.find((p: any) => p.status === 'doing') ?? prog[0];
          const current = lastLesson ? lessons.find((l: any) => l.id === lastLesson.lesson_id) : null;
          return (
            <Link key={b.id} to={`/sach/${b.id}`} className="card flex gap-4 hover:shadow-md">
              <Cover path={b.cover_path} vol={b.volume} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="font-semibold">{b.title}</div>
                {b.info && <div className="line-clamp-2 text-xs text-stone-500">{b.info}</div>}
                <div className="text-sm text-stone-500">{lessons.length} bài · {vocabCount} từ</div>
                <Progress value={pct} /><div className="text-xs text-stone-500">Hoàn thành {pct}%</div>
                <div className="text-xs">Đang học: {current ? <span className="hanzi">{current.title_zh || `Bài ${current.number ?? ''}`}</span> : '—'}</div>
                <div className="text-xs text-stone-500">Học gần nhất: {fmtDate(prog[0]?.updated_at)}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
