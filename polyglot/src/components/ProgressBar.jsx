export default function ProgressBar({ value, max }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="progress-track">
      <div
        className="progress-fill"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
