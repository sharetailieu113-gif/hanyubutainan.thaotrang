import { useState } from 'react';
import { Modal, Spinner } from './ui';
import VocabCard from './VocabCard';
import CharacterPanel from './CharacterPanel';
import VocabForm from './VocabForm';
import { rows, useQ } from '../lib/api';
import { hanChars } from '../lib/util';

// Mở khi nhấn vào một từ / chữ Hán trong bài khóa.
export default function WordModal({ token, onClose }: { token: string; onClose: () => void }) {
  const { data, isLoading } = useQ(['word', token], async () => (await rows('vocabulary', (q) => q.eq('hanzi', token)))[0] ?? null);
  const [adding, setAdding] = useState(false);
  const chars = Array.from(new Set(hanChars(token)));
  return (
    <Modal title="Tra cứu" onClose={onClose} wide>
      {isLoading ? <Spinner /> : data ? <VocabCard v={data} /> : adding ? (
        <VocabForm defaultHanzi={token} onDone={() => setAdding(false)} />
      ) : (
        <div className="space-y-4">
          <div className="hanzi text-center text-6xl">{token}</div>
          <p className="text-center text-sm text-stone-500">“{token}” chưa có trong sổ tay từ vựng của bạn.</p>
          <div className="text-center"><button className="btn btn-primary" onClick={() => setAdding(true)}>Thêm vào sổ tay</button></div>
          {chars.map((c) => <CharacterPanel key={c} hanzi={c} />)}
        </div>
      )}
    </Modal>
  );
}
