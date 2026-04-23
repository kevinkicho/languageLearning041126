import { useCallback, useEffect, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';

export default function Tooltip() {
  const { charIdx } = useData();
  const [entry, setEntry] = useState(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ref = useRef(null);
  const hideTimer = useRef(null);

  const show = useCallback(
    (el) => {
      const ch = el.dataset.c;
      const e = charIdx[ch];
      if (!e) return;
      clearTimeout(hideTimer.current);
      setEntry(e);
      const r = el.getBoundingClientRect();
      let left = r.left;
      let top = r.bottom + 8;
      requestAnimationFrame(() => {
        if (!ref.current) return;
        const tw = ref.current.offsetWidth;
        const th = ref.current.offsetHeight;
        if (left + tw > window.innerWidth - 12) left = window.innerWidth - tw - 12;
        if (left < 4) left = 4;
        if (top + th > window.innerHeight - 12) top = r.top - th - 8;
        setPos({ x: left, y: top });
      });
    },
    [charIdx],
  );

  const hide = useCallback(() => {
    hideTimer.current = setTimeout(() => setEntry(null), 200);
  }, []);

  const keepOpen = useCallback(() => {
    clearTimeout(hideTimer.current);
  }, []);

  useEffect(() => {
    const onOver = (e) => {
      const el = e.target.closest?.('.cjk');
      if (el) show(el);
    };
    const onOut = (e) => {
      if (e.target.closest?.('.cjk')) hide();
    };
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    return () => {
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
    };
  }, [show, hide]);

  if (!entry) return null;

  const hasTraditional = entry.s !== entry.t;

  return (
    <div
      ref={ref}
      className="tt"
      style={{ left: pos.x, top: pos.y }}
      onMouseEnter={keepOpen}
      onMouseLeave={() => setEntry(null)}
    >
      {/* Chinese row: simplified · traditional · pinyin */}
      <div className="tt-row tt-row-zh">
        <span className="tt-ch">{entry.s}</span>
        {hasTraditional && <span className="tt-ch tt-ch-trad">{entry.t}</span>}
        {entry.p && <span className="tt-pin">{entry.p}</span>}
      </div>

      {/* Korean row */}
      {entry.k && (
        <div className="tt-row tt-row-kr">
          <span className="tt-kr">{entry.k}</span>
        </div>
      )}

      {/* English meaning */}
      {entry.e && <div className="tt-en">{entry.e}</div>}
    </div>
  );
}
