import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANGS, LANG_NAMES } from '../utils/constants';
import LangDropdown from '../components/LangDropdown';
import { shuffle, primaryPhonetic } from '../utils/helpers';
import CJKText from '../components/CJKText';
import TogglePills from '../components/TogglePills';

function normalizeAnswer(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function TypePractice() {
  const { vocab } = useData();
  const { srsLevel, rate } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { isReady } = useAI();
  const navigate = useNavigate();

  const [phase, setPhase] = useState('setup');
  const [config, setConfig] = useState(null);
  const [pool, setPool] = useState([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null); // null | 'correct' | 'wrong'
  const [score, setScore] = useState(0);
  const [results, setResults] = useState([]);
  const [hintText, setHintText] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState(null);
  const hintAbortRef = useRef(null);
  const inputRef = useRef(null);

  const [promptLang, setPromptLang] = useState('en');
  const [answerLang, setAnswerLang] = useState(settings.primaryLang);
  const [count, setCount] = useState(10);
  const [source, setSource] = useState('all');

  // Load saved config
  useEffect(() => {
    try {
      const raw = localStorage.getItem('pg2_type');
      if (raw) {
        const s = JSON.parse(raw);
        if (s.promptLang) setPromptLang(s.promptLang);
        if (s.answerLang) setAnswerLang(s.answerLang);
        if (s.count) setCount(s.count);
        if (s.source) setSource(s.source);
      }
    } catch {}
  }, []);

  const handleStart = useCallback(() => {
    let filtered = vocab.filter((v) => v[promptLang] && v[answerLang]);
    if (source === 'learning') filtered = filtered.filter((v) => { const l = srsLevel(v.id); return l >= 1 && l < 3; });
    if (source === 'known') filtered = filtered.filter((v) => srsLevel(v.id) >= 3);
    if (filtered.length < 2) return;
    const cfg = { promptLang, answerLang, count, source };
    localStorage.setItem('pg2_type', JSON.stringify(cfg));
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    setConfig(cfg);
    setPool(shuffle(filtered).slice(0, count));
    setIdx(0);
    setInput('');
    setResult(null);
    setScore(0);
    setResults([]);
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
    setPhase('playing');
  }, [vocab, promptLang, answerLang, count, source, srsLevel]);

  const word = pool[idx];

  // Build list of acceptable answers
  const acceptableAnswers = useMemo(() => {
    if (!word || !config) return [];
    const answers = [normalizeAnswer(word[config.answerLang])];
    // Also accept phonetic/romanized forms
    const ph = primaryPhonetic(word, config.answerLang);
    if (ph) answers.push(normalizeAnswer(ph));
    return answers;
  }, [word, config]);

  const handleSubmit = useCallback(() => {
    if (result || !word) return;
    const userAnswer = normalizeAnswer(input);
    const correct = acceptableAnswers.some((a) => a === userAnswer);
    setResult(correct ? 'correct' : 'wrong');
    setResults((r) => [...r, correct]);
    if (correct) {
      setScore((s) => s + 1);
      rate(word.id, 'good');
    } else {
      rate(word.id, 'again');
    }
  }, [result, word, input, acceptableAnswers, rate]);

  const generateHint = useCallback(async () => {
    if (!word || !config || !isReady) return;
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    setHintError(null);
    setHintLoading(true);
    setHintText(null);

    const controller = new AbortController();
    hintAbortRef.current = controller;

    const promptWord = word[config.promptLang];
    const answerWord = word[config.answerLang];
    const promptLangName = LANG_NAMES[config.promptLang] || config.promptLang;
    const answerLangName = LANG_NAMES[config.answerLang] || config.answerLang;
    const prompt = [
      { role: 'system', content: `You are a language tutor. Give a short, helpful hint to help a student recall a word. Do NOT reveal the answer word directly. Respond with ONLY the hint — no quotes, no labels, no markdown.` },
      { role: 'user', content: `The student sees "${promptWord}" in ${promptLangName} and needs to type the ${answerLangName} word. Give a brief hint (one sentence) without saying "${answerWord}". Describe its usage, context, or a related concept.` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const hint = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      const newlineIdx = hint.indexOf('\n');
      const cleaned = newlineIdx > 0 ? hint.slice(0, newlineIdx) : hint;
      if (cleaned) setHintText(cleaned);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setHintError(err.message || 'Failed to generate hint');
    } finally {
      setHintLoading(false);
      if (hintAbortRef.current === controller) {
        hintAbortRef.current = null;
      }
    }
  }, [word, config, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (hintAbortRef.current) {
        hintAbortRef.current.abort();
        hintAbortRef.current = null;
      }
    };
  }, []);

  // Reset hint when word changes
  useEffect(() => {
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
  }, [idx]);

  const handleNext = useCallback(() => {
    if (idx + 1 >= pool.length) {
      setPhase('results');
    } else {
      setIdx((i) => i + 1);
      setInput('');
      setResult(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [idx, pool.length]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      if (result) handleNext();
      else handleSubmit();
    }
  }, [result, handleSubmit, handleNext]);

  // Auto-focus input
  useEffect(() => {
    if (phase === 'playing') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [phase, idx]);

  if (phase === 'setup') {
    return (
      <div className="type-stage">
        <div className="flash-setup">
          <div className="sec-t">Type Practice</div>
          <div className="timed-desc">type the answer in the target language</div>
          <div className="setup-pills">
            <div className="sp-row">
              <span className="sp-label">From</span>
              <LangDropdown value={promptLang} langs={settings.studyLangs} onChange={setPromptLang} />
            </div>
            <div className="sp-row">
              <span className="sp-label">To</span>
              <LangDropdown value={answerLang} langs={settings.studyLangs} onChange={setAnswerLang} />
            </div>
            <div className="sp-row">
              <TogglePills value={count} options={[5, 10, 20, 50].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
            </div>
            <div className="sp-row">
              <TogglePills value={source} options={[
                { value: 'all', label: 'All' },
                { value: 'learning', label: 'Learning' },
                { value: 'known', label: 'Known' },
              ]} onChange={setSource} />
            </div>
          </div>
          <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={handleStart}>Start</button>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const pct = Math.round((score / pool.length) * 100);
    const missed = pool.filter((_, i) => !results[i]);
    return (
      <div className="qr">
        <div className="qr-score">{pct}%</div>
        <div className="qr-label">
          {pct >= 80 ? 'Great work!' : pct >= 50 ? 'Keep going!' : "Don't give up!"}
        </div>
        <div className="qr-stats">
          <div><div className="n" style={{ color: 'var(--green)' }}>{score}</div><div className="l">correct</div></div>
          <div><div className="n" style={{ color: 'var(--red)' }}>{pool.length - score}</div><div className="l">missed</div></div>
        </div>
        {missed.length > 0 && (
          <div style={{ marginTop: 16, textAlign: 'left' }}>
            <div className="missed-title">words to practice</div>
            {missed.map((v) => (
              <div key={v.id} className="missed-item" onClick={() => speak(v[config.answerLang], config.answerLang)}>
                <span>{v[config.promptLang]}</span>
                <span className="missed-right"><CJKText text={v[config.answerLang]} /></span>
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => setPhase('setup')}>New Session</button>
          <button className="btn" onClick={() => navigate('/')}>Dashboard</button>
        </div>
      </div>
    );
  }

  // Playing phase
  return (
    <div className="type-stage">
      <div className="q-dots">
        {Array.from({ length: pool.length }, (_, i) => {
          let cls = 'q-dot';
          if (i < results.length) cls += results[i] ? ' ok' : ' no';
          else if (i === idx) cls += ' now';
          return <div key={i} className={cls} />;
        })}
      </div>

      <div className="type-card">
        <div className="type-counter" style={{ opacity: 0.2 }}>{idx + 1} / {pool.length}</div>
        <div className="type-card-top">
          <div className="type-prompt" onClick={() => speak(word[config.promptLang], config.promptLang)}>
            <CJKText text={word[config.promptLang]} />
          </div>
          <div className="type-hint">{LANG_NAMES[config.answerLang]}</div>
        </div>

        <div className="type-card-bottom">
          <input
            ref={inputRef}
            className={`type-input${result === 'correct' ? ' correct' : result === 'wrong' ? ' wrong' : ''}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Type in ${LANG_NAMES[config.answerLang]}...`}
            disabled={!!result}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
          />

          {result && (
            <div className="type-feedback">
              {result === 'correct' ? (
                <div className="type-correct-msg">Correct!</div>
              ) : (
                <div className="type-wrong-msg">
                  <div>Answer: <strong><CJKText text={word[config.answerLang]} /></strong></div>
                  {primaryPhonetic(word, config.answerLang) && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--green)', opacity: 0.6 }}>
                      {primaryPhonetic(word, config.answerLang)}
                    </div>
                  )}
                </div>
              )}
              <button className="btn btn-primary btn-sm" onClick={handleNext} style={{ marginTop: 12 }}>
                {idx + 1 >= pool.length ? 'See Results' : 'Next'}
              </button>
            </div>
          )}

          {!result && (
            <button className="btn btn-primary" onClick={handleSubmit} disabled={!input.trim()} style={{ marginTop: 12, width: '100%' }}>
              Check
            </button>
          )}

          {isReady && !hintText && !hintLoading && !result && (
            <button className="btn" style={{ marginTop: 6, fontSize: '0.75rem', padding: '4px 10px', width: '100%' }} onClick={generateHint}>
              Get AI Hint
            </button>
          )}
          {hintLoading && (
            <div className="cloze-generating" style={{ marginTop: 6 }}>
              <div className="cloze-spinner" />
              <div className="cloze-generating-text">Generating hint...</div>
            </div>
          )}
          {hintText && (
            <div className="cloze-ai-tag" style={{ marginTop: 6, cursor: 'default', textAlign: 'left', lineHeight: 1.4 }}>
              {hintText}
            </div>
          )}
          {hintError && (
            <div className="cloze-ai-error" style={{ marginTop: 4 }}>
              {hintError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
