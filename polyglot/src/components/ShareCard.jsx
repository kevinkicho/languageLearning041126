import { useCallback, useRef } from 'react';

export default function ShareCard({ known, learning, streak, todayCount, dailyGoal }) {
  const canvasRef = useRef(null);

  const generate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = 600, h = 340;
    canvas.width = w;
    canvas.height = h;

    // Background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0e0e1a');
    grad.addColorStop(1, '#1c1c35');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 20);
    ctx.fill();

    // Accent line
    ctx.fillStyle = '#7c6cf6';
    ctx.fillRect(0, 0, w, 3);

    // Title
    ctx.fillStyle = '#eeeef8';
    ctx.font = 'bold 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PolyGlot Progress', 32, 50);

    // Stats
    const stats = [
      { label: 'Known', value: known, color: '#3dd99a' },
      { label: 'Learning', value: learning, color: '#f0b940' },
      { label: 'Streak', value: streak + 'd', color: '#e8709a' },
      { label: 'Today', value: `${todayCount}/${dailyGoal}`, color: '#7c6cf6' },
    ];

    const boxW = 120, boxH = 90, startX = 32, startY = 80, gap = 16;
    stats.forEach((s, i) => {
      const x = startX + i * (boxW + gap);
      // Box bg
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.beginPath();
      ctx.roundRect(x, startY, boxW, boxH, 12);
      ctx.fill();
      // Value
      ctx.fillStyle = s.color;
      ctx.font = 'bold 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(String(s.value), x + 14, startY + 42);
      // Label
      ctx.fillStyle = '#5c5c78';
      ctx.font = '13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(s.label, x + 14, startY + 68);
    });

    // Daily progress bar
    const barY = 200, barH = 10, barW = w - 64;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(32, barY, barW, barH, 5);
    ctx.fill();

    const pct = Math.min(todayCount / dailyGoal, 1);
    if (pct > 0) {
      const progGrad = ctx.createLinearGradient(32, 0, 32 + barW * pct, 0);
      progGrad.addColorStop(0, '#7c6cf6');
      progGrad.addColorStop(1, '#3dd99a');
      ctx.fillStyle = progGrad;
      ctx.beginPath();
      ctx.roundRect(32, barY, barW * pct, barH, 5);
      ctx.fill();
    }

    // Daily progress label
    ctx.fillStyle = '#5c5c78';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Daily goal: ${todayCount} / ${dailyGoal} words`, 32, barY + 28);

    // Watermark
    ctx.fillStyle = '#333348';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('polyglot \u00b7 language learning', w - 32, h - 20);
    ctx.textAlign = 'left';

    // Date
    ctx.fillStyle = '#5c5c78';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), 32, h - 20);

    // Download
    const link = document.createElement('a');
    link.download = 'polyglot-progress.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [known, learning, streak, todayCount, dailyGoal]);

  return (
    <>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <button className="share-btn" onClick={generate}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
          <polyline points="16 6 12 2 8 6" />
          <line x1="12" y1="2" x2="12" y2="15" />
        </svg>
        Share Progress
      </button>
    </>
  );
}
