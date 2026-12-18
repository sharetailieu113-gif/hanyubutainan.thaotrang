import { upsert } from './api';

export type Section = 'text' | 'vocab' | 'grammar' | 'exercise';
export const SECTIONS: { id: Section; zh: string; vi: string }[] = [
  { id: 'text', zh: '课文', vi: 'Bài khóa' },
  { id: 'vocab', zh: '生词', vi: 'Từ mới' },
  { id: 'grammar', zh: '语法', vi: 'Ngữ pháp' },
  { id: 'exercise', zh: '练习', vi: 'Bài tập' }
];

export const setProgress = (lessonId: string, section: Section, status: 'todo' | 'doing' | 'done', percent: number) =>
  upsert('study_progress', { lesson_id: lessonId, section, status, percent, updated_at: new Date().toISOString() }, 'lesson_id,section');
