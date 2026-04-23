import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import LangDropdown from '../components/LangDropdown';
import { shuffle, primaryPhonetic, getPhonetics } from '../utils/helpers';
import TogglePills from '../components/TogglePills';
import { clozeSentencePrompt } from '../services/tutorPrompts';

function parseGenerated(json) {
  let parsed = {};
  try {
    const arr = JSON.parse(json);
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item.id && item.sentence) {
          parsed[item.id] = item.sentence;
        }
      }
    }
    if (Object.keys(parsed).length > 0) return parsed;
  } catch {
    // AI may wrap JSON in markdown — try to extract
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

  console.warn('[Cloze] Failed to parse AI sentence response:', json.slice(0, 200));
  return {};
}

export default function Cloze() {
  const { vocab } = useData();
  const { rate } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { ask, cancel: cancelAI, isReady } = useAI();

  const [lang, setLang] = useState(settings.primaryLang);
  const [count, setCount] = useState(10);
  const [started, setStarted] = useState(false);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState([]);
  const [generatedEx, setGeneratedEx] = useState({});
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState(null);
  const cancelledRef = useRef(false);

  const exKey = useMemo(() => lang + '_ex', [lang]);

  const wordsWithEx = useMemo(() =>
    vocab.filter((v) => v[lang] && v[exKey] && v.en),
    [vocab, lang, exKey],
  );

  const wordsWithoutEx = useMemo(() =>
    vocab.filter((v) => v[lang] && !v[exKey] && v.en),
    [vocab, lang, exKey],
  );

  const start = useCallback(async () => {
    cancelAI();
    cancelledRef.current = false;
    setInput('');
    setRevealed(false);
    setResults([]);
    setGenError(null);

    const needAI = isReady && wordsWithoutEx.length > 0;
    let pool = [...wordsWithEx];
    let aiWords = [];

    if (needAI) {
      aiWords = shuffle(wordsWithoutEx).slice(0, Math.max(count, 5));
      pool = [...pool, ...aiWords];
    }

    const q = shuffle(pool).slice(0, count);
    setQueue(q);
    setIdx(0);
    setStarted(true);

    if (needAI && aiWords.length > 0) {
      setGenerating(true);
      setGeneratedEx({});
      const prompt = clozeSentencePrompt(
        aiWords.map((w) => ({
          word: w[lang],
          en: w.en,
          phonetic: primaryPhonetic(w, lang),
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
      setGeneratedEx({});
    }
  }, [wordsWithEx, wordsWithoutEx, count, isReady, ask, cancelAI, lang]);

  const word = queue[idx];

  const sentence = useMemo(() => {
    if (!word) return { before: '', after: '', answer: '', full: '' };
    const ex = (word[exKey] && word[exKey].trim()) || generatedEx[word[lang]] || '';
    if (!ex) return { before: '', after: '', answer: word[lang], full: '' };
    const target = word[lang];
    const pos = ex.indexOf(target);
    if (pos >= 0) {
      return {
        before: ex.slice(0, pos),
        after: ex.slice(pos + target.length),
        answer: target,
        full: ex,
      };
    }
    // AI sentence doesn't contain the exact word — still show the sentence
    // as context with the word prepended rather than using a colon separator
    return { before: target + ' — ', after: '', answer: target, full: ex };
  }, [word, exKey, lang, generatedEx]);

  const check = useCallback(() => {
    if (!word) return;
    const answer = word[lang];
    const phonetic = primaryPhonetic(word, lang);
    const correct = input.trim().toLowerCase() === answer.toLowerCase()
      || (phonetic && input.trim().toLowerCase() === phonetic.toLowerCase());
    setRevealed(true);
    setResults((r) => [...r, { word, correct }]);
    rate(word.id, correct ? 'good' : 'again');
  }, [word, lang, input, rate]);

  const next = useCallback(() => {
    setInput('');
    setRevealed(false);
    setIdx((i) => i + 1);
  }, []);

  useEffect(() => {
    if (!started) return;
    const onKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (revealed) next();
        else if (input.trim()) check();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, revealed, input, check, next]);

  const goBack = useCallback(() => {
    cancelAI();
    cancelledRef.current = true;
    setStarted(false);
    setGenerating(false);
    setGenError(null);
  }, [cancelAI]);

  if (!started) {
    const hasEnough = wordsWithEx.length >= 3 || (wordsWithEx.length + wordsWithoutEx.length >= 3 && isReady);
    return (
      <div className="cloze-stage">
        <div className="flash-setup">
          <div className="sec-t">Fill in the Blank</div>
          <div className="timed-desc">Complete sentences with the missing word</div>
          <div className="setup-pills">
            <div className="sp-row">
              <LangDropdown value={lang} langs={settings.studyLangs.filter((l) => l !== 'en')} onChange={setLang} />
            </div>
            <div className="sp-row">
              <TogglePills value={count} options={[5, 10, 15, 20].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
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
          {!isReady && wordsWithEx.length < 3 && (
            <div className="cloze-note">
              Need at least 3 words with example sentences.
              Configure AI in Settings to generate sentences automatically.
            </div>
          )}
          {isReady && !hasEnough && (
            <div className="cloze-note">Need at least 3 words to start</div>
          )}
          <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={start} disabled={!hasEnough}>
            Start
          </button>
        </div>
      </div>
    );
  }

  if (idx >= queue.length) {
    const correct = results.filter((r) => r.correct).length;
    const pct = results.length ? Math.round((correct / results.length) * 100) : 0;
    return (
      <div className="cloze-stage">
        <div className="flash-complete">
          <div className="learn-complete-title">Complete!</div>
          <div className="timed-results">
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--green)' }}>{correct}</span>
              <span className="timed-stat-label">Correct</span>
            </div>
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--red)' }}>{results.length - correct}</span>
              <span className="timed-stat-label">Wrong</span>
            </div>
            <div className="timed-stat">
              <span className="timed-stat-num" style={{ color: 'var(--accent)' }}>{pct}%</span>
              <span className="timed-stat-label">Accuracy</span>
            </div>
          </div>
          <div className="learn-complete-actions">
            <button className="learn-action-btn learn-action-primary" onClick={start}>Again</button>
            <button className="learn-action-btn" onClick={goBack}>Setup</button>
          </div>
        </div>
      </div>
    );
  }

  const isAIGenerated = word && !word[exKey] && generatedEx[word[lang]];
  const hasNoSentence = word && !word[exKey] && !generatedEx[word[lang]] && !generating;
  const phonetics = word ? getPhonetics(word, lang) : [];
  // When the sentence exists but the target word isn't found inside it,
  // show the sentence as context below the input instead of as a broken cloze.
  const wordNotInSentence = sentence.full && !word[exKey] && generatedEx[word[lang]]
    && !generatedEx[word[lang]].includes(word[lang]);

  return (
    <div className="cloze-stage">
      <div className="cloze-counter" style={{ opacity: 0.2 }}>
        {idx + 1} / {queue.length}
        {generating && ' · generating sentences...'}
      </div>

      <div className="cloze-card">
        <div className="cloze-card-top">
          <div className="cloze-meaning">{word?.en}</div>
          {isAIGenerated && (
            <div className="cloze-ai-tag">AI-generated</div>
          )}
        </div>

        <div className="cloze-card-bottom">
          {generating && !word[exKey] && !generatedEx[word[lang]] ? (
            <div className="cloze-generating">
              <div className="cloze-spinner" />
              <div className="cloze-generating-text">Generating sentence...</div>
            </div>
          ) : hasNoSentence ? (
            <div className="cloze-no-sentence">
              <div>No example sentence available</div>
              <div className="cloze-no-sentence-sub">Type the translation for the word above</div>
            </div>
          ) : wordNotInSentence ? (
            <>
              <div className="cloze-sentence">
                <span>Type the word for:</span>
              </div>
              <input
                className="cloze-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={word[lang]}
                autoFocus
              />
              <div className="cloze-context-sentence">{sentence.full}</div>
            </>
          ) : (
            <div className="cloze-sentence">
              <span>{sentence.before}</span>
              {!revealed ? (
                <input
                  className="cloze-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="___"
                  autoFocus
                />
              ) : (
                <span className={`cloze-answer ${input.trim().toLowerCase() === sentence.answer.toLowerCase() || (phonetics.length > 0 && input.trim().toLowerCase() === phonetics[0].toLowerCase()) ? 'correct' : 'wrong'}`}>
                  {sentence.answer}
                </span>
              )}
              <span>{sentence.after}</span>
            </div>
          )}

          {revealed && input.trim().toLowerCase() !== sentence.answer.toLowerCase() && (
            <div className="cloze-correct-answer">
              Your answer: <span className="cloze-yours">{input}</span>
            </div>
          )}

          {word && (word[exKey] || generatedEx[word[lang]]) && (
            <button
              className="cloze-speaker"
              onClick={() => speak(word[exKey] || generatedEx[word[lang]], lang)}
              title="Listen"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 010 7.08" />
              </svg>
            </button>
          )}

          {genError && (
            <div className="cloze-ai-error">
              AI generation failed: {genError}
            </div>
          )}

          <div className="cloze-actions">
            {!revealed ? (
              <button className="btn btn-primary" onClick={check} disabled={!input.trim()}>
                Check
              </button>
            ) : (
              <button className="btn btn-primary" onClick={next}>
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}