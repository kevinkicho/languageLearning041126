import { useData } from '../contexts/DataContext';
import { isCJK } from '../utils/helpers';

export default function CJKText({ text }) {
  const { charIdx } = useData();
  if (!text) return null;

  const parts = [];
  let i = 0;
  for (const ch of text) {
    if (isCJK(ch) && charIdx[ch]) {
      parts.push(
        <span key={i} className="cjk" data-c={ch}>
          {ch}
        </span>,
      );
    } else {
      parts.push(<span key={i}>{ch}</span>);
    }
    i++;
  }
  return <>{parts}</>;
}
