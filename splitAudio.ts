// Tự tách một track nghe thành các đoạn theo khoảng lặng (chạy ngay trong trình duyệt).
export interface Seg { start: number; end: number }
export const WIN = 0.01; // 10 ms mỗi cửa sổ

export function envelope(x: Float32Array, sr: number): Float32Array {
  const n = Math.max(1, Math.round(sr * WIN));
  const m = Math.floor(x.length / n);
  const env = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    let s = 0;
    const o = i * n;
    for (let j = 0; j < n; j++) { const v = x[o + j]; s += v * v; }
    env[i] = Math.sqrt(s / n);
  }
  return env;
}

function percentile(a: Float32Array, p: number) {
  if (!a.length) return 0;
  const c = Float32Array.from(a).sort();
  return c[Math.min(c.length - 1, Math.floor(p * (c.length - 1)))];
}

export interface Stats { floor: number; peak: number }
export const statsOf = (env: Float32Array): Stats => ({ floor: percentile(env, 0.1), peak: percentile(env, 0.98) });

const r2 = (n: number) => Math.round(n * 100) / 100;

// minGap: khoảng lặng ngắn hơn mức này (giây) thì coi là cùng một đoạn (ví dụ từ hai âm tiết).
export function detect(env: Float32Array, minGap: number, ratio = 0.06, st: Stats = statsOf(env), minLen = 0.08, pad = 0.06): Seg[] {
  if (!env.length) return [];
  const thr = Math.max(st.floor + (st.peak - st.floor) * ratio, 1e-4);
  const runs: [number, number][] = [];
  let a = -1;
  for (let i = 0; i < env.length; i++) {
    if (env[i] > thr) { if (a < 0) a = i; }
    else if (a >= 0) { runs.push([a, i]); a = -1; }
  }
  if (a >= 0) runs.push([a, env.length]);
  const gapW = Math.round(minGap / WIN);
  const merged: [number, number][] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && r[0] - last[1] < gapW) last[1] = r[1];
    else merged.push([r[0], r[1]]);
  }
  const keep = merged.filter((r) => (r[1] - r[0]) * WIN >= minLen);
  const dur = env.length * WIN;
  return keep.map((r, i) => {
    const s = r[0] * WIN, e = r[1] * WIN;
    const prevEnd = i > 0 ? keep[i - 1][1] * WIN : 0;
    const nextStart = i < keep.length - 1 ? keep[i + 1][0] * WIN : dur;
    return { start: r2(Math.max(prevEnd + (s - prevEnd) / 2, s - pad)), end: r2(Math.min(nextStart - (nextStart - e) / 2, e + pad)) };
  });
}

// Thử nhiều độ nhạy, chọn mức cho ra đúng số đoạn cần có và ổn định nhất.
export function autoDetect(env: Float32Array, expected: number) {
  const st = statsOf(env);
  const gaps: number[] = [];
  for (let g = 0.1; g <= 1.6001; g += 0.05) gaps.push(r2(g));
  let best: { ratio: number; diff: number; span: number; mid: number } | null = null;
  for (const ratio of [0.04, 0.06, 0.1, 0.15]) {
    const counts = gaps.map((g) => detect(env, g, ratio, st).length);
    let i = 0;
    while (i < gaps.length) {
      let j = i;
      while (j + 1 < gaps.length && counts[j + 1] === counts[i]) j++;
      const cand = { ratio, diff: Math.abs(counts[i] - expected), span: j - i + 1, mid: gaps[Math.floor((i + j) / 2)] };
      if (!best || cand.diff < best.diff || (cand.diff === best.diff && cand.span > best.span)) best = cand;
      i = j + 1;
    }
  }
  const b = best!;
  return { minGap: b.mid, ratio: b.ratio, exact: b.diff === 0, segs: detect(env, b.mid, b.ratio, st) };
}

export async function decodeMono(buf: ArrayBuffer): Promise<{ samples: Float32Array; sr: number; duration: number }> {
  const AC: typeof AudioContext = (window as any).AudioContext || (window as any).webkitAudioContext;
  const ctx = new AC();
  try {
    const ab: AudioBuffer = await new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej));
    const ch = ab.numberOfChannels;
    const out = new Float32Array(ab.length);
    for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / ch; }
    return { samples: out, sr: ab.sampleRate, duration: ab.duration };
  } finally { ctx.close().catch(() => {}); }
}
