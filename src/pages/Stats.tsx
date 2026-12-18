import { ErrorBox, Progress, Spinner } from '../components/ui';
import { computeStreak, lessonPercent, useCore } from '../lib/core';
import { useSettings } from '../lib/settings';
import { mastery } from '../lib/srs';
import { addDays, hanChars, ymd } from '../lib/util';

function Tile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return <div className="card"><div className="text-xs text-stone-500">{label}</div><div className="text-3xl font-semibold text-brand-700 dark:text-brand-300">{value}</div>{sub && <div className="text-xs text-stone-500">{sub}</div>}</div>;
}

function Bars({ data, label }: { data: { k: string; v: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="card">
      <div className="mb-2 text-sm font-medium">{label}</div>
      <div className="flex h-36 items-end gap-1.5">
        {data.map((d) => (
          <div key={d.k} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] text-stone-500">{d.v || ''}</span>
            <div className="w-full rounded-t bg-brand-600" style={{ height: `${(d.v / max) * 100}%`, minHeight: d.v ? 3 : 0 }} />
            <span className="text-[10px] text-stone-400">{d.k}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Stats() {
  const { core, isLoading, error } = useCore();
  const { settings } = useSettings();
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!core) return null;

  const today = ymd();
  const schedById = new Map(core.schedules.map((s: any) => [s.vocabulary_id, s]));
  const learnedVocab = core.vocab.filter((v: any) => schedById.has(v.id));
  const good = core.schedules.filter((s: any) => mastery(s) === 'good').length;
  const weak = core.schedules.filter((s: any) => mastery(s) === 'weak').length;
  const due = core.schedules.filter((s: any) => s.due_date <= today).length;
  const inLessons = new Set(core.lv.map((x: any) => x.vocabulary_id));
  const unlearned = core.vocab.filter((v: any) => inLessons.has(v.id) && !schedById.has(v.id)).length;
  const chars = new Set<string>(); learnedVocab.forEach((v: any) => hanChars(v.hanzi).forEach((c) => chars.add(c)));
  const doneLessons = core.lessons.filter((l: any) => lessonPercent(core, l.id) === 100).length;
  const { streak } = computeStreak(core, settings);

  const rated = core.history.length;
  const okRated = core.history.filter((h: any) => h.rating !== 'forget').length;
  const quizItems = core.sessions.filter((s: any) => s.items).reduce((a: number, s: any) => a + s.items, 0);
  const quizOk = core.sessions.filter((s: any) => s.items).reduce((a: number, s: any) => a + (s.correct ?? 0), 0);
  const totalItems = rated + quizItems;
  const accuracy = totalItems ? Math.round(((okRated + quizOk) / totalItems) * 100) : null;
  const secs = core.sessions.reduce((a: number, s: any) => a + s.seconds, 0);
  const secsToday = core.sessions.filter((s: any) => ymd(new Date(s.created_at)) === today).reduce((a: number, s: any) => a + s.seconds, 0);

  const next7 = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i); return { k: i === 0 ? 'Nay' : d.slice(8) + '/' + d.slice(5, 7), v: core.schedules.filter((s: any) => (i === 0 ? s.due_date <= d : s.due_date === d)).length }; });
  const week = Array.from({ length: 8 }, (_, i) => {
    const end = addDays(today, -7 * (7 - i)), start = addDays(end, -6);
    const n = core.history.filter((h: any) => { const d = ymd(new Date(h.created_at)); return d >= start && d <= end; }).length;
    return { k: end.slice(8) + '/' + end.slice(5, 7), v: n };
  });
  const month = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i));
    const key = ymd(d).slice(0, 7);
    return { k: key.slice(5) + '/' + key.slice(2, 4), v: core.history.filter((h: any) => ymd(new Date(h.created_at)).startsWith(key)).length };
  });
  const fmt = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}g ${Math.round((s % 3600) / 60)}p` : `${Math.round(s / 60)} phút`);

  return (
    <div className="space-y-4">
      <h1>Thống kê tiến độ <span className="text-base text-stone-400">学习统计</span></h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile label="Chuỗi ngày học" value={`${streak} 🔥`} />
        <Tile label="Số chữ đã học" value={chars.size} sub="trong các từ đã học" />
        <Tile label="Số từ đã học" value={learnedVocab.length} sub={`/${core.vocab.length} từ trong sổ tay`} />
        <Tile label="Từ ghi nhớ tốt" value={good} />
        <Tile label="Từ cần củng cố" value={weak} />
        <Tile label="Đến hạn hôm nay" value={due} />
        <Tile label="Từ mới cần học" value={unlearned} sub="đã nhập nhưng chưa học" />
        <Tile label="Bài đã hoàn thành" value={`${doneLessons}/${core.lessons.length}`} />
        <Tile label="Tỷ lệ trả lời đúng" value={accuracy == null ? '—' : `${accuracy}%`} sub={`${totalItems} lượt`} />
        <Tile label="Thời gian học" value={fmt(secs)} sub={`hôm nay ${fmt(secsToday)}`} />
      </div>

      <div className="card space-y-3">
        <div className="text-sm font-medium">Tiến độ từng quyển</div>
        {core.books.map((b: any) => {
          const ls = core.lessons.filter((l: any) => l.book_id === b.id);
          const pct = ls.length ? Math.round(ls.reduce((a: number, l: any) => a + lessonPercent(core, l.id), 0) / ls.length) : 0;
          return <div key={b.id}><div className="mb-1 flex justify-between text-sm"><span>Quyển {b.volume}</span><span className="text-stone-500">{ls.length} bài · {pct}%</span></div><Progress value={pct} /></div>;
        })}
      </div>
      <Bars data={next7} label="Lịch ôn 7 ngày tới (số từ)" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Bars data={week} label="Lượt ôn theo tuần (8 tuần)" />
        <Bars data={month} label="Lượt ôn theo tháng (6 tháng)" />
      </div>
    </div>
  );
}
