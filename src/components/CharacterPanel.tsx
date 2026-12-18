import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Field, Modal, Spinner } from './ui';
import { insert, remove, rows, update, upsert, useAct, useQ } from '../lib/api';
import { parseLines, splitList } from '../lib/util';

export const LIUSHU: Record<string, string> = {
  xiangxing: '象形 – Tượng hình', zhishi: '指事 – Chỉ sự', huiyi: '会意 – Hội ý',
  xingsheng: '形声 – Hình thanh', zhuanzhu: '转注 – Chuyển chú', jiajie: '假借 – Giả tá'
};
export const ORIGIN_KIND: Record<string, { label: string; cls: string }> = {
  researched: { label: 'Có nguồn nghiên cứu', cls: 'chip-brand' },
  hypothesis: { label: 'Giả thuyết học thuật', cls: 'chip-warn' },
  mnemonic: { label: 'Mẹo liên tưởng – không phải nguồn gốc lịch sử', cls: 'chip-warn' }
};
const ROLE: Record<string, string> = { meaning: 'Biểu nghĩa', sound: 'Biểu âm', both: 'Biểu nghĩa + âm', unknown: 'Chưa xác định' };
export const REL_KIND: Record<string, { label: string; color: string }> = {
  radical: { label: 'Cùng bộ thủ', color: '#0d9488' },
  component: { label: 'Cùng thành phần', color: '#2563eb' },
  semantic: { label: 'Cùng trường nghĩa', color: '#d97706' },
  origin: { label: 'Liên hệ nguồn gốc', color: '#9333ea' }
};

export function useCharacter(hanzi: string) {
  return useQ(['char', hanzi], async () => {
    const [c] = await rows('characters', (q) => q.eq('hanzi', hanzi));
    if (!c) return null;
    const comps = await rows('character_components', (q) => q.eq('character_id', c.id).order('position'));
    return { ...c, comps };
  });
}

export default function CharacterPanel({ hanzi }: { hanzi: string }) {
  const { data, isLoading } = useCharacter(hanzi);
  const [edit, setEdit] = useState(false);
  if (isLoading) return <Spinner />;
  return (
    <div className="card space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="hanzi text-6xl leading-none">{hanzi}</div>
          {data && <div className="text-sm"><div className="text-lg">{data.pinyin}{data.han_viet ? ` · ${data.han_viet}` : ''}</div><div className="text-stone-500">{data.meaning_vi}</div></div>}
        </div>
        <div className="flex shrink-0 gap-2">
          <Link className="btn btn-sm" to={`/mang-luoi?c=${encodeURIComponent(hanzi)}`}>Mạng lưới</Link>
          <button className="btn btn-sm" onClick={() => setEdit(true)}>{data ? 'Sửa' : 'Thêm dữ liệu'}</button>
        </div>
      </div>

      {!data ? (
        <Empty title={`Chưa có dữ liệu chiết tự cho “${hanzi}”`}
          hint="Ứng dụng không tự bịa cấu tạo hay nguồn gốc chữ. Bạn có thể nhập từ sách Hán tự học đáng tin cậy, kèm nguồn." />
      ) : (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            {data.radical && <span className="chip chip-brand">Bộ thủ: {data.radical}</span>}
            {data.stroke_count && <span className="chip">{data.stroke_count} nét</span>}
            {data.liushu && <span className="chip">{LIUSHU[data.liushu]}</span>}
            {data.structure && <span className="chip">Cấu trúc {data.structure}</span>}
          </div>
          {data.comps.length > 0 && (
            <div>
              <div className="label">Thành phần cấu tạo</div>
              <div className="flex flex-wrap gap-2">
                {data.comps.map((c: any) => (
                  <div key={c.id} className="rounded-xl border border-stone-200 px-3 py-2 dark:border-stone-600">
                    <span className="hanzi mr-2 text-2xl">{c.component}</span><span className="chip">{ROLE[c.role]}</span>
                    {c.note && <div className="mt-1 text-xs text-stone-500">{c.note}</div>}
                  </div>
                ))}
              </div>
              {data.liushu === 'xingsheng' && !data.comps.some((c: any) => c.role === 'sound') && (
                <p className="mt-1 text-xs text-amber-700">Chữ hình thanh nhưng chưa ghi thành phần biểu âm.</p>
              )}
            </div>
          )}
          {data.origin_note && (
            <div>
              <div className="label">Nguồn gốc</div>
              {data.origin_kind && <span className={`chip ${ORIGIN_KIND[data.origin_kind].cls}`}>{ORIGIN_KIND[data.origin_kind].label}</span>}
              <p className="mt-1 whitespace-pre-wrap">{data.origin_note}</p>
              {data.origin_source && <p className="text-xs text-stone-500">Nguồn: {data.origin_source}</p>}
            </div>
          )}
          {Array.isArray(data.ancient_forms) && data.ancient_forms.length > 0 && (
            <div>
              <div className="label">Chữ cổ (甲骨文 · 金文 · 篆书 · 隶书 · 楷书)</div>
              <div className="flex flex-wrap gap-3">
                {data.ancient_forms.map((a: any, i: number) => (
                  <div key={i} className="w-28 text-center text-xs">
                    {a.url && <img src={a.url} alt={a.era} className="mx-auto h-20 w-20 rounded bg-white object-contain" />}
                    <div className="font-medium">{a.era}</div>{a.note && <div className="text-stone-500">{a.note}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {data.mnemonic && <div><div className="label">Mẹo ghi nhớ (liên tưởng cá nhân)</div><p>{data.mnemonic}</p></div>}
          {data.confusable?.length > 0 && <div><div className="label">Chữ dễ nhầm</div><div className="hanzi text-2xl">{data.confusable.join('  ')}</div></div>}
        </div>
      )}
      {edit && <Modal title={`Dữ liệu chữ ${hanzi}`} onClose={() => setEdit(false)} wide><CharacterEditor hanzi={hanzi} data={data} onDone={() => setEdit(false)} /></Modal>}
    </div>
  );
}

function CharacterEditor({ hanzi, data, onDone }: { hanzi: string; data: any; onDone: () => void }) {
  const act = useAct();
  const rels = useQ(['rels-edit', hanzi], () => rows('character_relations', (q) => q.eq('from_hanzi', hanzi)));
  const [f, setF] = useState<Record<string, any>>(() => ({
    pinyin: '', han_viet: '', meaning_vi: '', radical: '', stroke_count: '', liushu: '', structure: '', origin_note: '', origin_kind: '', origin_source: '', mnemonic: '',
    ...(data ?? {}),
    confusable: (data?.confusable ?? []).join(', '),
    ancient: (data?.ancient_forms ?? []).map((a: any) => [a.era, a.url ?? '', a.note ?? ''].join(' | ')).join('\n'),
    comps: (data?.comps ?? []).map((c: any) => [c.component, c.role, c.note ?? ''].join(' | ')).join('\n')
  }));
  const [relText, setRelText] = useState<string | null>(null);
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));
  const relDefault = (rels.data ?? []).map((r: any) => [r.to_hanzi, r.kind, r.explanation ?? '', (r.example_words ?? []).join(',')].join(' | ')).join('\n');

  async function save() {
    if (f.origin_kind === 'researched' && !f.origin_source.trim()) { alert('Nguồn gốc loại “Có nguồn nghiên cứu” phải ghi rõ nguồn tham khảo.'); return; }
    const rec = {
      hanzi, pinyin: f.pinyin || null, han_viet: f.han_viet || null, meaning_vi: f.meaning_vi || null, radical: f.radical || null,
      stroke_count: f.stroke_count ? Number(f.stroke_count) : null, liushu: f.liushu || null, structure: f.structure || null,
      origin_note: f.origin_note || null, origin_kind: f.origin_note ? (f.origin_kind || 'hypothesis') : null, origin_source: f.origin_source || null,
      mnemonic: f.mnemonic || null, confusable: splitList(f.confusable),
      ancient_forms: parseLines(f.ancient).map(([era, url, note]) => ({ era, url: url || undefined, note: note || undefined })),
      updated_at: new Date().toISOString()
    };
    await act(async () => {
      const [c] = await upsert('characters', rec, 'user_id,hanzi');
      const existing = await rows('character_components', (q) => q.eq('character_id', c.id));
      for (const e of existing) await remove('character_components', e.id);
      const comps = parseLines(f.comps).filter((l) => l[0]).map(([component, role, note], i) => ({
        character_id: c.id, component, role: ['meaning', 'sound', 'both'].includes(role) ? role : 'unknown', note: note || null, position: i
      }));
      if (comps.length) await insert('character_components', comps);
      if (relText !== null) {
        for (const r of rels.data ?? []) await remove('character_relations', r.id);
        const list = parseLines(relText).filter((l) => l[0] && REL_KIND[l[1]]).map(([to, kind, explanation, ex]) => ({
          from_hanzi: hanzi, to_hanzi: to, kind, explanation: explanation || null, example_words: splitList(ex ?? '')
        }));
        if (list.length) await insert('character_relations', list);
      }
    }, 'Đã lưu dữ liệu chữ');
    onDone();
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Pinyin"><input className="input" value={f.pinyin ?? ''} onChange={(e) => set('pinyin', e.target.value)} /></Field>
        <Field label="Âm Hán Việt"><input className="input" value={f.han_viet ?? ''} onChange={(e) => set('han_viet', e.target.value)} /></Field>
        <Field label="Bộ thủ"><input className="input hanzi" value={f.radical ?? ''} onChange={(e) => set('radical', e.target.value)} /></Field>
        <Field label="Số nét"><input className="input" inputMode="numeric" value={f.stroke_count ?? ''} onChange={(e) => set('stroke_count', e.target.value)} /></Field>
      </div>
      <Field label="Nghĩa tiếng Việt"><input className="input" value={f.meaning_vi ?? ''} onChange={(e) => set('meaning_vi', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Lục thư"><select className="input" value={f.liushu ?? ''} onChange={(e) => set('liushu', e.target.value)}><option value="">— chưa xác định —</option>{Object.entries(LIUSHU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Cấu trúc (⿰ ⿱ ⿸ …)"><input className="input" value={f.structure ?? ''} onChange={(e) => set('structure', e.target.value)} /></Field>
      </div>
      <Field label="Thành phần – mỗi dòng: thành phần | meaning/sound/both | ghi chú"><textarea className="input hanzi" rows={3} value={f.comps} onChange={(e) => set('comps', e.target.value)} /></Field>
      <Field label="Nguồn gốc lịch sử"><textarea className="input" rows={3} value={f.origin_note ?? ''} onChange={(e) => set('origin_note', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Độ tin cậy của nguồn gốc"><select className="input" value={f.origin_kind ?? ''} onChange={(e) => set('origin_kind', e.target.value)}><option value="">— chọn —</option>{Object.entries(ORIGIN_KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Field label="Nguồn tham khảo (sách, trang…)"><input className="input" value={f.origin_source ?? ''} onChange={(e) => set('origin_source', e.target.value)} /></Field>
      </div>
      <Field label="Chữ cổ – mỗi dòng: thời kỳ (甲骨文/金文/篆书/隶书/楷书) | URL ảnh hợp pháp | ghi chú"><textarea className="input" rows={2} value={f.ancient} onChange={(e) => set('ancient', e.target.value)} /></Field>
      <Field label="Mẹo ghi nhớ cá nhân"><textarea className="input" rows={2} value={f.mnemonic ?? ''} onChange={(e) => set('mnemonic', e.target.value)} /></Field>
      <Field label="Chữ dễ nhầm (cách nhau bằng dấu phẩy)"><input className="input hanzi" value={f.confusable} onChange={(e) => set('confusable', e.target.value)} /></Field>
      <Field label="Chữ liên quan – mỗi dòng: chữ | radical/component/semantic/origin | giải thích | từ ghép (phẩy)">
        <textarea className="input hanzi" rows={3} value={relText ?? relDefault} onChange={(e) => setRelText(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2"><button className="btn" onClick={onDone}>Hủy</button><button className="btn btn-primary" onClick={save}>Lưu</button></div>
    </div>
  );
}
