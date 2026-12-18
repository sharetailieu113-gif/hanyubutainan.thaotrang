import { useEffect, useRef } from 'react';
import { insert } from './api';

// Ghi lại thời gian học (giây) khi rời màn hình; chỉ tính khi tab đang hiển thị.
export function useSessionTimer(activity: string, lessonId?: string | null) {
  const seconds = useRef(0);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') seconds.current += 1; }, 1000);
    return () => {
      clearInterval(t);
      if (seconds.current >= 10) {
        insert('learning_sessions', { activity, lesson_id: lessonId ?? null, seconds: seconds.current }).catch(() => {});
      }
    };
  }, [activity, lessonId]);
}
