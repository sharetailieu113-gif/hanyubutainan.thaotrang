import { Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { configured } from './lib/supabase';
import { Spinner } from './components/ui';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Home from './pages/Home';
import Library from './pages/Library';
import Book from './pages/Book';
import Lesson from './pages/Lesson';
import Contrasts from './pages/Contrasts';
import Lookup from './pages/Lookup';
import Network from './pages/Network';
import Notebook from './pages/Notebook';
import Review from './pages/Review';
import Stats from './pages/Stats';
import SettingsPage from './pages/SettingsPage';

function NeedsSetup() {
  return (
    <div className="mx-auto max-w-xl p-6">
      <h1>汉语不太难 – cần cấu hình backend</h1>
      <p className="mt-3 text-sm">Ứng dụng chưa tìm thấy khóa Supabase. Tạo file <code>.env</code> (copy từ <code>.env.example</code>) với <code>VITE_SUPABASE_URL</code> và <code>VITE_SUPABASE_ANON_KEY</code>, rồi chạy lại. Xem README.md, mục “Cấu hình Supabase”.</p>
    </div>
  );
}

export default function App() {
  const { session, loading } = useAuth();
  if (!configured) return <NeedsSetup />;
  if (loading) return <Spinner />;
  if (!session) return <Auth />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/giao-trinh" element={<Library />} />
        <Route path="/giao-trinh/so-sanh" element={<Contrasts />} />
        <Route path="/sach/:bookId" element={<Book />} />
        <Route path="/bai/:lessonId" element={<Lesson />} />
        <Route path="/tra-cuu" element={<Lookup />} />
        <Route path="/mang-luoi" element={<Network />} />
        <Route path="/so-tay" element={<Notebook />} />
        <Route path="/on-tap" element={<Review />} />
        <Route path="/thong-ke" element={<Stats />} />
        <Route path="/cai-dat" element={<SettingsPage />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
