import { useMemo, useState } from 'react';
import { Empty, Modal, Spinner } from './ui';
import VocabCard from './VocabCard';
import VocabForm from './VocabForm';
import StudyCards from './StudyCards';
import QuickQuiz from './QuickQuiz';
import WordAudioEditor from './WordAudioEditor';
import { remove, rows, update, useAct, useQ } from '../lib/api';
import { CATEGORY_LABEL, ensureVocab, linkVocab } from '../lib/vocab';
import { parseLines } from '../lib/util';
import { mastery } from '../lib/srs';

const MASTERY: Record<string, { l: string; c: string }> = {
  new: { l: 'Chưa học', c: '' }, weak: { l: 'Cần củng cố', c: 'chip-warn' }, learning: { l: 'Đang học', c: '' }, good: { l: 'Nhớ tốt', c: 'chip-brand' }
};

export default function VocabTab({ lessonId }: { lessonId: string }) {
  const act = useAct();
  const [view, setView] = useState<'list' | 'study' | 'quiz'>('list');
  const [detail, setDetail] = useState<any | null>(null);
  const [edit, setEdit] = useState<any | null | 'new'>(null);
  const [wordAudio, setWordAudio] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkCat, setBulkCat] = useState('main');

  const data = useQ(['lesson-vocab', lessonId], async () => {
    const lv = await rows('lesson_vocabulary', (q) => q.eq('lesson_id', lessonId).order('position'));
    const ids = lv.map((x: any) => x.vocabulary_id);
    if (!ids.length) return { lv, words: [], sched: {} as Record<string, any> };
    const [words, sc] = await Promise.all([rows('vocabulary', (q) => q.in('id', ids)), rows('review_schedules', (q) => q.in('vocabulary_id', ids))]);
    const sched: Record<string, any> = Object.fromEntries(sc.map((s: any) => [s.vocabulary_id, s]));
    return { lv, words, sched };
  });

  const ordered = useMemo(() => {
    if (!data.data) return [];
    const byId = new Map(data.data.words.map((w: any) => [w.id, w]));
    return data.data.lv.map((l: any) => ({ ...byId.get(l.vocabulary_id), _cat: l.category, _lv: l.id })).filter((w: any) => w.id);
  }, [data.data]);

  async function importBulk() {
    const lines = parseLines(bulkText).filter((l) => l[0]);
    let created = 0, reused = 0;
    await act(async () => {
      let pos = ordered.length;
      for (const [hanzi, pinyin, hv, meaning, pos_] of lines) {
        const r = await ensureVocab({ hanzi, pinyin: pinyin ?? '' });
        if (r.created) {
          created++;
          await update('vocabulary', r.id, { han_viet: hv || null, meaning_vi: meaning || null, pos: pos_ || null, content_origin: 'book' });
        } else reused++;
        await linkVocab(lessonId, r.id, bulkCat, pos++);
      }
    }, `Đã nhập từ vựng`);
    setBulk(false); setBulkText('');
    if (created + reused) alert(`Thêm mới ${created} từ, dùng lại ${reused} từ đã có (mỗi từ chỉ có một bản ghi chính).`);
  }

  if (data.isLoading) return <Spinner />;
  if (view === 'study') return <StudyCards words={ordered} schedules={data.data!.sched} lessonId={lessonId} onExit={() => setView('list')} />;
  if (view === 'quiz') return <QuickQuiz words={ordered} lessonId={lessonId} onExit={() => setView('list')} />;

  const groups = Object.keys(CATEGORY_LABEL).map((k) => ({ k, items: ordered.filter((w: any) => w._cat === k) })).filter((g) => g.items.length);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={!ordered.length} onClick={() => setView('study')}>▶ Học từng từ ({ordered.length})</button>
        <button className="btn" disabled={ordered.length < 2} onClick={() => setView('quiz')}>✍ Kiểm tra nhanh</button>
        <button className="btn" onClick={() => setBulk(true)}>Nhập hàng loạt</button>
        <button className="btn" disabled={!ordered.length} onClick={() => setWordAudio(true)}>🎧 Audio từ mới</button>
        <button className="btn" onClick={() => setEdit('new')}>+ Thêm từ</button>
      </div>

      {ordered.length === 0 ? (
        <Empty title="Chưa có từ mới cho bài này" hint="Nhập từ từ giáo trình: gồm từ mới chính, từ bổ sung cuối phần, từ trong chú thích và trong bài tập. Chưa hỗ trợ OCR tự động trong phiên bản này, nên bạn nhập hoặc dán từ vào.">
          <button className="btn btn-primary" onClick={() => setBulk(true)}>Nhập hàng loạt</button>
        </Empty>
      ) : groups.map((g) => (
        <div key={g.k} className="space-y-2">
          <div className="text-sm font-medium">{CATEGORY_LABEL[g.k]} <span className="text-stone-400">({g.items.length})</span></div>
          {g.items.map((w: any) => {
            const m = MASTERY[mastery(data.data!.sched[w.id])];
            return (
              <button key={w.id} onClick={() => setDetail(w)} className="card flex w-full items-center gap-3 text-left">
                <span className="hanzi w-20 shrink-0 text-2xl">{w.hanzi}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm">{w.pinyin}{w.han_viet ? ` · ${w.han_viet}` : ''}</span><span className="block truncate text-sm text-stone-500">{w.meaning_vi}</span></span>
                <span className={`chip shrink-0 ${m.c}`}>{m.l}</span>
              </button>
            );
          })}
        </div>
      ))}

      {detail && (
        <Modal title="Chi tiết từ" onClose={() => setDetail(null)} wide>
          <VocabCard v={detail} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button className="btn btn-sm btn-danger" onClick={async () => { if (window.confirm('Gỡ từ này khỏi bài (bản ghi từ vẫn nằm trong sổ tay)?')) { await act(() => remove('lesson_vocabulary', detail._lv), 'Đã gỡ khỏi bài'); setDetail(null); } }}>Gỡ khỏi bài</button>
            <button className="btn btn-sm" onClick={() => { setEdit(detail); setDetail(null); }}>Sửa</button>
          </div>
        </Modal>
      )}
      {wordAudio && <WordAudioEditor lessonId={lessonId} words={ordered} onClose={() => setWordAudio(false)} />}
      {edit && <Modal title={edit === 'new' ? 'Thêm từ mới' : 'Sửa từ'} onClose={() => setEdit(null)} wide><VocabForm initial={edit === 'new' ? undefined : edit} lessonId={lessonId} onDone={() => setEdit(null)} /></Modal>}
      {bulk && (
        <Modal title="Nhập từ vựng hàng loạt" onClose={() => setBulk(false)}>
          <p className="mb-2 text-xs text-stone-500">Mỗi dòng một từ: <code>汉字 | pinyin | Hán Việt | nghĩa | từ loại</code>. Từ đã có trong sổ tay sẽ được dùng lại, không tạo trùng.</p>
          <select className="input mb-2" value={bulkCat} onChange={(e) => setBulkCat(e.target.value)}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <textarea className="input hanzi" rows={10} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder="你好 | nǐ hǎo | nễ hảo | xin chào | thán từ" />
          <div className="mt-3 flex justify-end gap-2"><button className="btn" onClick={() => setBulk(false)}>Hủy</button><button className="btn btn-primary" onClick={importBulk}>Lưu</button></div>
        </Modal>
      )}
    </div>
  );
}
