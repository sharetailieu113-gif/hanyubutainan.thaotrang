import { rows, upsert, useQ } from './api';

export interface Settings {
  newPerDay: number;
  theme: 'system' | 'light' | 'dark';
  restDays: number[];     // 0 = Chủ nhật ... 6 = Thứ bảy
  fontScale: number;      // cỡ chữ mặc định bài khóa (1 = chuẩn)
}
export const DEFAULTS: Settings = { newPerDay: 7, theme: 'system', restDays: [], fontScale: 1 };

export function useSettings() {
  const q = useQ(['profile'], async () => (await rows('profiles'))[0] ?? null);
  const settings: Settings = { ...DEFAULTS, ...(q.data?.settings ?? {}) };
  return { settings, loading: q.isLoading };
}

export const saveSettings = (userId: string, s: Settings) =>
  upsert('profiles', { id: userId, settings: s }, 'id');
