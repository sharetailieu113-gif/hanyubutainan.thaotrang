import { FormEvent, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Auth() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password: pw });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Đã tạo tài khoản. Hãy kiểm tra email để xác nhận rồi đăng nhập.' });
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err.message ?? 'Đăng nhập thất bại' });
    } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <div className="text-center">
          <div className="hanzi text-4xl font-semibold text-brand-700 dark:text-brand-300">汉语不太难</div>
          <div className="mt-1 text-sm text-stone-500">Thảo Trang 加油 加油💪</div>
        </div>
        <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
        <div><label className="label">Mật khẩu (tối thiểu 6 ký tự)</label><input className="input" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>
        {msg && <div className={`rounded-xl p-3 text-sm ${msg.ok ? 'bg-brand-50 text-brand-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'in' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
        <button type="button" className="w-full text-sm text-brand-700 underline" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập'}
        </button>
      </form>
    </div>
  );
}
