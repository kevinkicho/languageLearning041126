export default function TogglePills({ value, options, onChange, size = 'md' }) {
  return (
    <div className={`tp-group${size === 'sm' ? ' tp-sm' : ''}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          className={`tp${value === opt.value ? ' active' : ''}`}
          onClick={() => onChange(opt.value)}
          title={opt.title}
        >
          {opt.icon && <span className="tp-icon">{opt.icon}</span>}
          {opt.label && <span>{opt.label}</span>}
        </button>
      ))}
    </div>
  );
}
