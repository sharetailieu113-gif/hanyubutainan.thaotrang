import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';

/* ---------- Toast ---------- */
interface Toast { id: number; kind: 'ok' | 'err'; text: string }
const ToastCtx = createContext<{ ok: (t: string) => void; err: (t: string) => void }>({ ok: () => {}, err: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, kind, text }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), kind === 'err' ? 6000 : 2500);
  }, []);
  const value = useMemo(() => ({ ok: (t: string) => push('ok', t), err: (t: string) => push('err', t) }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="fixed top-3 inset-x-0 z-[100] flex flex-col items-center gap-2 pointer-events-none px-3">
        {items.map((t) => (
          <div key={t.id} className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm shadow-lg text-white ${t.kind === 'ok' ? 'bg-brand-700' : 'bg-red-600'}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- Truy vấn Supabase ---------- */
// Tự phân trang (PostgREST mặc định chỉ trả 1000 dòng).
export async function rows<T = any>(table: string, f?: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q: any = supabase.from(table).select('*');
    if (f) q = f(q);
    q = q.order('id').range(from, from + 999);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}
export async function insert<T = any>(table: string, v: any): Promise<T[]> {
  const { data, error } = await supabase.from(table).insert(v).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []) as T[];
}
export async function update(table: string, id: string, v: any) {
  const { error } = await supabase.from(table).update(v).eq('id', id);
  if (error) throw new Error(`${table}: ${error.message}`);
}
export async function remove(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw new Error(`${table}: ${error.message}`);
}
export async function upsert<T = any>(table: string, v: any, onConflict: string, ignoreDuplicates = false): Promise<T[]> {
  const { data, error } = await supabase.from(table).upsert(v, { onConflict, ignoreDuplicates }).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []) as T[];
}

/* ---------- Hooks ---------- */
export function useQ<T>(key: unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: key, queryFn: fn, enabled });
}

// Chạy một thao tác ghi, báo thành công/thất bại, rồi làm mới dữ liệu.
export function useAct() {
  const qc = useQueryClient();
  const toast = useToast();
  return useCallback(async function run<T>(fn: () => Promise<T>, okMsg?: string): Promise<T | undefined> {
    try {
      const r = await fn();
      await qc.invalidateQueries();
      if (okMsg) toast.ok(okMsg);
      return r;
    } catch (e: any) {
      toast.err(e?.message ?? 'Có lỗi xảy ra');
      return undefined;
    }
  }, [qc, toast]);
}
