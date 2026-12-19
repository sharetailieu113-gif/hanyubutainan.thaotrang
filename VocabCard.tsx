import { useState } from 'react';
import CharacterPanel from './CharacterPanel';
import { hanChars } from '../lib/util';
import { useWordAudio } from '../lib/wordAudio';

const ORIGIN: Record<string, string> = { book: 'Từ giáo trình', user: 'Tôi tự nhập', ai: 'Do AI tạo – chưa xác minh' };

function Row({ label, children }: { label: string; children?: React.ReactNode }) {
  if (!children || (Array.isArray(children) && !children.length)) return null;
  return <div><div className="label">{label}</div><div className="text-sm">{children}</div></div>;
}

// Hiển thị đầy đủ thông tin 1 từ; chỉ hiện mục nào CÓ dữ liệu (không bịa phần trống).
export default function VocabCard({ v, showMeaning = true, showPinyin = true, showChars = true }: {
  v: any; showMeaning?: boolean; showPinyin?: boolean; showChars?: boolean;
}) {
  const [char, setChar] = useState<string | null>(null);
  const wa = useWordAudio();
  const chars = Array.from(new Set(hanChars(v.hanzi)));
  return (
    <div className="space-y-3">
      <div className="text-center">
        <div className="hanzi text-6xl sm:text-7xl">{v.hanzi}</div>
        <div className={`mt-2 text-xl ${showPinyin ? '' : 'invisible'}`}>{v.pinyin || '—'}{v.han_viet ? <span className="ml-2 text-base text-stone-500">· {v.han_viet}</span> : null}</div>
        <div className={`mt-1 text-lg ${showMeaning ? '' : 'invisible'}`}>{v.meaning_vi}{v.pos ? <span className="chip ml-2">{v.pos}</span> : null}</div>
        <button className="btn btn-sm mt-2" onClick={() => wa.play(v)} title={wa.has(v.id) ? 'Giọng đọc trong giáo trình' : 'Đọc bằng giọng tổng hợp của trình duyệt'}>🔊 Nghe{wa.has(v.id) ? ' (giọng sách)' : ''}</button>
      </div>
      {showMeaning && (
        <div className="space-y-3 rounded-2xl bg-stone-50 p-4 dark:bg-stone-900/40">
          <Row label="Cách sử dụng">{v.usage}</Row>
          <Row label="Cấu trúc kết hợp">{v.structure}</Row>
          {v.example_zh && (
            <div><div className="label">Ví dụ</div>
              <div className="hanzi text-lg">{v.example_zh}</div>
              {v.example_pinyin && <div className="text-sm text-stone-500">{v.example_pinyin}</div>}
              {v.example_vi && <div className="text-sm">{v.example_vi}</div>}
            </div>
          )}
          <Row label="Đồng nghĩa">{v.synonyms?.length ? v.synonyms.join(', ') : null}</Row>
          <Row label="Trái nghĩa">{v.antonyms?.length ? v.antonyms.join(', ') : null}</Row>
          <Row label="Từ ghép thông dụng">{v.compounds?.length ? v.compounds.join(', ') : null}</Row>
          <Row label="Mẹo nhớ nghĩa">{v.mnemonic_meaning}</Row>
          <Row label="Mẹo nhớ cách viết">{v.mnemonic_writing}</Row>
          <Row label="Câu chuyện ghi nhớ">{v.mnemonic_story}</Row>
          <Row label="Liên hệ từ đã học">{v.related_words}</Row>
          <Row label="Dễ nhầm với">{v.confusable?.length ? v.confusable.join(', ') : null}</Row>
          <Row label="Ghi chú cá nhân">{v.personal_note}</Row>
          <div className="text-xs text-stone-400">{ORIGIN[v.content_origin] ?? ''}{v.topic ? ` · Chủ đề: ${v.topic}` : ''}</div>
        </div>
      )}
      {showChars && chars.length > 0 && (
        <div>
          <div className="label">Phân tích chiết tự – nhấn vào từng chữ</div>
          <div className="flex flex-wrap gap-2">
            {chars.map((c) => (
              <button key={c} onClick={() => setChar(char === c ? null : c)}
                className={`hanzi min-h-[48px] min-w-[48px] rounded-xl border px-3 text-2xl ${char === c ? 'border-brand-600 bg-brand-50 dark:bg-brand-900' : 'border-stone-300 dark:border-stone-600'}`}>{c}</button>
            ))}
          </div>
          {char && <div className="mt-3"><CharacterPanel hanzi={char} /></div>}
        </div>
      )}
    </div>
  );
}
