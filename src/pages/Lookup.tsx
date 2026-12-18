import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Modal, Spinner } from '../components/ui';
import VocabCard from '../components/VocabCard';
import VocabForm from '../components/VocabForm';
import CharacterPanel from '../components/CharacterPanel';
import { rows, useAct, useQ } from '../lib/api';
import { addToReview } from '../lib/vocab';
import { fold, hanChars } from '../lib/util';

export default function Lookup() {
  const [sp, setSp] = useSearchParams();
  const [text, setText] = useState(sp.get('q') ?? '');
  const q = sp.get('q') ?? '';
  const [add, setAdd] = useState(false);
  const act = useAct();
  const vocab = useQ(['vocab-all'], () => rows('vocabulary'));
  const chars = useQ(['chars-all'], () => rows('characters'));

  const res = useMemo(() => {
    if (!q) return null;
    const f = fold(q);
    const v = (vocab.data ?? []).filter((w: any) => w.hanzi.includes(q)
      || fold(w.pinyin).replace(/\s/g, '').includes(f.replace(/\s/g, '')) || fold(w.meaning_vi).includes(f) || fold(w.han_viet).includes(f));
    const c = (chars.data ?? []).filter((x: any) => x.hanzi === q || fold(x.meaning_vi).includes(f) || fold(x.han_viet).includes(f));
    return { v: v.slice(0, 30), c: c.slice(0, 10) };
  }, [q, vocab.data, chars.data]);

  const qChars = Array.from(new Set(hanChars(q)));
  const exact = res?.v.find((w: any) => w.hanzi === q);

  return (
    <div className="space-y-4">
      <h1>Tra cứu chữ Hán <span className="text-base text-stone-400">汉字查询</span></h1>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSp(text.trim() ? { q: text.trim() } : {}); }}>
        <input className="input" placeholder="Chữ Hán, từ, cụm từ, pinyin hoặc nghĩa tiếng Việt" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary">Tìm</button>
      </form>
      <p className="text-xs text-stone-500">Tra trong dữ liệu của bạn (từ vựng và chiết tự đã nhập). Ứng dụng không tự dùng từ điển ngoài hay bịa nghĩa; từ chưa có thì bạn có thể thêm vào sổ tay.</p>

      {(vocab.isLoading || chars.isLoading) && <Spinner />}
      {!q && <Empty title="Nhập từ cần tra" hint="Có thể gõ pinyin không dấu (ví dụ: ni hao) hoặc nghĩa tiếng Việt không dấu." />}

      {res && (
        <div className="space-y-4">
          {res.v.length === 0 && qChars.length === 0 && <Empty title={`Không tìm thấy “${q}”`} />}
          {res.v.map((w: any) => (
            <div key={w.id} className="card space-y-3">
              <VocabCard v={w} showChars={w.hanzi === q || res.v.length === 1} />
              <div className="flex justify-end"><button className="btn btn-sm" onClick={() => act(() => addToReview(w.id), 'Đã đưa vào lịch ôn tập')}>+ Đưa vào ôn tập</button></div>
            </div>
          ))}
          {!exact && qChars.length > 0 && (
            <div className="card space-y-3">
              <div className="text-sm">“<span className="hanzi">{q}</span>” chưa có trong sổ tay từ vựng.</div>
              <button className="btn btn-primary" onClick={() => setAdd(true)}>Lưu “{q}” vào sổ tay</button>
            </div>
          )}
          {qChars.length > 0 && (res.v.length === 0 || !exact) && qChars.map((c) => <CharacterPanel key={c} hanzi={c} />)}
          {res.v.length === 0 && qChars.length === 0 && res.c.map((c: any) => <CharacterPanel key={c.id} hanzi={c.hanzi} />)}
        </div>
      )}
      {add && <Modal title="Lưu vào sổ tay" onClose={() => setAdd(false)} wide><VocabForm defaultHanzi={q} initial={{ content_origin: 'user', hanzi: q, pinyin: '' }} onDone={() => setAdd(false)} /></Modal>}
    </div>
  );
}
