import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { LANG_NAMES, LANG_COLORS } from '../utils/constants';

const TABS = ['heatmap', 'radar', 'weakest', 'progress'];
const TAB_LABELS = { heatmap: 'Calendar', radar: 'Radar', weakest: 'Weakest', progress: 'Progress' };

function HeatMap({ dailyStats }) {
  const weeks = useMemo(() => {
    const result = [];
    const today = new Date();
    // Go back 20 weeks
    for (let w = 19; w >= 0; w--) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(today);
        date.setDate(date.getDate() - (w * 7 + (6 - d)));
        const key = date.toISOString().slice(0, 10);
        week.push({ key, count: dailyStats[key] || 0, date });
      }
      result.push(week);
    }
    return result;
  }, [dailyStats]);

  const maxCount = useMemo(() => {
    let m = 0;
    weeks.forEach((w) => w.forEach((d) => { if (d.count > m) m = d.count; }));
    return m || 1;
  }, [weeks]);

  const months = useMemo(() => {
    const m = [];
    let lastMonth = -1;
    weeks.forEach((week, wi) => {
      const d = week[0].date;
      if (d.getMonth() !== lastMonth) {
        lastMonth = d.getMonth();
        m.push({ label: d.toLocaleString('en', { month: 'short' }), col: wi });
      }
    });
    return m;
  }, [weeks]);

  return (
    <div className="hm-container">
      <div className="hm-months">
        {months.map((m, i) => (
          <span key={i} className="hm-month" style={{ gridColumn: m.col + 1 }}>{m.label}</span>
        ))}
      </div>
      <div className="hm-grid">
        <div className="hm-days">
          <span>Mon</span><span>Wed</span><span>Fri</span>
        </div>
        <div className="hm-cells">
          {weeks.map((week, wi) => (
            <div key={wi} className="hm-col">
              {week.map((day) => {
                const intensity = day.count > 0 ? Math.max(0.2, day.count / maxCount) : 0;
                return (
                  <div
                    key={day.key}
                    className={`hm-cell${day.count > 0 ? ' active' : ''}`}
                    style={day.count > 0 ? { backgroundColor: `rgba(61, 217, 154, ${intensity})` } : undefined}
                    title={`${day.key}: ${day.count} words`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="hm-legend">
        <span>Less</span>
        <div className="hm-cell" />
        <div className="hm-cell active" style={{ backgroundColor: 'rgba(61, 217, 154, 0.2)' }} />
        <div className="hm-cell active" style={{ backgroundColor: 'rgba(61, 217, 154, 0.5)' }} />
        <div className="hm-cell active" style={{ backgroundColor: 'rgba(61, 217, 154, 0.8)' }} />
        <div className="hm-cell active" style={{ backgroundColor: 'rgba(61, 217, 154, 1)' }} />
        <span>More</span>
      </div>
    </div>
  );
}

function RadarChart({ data, labels, colors }) {
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const r = 80;
  const levels = 4;

  const points = data.map((val, i) => {
    const angle = (Math.PI * 2 * i) / data.length - Math.PI / 2;
    const dist = (val / 100) * r;
    return {
      x: cx + dist * Math.cos(angle),
      y: cy + dist * Math.sin(angle),
      lx: cx + (r + 18) * Math.cos(angle),
      ly: cy + (r + 18) * Math.sin(angle),
    };
  });

  const polygon = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="radar-svg">
      {/* Grid rings */}
      {Array.from({ length: levels }, (_, i) => {
        const lr = (r * (i + 1)) / levels;
        const pts = data.map((_, j) => {
          const angle = (Math.PI * 2 * j) / data.length - Math.PI / 2;
          return `${cx + lr * Math.cos(angle)},${cy + lr * Math.sin(angle)}`;
        }).join(' ');
        return <polygon key={i} points={pts} fill="none" stroke="var(--border)" strokeWidth="0.5" />;
      })}
      {/* Axes */}
      {data.map((_, i) => {
        const angle = (Math.PI * 2 * i) / data.length - Math.PI / 2;
        return (
          <line key={i}
            x1={cx} y1={cy}
            x2={cx + r * Math.cos(angle)} y2={cy + r * Math.sin(angle)}
            stroke="var(--border)" strokeWidth="0.5"
          />
        );
      })}
      {/* Data polygon */}
      <polygon points={polygon} fill="rgba(124,108,246,0.2)" stroke="var(--accent)" strokeWidth="1.5" />
      {/* Points */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill={colors[i] || 'var(--accent)'} />
      ))}
      {/* Labels */}
      {points.map((p, i) => (
        <text key={i} x={p.lx} y={p.ly}
          textAnchor="middle" dominantBaseline="middle"
          fill={colors[i] || 'var(--text2)'} fontSize="7" fontWeight="600"
        >
          {labels[i]}
        </text>
      ))}
    </svg>
  );
}

function WeakestWords({ vocab, srs, lang }) {
  const weakest = useMemo(() => {
    return Object.entries(srs)
      .filter(([, v]) => v.level === 1 || (v.level > 0 && v.level < 3))
      .sort(([, a], [, b]) => a.level - b.level || (a.lastSeen || 0) - (b.lastSeen || 0))
      .slice(0, 30)
      .map(([id, v]) => {
        const word = vocab.find((w) => w.id === id || w.id === +id);
        return word ? { ...word, srsData: v } : null;
      })
      .filter(Boolean);
  }, [srs, vocab]);

  if (!weakest.length) {
    return <div className="an-empty">No struggling words yet. Keep studying!</div>;
  }

  return (
    <div className="an-weakest">
      {weakest.map((w) => (
        <div key={w.id} className="an-weak-item">
          <div className="an-weak-word">{w[lang] || w.en}</div>
          <div className="an-weak-en">{w.en}</div>
          <div className="an-weak-level" style={{
            color: w.srsData.level <= 1 ? 'var(--red)' : 'var(--amber)',
          }}>
            Level {w.srsData.level}
          </div>
        </div>
      ))}
    </div>
  );
}

function ProgressGraph({ dailyStats }) {
  const weeklyData = useMemo(() => {
    const weeks = [];
    const today = new Date();
    for (let w = 11; w >= 0; w--) {
      let total = 0;
      const weekStart = new Date(today);
      weekStart.setDate(weekStart.getDate() - w * 7);
      for (let d = 0; d < 7; d++) {
        const date = new Date(weekStart);
        date.setDate(date.getDate() + d);
        const key = date.toISOString().slice(0, 10);
        total += dailyStats[key] || 0;
      }
      weeks.push({
        label: weekStart.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
        total,
      });
    }
    return weeks;
  }, [dailyStats]);

  const maxVal = Math.max(...weeklyData.map((w) => w.total), 1);

  return (
    <div className="an-progress">
      <div className="an-progress-title">Words per week (last 12 weeks)</div>
      <div className="an-bars">
        {weeklyData.map((w, i) => (
          <div key={i} className="an-bar-col">
            <div className="an-bar-val">{w.total || ''}</div>
            <div className="an-bar" style={{
              height: `${Math.max(2, (w.total / maxVal) * 100)}%`,
              backgroundColor: w.total > 0 ? 'var(--accent)' : 'var(--surface3)',
            }} />
            <div className="an-bar-label">{w.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Analytics() {
  const { vocab } = useData();
  const { srs, dailyStats, streak, knownCount, learningCount } = useSRS();
  const { settings } = useSettings();
  const [tab, setTab] = useState('heatmap');

  const lang = settings.primaryLang;

  const radarData = useMemo(() => {
    const langs = settings.studyLangs;
    return langs.map((l) => {
      const langWords = vocab.filter((v) => v[l]);
      if (!langWords.length) return 0;
      const known = langWords.filter((v) => srs[v.id]?.level >= 3).length;
      return Math.round((known / langWords.length) * 100);
    });
  }, [settings.studyLangs, vocab, srs]);

  const radarLabels = settings.studyLangs.map((l) => LANG_NAMES[l] || l);
  const radarColors = settings.studyLangs.map((l) => LANG_COLORS[l]);

  const totalStudied = Object.values(dailyStats).reduce((a, b) => a + b, 0);

  return (
    <div className="an-stage">
      <div className="sec-t">Analytics</div>

      <div className="an-summary">
        <div className="an-stat-card">
          <div className="an-stat-num" style={{ color: 'var(--green)' }}>{knownCount()}</div>
          <div className="an-stat-label">Known</div>
        </div>
        <div className="an-stat-card">
          <div className="an-stat-num" style={{ color: 'var(--amber)' }}>{learningCount()}</div>
          <div className="an-stat-label">Learning</div>
        </div>
        <div className="an-stat-card">
          <div className="an-stat-num" style={{ color: 'var(--accent)' }}>{totalStudied}</div>
          <div className="an-stat-label">Total Studied</div>
        </div>
        <div className="an-stat-card">
          <div className="an-stat-num" style={{ color: 'var(--pink)' }}>{streak.count}</div>
          <div className="an-stat-label">Streak</div>
        </div>
      </div>

      <div className="ref-tabs">
        {TABS.map((t) => (
          <button key={t} className={`ref-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === 'heatmap' && <HeatMap dailyStats={dailyStats} />}

      {tab === 'radar' && (
        <div className="an-radar-wrap">
          {settings.studyLangs.length >= 3 ? (
            <RadarChart data={radarData} labels={radarLabels} colors={radarColors} />
          ) : (
            <div className="an-empty">Add at least 3 study languages for the radar chart.</div>
          )}
          <div className="an-radar-legend">
            {settings.studyLangs.map((l, i) => (
              <div key={l} className="an-radar-item">
                <span className="an-radar-dot" style={{ backgroundColor: LANG_COLORS[l] }} />
                <span>{LANG_NAMES[l]}</span>
                <span className="an-radar-pct">{radarData[i]}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'weakest' && <WeakestWords vocab={vocab} srs={srs} lang={lang} />}

      {tab === 'progress' && <ProgressGraph dailyStats={dailyStats} />}
    </div>
  );
}
