import { useState, useRef, useEffect } from 'react';

export default function PaloDropdown({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onClick);
    return () => document.removeEventListener('pointerdown', onClick);
  }, [open]);

  const current = options.find((o) => o.value === value);

  return (
    <div className="lang-dd" ref={ref}>
      <button className="lang-dd-btn" onClick={() => setOpen((o) => !o)}>
        {current ? current.label : value}
      </button>
      {open && (
        <div className="lang-dd-menu">
          {options.map((opt) => (
            <button
              key={opt.value}
              className={`lang-dd-item${opt.value === value ? ' active' : ''}`}
              onClick={() => { onChange(opt.value); setOpen(false); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
