const SHORTCUTS = [
  { keys: ['Space', 'Enter'], desc: 'Continue / advance step (Learn)' },
  { keys: ['A', 'B', 'C', 'D'], desc: 'Select quiz answer' },
  { keys: ['1', '2', '3', '4'], desc: 'Select quiz answer (alt)' },
  { keys: ['Enter'], desc: 'Submit typed answer (Type Practice)' },
  { keys: ['?'], desc: 'Toggle this shortcuts panel' },
];

export default function KeyboardShortcuts({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm font-bold text-text">Keyboard Shortcuts</div>
          <button
            className="p-1 text-text3 hover:text-text transition-colors rounded-lg"
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {SHORTCUTS.map((s, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <div className="flex gap-1.5 flex-wrap">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-0.5 rounded-md bg-surface2 border border-border text-text2 text-xs font-mono font-semibold"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
              <div className="text-xs text-text2 text-right">{s.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
