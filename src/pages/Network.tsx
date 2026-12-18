import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Spinner } from '../components/ui';
import CharacterPanel, { REL_KIND } from '../components/CharacterPanel';
import { rows, useQ } from '../lib/api';

interface Edge { hanzi: string; kind: keyof typeof REL_KIND; explanation: string; examples: string[] }

// Quan hệ chỉ được tạo từ dữ liệu bạn đã nhập (bộ thủ / thành phần / liên kết thủ công),
// không suy ra từ việc hai chữ "trông giống nhau".
export function buildEdges(center: string, chars: any[], comps: any[], rels: any[]): Edge[] {
  const out = new Map<string, Edge>();
  const put = (e: Edge) => { const k = e.hanzi + e.kind; if (!out.has(k) && e.hanzi !== center) out.set(k, e); };
  const me = chars.find((c) => c.hanzi === center);
  const byId = new Map(chars.map((c) => [c.id, c]));

  chars.forEach((c) => {
    if (c.hanzi === center) return;
    if (me?.radical && c.radical === me.radical) put({ hanzi: c.hanzi, kind: 'radical', explanation: `Cùng bộ ${me.radical}`, examples: [] });
    if (c.radical === center) put({ hanzi: c.hanzi, kind: 'radical', explanation: `${c.hanzi} thuộc bộ ${center}`, examples: [] });
    if (me && me.radical === c.hanzi) put({ hanzi: c.hanzi, kind: 'radical', explanation: `${c.hanzi} là bộ thủ của ${center}`, examples: [] });
  });

  const myComps = new Set(comps.filter((x) => byId.get(x.character_id)?.hanzi === center).map((x) => x.component));
  comps.forEach((x) => {
    const owner = byId.get(x.character_id)?.hanzi;
    if (!owner || owner === center) return;
    if (x.component === center) put({ hanzi: owner, kind: 'component', explanation: `${owner} chứa thành phần ${center}`, examples: [] });
    else if (myComps.has(x.component)) put({ hanzi: owner, kind: 'component', explanation: `Cùng chứa thành phần ${x.component}`, examples: [] });
  });
  myComps.forEach((c) => put({ hanzi: c, kind: 'component', explanation: `${c} là thành phần của ${center}`, examples: [] }));

  rels.forEach((r) => {
    if (r.from_hanzi === center) put({ hanzi: r.to_hanzi, kind: r.kind, explanation: r.explanation ?? '', examples: r.example_words ?? [] });
    else if (r.to_hanzi === center) put({ hanzi: r.from_hanzi, kind: r.kind, explanation: r.explanation ?? '', examples: r.example_words ?? [] });
  });
  return [...out.values()];
}

export default function Network() {
  const [sp, setSp] = useSearchParams();
  const [text, setText] = useState(sp.get('c') ?? '');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const center = sp.get('c') ?? '';
  const data = useQ(['network'], async () => {
    const [chars, comps, rels, vocab] = await Promise.all([rows('characters'), rows('character_components'), rows('character_relations'), rows('vocabulary')]);
    return { chars, comps, rels, vocab };
  });

  const edges = useMemo(() => (data.data && center ? buildEdges(center, data.data.chars, data.data.comps, data.data.rels) : []), [data.data, center]);
  const shown = edges.filter((e) => !hidden.has(e.kind)).slice(0, 28);
  const info = (h: string) => {
    const c = data.data?.chars.find((x: any) => x.hanzi === h);
    const v = data.data?.vocab.find((x: any) => x.hanzi === h);
    return { pinyin: c?.pinyin ?? v?.pinyin ?? '', meaning: c?.meaning_vi ?? v?.meaning_vi ?? '' };
  };

  const W = 640, C = W / 2, R = 230;
  const pos = shown.map((_, i) => { const a = (i / Math.max(1, shown.length)) * Math.PI * 2 - Math.PI / 2; return { x: C + R * Math.cos(a), y: C + R * Math.sin(a) }; });

  return (
    <div className="space-y-4">
      <h1>Mạng lưới chữ Hán <span className="text-base text-stone-400">汉字关系网</span></h1>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSp(text.trim() ? { c: Array.from(text.trim())[0] } : {}); }}>
        <input className="input hanzi" placeholder="Nhập một chữ Hán, ví dụ 木" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary">Xem</button>
      </form>
      {data.isLoading && <Spinner />}
      {!center ? <Empty title="Chọn một chữ làm trung tâm" hint="Các chữ liên quan hiện ra theo 4 nhóm: cùng bộ thủ, cùng thành phần, cùng trường nghĩa, liên hệ nguồn gốc. Nhấn vào chữ xung quanh để khám phá tiếp." /> : (
        <>
          <div className="flex flex-wrap gap-2">
            {Object.entries(REL_KIND).map(([k, v]) => (
              <button key={k} onClick={() => setHidden((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; })}
                className={`chip gap-1.5 ${hidden.has(k) ? 'opacity-40' : ''}`}><span className="inline-block h-2 w-5 rounded" style={{ background: v.color }} />{v.label} ({edges.filter((e) => e.kind === k).length})</button>
            ))}
          </div>
          {shown.length === 0 ? (
            <Empty title={`Chưa có chữ liên quan tới “${center}”`} hint="Liên kết được tạo từ dữ liệu bạn nhập: bộ thủ, thành phần cấu tạo và mục “Chữ liên quan” trong phần chỉnh sửa chữ. Ứng dụng không tự nối các chữ chỉ vì hình dạng giống nhau." />
          ) : (
            <div className="card overflow-hidden !p-2">
              <svg viewBox={`0 0 ${W} ${W}`} className="mx-auto w-full max-w-[640px]" role="img" aria-label="Sơ đồ mạng lưới chữ Hán">
                {shown.map((e, i) => <line key={`l${i}`} x1={C} y1={C} x2={pos[i].x} y2={pos[i].y} stroke={REL_KIND[e.kind].color} strokeWidth={2.5} strokeOpacity={0.7} />)}
                {shown.map((e, i) => (
                  <g key={`n${i}`} onClick={() => { setText(e.hanzi); setSp({ c: e.hanzi }); }} style={{ cursor: 'pointer' }}>
                    <circle cx={pos[i].x} cy={pos[i].y} r={30} fill="white" stroke={REL_KIND[e.kind].color} strokeWidth={3} />
                    <text x={pos[i].x} y={pos[i].y + 9} textAnchor="middle" fontSize={28} fontFamily="KaiTi, 'Kaiti SC', serif" fill="#1c1917">{e.hanzi}</text>
                    <text x={pos[i].x} y={pos[i].y + 48} textAnchor="middle" fontSize={11} fill="#78716c">{info(e.hanzi).pinyin}</text>
                  </g>
                ))}
                <circle cx={C} cy={C} r={46} fill="#0f766e" />
                <text x={C} y={C + 15} textAnchor="middle" fontSize={44} fontFamily="KaiTi, 'Kaiti SC', serif" fill="white">{center}</text>
              </svg>
            </div>
          )}
          <div className="space-y-2">
            {shown.map((e, i) => {
              const inf = info(e.hanzi);
              return (
                <button key={i} onClick={() => { setText(e.hanzi); setSp({ c: e.hanzi }); }} className="card flex w-full items-start gap-3 text-left">
                  <span className="hanzi text-3xl" style={{ color: REL_KIND[e.kind].color }}>{e.hanzi}</span>
                  <span className="text-sm"><span className="font-medium">{inf.pinyin}</span> {inf.meaning && `· ${inf.meaning}`}
                    <span className="chip ml-2">{REL_KIND[e.kind].label}</span>
                    {e.explanation && <span className="block text-stone-500">{e.explanation}</span>}
                    {e.examples.length > 0 && <span className="hanzi block">Từ ghép: {e.examples.join('、')}</span>}</span>
                </button>
              );
            })}
          </div>
          <CharacterPanel hanzi={center} />
        </>
      )}
    </div>
  );
}
