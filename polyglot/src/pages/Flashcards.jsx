import { useCallback, useEffect, useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { LANGS, LANG_NAMES, LANG_COLORS } from '../utils/constants';
import LangDropdown from '../components/LangDropdown';
import { shuffle, getPhonetics } from '../utils/helpers';
import CJKText from '../components/CJKText';
import TogglePills from '../components/TogglePills';

function loadConfig() {
  try {
    const raw = localStorage.getItem('pg2_flash');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveConfig(cfg) {
  localStorage.setItem('pg2_flash', JSON.stringify(cfg));
}

export default function Flashcards({ onCardFlip }) {
  const { vocab } = useData();
  const { srs, rate, srsLevel, dueWords, newWords, isFavorite, toggleFavorite } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();

  const saved = loadConfig();
  const [lang, setLang] = useState(saved?.lang || settings.primaryLang);
  const [count, setCount] = useState(saved?.count || 20);
  const [source, setSource] = useState(saved?.source || 'mix');
  const [started, setStarted] = useState(false);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const filteredVocab = useMemo(() =>
    vocab.filter((v) => v[lang]),
    [vocab, lang],
  );

  const start = useCallback(() => {
    let pool;
    if (source === 'due') pool = dueWords(filteredVocab);
    else if (source === 'new') pool = newWords(filteredVocab);
    else {
      const d = dueWords(filteredVocab);
      const n = newWords(filteredVocab);
      pool = [...d, ...n];
    }
    if (!pool.length) pool = filteredVocab;
    const q = shuffle(pool).slice(0, count);
    setQueue(q);
    setIdx(0);
    setFlipped(false);
    setStarted(true);
    saveConfig({ lang, count, source });
    if (onCardFlip && q[0]) onCardFlip(q[0], lang);
  }, [lang, count, source, filteredVocab, dueWords, newWords]);

  const word = queue[idx];

  const flip = useCallback(() => {
    setFlipped((f) => !f);
    if (!flipped && onCardFlip && word) onCardFlip(word, lang);
  }, [flipped, onCardFlip, word, lang]);

  const next = useCallback((quality) => {
    if (word) rate(word.id, quality);
    setFlipped(false);
    setIdx((i) => i + 1);
  }, [word, rate]);

  useEffect(() => {
    if (!started) return;
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
      if (e.key === '1' && flipped) next('again');
      if (e.key === '2' && flipped) next('hard');
      if (e.key === '3' && flipped) next('good');
      if (e.key === '4' && flipped) next('easy');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, flipped, flip, next]);

  if (!started) {
    return (
      <div className="flash-stage">
        <div className="flash-setup">
          <div className="sec-t">Flashcards</div>
          <div className="setup-pills">
            <div className="sp-row">
              <LangDropdown value={lang} langs={settings.studyLangs.filter((l) => l !== 'en')} onChange={setLang} />
            </div>
            <div className="sp-row">
              <TogglePills value={count} options={[10, 20, 30, 50].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
            </div>
            <div className="sp-row">
              <TogglePills value={source} options={[
                { value: 'mix', label: 'Mix' },
                { value: 'due', label: 'Due' },
                { value: 'new', label: 'New' },
              ]} onChange={setSource} />
            </div>
          </div>
          <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={start} disabled={!filteredVocab.length}>
            Start
          </button>
        </div>
      </div>
    );
  }

  if (idx >= queue.length) {
    return (
      <div className="flash-stage">
        <div className="flash-complete">
          <div className="learn-complete-title">Deck Complete!</div>
          <div className="learn-complete-sub">{queue.length} cards reviewed</div>
          <div className="learn-complete-actions">
            <button className="learn-action-btn learn-action-primary" onClick={start}>Again</button>
            <button className="learn-action-btn" onClick={() => setStarted(false)}>Setup</button>
          </div>
        </div>
      </div>
    );
  }

  const phonetics = getPhonetics(word, lang);
  const level = srsLevel(word.id);
  const fav = isFavorite(word.id);

  return (
    <div className="flash-stage">
      <div className="flash-top">
        <span className="learn-counter" style={{ opacity: 0.2 }}>{idx + 1} / {queue.length}</span>
        <button className="flash-fav-btn" onClick={() => toggleFavorite(word.id)} title={fav ? 'Remove from favorites' : 'Add to favorites'}>
          {fav ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /></svg> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /></svg>}
        </button>
      </div>

      <div className={`flash-card ${flipped ? 'flipped' : ''}`} onClick={flip}>
        <div className="flash-card-inner">
          <div className="flash-front">
            <div className="flash-word" onClick={(e) => { e.stopPropagation(); speak(word[lang], lang); }}>
              <CJKText text={word[lang]} />
            </div>
            {phonetics.length > 0 && (
              <div className="flash-phonetics">{phonetics[0]}</div>
            )}
            <div className="flash-hint">tap to flip</div>
          </div>
          <div className="flash-back">
            <div className="flash-meaning">{word.en}</div>
            <div className="flash-word-small" onClick={(e) => { e.stopPropagation(); speak(word[lang], lang); }}>
              <CJKText text={word[lang]} />
            </div>
            {phonetics.length > 0 && (
              <div className="flash-phonetics">{phonetics[0]}</div>
            )}
            <div className="flash-level" style={{ color: LANG_COLORS[lang] }}>
              Level {level}
            </div>
          </div>
        </div>
      </div>

      {flipped && (
        <div className="flash-rate">
          <button className="learn-rate-btn rate-again" onClick={() => next('again')}>Again</button>
          <button className="learn-rate-btn rate-hard" onClick={() => next('hard')}>Hard</button>
          <button className="learn-rate-btn rate-good" onClick={() => next('good')}>Good</button>
          <button className="learn-rate-btn rate-easy" onClick={() => next('easy')}>Easy</button>
        </div>
      )}
    </div>
  );
}
