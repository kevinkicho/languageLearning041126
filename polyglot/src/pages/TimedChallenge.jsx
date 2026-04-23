import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANGS, LANG_NAMES } from '../utils/constants';
import LangDropdown from '../components/LangDropdown';
import { shuffle } from '../utils/helpers';
import CJKText from '../components/CJKText';
import TogglePills from '../components/TogglePills';

const DURATIONS = [30, 60, 90, 120];

export default function TimedChallenge() {
  const { vocab } = useData();
  const { rate } = useSRS();
  const { settings } = useSettings();
  const { isReady } = useAI();

  const [lang, setLang] = useState(settings.primaryLang);
  const [duration, setDuration] = useState(60);
  const [started, setStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [options, setOptions] = useState([]);
  const [answered, setAnswered] = useState(null);
  const [finished, setFinished] = useState(false);
  const [aiFact, setAiFact] = useState(null);
  const [aiFactLoading, setAiFactLoading] = useState(false);
  const [aiFactError, setAiFactError] = useState(null);
  const aiFactAbortRef = useRef(null);
  const timerRef = useRef(null);

  const filteredVocab = useMemo(() =>
    vocab.filter((v) => v[lang] && v.en),
    [vocab, lang],
  );

  const generateOptions = useCallback((word, pool) => {
    const wrong = shuffle(pool.filter((w) => w.id !== word.id)).slice(0, 3);
    return shuffle([word, ...wrong]);
  }, []);

  const start = useCallback(() => {
    const q = shuffle(filteredVocab).slice(0, 100);
    if (aiFactAbortRef.current) {
      aiFactAbortRef.current.abort();
      aiFactAbortRef.current = null;
    }
    setQueue(q);
    setIdx(0);
    setScore(0);
    setWrong(0);
    setTimeLeft(duration);
    setAnswered(null);
    setFinished(false);
    setStarted(true);
    setAiFact(null);
    setAiFactError(null);
    setAiFactLoading(false);
    if (q.length > 0) {
      setOptions(generateOptions(q[0], filteredVocab));
    }
  }, [filteredVocab, duration, generateOptions]);

  // Timer
  useEffect(() => {
    if (!started || finished) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          setFinished(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [started, finished]);

  const handleAnswer = useCallback((opt) => {
    if (answered !== null) return;
    const word = queue[idx];
    const correct = opt.id === word.id;
    setAnswered(opt.id);

    if (correct) {
      setScore((s) => s + 1);
      rate(word.id, 'good');
    } else {
      setWrong((w) => w + 1);
      rate(word.id, 'again');
    }

    setTimeout(() => {
      const nextIdx = idx + 1;
      if (nextIdx >= queue.length || timeLeft <= 0) {
        setFinished(true);
      } else {
        setIdx(nextIdx);
        setOptions(generateOptions(queue[nextIdx], filteredVocab));
        setAnswered(null);
      }
    }, 400);
  }, [answered, queue, idx, rate, timeLeft, filteredVocab, generateOptions]);

  useEffect(() => {
    if (!started || finished || answered !== null) return;
    const onKey = (e) => {
      const n = parseInt(e.key);
      if (n >= 1 && n <= 4 && options[n - 1]) {
        handleAnswer(options[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, finished, answered, options, handleAnswer]);

  const generateAIFact = useCallback(async () => {
    const word = queue[idx];
    if (!word || !isReady) return;
    if (aiFactAbortRef.current) {
      aiFactAbortRef.current.abort();
      aiFactAbortRef.current = null;
    }
    setAiFactError(null);
    setAiFactLoading(true);
    setAiFact(null);

    const controller = new AbortController();
    aiFactAbortRef.current = controller;

    const w = word[lang];
    const en = word.en;
    const langName = LANG_NAMES[lang] || lang;
    const prompt = [
      { role: 'system', content: `You are a ${langName} language tutor. Give one short, interesting cultural or linguistic fact about the given word. Respond with ONLY the fact — no quotes, no labels, no markdown.` },
      { role: 'user', content: `Give a brief fact about the ${langName} word "${w}" (${en} in English).` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const fact = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      const newlineIdx = fact.indexOf('\n');
      const cleaned = newlineIdx > 0 ? fact.slice(0, newlineIdx) : fact;
      if (cleaned) setAiFact(cleaned);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setAiFactError(err.message || 'Failed to generate fact');
    } finally {
      setAiFactLoading(false);
      if (aiFactAbortRef.current === controller) {
        aiFactAbortRef.current = null;
      }
    }
  }, [queue, idx, lang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (aiFactAbortRef.current) {
        aiFactAbortRef.current.abort();
        aiFactAbortRef.current = null;
      }
    };
  }, []);

  // Reset AI fact when word changes or game ends
  useEffect(() => {
    if (aiFactAbortRef.current) {
      aiFactAbortRef.current.abort();
      aiFactAbortRef.current = null;
    }
    setAiFact(null);
    setAiFactError(null);
    setAiFactLoading(false);
  }, [idx]);

  if (!started) {
    return (
      <div className="timed-stage">
        <div className="flash-setup">
          <div className="sec-t">Timed Challenge</div>
          <div className="timed-desc">Answer as many as you can before time runs out!</div>
          <div className="setup-pills">
            <div className="sp-row">
              <LangDropdown value={lang} langs={settings.studyLangs.filter((l) => l !== 'en')} onChange={setLang} />
            </div>
            <div className="sp-row">
              <TogglePills value={duration} options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))} onChange={setDuration} />
            </div>
          </div>
          <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={start} disabled={filteredVocab.length < 4}>
            Start
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const pct = score + wrong > 0 ? Math.round((score / (score + wrong)) * 100) : 0;
    return (
      <div className="timed-stage">
        <div className="flash-complete">
          <div className="learn-complete-title">Time's Up!</div>
          <div className="timed-results">
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--green)' }}>{score}</span>
              <span className="timed-stat-label">Correct</span>
            </div>
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--red)' }}>{wrong}</span>
              <span className="timed-stat-label">Wrong</span>
            </div>
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--accent)' }}>{pct}%</span>
              <span className="timed-stat-label">Accuracy</span>
            </div>
          </div>
          <div className="learn-complete-actions">
            <button className="learn-action-btn learn-action-primary" onClick={start}>Play Again</button>
            <button className="learn-action-btn" onClick={() => setStarted(false)}>Setup</button>
          </div>
        </div>
      </div>
    );
  }

  const word = queue[idx];
  const pct = (timeLeft / duration) * 100;

  return (
    <div className="timed-stage">
      <div className="timed-bar">
        <div className="timed-bar-fill" style={{
          width: `${pct}%`,
          backgroundColor: pct > 50 ? 'var(--green)' : pct > 20 ? 'var(--amber)' : 'var(--red)',
        }} />
      </div>
      <div className="timed-header">
        <span className="timed-time">{timeLeft}s</span>
        <span className="timed-score">{score} correct</span>
      </div>

      <div className="timed-question">
        <div className="timed-word">
          <CJKText text={word[lang]} />
        </div>
        {isReady && !aiFact && !aiFactLoading && (
          <button className="btn" style={{ marginTop: 6, fontSize: '0.7rem', padding: '3px 8px' }} onClick={generateAIFact}>
            AI Fact
          </button>
        )}
        {aiFactLoading && (
          <div className="cloze-generating" style={{ marginTop: 6 }}>
            <div className="cloze-spinner" />
            <div className="cloze-generating-text">Loading fact...</div>
          </div>
        )}
        {aiFact && (
          <div className="cloze-ai-tag" style={{ marginTop: 4, cursor: 'default', textAlign: 'left', lineHeight: 1.4, fontSize: '0.78rem' }}>
            {aiFact}
          </div>
        )}
        {aiFactError && (
          <div className="cloze-ai-error" style={{ marginTop: 4, fontSize: '0.72rem' }}>
            {aiFactError}
          </div>
        )}
      </div>

      <div className="timed-options">
        {options.map((opt, i) => {
          let cls = 'timed-opt';
          if (answered !== null) {
            if (opt.id === word.id) cls += ' correct';
            else if (opt.id === answered) cls += ' wrong';
          }
          return (
            <button key={opt.id} className={cls} onClick={() => handleAnswer(opt)}>
              <span className="timed-opt-num">{i + 1}</span>
              {opt.en}
            </button>
          );
        })}
      </div>
    </div>
  );
}
