import { insert, update, upsert } from './api';
import { supabase } from './supabase';
import { addDays, ymd } from './util';

export const CATEGORY_LABEL: Record<string, string> = {
  main: 'Từ mới chính', extra: 'Từ bổ sung', exercise: 'Từ trong bài tập', note: 'Từ trong chú thích', ai_suggested: 'Từ mở rộng (AI đề xuất)'
};

// Một từ chỉ có MỘT bản ghi chính (hanzi + pinyin). Nếu đã có thì dùng lại, không ghi đè.
export async function ensureVocab(rec: Record<string, any>): Promise<{ id: string; created: boolean }> {
  const pinyin = rec.pinyin ?? '';
  const { data, error } = await supabase.from('vocabulary').select('id').eq('hanzi', rec.hanzi).eq('pinyin', pinyin).limit(1);
  if (error) throw new Error(error.message);
  if (data && data.length) return { id: data[0].id, created: false };
  const [r] = await insert('vocabulary', { ...rec, pinyin });
  return { id: r.id, created: true };
}

// Lưu vị trí xuất hiện của từ trong bài (một từ có thể xuất hiện ở nhiều bài)
export async function linkVocab(lessonId: string, vocabularyId: string, category: string, position: number) {
  await upsert('lesson_vocabulary', { lesson_id: lessonId, vocabulary_id: vocabularyId, category, position }, 'lesson_id,vocabulary_id', true);
}

// Đánh dấu "đã thuộc" / "cần học lại" và đảm bảo từ có lịch ôn riêng.
export async function markLearned(vocabularyId: string, status: 'learned' | 'relearn') {
  const { data, error } = await supabase.from('review_schedules').select('id,status').eq('vocabulary_id', vocabularyId).limit(1);
  if (error) throw new Error(error.message);
  const today = ymd();
  if (data && data.length) {
    await update('review_schedules', data[0].id, status === 'relearn'
      ? { status, due_date: today, updated_at: new Date().toISOString() }
      : { status, updated_at: new Date().toISOString() });
  } else {
    await insert('review_schedules', { vocabulary_id: vocabularyId, status, due_date: status === 'relearn' ? today : addDays(today, 1) });
  }
}

// Đưa từ (ví dụ từ tra cứu ngoài sách) vào hệ thống ôn tập, ôn lần đầu sau 1 ngày.
export async function addToReview(vocabularyId: string) {
  await upsert('review_schedules', { vocabulary_id: vocabularyId, due_date: addDays(ymd(), 1), status: 'learned' }, 'vocabulary_id', true);
}
