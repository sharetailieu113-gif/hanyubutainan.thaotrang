import { useState } from 'react';
import { pinyin as toPinyin } from 'pinyin-pro';
import { Field } from './ui';
import { update, useAct } from '../lib/api';
import { ensureVocab, linkVocab, CATEGORY_LABEL } from '../lib/vocab';
import { splitList } from '../lib/util';

const TEXT_FIELDS: [string, string, boolean?][] = [
  ['han_viet', 'Âm Hán Việt'], ['meaning_vi', 'Nghĩa tiếng Việt'], ['pos', 'Từ loại'], ['usage', 'Cách sử dụng', true],
  ['structure', 'Cấu trúc kết hợp'], ['example_zh', 'Ví dụ tiếng Trung'], ['example_pinyin', 'Pinyin của ví dụ'], ['example_vi', 'Dịch nghĩa ví dụ'],
  ['mnemonic_meaning', 'Mẹo nhớ nghĩa', true], ['mnemonic_writing', 'Mẹo nhớ cách viết', true], ['mnemonic_story', 'Câu chuyện ghi nhớ', true],
  ['related_words', 'Liên hệ từ đã học'], ['topic', 'Chủ đề'], ['personal_note', 'Ghi chú cá nhân', true]
];
const LIST_FIELDS: [string, string][] = [
  ['synonyms', 'Từ đồng nghĩa'], ['antonyms', 'Từ trái nghĩa'], ['compounds', 'Từ ghép thông dụng'], ['confusable', 'Từ / chữ dễ nhầm']
];

export default function VocabForm({ initial, lessonId, defaultHanzi, onDone }: {
  initial?: any; lessonId?: string; defaultHanzi?: string; onDone: () => void;
}) {
  const act = useAct();
  const [f, setF] = useState<Record<string, any>>(() => ({
    hanzi: defaultHanzi ?? '', pinyin: '', content_origin: 'book', category: 'main',
    ...(initial ?? {}),
    synonyms: (initial?.synonyms ?? []).join(', '), antonyms: (initial?.antonyms ?? []).join(', '),
    compounds: (initial?.compounds ?? []).join(', '), confusable: (initial?.confusable ?? []).join(', ')
  }));
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));

  function suggest() {
    if (!f.hanzi) return;
    set('pinyin', toPinyin(f.hanzi, { toneType: 'symbol', type: 'array' }).join(''));
  }

  async function save() {
    if (!f.hanzi.trim()) return;
    const rec: Record<string, any> = { content_origin: f.content_origin };
    ['hanzi', 'pinyin', ...TEXT_FIELDS.map((t) => t[0])].forEach((k) => (rec[k] = (f[k] ?? '').toString().trim() || (k === 'pinyin' ? '' : null)));
    rec.hanzi = f.hanzi.trim();
    LIST_FIELDS.forEach(([k]) => (rec[k] = splitList(f[k] ?? '')));
    const ok = await act(async () => {
      if (initial?.id) {
        await update('vocabulary', initial.id, { ...rec, updated_at: new Date().toISOString() });
        return initial.id as string;
      }
      const r = await ensureVocab({ hanzi: rec.hanzi, pinyin: rec.pinyin });
      if (!r.created) throw new Error('Từ này đã có trong sổ tay (cùng chữ Hán và pinyin). Hãy mở và sửa bản ghi hiện có.');
      await update('vocabulary', r.id, rec);
      if (lessonId) await linkVocab(lessonId, r.id, f.category, 0);
      return r.id;
    }, 'Đã lưu từ');
    if (ok) onDone();
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Chữ Hán *"><input className="input hanzi text-lg" value={f.hanzi} onChange={(e) => set('hanzi', e.target.value)} /></Field>
        <Field label="Pinyin (có dấu thanh)">
          <div className="flex gap-2"><input className="input" value={f.pinyin} onChange={(e) => set('pinyin', e.target.value)} />
            <button type="button" className="btn btn-sm shrink-0" onClick={suggest} title="Gợi ý tự động, cần tự kiểm tra lại">Gợi ý</button></div>
        </Field>
      </div>
      {f.pinyin && !initial && <p className="text-xs text-stone-500">Pinyin “Gợi ý” do máy tạo, hãy đối chiếu với sách trước khi lưu.</p>}
      {TEXT_FIELDS.map(([k, label, long]) => (
        <Field key={k} label={label}>
          {long ? <textarea className="input" rows={2} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
            : <input className="input" value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}
        </Field>
      ))}
      {LIST_FIELDS.map(([k, label]) => (
        <Field key={k} label={`${label} (cách nhau bằng dấu phẩy)`}><input className="input" value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></Field>
      ))}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nguồn nội dung">
          <select className="input" value={f.content_origin} onChange={(e) => set('content_origin', e.target.value)}>
            <option value="book">Từ giáo trình</option><option value="user">Tôi tự nhập</option><option value="ai">Do AI tạo (chưa xác minh)</option>
          </select>
        </Field>
        {lessonId && !initial && (
          <Field label="Loại từ trong bài">
            <select className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button className="btn" onClick={onDone}>Hủy</button>
        <button className="btn btn-primary" onClick={save}>Lưu</button>
      </div>
    </div>
  );
}
