import { describe, expect, it } from 'vitest';
import { applyRating, initialState, GAPS, mastery } from './srs';

describe('SRS', () => {
  it('bậc thang khởi tạo cộng dồn thành ngày 1, 3, 7, 14, 30', () => {
    let s = initialState();
    const days: number[] = [s.interval];
    for (let i = 0; i < 4; i++) { s = applyRating(s, 'easy'); days.push(days[days.length - 1] + s.interval); }
    expect(days).toEqual([1, 3, 7, 14, 30]);
    expect(GAPS.reduce((a, b) => a + b, 0)).toBe(30);
  });
  it('quên: về bậc 0, ôn lại sau 1 ngày, tăng lapses, giảm ease nhưng không dưới 1.3', () => {
    let s = applyRating(applyRating(initialState(), 'easy'), 'easy');
    s = applyRating(s, 'forget');
    expect(s.step).toBe(0); expect(s.interval).toBe(1); expect(s.lapses).toBe(1);
    for (let i = 0; i < 20; i++) s = applyRating(s, 'forget');
    expect(s.ease).toBe(1.3);
  });
  it('khó: giữ bậc và rút ngắn khoảng cách', () => {
    let s = initialState();
    s = applyRating(s, 'easy'); s = applyRating(s, 'easy'); s = applyRating(s, 'easy'); // interval 7
    const h = applyRating(s, 'hard');
    expect(h.step).toBe(s.step); expect(h.interval).toBeLessThan(s.interval); expect(h.interval).toBeGreaterThanOrEqual(1);
  });
  it('dễ sau bậc thang: kéo dài khoảng cách theo ease', () => {
    let s = initialState();
    for (let i = 0; i < 5; i++) s = applyRating(s, 'easy');
    expect(s.step).toBe(5);
    expect(s.interval).toBeGreaterThan(16);
    const next = applyRating(s, 'easy');
    expect(next.interval).toBeGreaterThan(s.interval);
  });
  it('mức ghi nhớ', () => {
    expect(mastery(undefined)).toBe('new');
    expect(mastery({ step: 0, lapses: 0 })).toBe('learning');
    expect(mastery({ step: 2, lapses: 0 })).toBe('learning');
    expect(mastery({ step: 4, lapses: 0 })).toBe('good');
    expect(mastery({ step: 4, lapses: 0, status: 'relearn' })).toBe('weak');
  });
});
