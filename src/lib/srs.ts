// Spaced Repetition: bậc thang khởi tạo theo ngày kể từ lúc học: 0, 1, 3, 7, 14, 30.
// Lưu dưới dạng KHOẢNG CÁCH giữa các lần ôn: 1, 2, 4, 7, 16 ngày.
// Sau bậc thang thì khoảng cách nhân với hệ số "ease" và điều chỉnh theo kết quả.

export type Rating = 'forget' | 'hard' | 'easy';
export const GAPS = [1, 2, 4, 7, 16];

export interface SrsState {
  step: number;       // chỉ số bậc thang đang chờ ôn (0 = ôn lần 1 vào ngày 1)
  interval: number;   // số ngày đến lần ôn kế tiếp (tính từ lần ôn gần nhất)
  ease: number;
  reps: number;
  lapses: number;
}

export const initialState = (): SrsState => ({ step: 0, interval: GAPS[0], ease: 2.5, reps: 0, lapses: 0 });

const clampEase = (e: number) => Math.max(1.3, Math.round(e * 100) / 100);

export function applyRating(s: SrsState, rating: Rating): SrsState {
  const reps = s.reps + 1;
  if (rating === 'forget') {
    // Quên: về lại đầu bậc thang, ôn lại sớm (1 ngày), giảm ease.
    return { step: 0, interval: GAPS[0], ease: clampEase(s.ease - 0.2), reps, lapses: s.lapses + 1 };
  }
  if (rating === 'hard') {
    // Khó: giữ nguyên bậc, rút ngắn khoảng cách còn ~60%.
    return { step: s.step, interval: Math.max(1, Math.round(s.interval * 0.6)), ease: clampEase(s.ease - 0.15), reps, lapses: s.lapses };
  }
  // Dễ: lên bậc; hết bậc thang thì kéo dài theo ease.
  const step = s.step + 1;
  const interval = step < GAPS.length ? GAPS[step] : Math.max(s.interval + 1, Math.round(s.interval * s.ease));
  return { step, interval, ease: clampEase(s.ease + 0.1), reps, lapses: s.lapses };
}

// Mức ghi nhớ hiển thị trong sổ tay / thống kê
export type Mastery = 'new' | 'weak' | 'learning' | 'good';
export function mastery(s: { step: number; lapses: number; status?: string } | undefined): Mastery {
  if (!s) return 'new';
  if (s.status === 'relearn') return 'weak';
  if (s.step >= 4) return 'good';
  if (s.step >= 1) return 'learning';
  return s.lapses > 0 ? 'weak' : 'learning';
}
