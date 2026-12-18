import { ReactNode, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useSettings } from '../lib/settings';

const NAV = [
  { to: '/', zh: '首页', vi: 'Trang chủ', icon: '🏠', end: true },
  { to: '/giao-trinh', zh: '教材学习', vi: 'Giáo trình', icon: '📚' },
  { to: '/on-tap', zh: '每日复习', vi: 'Ôn tập', icon: '🔁' },
  { to: '/tra-cuu', zh: '汉字查询', vi: 'Tra cứu', icon: '🔍' },
  { to: '/mang-luoi', zh: '汉字关系网', vi: 'Mạng lưới', icon: '🕸️' },
  { to: '/so-tay', zh: '生词本', vi: 'Sổ tay', icon: '📒' },
  { to: '/thong-ke', zh: '学习统计', vi: 'Thống kê', icon: '📊' },
  { to: '/cai-dat', zh: '设置', vi: 'Cài đặt', icon: '⚙️' }
];

export default function Layout({ children }: { children: ReactNode }) {
  const { settings } = useSettings();

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', settings.theme === 'dark' || (settings.theme === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  return (
    <div className="min-h-screen md:flex">
      {/* Thanh bên cho màn hình rộng */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-800 md:flex">
        <div className="mb-6 px-2">
          <div className="hanzi text-2xl font-semibold text-brand-700 dark:text-brand-300">汉语不太难</div>
          <div className="text-xs text-stone-500">Thảo Trang 加油 加油💪</div>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm ${isActive ? 'bg-brand-100 font-medium text-brand-800 dark:bg-brand-900 dark:text-brand-100' : 'hover:bg-stone-100 dark:hover:bg-stone-700'}`}>
              <span>{n.icon}</span>
              <span>{n.vi}<span className="ml-1 text-xs text-stone-400">{n.zh}</span></span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-10">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>

      {/* Thanh dưới cho điện thoại / iPad dọc, cuộn ngang được */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-700 dark:bg-stone-800/95 md:hidden">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => `flex min-w-[72px] flex-1 flex-col items-center justify-center py-2 text-[11px] ${isActive ? 'text-brand-700 dark:text-brand-300' : 'text-stone-500'}`}>
            <span className="text-xl leading-none">{n.icon}</span>
            <span className="mt-0.5 whitespace-nowrap">{n.vi}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
