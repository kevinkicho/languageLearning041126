import { useEffect, useState } from 'react';

export default function Burst({ emoji, trigger }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (trigger > 0) {
      setShow(true);
      const t = setTimeout(() => setShow(false), 800);
      return () => clearTimeout(t);
    }
  }, [trigger]);

  if (!show) return null;

  return (
    <div className="burst burst-anim">
      {emoji}
    </div>
  );
}
