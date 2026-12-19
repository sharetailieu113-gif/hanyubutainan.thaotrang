import { useState } from 'react';
import { Spinner } from '../components/ui';
import { rows, useAct } from '../lib/api';
import { useAuth } from '../lib/auth';
import { DEFAULTS, saveSettings, Settings, useSettings } from '../lib/settings';
import { supabase } from '../lib/supabase';
import { download } from '../lib/util';

// Thứ tự phụ thuộc khóa ngoại
const TABLES = ['books', 'lessons', 'vocabulary', 'lesson_vocabulary', 'characters', 'character_components', 'character_relations',
  'lesson_texts', 'lesson_sentences', 'audio_files', 'vocabulary_audio', 'sentence_audio_segments', 'grammar_points', 'exercises', 'exercise_questions',
  'exercise_attempts', 'study_progress', 'review_schedules', 'review_history', 'personal_notes', 'learning_sessions', 'source_documents'];

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function SettingsPage() {
  const act = useAct();
  const { userId, session } = useAuth();
  const { settings, loading } = useSettings();
  const [busy, setBusy] = useState('');
  if (loading) return <Spinner />;
  const save = (patch: Partial<Settings>) => act(() => saveSettings(userId, { ...settings, ...patch }), 'Đã lưu cài đặt');

  async function backup() {
    setBusy('Đang sao lưu…');
    await act(async () => {
      const tables: Record<string, any[]> = {};
      for (const t of TABLES) { try { tables[t] = await rows(t); } catch (e) { if (t === 'vocabulary_audio') tables[t] = []; else throw e; } }
      const profile = (await rows('profiles'))[0]?.settings ?? {};
      download(`han-yu-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'hanyu-bu-tai-nan', version: 1, exported_at: new Date().toISOString(), settings: profile, tables }));
    }, 'Đã tạo file sao lưu');
    setBusy('');
  }

  async function restore(file: File) {
    if (!window.confirm('Khôi phục sẽ ghi dữ liệu trong file vào tài khoản này (bản ghi cùng ID sẽ bị ghi đè). Chỉ dùng cho CHÍNH tài khoản đã sao lưu. Tiếp tục?')) return;
    setBusy('Đang khôi phục…');
    await act(async () => {
      const data = JSON.parse(await file.text());
      if (data.app !== 'hanyu-bu-tai-nan' || !data.tables) throw new Error('File không phải bản sao lưu của ứng dụng này.');
      // Quyển sách đã được tạo sẵn cho tài khoản → ghép theo số quyển rồi đổi book_id
      const bookMap: Record<string, string> = {};
      const current = await rows('books');
      for (const b of data.tables.books ?? []) {
        const cur = current.find((c: any) => c.volume === b.volume);
        if (cur) {
          bookMap[b.id] = cur.id;
          const { error } = await supabase.from('books').update({ title: b.title, info: b.info, cover_path: b.cover_path }).eq('id', cur.id);
          if (error) throw new Error(`books: ${error.message}`);
        } else {
          const { data: ins, error } = await supabase.from('books').insert({ volume: b.volume, title: b.title, info: b.info, cover_path: b.cover_path }).select().single();
          if (error) throw new Error(`books: ${error.message}`);
          bookMap[b.id] = ins.id;
        }
      }
      for (const t of TABLES.filter((x) => x !== 'books')) {
        const list: any[] = (data.tables[t] ?? []).map((r: any) => ({ ...r, user_id: userId, ...(r.book_id ? { book_id: bookMap[r.book_id] ?? r.book_id } : {}) }));
        for (let i = 0; i < list.length; i += 400) {
          const { error } = await supabase.from(t).upsert(list.slice(i, i + 400), { onConflict: 'id' });
          if (error) throw new Error(`Khôi phục dừng ở bảng “${t}”: ${error.message}`);
        }
      }
      if (data.settings) await saveSettings(userId, { ...DEFAULTS, ...data.settings });
    }, 'Đã khôi phục dữ liệu');
    setBusy('');
  }

  return (
    <div className="space-y-5">
      <h1>Cài đặt <span className="text-base text-stone-400">设置</span></h1>

      <section className="card space-y-4">
        <h2>Học tập</h2>
        <div><label className="label">Số từ mới mỗi ngày: {settings.newPerDay}</label><input type="range" min={0} max={30} value={settings.newPerDay} onChange={(e) => save({ newPerDay: Number(e.target.value) })} className="w-full" /></div>
        <div><label className="label">Cỡ chữ bài khóa mặc định: {Math.round(settings.fontScale * 24)}px</label><input type="range" min={0.7} max={1.8} step={0.1} value={settings.fontScale} onChange={(e) => save({ fontScale: Number(e.target.value) })} className="w-full" /></div>
        <div>
          <label className="label">Ngày nghỉ (không làm đứt chuỗi ngày học)</label>
          <div className="flex flex-wrap gap-2">{DOW.map((d, i) => <button key={d} className={`btn btn-sm ${settings.restDays.includes(i) ? 'btn-primary' : ''}`} onClick={() => save({ restDays: settings.restDays.includes(i) ? settings.restDays.filter((x) => x !== i) : [...settings.restDays, i] })}>{d}</button>)}</div>
        </div>
      </section>

      <section className="card space-y-3">
        <h2>Giao diện</h2>
        <div className="flex gap-2">{([['system', 'Theo thiết bị'], ['light', 'Sáng'], ['dark', 'Tối']] as const).map(([k, l]) => <button key={k} className={`btn btn-sm ${settings.theme === k ? 'btn-primary' : ''}`} onClick={() => save({ theme: k })}>{l}</button>)}</div>
      </section>

      <section className="card space-y-3">
        <h2>Sao lưu & khôi phục</h2>
        <p className="text-sm text-stone-500">File sao lưu (.json) chứa toàn bộ dữ liệu học: sách, bài, từ vựng, chiết tự, lịch ôn, lịch sử… <b>Không</b> gồm file PDF/audio/ảnh trong kho lưu trữ (chúng nằm an toàn trên Supabase Storage; hãy tải về riêng nếu muốn có bản dự phòng).</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={backup} disabled={!!busy}>⬇ Sao lưu dữ liệu</button>
          <label className="btn cursor-pointer">⬆ Khôi phục từ file<input type="file" accept="application/json,.json" hidden disabled={!!busy} onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} /></label>
        </div>
        {busy && <Spinner label={busy} />}
      </section>

      <section className="card space-y-3">
        <h2>Tài khoản</h2>
        <div className="text-sm text-stone-500">{session?.user.email}</div>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Đăng xuất</button>
      </section>
    </div>
  );
}
