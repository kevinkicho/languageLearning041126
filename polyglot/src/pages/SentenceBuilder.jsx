import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANG_NAMES } from '../utils/constants';
import LangDropdown from '../components/LangDropdown';
import { shuffle } from '../utils/helpers';
import TogglePills from '../components/TogglePills';
import { clozeSentencePrompt } from '../services/tutorPrompts';

const SPACE_LANGS = ['en', 'de', 'es', 'fr', 'it', 'pt', 'ru', 'ko'];

function tokenize(sentence, lang) {
  if (!sentence) return [];
  if (lang === 'ja' || lang === 'zh') {
    const tokens = [];
    let buf = '';
    for (const ch of sentence) {
      buf += ch;
      if (buf.length >= 2) {
        tokens.push(buf);
        buf = '';
      }
    }
    if (buf) tokens.push(buf);
    return tokens;
  }
  return sentence.split(/\s+/).filter(Boolean);
}

function parseGenerated(json) {
  try {
    const arr = JSON.parse(json);
    if (Array.isArray(arr)) {
      const map = {};
      for (const item of arr) {
        if (item.id && item.sentence) {
          map[item.id] = item.sentence;
        }
      }
      if (Object.keys(map).length > 0) return map;
    }
  } catch {
    // fall through
  }
  const match = json.match(/\[[\s\S]*\]/);
  if (match) {
    try {
      const arr = JSON.parse(match[0]);
      const map = {};
      for (const item of arr) {
        if (item.id && item.sentence) map[item.id] = item.sentence;
      }
      if (Object.keys(map).length > 0) return map;
    } catch { /* fall through */ }
  }
  console.warn('[SentenceBuilder] Failed to parse AI response:', json.slice(0, 200));
  return {};
}

export default function SentenceBuilder() {
  const { vocab } = useData();
  const { srsLevel, rate } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { ask, cancel: cancelAI, isReady } = useAI();
  const navigate = useNavigate();

  const [phase, setPhase] = useState('setup');
  const [lang, setLang] = useState(settings.primaryLang);
  const [count, setCount] = useState(10);
  const [pool, setPool] = useState([]);
  const [idx, setIdx] = useState(0);
  const [placed, setPlaced] = useState([]);
  const [available, setAvailable] = useState([]);
  const [result, setResult] = useState(null);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState([]);
  const [generatedEx, setGeneratedEx] = useState({});
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState(null);
  const [singleGenLoading, setSingleGenLoading] = useState(false);
  const [singleGenError, setSingleGenError] = useState(null);
  const abortRef = useRef(null);
  const singleAbortRef = useRef(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('pg2_sent');
      if (raw) {
        const s = JSON.parse(raw);
        if (s.lang) setLang(s.lang);
        if (s.count) setCount(s.count);
      }
    } catch {}
  }, []);

  const exKey = lang + '_ex';

  const wordsWithEx = useMemo(() =>
    vocab.filter((v) => v[lang] && v[exKey] && v[exKey].length > 3 && v.en),
    [vocab, lang, exKey],
  );

  const wordsWithoutEx = useMemo(() =>
    vocab.filter((v) => v[lang] && (!v[exKey] || v[exKey].length <= 3) && v.en),
    [vocab, lang, exKey],
  );

  const handleStart = useCallback(async () => {
    cancelAI();
    if (singleAbortRef.current) {
      singleAbortRef.current.abort();
      singleAbortRef.current = null;
    }
    cancelledRef.current = false;
    setResult(null);
    setScore(0);
    setResults([]);
    setGenError(null);
    setSingleGenLoading(false);
    setSingleGenError(null);

    const needAI = isReady && wordsWithoutEx.length > 0;
    let filtered = [...wordsWithEx];
    let aiWords = [];

    if (needAI) {
      aiWords = shuffle(wordsWithoutEx).slice(0, Math.max(count, 5));
      filtered = [...filtered, ...aiWords];
    }

    if (filtered.length < 2) return;

    localStorage.setItem('pg2_sent', JSON.stringify({ lang, count }));
    const selected = shuffle(filtered).slice(0, count);
    setPool(selected);
    setIdx(0);
    setPhase('playing');
    setGeneratedEx({});

    const firstEx = selected[0][exKey];
    const tokens = tokenize(firstEx, lang);
    setPlaced([]);
    setAvailable(shuffle(tokens.map((t, i) => ({ text: t, origIdx: i, id: i }))));

    if (needAI && aiWords.length > 0) {
      setGenerating(true);
      setGenError(null);
      const prompt = clozeSentencePrompt(
        aiWords.map((w) => ({
          word: w[lang],
          en: w.en,
          phonetic: null,
        })),
        lang,
      );

      try {
        const reply = await ask(prompt);
        if (cancelledRef.current) return;
        if (reply) {
          const parsed = parseGenerated(reply);
          setGeneratedEx(parsed);
        }
      } catch (err) {
        if (!cancelledRef.current) {
          setGenError(err.message || 'Failed to generate sentences');
        }
      } finally {
        if (!cancelledRef.current) {
          setGenerating(false);
        }
      }
    } else {
      setGenerating(false);
    }
  }, [wordsWithEx, wordsWithoutEx, count, isReady, ask, cancelAI, lang, exKey]);

  const word = pool[idx];

  const getEx = useCallback((w) => {
    if (!w) return '';
    return (w[exKey] && w[exKey].trim()) || generatedEx[w[lang]] || '';
  }, [exKey, generatedEx]);

  const placeWord = useCallback((item) => {
    if (result) return;
    setPlaced((p) => [...p, item]);
    setAvailable((a) => a.filter((w) => w.id !== item.id));
  }, [result]);

  const removePlaced = useCallback((item) => {
    if (result) return;
    setPlaced((p) => p.filter((w) => w.id !== item.id));
    setAvailable((a) => [...a, item]);
  }, [result]);

  const checkAnswer = useCallback(() => {
    if (!word) return;
    const ex = getEx(word);
    if (!ex) {
      setResult('wrong');
      setResults((r) => [...r, false]);
      rate(word.id, 'again');
      return;
    }
    const builtSentence = placed.map((w) => w.text).join(SPACE_LANGS.includes(lang) ? ' ' : '');
    const correct = builtSentence === ex;
    setResult(correct ? 'correct' : 'wrong');
    setResults((r) => [...r, correct]);
    if (correct) {
      setScore((s) => s + 1);
      rate(word.id, 'good');
    } else {
      rate(word.id, 'again');
    }
  }, [word, placed, lang, getEx, rate]);

  const handleNext = useCallback(() => {
    if (idx + 1 >= pool.length) {
      setPhase('results');
      return;
    }
    const nextIdx = idx + 1;
    const nextWord = pool[nextIdx];
    const ex = getEx(nextWord);
    const tokens = tokenize(ex, lang);
    setIdx(nextIdx);
    setPlaced([]);
    setAvailable(shuffle(tokens.map((t, i) => ({ text: t, origIdx: i, id: i }))));
    setResult(null);
  }, [idx, pool, lang, getEx]);

  const goSetup = useCallback(() => {
    cancelAI();
    if (singleAbortRef.current) {
      singleAbortRef.current.abort();
      singleAbortRef.current = null;
    }
    cancelledRef.current = true;
    setPhase('setup');
    setGenerating(false);
    setGenError(null);
    setSingleGenLoading(false);
    setSingleGenError(null);
  }, [cancelAI]);

  const generateAISentence = useCallback(async () => {
    if (!word || !isReady) return;
    if (singleAbortRef.current) {
      singleAbortRef.current.abort();
      singleAbortRef.current = null;
    }
    setSingleGenError(null);
    setSingleGenLoading(true);

    const controller = new AbortController();
    singleAbortRef.current = controller;

    const w = word[lang];
    const en = word.en;
    const langName = LANG_NAMES[lang] || lang;
    const prompt = [
      { role: 'system', content: `You are a ${langName} language tutor. Create a single natural example sentence using the given word. The sentence MUST contain the word EXACTLY as provided. Respond with ONLY the sentence text — no translation, no explanation, no quotes, no markdown.` },
      { role: 'user', content: `Create one example sentence in ${langName} using the word "${w}" (${en}). The sentence must contain "${w}" exactly.` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      let sentence = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      const newlineIdx = sentence.indexOf('\n');
      if (newlineIdx > 0) sentence = sentence.slice(0, newlineIdx);
      if (sentence) {
        setGeneratedEx((prev) => ({ ...prev, [w]: sentence }));
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setSingleGenError(err.message || 'Failed to generate sentence');
    } finally {
      setSingleGenLoading(false);
      if (singleAbortRef.current === controller) {
        singleAbortRef.current = null;
      }
    }
  }, [word, lang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (singleAbortRef.current) {
        singleAbortRef.current.abort();
        singleAbortRef.current = null;
      }
    };
  }, []);

  if (phase === 'setup') {
    const hasEnough = wordsWithEx.length >= 2 || (wordsWithEx.length + wordsWithoutEx.length >= 2 && isReady);
    return (
      <div className="sb-stage">
        <div className="flash-setup">
          <div className="sec-t">Sentence Builder</div>
          <div className="timed-desc">Rebuild scrambled sentences</div>
          <div className="setup-pills">
            <div className="sp-row">
              <LangDropdown value={lang} langs={settings.studyLangs.filter((l) => l !== 'en')} onChange={setLang} />
            </div>
            <div className="sp-row">
              <TogglePills value={count} options={[5, 10, 20].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
            </div>
          </div>
          {isReady && wordsWithoutEx.length > 0 && (
            <div className="cloze-ai-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a10 10 0 0110 10 10 10 0 01-10 10A10 10 0 012 12 10 10 0 0112 2z" />
                <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
              </svg>
              <span>AI will generate sentences for {wordsWithoutEx.length} word{wordsWithoutEx.length > 1 ? 's' : ''} missing examples</span>
            </div>
          )}
          {!isReady && wordsWithEx.length < 2 && (
            <div className="cloze-note">
              Need at least 2 words with example sentences.
              Configure AI in Settings to generate sentences automatically.
            </div>
          )}
          {isReady && !hasEnough && (
            <div className="cloze-note">Need at least 2 words to start</div>
          )}
          <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={handleStart} disabled={!hasEnough}>
            Start
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const pct = Math.round((score / pool.length) * 100);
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
        <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={goSetup}>New Session</button>
          <button className="btn" onClick={() => navigate('/')}>Dashboard</button>
        </div>
      </div>
    );
  }

  const ex = getEx(word);
  const isAIGenerated = word && !word[exKey] && generatedEx[word[lang]];
  const noSentence = word && !ex && !generating && !singleGenLoading;

  useEffect(() => {
    if (word && ex && !result) {
      const tokens = tokenize(ex, lang);
      setPlaced([]);
      setAvailable(shuffle(tokens.map((t, i) => ({ text: t, origIdx: i, id: i }))));
    }
  }, [word, ex, lang]);

  return (
    <div className="sb-stage">
      <div className="q-dots">
        {Array.from({ length: pool.length }, (_, i) => {
          let cls = 'q-dot';
          if (i < results.length) cls += results[i] ? ' ok' : ' no';
          else if (i === idx) cls += ' now';
          return <div key={i} className={cls} />;
        })}
      </div>

      <div className="sb-card">
        <div className="type-counter" style={{ opacity: 0.2 }}>
          {idx + 1} / {pool.length}
          {generating && ' · generating...'}
        </div>

        <div className="sb-card-top">
          {generating && !ex ? (
            <div className="cloze-generating">
              <div className="cloze-spinner" />
              <div className="cloze-generating-text">Generating sentence...</div>
            </div>
          ) : noSentence ? (
            <>
              <div className="sb-meaning">{word?.en}</div>
              <div className="cloze-no-sentence">
                <div>No example sentence available</div>
                <div className="cloze-no-sentence-sub">Skip this card</div>
              </div>
              {isReady && !singleGenLoading && (
                <button
                  className="btn"
                  style={{ marginTop: 8 }}
                  onClick={generateAISentence}
                  disabled={singleGenLoading}
                >
                  Get AI Sentence
                </button>
              )}
              {singleGenLoading && (
                <div className="cloze-generating" style={{ marginTop: 8 }}>
                  <div className="cloze-spinner" />
                  <div className="cloze-generating-text">Generating sentence...</div>
                </div>
              )}
              {singleGenError && (
                <div className="cloze-ai-error" style={{ marginTop: 4 }}>
                  {singleGenError}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="sb-meaning">{word?.en}</div>
              {word.en_ex && <div className="sb-en-ex">{word.en_ex}</div>}
              {isAIGenerated && <div className="cloze-ai-tag">AI-generated</div>}

              <div className="sb-listen" onClick={() => speak(ex, lang)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 010 7.08" />
                </svg>
                Listen
              </div>
            </>
          )}
        </div>

        {genError && (
          <div className="cloze-ai-error">
            AI generation failed: {genError}
          </div>
        )}

        <div className="sb-card-bottom">
          {ex ? (
            <>
              <div className="sb-placed">
                {placed.length === 0 && <span className="sb-placeholder">Tap words below to build the sentence</span>}
                {placed.map((item) => (
                  <button key={item.id} className="sb-token placed" onClick={() => removePlaced(item)}>
                    {item.text}
                  </button>
                ))}
              </div>

              <div className="sb-available">
                {available.map((item) => (
                  <button key={item.id} className="sb-token" onClick={() => placeWord(item)}>
                    {item.text}
                  </button>
                ))}
              </div>

              {result && (
                <div className="type-feedback">
                  {result === 'correct' ? (
                    <div className="type-correct-msg">Correct!</div>
                  ) : (
                    <div className="type-wrong-msg">
                      <div>Correct order:</div>
                      <div className="sb-correct-sentence">{ex}</div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                {!result ? (
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={checkAnswer}
                    disabled={available.length > 0}
                  >
                    Check
                  </button>
                ) : (
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleNext}>
                    {idx + 1 >= pool.length ? 'See Results' : 'Next'}
                  </button>
                )}
              </div>
            </>
          ) : noSentence ? (
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleNext}>
                {idx + 1 >= pool.length ? 'See Results' : 'Skip'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}