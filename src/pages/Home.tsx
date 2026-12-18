import { Link } from 'react-router-dom';
import { ErrorBox, Progress, Spinner } from '../components/ui';
import { computeStreak, lessonPercent, useCore } from '../lib/core';
import { useSettings } from '../lib/settings';
import { SECTIONS } from '../lib/progress';
import { ymd } from '../lib/util';

const DAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export default function Home() {
  const { core, isLoading, error } = useCore();
  const { settings } = useSettings();
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!core) return null;

  const today = ymd();
  const dow = new Date().getDay();
  const rest = settings.restDays.includes(dow);
  const { streak, studiedToday } = computeStreak(core, settings);
  const due = core.schedules.filter((s: any) => s.due_date <= today).length;
  const weak = core.schedules.filter((s: any) => s.status === 'relearn' || s.lapses > 1).length;
  const goal = settings.newPerDay;
  // Ôn quá nhiều thì giảm từ mới
  const newToday = due > 50 ? 0 : due > 30 ? Math.ceil(goal / 2) : goal;

  const bookOrder = new Map(core.books.map((b: any) => [b.id, b.volume]));
  const lessons = [...core.lessons].sort((a: any, b: any) => (bookOrder.get(a.book_id) ?? 0) - (bookOrder.get(b.book_id) ?? 0) || a.sort_order - b.sort_order);
  const prog = (id: string, s: string) => core.progress.find((p: any) => p.lesson_id === id && p.section === s)?.status ?? 'todo';
  const doing = [...core.progress].filter((p: any) => p.status === 'doing').sort((a: any, b: any) => b.updated_at.localeCompare(a.updated_at))[0];
  const unfinished = lessons.find((l: any) => lessonPercent(core, l.id) < 100);
  const target = (doing && lessons.find((l: any) => l.id === doing.lesson_id)) ?? unfinished;
  const nextSection = target ? SECTIONS.find((s) => prog(target.id, s.id) !== 'done') : null;

  const items = [
    { ok: due === 0, title: `Ôn ${due} từ đến hạn`, hint: due ? (due > 30 ? 'Nhiều từ cần ôn, hôm nay nên giảm từ mới.' : 'Ưu tiên số 1 trong ngày.') : 'Đã ôn xong.', to: '/on-tap' },
    { ok: weak === 0, title: `Củng cố ${weak} từ khó`, hint: weak ? 'Từ đã quên hoặc sai nhiều lần.' : 'Không có từ khó.', to: '/on-tap' },
    { ok: !doing, title: 'Tiếp tục bài đang dang dở', hint: doing && target ? `${target.title_zh || `Bài ${target.number ?? ''}`} – phần ${SECTIONS.find((s) => s.id === doing.section)?.zh}` : 'Không có bài dang dở.', to: doing && target ? `/bai/${target.id}?p=${doing.section}` : '/giao-trinh' },
    { ok: false, title: newToday ? `Học ${newToday} từ mới` : 'Hôm nay tạm không học từ mới', hint: target && nextSection ? `Gợi ý tiếp theo: ${target.title_zh || `Bài ${target.number ?? ''}`} · ${nextSection.zh} ${nextSection.vi}` : 'Thêm bài học trong Giáo trình để có gợi ý.', to: target ? `/bai/${target.id}?p=${nextSection?.id ?? 'text'}` : '/giao-trinh' }
  ];

  return (
    <div className="space-y-5">
      <div>
        <div className="hanzi text-4xl font-semibold text-brand-700 dark:text-brand-300">汉语不太难</div>
        <div className="text-stone-500">Thảo Trang 加油 加油💪</div>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="card"><div className="text-2xl font-semibold">{streak}🔥</div><div className="text-xs text-stone-500">ngày liên tục</div></div>
        <div className="card"><div className="text-2xl font-semibold">{due}</div><div className="text-xs text-stone-500">từ đến hạn</div></div>
        <div className="card"><div className="text-2xl font-semibold">{studiedToday ? '✅' : '—'}</div><div className="text-xs text-stone-500">đã học hôm nay</div></div>
      </div>
      {rest && <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">{DAYS[dow]} là ngày nghỉ bạn đã chọn, chuỗi ngày học không bị đứt. Vẫn có thể học nếu muốn.</div>}

      <section className="space-y-2">
        <h2>Học hôm nay <span className="text-sm text-stone-400">每日学习</span></h2>
        {items.map((it, i) => (
          <Link key={i} to={it.to} className="card flex items-center gap-3 hover:shadow-md">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${it.ok ? 'bg-brand-600 text-white' : 'bg-stone-200 dark:bg-stone-700'}`}>{it.ok ? '✓' : i + 1}</span>
            <span><span className="block font-medium">{it.title}</span><span className="block text-sm text-stone-500">{it.hint}</span></span>
          </Link>
        ))}
        <p className="text-xs text-stone-500">Mục tiêu mặc định: ôn từ đến hạn, {goal} từ mới/ngày, một phần bài khóa, một điểm ngữ pháp, bài tập củng cố. Chỉnh trong Cài đặt.</p>
      </section>

      <section className="space-y-2">
        <h2>Tiến độ các quyển</h2>
        {core.books.length === 0 ? <Link className="btn" to="/giao-trinh">Thiết lập tủ sách</Link> : core.books.map((b: any) => {
          const ls = core.lessons.filter((l: any) => l.book_id === b.id);
          const pct = ls.length ? Math.round(ls.reduce((a: number, l: any) => a + lessonPercent(core, l.id), 0) / ls.length) : 0;
          return <Link key={b.id} to={`/sach/${b.id}`} className="card block"><div className="mb-1 flex justify-between text-sm"><span>Quyển {b.volume}</span><span className="text-stone-500">{ls.length} bài · {pct}%</span></div><Progress value={pct} /></Link>;
        })}
      </section>
    </div>
  );
}
