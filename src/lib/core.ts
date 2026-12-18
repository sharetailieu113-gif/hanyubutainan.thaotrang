import { rows, useQ } from './api';
import { addDays, ymd } from './util';
import type { Settings } from './settings';

// Tải một lần các bảng "xương sống" (nhỏ) để Trang chủ, Tủ sách, Thống kê dùng chung.
export function useCore() {
  const q = useQ(['core'], async () => {
    const since = addDays(ymd(), -400);
    const [books, lessons, progress, schedules, lv, vocab, history, sessions] = await Promise.all([
      rows('books', (q) => q.order('volume')),
      rows('lessons', (q) => q.order('sort_order')),
      rows('study_progress'),
      rows('review_schedules'),
      rows('lesson_vocabulary'),
      rows('vocabulary', (q) => q.order('created_at')),
      rows('review_history', (q) => q.gte('created_at', since)),
      rows('learning_sessions', (q) => q.gte('created_at', since))
    ]);
    return { books, lessons, progress, schedules, lv, vocab, history, sessions };
  });
  return { ...q, core: q.data };
}
export type Core = NonNullable<ReturnType<typeof useCore>['core']>;

export function lessonPercent(core: Core, lessonId: string) {
  const done = core.progress.filter((p: any) => p.lesson_id === lessonId && p.status === 'done').length;
  return Math.round((done / 4) * 100);
}

// Chuỗi ngày học liên tục. Ngày nghỉ đã chọn không làm đứt chuỗi.
export function computeStreak(core: Core, settings: Settings) {
  const days = new Set<string>();
  core.history.forEach((h: any) => days.add(ymd(new Date(h.created_at))));
  core.sessions.forEach((s: any) => days.add(ymd(new Date(s.created_at))));
  let streak = 0;
  let d = ymd();
  if (!days.has(d)) d = addDays(d, -1); // hôm nay chưa học thì chưa tính là đứt
  for (let i = 0; i < 400; i++) {
    const dow = new Date(d + 'T00:00:00').getDay();
    if (days.has(d)) streak++;
    else if (!settings.restDays.includes(dow)) break;
    d = addDays(d, -1);
  }
  return { streak, studiedToday: days.has(ymd()), days };
}
