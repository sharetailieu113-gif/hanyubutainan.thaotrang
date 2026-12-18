import { Link } from 'react-router-dom';
import GrammarList from '../components/GrammarList';

export default function Contrasts() {
  return (
    <div className="space-y-4">
      <Link to="/giao-trinh" className="text-sm text-brand-700 underline">← Tủ sách</Link>
      <h1>So sánh ngữ pháp dễ nhầm</h1>
      <p className="text-sm text-stone-500">Mỗi chủ đề gồm giải thích khác biệt, công thức, ví dụ đối chiếu, lỗi thường gặp và bài tập phân biệt. Chỉ đưa kiến thức đúng trình độ của bài bạn đang học.</p>
      <GrammarList kind="contrast" />
    </div>
  );
}
