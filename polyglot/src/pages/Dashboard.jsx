import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { LANGS, LANG_NAMES, ACHIEVEMENTS } from '../utils/constants';
import { getDayIndex, getPhonetics } from '../utils/helpers';
import { cn } from '../utils/cn';
import CJKText from '../components/CJKText';
import LanguageShowcase from '../components/LanguageShowcase';
import TogglePills from '../components/TogglePills';
import ShareCard from '../components/ShareCard';

// Canvas text measurement
const _canvas = document.createElement('canvas');
const _ctx = _canvas.getContext('2d');

function measureTextWidth(text, fontSizePx) {
  _ctx.font = `800 ${fontSizePx}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  return _ctx.measureText(text).width;
}

function useFitWidth(text) {
  const cardRef = useRef(null);
  const [fontSize, setFontSize] = useState(0);

  useEffect(() => {
    if (!text) return;

    function fit() {
      const card = cardRef.current;
      if (!card) return;
      const isLandscape = window.innerHeight <= 500 && window.innerWidth > window.innerHeight;

      let availW, availH;
      if (isLandscape) {
        availW = (window.innerWidth - 56) * 0.42;
        availH = window.innerHeight - 130;
      } else {
        const style = getComputedStyle(card);
        availW = card.clientWidth
          - parseFloat(style.paddingLeft)
          - parseFloat(style.paddingRight);
        availH = card.clientHeight
          - parseFloat(style.paddingTop)
          - parseFloat(style.paddingBottom);
      }
      if (availW < 50) return;

      const refSize = 100;
      const refWidth = measureTextWidth(text, refSize);
      if (refWidth <= 0) return;

      const sizeW = Math.floor((availW / refWidth) * refSize * 0.92);
      const sizeH = availH > 50 ? Math.floor(availH / 1.2) : Infinity;
      const size = Math.max(24, Math.min(sizeW, sizeH, 400));
      setFontSize(size);
    }

    let raf1, raf2;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(fit);
    });

    const onResize = () => requestAnimationFrame(fit);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener('resize', onResize);
    };
  }, [text]);

  return { cardRef, fontSize };
}

function ActionCard({ icon, title, sub, onClick }) {
  return (
    <div
      className={cn(
        'act',
        'flex items-center gap-3 px-1 py-2.5 cursor-pointer transition-all',
        'border-b border-border last:border-b-0',
        'hover:opacity-70 active:scale-[0.98]',
      )}
      onClick={onClick}
    >
      <div className="act-icon w-7 h-7 flex items-center justify-center text-text3 shrink-0">
        {icon}
      </div>
      <div className="act-text flex-1">
        <div className="act-title text-[0.82rem] font-medium">{title}</div>
        <div className="act-sub text-[0.65rem] text-text3">{sub}</div>
      </div>
      <div className="act-arrow text-text3 text-sm transition-transform group-hover:translate-x-0.5">{'\u203A'}</div>
    </div>
  );
}

function DailyProgress({ todayCount, dailyGoal }) {
  const pct = Math.min((todayCount / dailyGoal) * 100, 100);
  return (
    <div className="daily-progress px-1 py-2.5 mb-1">
      <div className="daily-header flex justify-between items-center mb-1.5">
        <span className="daily-label text-[0.65rem] text-text3 uppercase tracking-wider font-semibold">Daily Goal</span>
        <span className="daily-count text-[0.72rem] font-semibold text-text2">{todayCount} / {dailyGoal}</span>
      </div>
      <div className="daily-bar h-1 rounded-sm bg-surface2 overflow-hidden">
        <div
          className="daily-fill h-full rounded-sm bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      {pct >= 100 && <div className="daily-complete mt-1 text-[0.65rem] text-green font-semibold text-center">Goal reached!</div>}
    </div>
  );
}

function AchievementsBadges({ srs, streak, todayCount, dailyGoal }) {
  const stats = {
    totalStudied: Object.values(srs).filter((s) => s.level >= 1).length,
    known: Object.values(srs).filter((s) => s.level >= 3).length,
    streak: streak.count,
    todayCount,
    dailyGoal,
    langsStudied: 0,
  };

  const unlocked = ACHIEVEMENTS.filter((a) => a.check(stats));
  const locked = ACHIEVEMENTS.filter((a) => !a.check(stats));

  if (unlocked.length === 0) return null;

  return (
    <div className="ach-section mt-3 pt-3 border-t border-border">
      <div className="ach-title text-[0.56rem] uppercase tracking-[1.5px] font-semibold text-text3 mb-2">
        achievements ({unlocked.length}/{ACHIEVEMENTS.length})
      </div>
      <div className="ach-grid flex flex-wrap gap-1.5">
        {unlocked.map((a) => (
          <div key={a.id} className="ach-badge unlocked flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-accent-dim text-sm transition-all" title={a.desc}>
            <span className="ach-icon text-[0.9rem]">{a.icon}</span>
            <span className="ach-name font-semibold text-text text-[0.65rem]">{a.title}</span>
          </div>
        ))}
        {locked.slice(0, 3).map((a) => (
          <div key={a.id} className="ach-badge locked flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface2 text-sm opacity-25" title={a.desc}>
            <span className="ach-icon text-[0.9rem]">{'?'}</span>
            <span className="ach-name font-semibold text-text2 text-[0.65rem]">{a.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Leaderboard() {
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    const lbRef = ref(db, 'leaderboard');
    const unsub = onValue(lbRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.val();
      const list = Object.entries(data)
        .map(([uid, d]) => ({ uid, ...d }))
        .filter((e) => e.known > 0)
        .sort((a, b) => b.known - a.known)
        .slice(0, 10);
      setEntries(list);
    });
    return unsub;
  }, []);

  if (entries.length < 2) return null;

  const rankColors = ['text-amber', 'text-text2', 'text-pink'];

  return (
    <div className="lb-section mt-3 pt-3 border-t border-border">
      <div className="lb-title text-[0.56rem] uppercase tracking-[1.5px] font-semibold text-text3 mb-2">leaderboard</div>
      <div className="lb-list overflow-hidden">
        {entries.map((e, i) => (
          <div key={e.uid} className="lb-row flex items-center gap-2 py-1.5 px-0.5 text-[0.72rem]">
            <span className={cn('lb-rank w-4 text-center font-bold text-[0.68rem] text-text3', rankColors[i])}>{i + 1}</span>
            <span className="lb-name flex-1 font-semibold text-text text-[0.72rem]">{e.name}</span>
            <span className="lb-stat text-green text-[0.65rem] font-semibold">{e.known} known</span>
            {e.streak > 0 && <span className="lb-streak text-pink text-[0.6rem]">{e.streak}d</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { vocab } = useData();
  const { dueWords, newWords, srs, streak, todayCount } = useSRS();
  const { settings, update } = useSettings();
  const { speak } = useTTS();
  const navigate = useNavigate();

  const [offset, setOffset] = useState(0);
  const savedLayout = settings.showcaseLayout;
  const [autoLayout, setAutoLayout] = useState(() => savedLayout === null);
  const [layout, setLayout] = useState(() =>
    savedLayout || (window.innerWidth <= 768 ? 'grid' : 'split')
  );

  const go = useCallback((dir) => {
    setOffset((o) => o + dir);
  }, []);

  const goToday = useCallback(() => {
    setOffset(0);
  }, []);

  const lang = settings.primaryLang;
  const todayIdx = vocab.length ? getDayIndex(vocab.length) : 0;
  const wordIdx = vocab.length ? ((todayIdx + offset) % vocab.length + vocab.length) % vocab.length : 0;
  const w = vocab.length ? vocab[wordIdx] : null;
  const wordText = w ? w[lang] : '';

  const { cardRef, fontSize } = useFitWidth(wordText);

  useEffect(() => {
    if (!autoLayout) return;
    function pickLayout() {
      setLayout(window.innerWidth <= 768 ? 'grid' : 'split');
    }
    pickLayout();
    window.addEventListener('resize', pickLayout);
    return () => window.removeEventListener('resize', pickLayout);
  }, [autoLayout]);

  useEffect(() => {
    if (!vocab.length || !settings.autoplay) return;
    if (w?.[lang]) speak(w[lang], lang);
  }, [offset, vocab, settings.autoplay, settings.primaryLang, speak]);

  if (!vocab.length) return null;

  const due = dueWords(vocab);
  const nw = newWords(vocab);
  const phonetics = getPhonetics(w, lang);
  const dailyGoal = settings.dailyGoal || 10;
  const kn = Object.values(srs).filter((s) => s.level >= 3).length;
  const lr = Object.values(srs).filter((s) => s.level >= 1 && s.level < 3).length;

  const label = offset === 0
    ? 'today'
    : offset === -1
      ? 'yesterday'
      : offset === 1
        ? 'tomorrow'
        : offset < 0
          ? `${Math.abs(offset)} days ago`
          : `${offset} days ahead`;

  return (
    <div className={cn(
      'dash',
      'pb-6',
    )}>
      {/* Daily progress */}
      <DailyProgress todayCount={todayCount} dailyGoal={dailyGoal} />

      {/* Word of the day — immersive card */}
      <div className={cn(
        'wotd wotd-immersive',
        'p-[clamp(18px,4vw,32px)] rounded-[clamp(12px,2vw,18px)]',
      )}>
        {/* Float: autoplay toggle */}
        <div className="wotd-float-right absolute top-3.5 right-3.5 z-2">
          <button
            className={cn(
              'wotd-float-btn',
              'w-[30px] h-[30px] rounded-full border-none bg-transparent',
              'flex items-center justify-center cursor-pointer transition-all text-text3',
              'hover:text-accent',
              settings.autoplay && 'active text-accent',
            )}
            onClick={() => update({ autoplay: !settings.autoplay })}
            aria-label={settings.autoplay ? 'Mute autoplay' : 'Enable autoplay'}
          >
            {settings.autoplay ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 010 7.08" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>
        </div>

        {/* Day navigation */}
        <div className={cn(
          'wotd-day-nav',
          'flex items-center justify-center gap-1 mb-1 z-2 opacity-10',
        )}>
          <button
            className="wotd-bar-nav w-8 h-8 rounded-lg border-none bg-transparent text-text3 flex items-center justify-center cursor-pointer transition-all shrink-0 active:scale-90"
            onClick={() => go(-1)}
            aria-label="Previous word"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            className={cn(
              'wotd-day-label',
              'text-[0.6rem] uppercase tracking-wider text-text3 bg-transparent border-none',
              'py-0.5 px-1.5 whitespace-nowrap min-w-[60px] text-center',
              offset !== 0 && 'clickable cursor-pointer',
            )}
            onClick={offset !== 0 ? goToday : undefined}
          >
            {label}
          </button>
          <button
            className="wotd-bar-nav w-8 h-8 rounded-lg border-none bg-transparent text-text3 flex items-center justify-center cursor-pointer transition-all shrink-0 active:scale-90"
            onClick={() => go(1)}
            aria-label="Next word"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        {/* Body: word + details */}
        <div className={cn(
          'wotd-body',
          'overflow-y-auto flex-1 min-h-0',
        )}>
          {/* Main word */}
          <div ref={cardRef} className={cn(
            'wotd-main',
            'flex flex-col items-center',
          )}>
            <div
              className="wotd-word wotd-word-fit font-extrabold leading-none cursor-pointer transition-colors relative z-1 text-center break-keep mb-1.5 hover:text-accent"
              style={{ fontSize, opacity: fontSize ? 1 : 0 }}
              onClick={() => speak(w[lang], lang)}
            >
              <CJKText text={w[lang]} />
            </div>
          </div>

          {/* Details: phonetics, example, showcase */}
          <div className={cn(
            'wotd-details',
            'flex flex-col items-center',
          )}>
            {phonetics.length > 0 && (
              <div className="wotd-phonetics flex items-center justify-center gap-2.5 text-[0.82rem] text-green opacity-50 mb-1 relative z-1">
                {phonetics.map((p, i) => (
                  <span key={i} style={i > 0 ? { opacity: 0.3 } : undefined}>{p}</span>
                ))}
              </div>
            )}
            {w[lang + '_ex'] && (
              <div
                className={cn(
                  'wotd-ex',
                  'mt-4 mx-auto px-4 py-3 bg-surface2 rounded-lg',
                  'text-[0.9rem] text-text2 leading-relaxed cursor-pointer',
                  'transition-colors relative z-1 text-center max-w-[480px]',
                  'hover:text-text',
                )}
                onClick={() => speak(w[lang + '_ex'], lang)}
              >
                <CJKText text={w[lang + '_ex']} />
              </div>
            )}
            <LanguageShowcase word={w} excludeLang={lang} layout={layout} visibleLangs={settings.studyLangs} />
          </div>
        </div>

        {/* Bottom bar — counter */}
        <div className={cn(
          'wotd-bar',
          'flex items-center justify-center gap-1.5 mt-3 relative z-1',
        )}>
          <div className="wotd-bar-counter text-[0.55rem] text-text3 tracking-wider opacity-10">{wordIdx + 1} / {vocab.length}</div>
        </div>

        {/* Layout toggle — bottom right */}
        <div className="wotd-float-bottom-right absolute bottom-3.5 right-3.5 z-2">
          <button
            className={cn(
              'wotd-float-btn',
              'w-[30px] h-[30px] rounded-full border-none bg-transparent',
              'flex items-center justify-center cursor-pointer transition-all text-text3',
              'hover:text-accent',
              autoLayout && 'active text-accent',
            )}
            onClick={() => {
              const cycle = { split: 'grid', grid: 'list', list: null };
              const next = cycle[layout];
              if (next === null) {
                setAutoLayout(true);
                update({ showcaseLayout: null });
                setLayout(window.innerWidth <= 768 ? 'grid' : 'split');
              } else {
                setAutoLayout(false);
                setLayout(next);
                update({ showcaseLayout: next });
              }
            }}
            aria-label="Change layout"
          >
            {layout === 'split' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
              </svg>
            ) : layout === 'grid' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="7" rx="1" /><rect x="3" y="14" width="18" height="7" rx="1" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Quick actions */}
      {due.length > 0 && (
        <ActionCard
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>}
          title={`${due.length} words ready for review`}
          sub="strengthen your memory"
          onClick={() => navigate('/review')}
        />
      )}
      <ActionCard
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>}
        title="Learn new words"
        sub={`${nw.length} undiscovered`}
        onClick={() => navigate('/learn')}
      />
      <ActionCard
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>}
        title="Test yourself"
        sub="multiple choice quiz"
        onClick={() => navigate('/quiz')}
      />
      <ActionCard
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" /></svg>}
        title="Type Practice"
        sub="type words in target language"
        onClick={() => navigate('/type')}
      />
      <ActionCard
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 17h7M14 21h7" /></svg>}
        title="Sentence Builder"
        sub="rebuild scrambled sentences"
        onClick={() => navigate('/sentences')}
      />

      {/* Achievements */}
      <AchievementsBadges srs={srs} streak={streak} todayCount={todayCount} dailyGoal={dailyGoal} />

      {/* Share */}
      <ShareCard known={kn} learning={lr} streak={streak.count} todayCount={todayCount} dailyGoal={dailyGoal} />

      {/* Leaderboard */}
      <Leaderboard />
    </div>
  );
}
