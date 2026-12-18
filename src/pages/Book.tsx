import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Empty, ErrorBox, Field, Modal, Progress, Spinner } from '../components/ui';
import { insert, remove, rows, update, useAct, useQ } from '../lib/api';
import { useAuth } from '../lib/auth';
import { lessonPercent, useCore } from '../lib/core';
import { removeFile, signedUrl, uploadFile, useSignedUrl } from '../lib/storage';

export default function Book() {
  const { bookId = '' } = useParams();
  const act = useAct();
  const { userId } = useAuth();
  const { core, isLoading, error } = useCore();
  const docs = useQ(['docs', bookId], () => rows('source_documents', (q) => q.eq('book_id', bookId).order('created_at', { ascending: false })));
  const [addOpen, setAddOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [f, setF] = useState({ number: '', title_zh: '', title_vi: '' });
  const [busy, setBusy] = useState(false);

  const book = core?.books.find((b: any) => b.id === bookId);
  const cover = useSignedUrl(book?.cover_path);
  if (isLoading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!core || !book) return <ErrorBox error="Không tìm thấy quyển sách" />;
  const lessons = core.lessons.filter((l: any) => l.book_id === bookId).sort((a: any, b: any) => a.sort_order - b.sort_order);

  async function addLesson() {
    if (!f.title_zh.trim() && !f.number) return;
    await act(() => insert('lessons', {
      book_id: bookId, number: f.number ? Number(f.number) : null, title_zh: f.title_zh || null, title_vi: f.title_vi || null,
      sort_order: (lessons[lessons.length - 1]?.sort_order ?? 0) + 1
    }), 'Đã thêm bài học');
    setF({ number: '', title_zh: '', title_vi: '' }); setAddOpen(false);
  }
  async function move(i: number, d: number) {
    const a = lessons[i], b = lessons[i + d];
    if (!a || !b) return;
    await act(async () => { await update('lessons', a.id, { sort_order: b.sort_order }); await update('lessons', b.id, { sort_order: a.sort_order }); });
  }
  async function uploadCover(file: File) {
    await act(async () => {
      const path = await uploadFile(userId, `covers/${bookId}`, file);
      if (book.cover_path) await removeFile(book.cover_path).catch(() => {});
      await update('books', bookId, { cover_path: path });
    }, 'Đã đổi ảnh bìa');
  }
  async function uploadDoc(file: File, replace?: any) {
    setBusy(true);
    await act(async () => {
      const path = await uploadFile(userId, `books/${bookId}`, file);
      if (replace) { await removeFile(replace.storage_path).catch(() => {}); await update('source_documents', replace.id, { storage_path: path, filename: file.name, mime: file.type, size_bytes: file.size }); }
      else await insert('source_documents', { book_id: bookId, storage_path: path, filename: file.name, mime: file.type, size_bytes: file.size });
    }, replace ? 'Đã thay tài liệu' : 'Đã tải tài liệu lên');
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <Link to="/giao-trinh" className="text-sm text-brand-700 underline">← Tủ sách</Link>
      <div className="card flex gap-4">
        {cover.data ? <img src={cover.data} className="h-40 w-28 rounded-xl object-cover" alt="Bìa" /> : <div className="flex h-40 w-28 items-center justify-center rounded-xl bg-brand-100 text-4xl dark:bg-brand-900"><span className="hanzi">{book.volume}</span></div>}
        <div className="flex-1 space-y-2">
          <h1>{book.title}</h1>
          <p className="text-sm text-stone-500">{book.info || 'Chưa có thông tin sách.'}</p>
          <div className="flex flex-wrap gap-2">
            <label className="btn btn-sm cursor-pointer">🖼 Đổi ảnh bìa<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} /></label>
            <button className="btn btn-sm" onClick={() => setInfoOpen(true)}>Sửa thông tin</button>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2>Danh sách bài học ({lessons.length})</h2><button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>+ Thêm bài</button></div>
        {lessons.length === 0 && <Empty title="Chưa có bài học" hint="Thêm các bài theo mục lục giáo trình. Sau đó mở từng bài để nhập 课文, 生词, 语法, 练习." />}
        {lessons.map((l: any, i: number) => {
          const pct = lessonPercent(core, l.id);
          return (
            <div key={l.id} className="card flex items-center gap-3">
              <div className="flex flex-col"><button className="btn btn-sm !min-h-[28px]" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Lên">▲</button><button className="btn btn-sm !min-h-[28px]" onClick={() => move(i, 1)} disabled={i === lessons.length - 1} aria-label="Xuống">▼</button></div>
              <Link to={`/bai/${l.id}`} className="min-w-0 flex-1">
                <div className="hanzi text-lg">{l.number != null ? `第${l.number}课 ` : ''}{l.title_zh}</div>
                {l.title_vi && <div className="text-sm text-stone-500">{l.title_vi}</div>}
                <div className="mt-1 flex items-center gap-2"><Progress value={pct} className="max-w-[160px]" /><span className="text-xs text-stone-500">{pct}%</span></div>
              </Link>
              <button className="btn btn-sm" onClick={async () => { const t = window.prompt('Sửa tên bài (tiếng Trung)', l.title_zh ?? ''); if (t !== null) await act(() => update('lessons', l.id, { title_zh: t || null }), 'Đã sửa'); }}>✎</button>
              <button className="btn btn-sm btn-danger" onClick={async () => { if (window.confirm(`Xóa bài này cùng toàn bộ bài khóa, ngữ pháp, bài tập và audio của bài?`)) await act(() => remove('lessons', l.id), 'Đã xóa bài'); }}>🗑</button>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2>Tài liệu nguồn của quyển</h2>
          <label className="btn btn-sm cursor-pointer">⬆ Tải lên (PDF, Word, ảnh, audio)<input type="file" hidden disabled={busy} accept=".pdf,.doc,.docx,image/*,audio/*,.mp3,.wav,.m4a" onChange={(e) => e.target.files?.[0] && uploadDoc(e.target.files[0])} /></label></div>
        <p className="text-xs text-stone-500">Tài liệu được lưu để bạn mở lại đối chiếu khi nhập nội dung. Chưa có OCR tự động trong phiên bản này, nên nội dung bài vẫn do bạn nhập hoặc dán ở từng bài.</p>
        {busy && <Spinner label="Đang tải lên…" />}
        {(docs.data ?? []).length === 0 ? <Empty title="Chưa có tài liệu" /> : (docs.data ?? []).map((d: any) => (
          <div key={d.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">📄 {d.filename} <span className="text-stone-400">({Math.round((d.size_bytes ?? 0) / 1024)} KB)</span></span>
            <div className="flex gap-2">
              <button className="btn btn-sm" onClick={async () => { try { window.open(await signedUrl(d.storage_path), '_blank'); } catch (e: any) { alert(e.message); } }}>Mở</button>
              <label className="btn btn-sm cursor-pointer">Thay<input type="file" hidden onChange={(e) => e.target.files?.[0] && uploadDoc(e.target.files[0], d)} /></label>
              <button className="btn btn-sm btn-danger" onClick={async () => { if (window.confirm('Xóa tài liệu này?')) await act(async () => { await removeFile(d.storage_path).catch(() => {}); await remove('source_documents', d.id); }, 'Đã xóa'); }}>Xóa</button>
            </div>
          </div>
        ))}
      </section>

      {addOpen && (
        <Modal title="Thêm bài học" onClose={() => setAddOpen(false)}>
          <div className="space-y-3">
            <Field label="Số bài"><input className="input" inputMode="numeric" value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
            <Field label="Tên bài (tiếng Trung)"><input className="input hanzi" value={f.title_zh} onChange={(e) => setF({ ...f, title_zh: e.target.value })} /></Field>
            <Field label="Tên bài (tiếng Việt)"><input className="input" value={f.title_vi} onChange={(e) => setF({ ...f, title_vi: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><button className="btn" onClick={() => setAddOpen(false)}>Hủy</button><button className="btn btn-primary" onClick={addLesson}>Thêm</button></div>
          </div>
        </Modal>
      )}
      {infoOpen && <InfoModal book={book} onClose={() => setInfoOpen(false)} />}
    </div>
  );
}

function InfoModal({ book, onClose }: { book: any; onClose: () => void }) {
  const act = useAct();
  const [t, setT] = useState(book.title); const [i, setI] = useState(book.info ?? '');
  return (
    <Modal title="Thông tin sách" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Tên sách"><input className="input" value={t} onChange={(e) => setT(e.target.value)} /></Field>
        <Field label="Thông tin (NXB, năm, ghi chú…)"><textarea className="input" rows={3} value={i} onChange={(e) => setI(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Hủy</button><button className="btn btn-primary" onClick={async () => { await act(() => update('books', book.id, { title: t, info: i || null }), 'Đã lưu'); onClose(); }}>Lưu</button></div>
      </div>
    </Modal>
  );
}
