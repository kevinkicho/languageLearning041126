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
import PaloDropdown from '../components/PaloDropdown';
import { shuffle, getPhonetics, primaryPhonetic } from '../utils/helpers';
import CJKText from '../components/CJKText';
import { readingQuizPrompt, quizQuestionPrompt } from '../services/tutorPrompts';


// Off-screen canvas for measuring text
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

function loadQuizConfig(primaryLang) {
  try {
    const raw = localStorage.getItem('pg2_quiz');
    if (raw) {
      const saved = JSON.parse(raw);
      return { from: saved.from || primaryLang, to: saved.to || 'en', count: saved.count || 10, source: saved.source || 'all', polyglot: !!saved.polyglot, mode: saved.mode || 'vocab' };
    }
  } catch {}
  return { from: primaryLang, to: 'en', count: 10, source: 'all', polyglot: false, mode: 'vocab' };
}

function saveQuizConfig(cfg) {
  localStorage.setItem('pg2_quiz', JSON.stringify(cfg));
}

function parseReadingJSON(json) {
  try {
    const obj = JSON.parse(json);
    if (obj.passage && Array.isArray(obj.questions)) {
      const questions = obj.questions.filter((q) =>
        q.question && Array.isArray(q.choices) && q.choices.length === 4 && typeof q.answer === 'number'
      ).map((q) => ({
        question: q.question,
        questionEn: q.questionEn || '',
        choices: q.choices.map((c, i) => ({
          text: typeof c === 'string' ? c : c.text,
          textEn: typeof c === 'object' && c.textEn ? c.textEn : '',
          ok: i === q.answer,
        })),
      }));
      return { passage: obj.passage, passageEn: obj.passageEn || '', questions };
    }
  } catch {}

  const match = json.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const obj = JSON.parse(match[0]);
      if (obj.passage && Array.isArray(obj.questions)) {
        const questions = obj.questions.filter((q) =>
          q.question && Array.isArray(q.choices) && q.choices.length === 4 && typeof q.answer === 'number'
        ).map((q) => ({
          question: q.question,
          questionEn: q.questionEn || '',
          choices: q.choices.map((c, i) => ({
            text: typeof c === 'string' ? c : c.text,
            textEn: typeof c === 'object' && c.textEn ? c.textEn : '',
            ok: i === q.answer,
          })),
        }));
        return { passage: obj.passage, passageEn: obj.passageEn || '', questions };
      }
    } catch { /* fall through */ }
  }

  console.warn('[Quiz] Failed to parse reading comprehension response:', json.slice(0, 200));
  return null;
}

function parseQuizGenerated(json) {
  let parsed = {};
  try {
    const arr = JSON.parse(json);
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item.id && Array.isArray(item.choices) && item.choices.length === 4) {
          const correctCount = item.choices.filter((c) => c.ok).length;
          if (correctCount === 1) {
            parsed[item.id] = item.choices.map((c) => ({
              text: typeof c.text === 'string' ? c.text : String(c.text),
              ph: c.ph || '',
              ok: !!c.ok,
            }));
          }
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
        if (item.id && Array.isArray(item.choices) && item.choices.length === 4) {
          const correctCount = item.choices.filter((c) => c.ok).length;
          if (correctCount === 1) {
            map[item.id] = item.choices.map((c) => ({
              text: typeof c.text === 'string' ? c.text : String(c.text),
              ph: c.ph || '',
              ok: !!c.ok,
            }));
          }
        }
      }
      if (Object.keys(map).length > 0) return map;
    } catch { /* fall through */ }
  }

  console.warn('[Quiz] Failed to parse AI quiz question response:', json.slice(0, 200));
  return {};
}

// ─── Quiz Setup ───

function QuizSetup({ onStart, onStartReading }) {
  const { settings } = useSettings();
  const { vocab } = useData();
  const { srsLevel } = useSRS();
  const { isReady } = useAI();
  const saved = loadQuizConfig(settings.primaryLang);
  const [from, setFrom] = useState(saved.from);
  const [to, setTo] = useState(saved.to);
  const [count, setCount] = useState(saved.count);
  const [source, setSource] = useState(saved.source);
  const [polyglot, setPolyglot] = useState(saved.polyglot);
  const [mode, setMode] = useState(saved.mode);

  const available = useMemo(() => {
    if (mode === 'reading') {
      const filtered = vocab.filter((v) => v[from] && v.en);
      return filtered.length;
    }
    if (polyglot) {
      const otherLangs = settings.studyLangs.filter((l) => l !== to);
      let filtered = vocab.filter((v) => v[to] && otherLangs.some((l) => v[l]));
      if (source === 'learning') filtered = filtered.filter((v) => { const l = srsLevel(v.id); return l >= 1 && l < 3; });
      if (source === 'known') filtered = filtered.filter((v) => srsLevel(v.id) >= 3);
      return filtered.length;
    }
    let filtered = vocab.filter((v) => v[from] && v[to]);
    if (source === 'learning') filtered = filtered.filter((v) => { const l = srsLevel(v.id); return l >= 1 && l < 3; });
    if (source === 'known') filtered = filtered.filter((v) => srsLevel(v.id) >= 3);
    return filtered.length;
  }, [vocab, from, to, source, srsLevel, polyglot, settings.studyLangs, mode]);

  const canStart = mode === 'reading' ? isReady && available >= 4 : available >= 4;

  return (
    <div className="quiz-setup">
      <div className="quiz-setup-hero">
        <svg className="quiz-setup-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        <div className="quiz-setup-title">Quiz</div>
        <div className="quiz-setup-subtitle">pick a language, choose your challenge</div>
      </div>

      <div className="quiz-setup-card">
        <div className="quiz-setup-inline">
          <div className="quiz-setup-section-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h10M4 18h8" /></svg>
            Mode
          </div>
          <div className="tp-group">
            <button className={`tp${mode === 'vocab' ? ' active' : ''}`} onClick={() => setMode('vocab')}>
              Vocabulary
            </button>
            <button className={`tp${mode === 'reading' ? ' active' : ''}`} onClick={() => setMode('reading')}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 4 }}>
                <path d="M12 2a10 10 0 0110 10 10 10 0 01-10 10A10 10 0 012 12 10 10 0 0112 2z" />
                <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
              </svg>
              Reading
            </button>
          </div>
        </div>
      </div>

      {mode === 'reading' ? (
        <div className="quiz-setup-card">
          <div className="quiz-setup-inline">
            <div className="quiz-setup-section-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
              Language
            </div>
            <LangDropdown value={from} langs={settings.studyLangs.filter((l) => l !== 'en')} onChange={setFrom} />
          </div>

          <div className="quiz-setup-divider" />

          <div className="quiz-setup-inline">
            <div className="quiz-setup-section-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h10M4 17h13" /></svg>
              Questions
            </div>
            <PaloDropdown value={count} options={[3, 5, 8].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
          </div>

          {!isReady && (
            <div className="cloze-note" style={{ marginTop: 8 }}>
              Reading mode requires AI. Configure AI in Settings to enable it.
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="quiz-setup-card">
            <div className="quiz-setup-inline">
              <div className="quiz-setup-section-label">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" /><path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10A15.3 15.3 0 0112 2z" /></svg>
                Polyglot mode
              </div>
              <button
                className={`quiz-setup-toggle${polyglot ? ' active' : ''}`}
                onClick={() => setPolyglot((p) => !p)}
              >
                <div className="quiz-setup-toggle-knob" />
              </button>
            </div>

            {!polyglot && (
              <>
                <div className="quiz-setup-divider" />
                <div className="quiz-setup-inline">
                  <div className="quiz-setup-section-label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                    See word in
                  </div>
                  <LangDropdown value={from} langs={settings.studyLangs} onChange={setFrom} />
                </div>
              </>
            )}

            <div className="quiz-setup-divider" />

            <div className="quiz-setup-inline">
              <div className="quiz-setup-section-label">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                Pick answer in
              </div>
              <LangDropdown value={to} langs={settings.studyLangs} onChange={setTo} />
            </div>
          </div>

          <div className="quiz-setup-card">
            <div className="quiz-setup-inline">
              <div className="quiz-setup-section-label">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h10M4 17h13" /></svg>
                Questions
              </div>
              <PaloDropdown value={count} options={[5, 10, 20, 50].map((n) => ({ value: n, label: String(n) }))} onChange={setCount} />
            </div>

            <div className="quiz-setup-divider" />

            <div className="quiz-setup-inline">
              <div className="quiz-setup-section-label">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                Word pool
              </div>
              <PaloDropdown value={source} options={[
                { value: 'all', label: 'All' },
                { value: 'learning', label: 'Learning' },
                { value: 'known', label: 'Known' },
              ]} onChange={setSource} />
            </div>
          </div>
        </>
      )}

      <div className="quiz-setup-footer">
        <div className="quiz-setup-available">
          {canStart
            ? (mode === 'reading' ? `AI-powered reading quiz` : `${available} words available`)
            : (mode === 'reading' ? 'Requires AI configured in Settings' : 'need at least 4 words')}
        </div>
        <button
          className="quiz-setup-start"
          disabled={!canStart}
          onClick={() => {
            const cfg = { from, to, count, source, polyglot, mode };
            saveQuizConfig(cfg);
            if (mode === 'reading') onStartReading(cfg);
            else onStart(cfg);
          }}
        >
          Start Quiz
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ─── Vocab Quiz Question ───

function useFitOptions(options) {
  const gridRef = useRef(null);
  const [optFontSize, setOptFontSize] = useState(0);

  useEffect(() => {
    if (!options.length) return;

    function fit() {
      const grid = gridRef.current;
      if (!grid) return;
      const cell = grid.querySelector('.q-opt');
      if (!cell) return;
      const style = getComputedStyle(cell);
      const availW = cell.clientWidth
        - parseFloat(style.paddingLeft)
        - parseFloat(style.paddingRight);
      if (availW < 30) return;

      const texts = options.map((o) => o.text).filter(Boolean);
      if (!texts.length) return;

      const refSize = 100;
      _ctx.font = `700 ${refSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
      let maxWidth = 0;
      for (const t of texts) {
        const w = _ctx.measureText(t).width;
        if (w > maxWidth) maxWidth = w;
      }
      if (maxWidth <= 0) return;

      let size = Math.floor((availW / maxWidth) * refSize * 0.85);
      size = Math.max(11, Math.min(size, 36));
      setOptFontSize(size);
    }

    let raf1, raf2, raf3;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        raf3 = requestAnimationFrame(fit);
      });
    });

    const onResize = () => requestAnimationFrame(fit);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      cancelAnimationFrame(raf3);
      window.removeEventListener('resize', onResize);
    };
  }, [options]);

  return { gridRef, optFontSize };
}

function QuizQuestion({ question, options, from, onAnswer, questionNum, total, results, onPrev, onNext, autoplay, onToggleAutoplay, hintText, hintLoading, hintError, isReady, onGenerateHint, aiQuestion, aiQuestionLoading, aiQuestionError, onGenerateAIQuestion, isAIGenerated, generatingQuiz, genQuizError }) {
  const { speak } = useTTS();
  const [answered, setAnswered] = useState(false);
  const phonetics = getPhonetics(question, from);
  const { cardRef, fontSize } = useFitWidth(question[from]);
  const { gridRef, optFontSize } = useFitOptions(options);

  useEffect(() => {
    if (autoplay && question[from]) speak(question[from], from);
  }, [autoplay, question, from, speak]);

  const handleClick = useCallback((opt) => {
    if (answered) return;
    setAnswered(true);
    onAnswer(opt.ok);
  }, [answered, onAnswer]);

  useEffect(() => {
    if (answered) return;
    const onKey = (e) => {
      const map = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
      const i = map[e.key.toLowerCase()];
      if (i !== undefined && options[i]) {
        setAnswered(true);
        onAnswer(options[i].ok);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, options, onAnswer]);

  return (
    <div className="quiz-stage">
      <div className="quiz-top">
        <div className="q-dots">
          {Array.from({ length: total }, (_, i) => {
            let cls = 'q-dot';
            if (i < results.length) cls += results[i] ? ' ok' : ' no';
            else if (i === questionNum) cls += ' now';
            return <div key={i} className={cls} />;
          })}
        </div>

        <div className="q-card q-card-immersive">
          <button
            className={`q-float-speaker${autoplay ? ' active' : ''}`}
            onClick={(e) => { e.stopPropagation(); onToggleAutoplay(); }}
            aria-label={autoplay ? 'Mute autoplay' : 'Enable autoplay'}
          >
            {autoplay ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 010 7.08" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>

          <div className="q-card-counter">
            {questionNum + 1} / {total}
            {generatingQuiz && ' \u00b7 generating questions...'}
          </div>
          <div ref={cardRef} className="q-card-top">
            <div
              className="q-word q-word-fit"
              style={{ fontSize, opacity: fontSize ? 1 : 0 }}
              onClick={() => speak(question[from], from)}
            >
              <CJKText text={question[from]} />
            </div>
          </div>
          <div className="q-card-bottom">
            {isAIGenerated && (
              <div className="cloze-ai-tag">AI-generated</div>
            )}
            {phonetics.length > 0 && (
              <div className="q-ph q-ph-blur">
                {phonetics.map((p, i) => (
                  <span key={i} style={i > 0 ? { opacity: 0.3, marginLeft: 8 } : undefined}>{p}</span>
                ))}
              </div>
            )}
            {isReady && !hintText && !hintLoading && (
              <button className="btn" style={{ marginTop: 6, fontSize: '0.75rem', padding: '4px 10px' }} onClick={onGenerateHint}>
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
              <div className="cloze-ai-tag" style={{ marginTop: 6, cursor: 'default' }}>
                {hintText}
              </div>
            )}
            {hintError && (
              <div className="cloze-ai-error" style={{ marginTop: 4 }}>
                {hintError}
              </div>
            )}
            {isReady && !aiQuestion && !aiQuestionLoading && (
              <button className="btn" style={{ marginTop: 4, fontSize: '0.7rem', padding: '3px 8px' }} onClick={onGenerateAIQuestion}>
                AI Question
              </button>
            )}
            {aiQuestionLoading && (
              <div className="cloze-generating" style={{ marginTop: 4 }}>
                <div className="cloze-spinner" />
                <div className="cloze-generating-text">Generating question...</div>
              </div>
            )}
            {aiQuestion && (
              <div className="cloze-ai-tag" style={{ marginTop: 4, cursor: 'default', textAlign: 'left', lineHeight: 1.4, fontSize: '0.78rem' }}>
                {aiQuestion}
              </div>
            )}
            {aiQuestionError && (
              <div className="cloze-ai-error" style={{ marginTop: 4, fontSize: '0.72rem' }}>
                {aiQuestionError}
              </div>
            )}
            {genQuizError && (
              <div className="cloze-ai-error" style={{ marginTop: 4, fontSize: '0.72rem' }}>
                AI question generation failed: {genQuizError}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="quiz-bottom">
        <div ref={gridRef} className="q-grid-3row">
          {options.map((opt, i) => {
            let cls = 'q-opt q-opt-big';
            if (answered) {
              if (opt.ok) cls += ' correct';
              else cls += ' done';
            }
            return (
              <div
                key={i}
                className={cls}
                onClick={() => handleClick(opt)}
              >
                <span className="q-opt-word" style={optFontSize ? { fontSize: optFontSize } : undefined}>{opt.text}</span>
                {opt.ph && <span className="q-opt-ph q-ph-blur">{opt.ph}</span>}
              </div>
            );
          })}
          <button className="q-nav-big" onClick={onPrev} disabled={questionNum === 0}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button className="q-nav-big" onClick={onNext} disabled={questionNum === total - 1}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Reading Comprehension ───

function ReadingQuestion({ item, onAnswer, questionNum, total, results, onSpeakPassage }) {
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState(null);

  const handleClick = useCallback((idx, opt) => {
    if (answered) return;
    setSelected(idx);
    setAnswered(true);
    onAnswer(opt.ok);
  }, [answered, onAnswer]);

  useEffect(() => {
    if (answered) return;
    const onKey = (e) => {
      const map = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
      const i = map[e.key.toLowerCase()];
      if (i !== undefined && item.choices[i]) {
        setSelected(i);
        setAnswered(true);
        onAnswer(item.choices[i].ok);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, item.choices, onAnswer]);

  return (
    <div className="quiz-stage reading-quiz-stage">
      <div className="q-dots">
        {Array.from({ length: total }, (_, i) => {
          let cls = 'q-dot';
          if (i < results.length) cls += results[i] ? ' ok' : ' no';
          else if (i === questionNum) cls += ' now';
          return <div key={i} className={cls} />;
        })}
      </div>

      <div className="reading-passage-card">
        <div className="reading-passage-header">
          <span className="reading-passage-label">Passage</span>
          {onSpeakPassage && (
            <button className="reading-speak-btn" onClick={onSpeakPassage} title="Listen to passage">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 010 7.08" />
              </svg>
            </button>
          )}
        </div>
        <div className="reading-passage-text">
          <CJKText text={item.passage} />
        </div>
        {item.passageEn && (
          <div className="reading-passage-en">{item.passageEn}</div>
        )}
      </div>

      <div className="reading-question-area">
        <div className="reading-question-text">
          <CJKText text={item.question} />
          {item.questionEn && <span className="reading-question-en">{item.questionEn}</span>}
        </div>
        <div className="reading-choices">
          {item.choices.map((c, i) => {
            let cls = 'reading-choice';
            if (answered) {
              if (c.ok) cls += ' correct';
              else if (i === selected) cls += ' wrong';
              else cls += ' done';
            }
            return (
              <button key={i} className={cls} onClick={() => handleClick(i, c)}>
                <span className="reading-choice-letter">{String.fromCharCode(65 + i)}</span>
                <span className="reading-choice-text"><CJKText text={c.text} /></span>
                {answered && c.textEn && <span className="reading-choice-en">{c.textEn}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ReadingGenerating({ lang, progress }) {
  const messages = [
    'Finding the right words...',
    'Crafting a passage...',
    'Writing comprehension questions...',
    'Almost there...',
  ];
  const msgIdx = Math.min(Math.floor(progress * messages.length), messages.length - 1);

  return (
    <div className="quiz-stage">
      <div className="qr" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="cloze-spinner" style={{ width: 40, height: 40 }} />
        <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>Generating Reading Quiz</div>
        <div style={{ fontSize: '0.78rem', color: 'var(--text3)' }}>{messages[msgIdx]}</div>
      </div>
    </div>
  );
}

// ─── Quiz Results ───

function QuizResults({ score, total, missed, from, to, polyglot, onRestart, onDashboard }) {
  const { speak } = useTTS();
  const pct = Math.round((score / total) * 100);

  return (
    <div className="qr">
      <div className="qr-score">{pct}%</div>
      <div className="qr-label">
        {pct >= 80 ? 'Great work!' : pct >= 50 ? 'Keep going!' : "Don't give up!"}
      </div>
      <div className="qr-stats">
        <div>
          <div className="n" style={{ color: 'var(--green)' }}>{score}</div>
          <div className="l">correct</div>
        </div>
        <div>
          <div className="n" style={{ color: 'var(--red)' }}>{total - score}</div>
          <div className="l">missed</div>
        </div>
      </div>

      {missed.length > 0 && (
        <div style={{ marginTop: 16, textAlign: 'left' }}>
          <div className="missed-title">words to practice</div>
          {missed.map((v) => {
            const f = polyglot ? (v._from || from) : from;
            return (
              <div key={v.id} className="missed-item" onClick={() => speak(v[f], f)}>
                <span>
                  <CJKText text={v[f]} />{' '}
                  {primaryPhonetic(v, f) && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--green)', opacity: 0.5 }}>
                      {primaryPhonetic(v, f)}
                    </span>
                  )}
                </span>
                <span className="missed-right" onClick={(e) => { e.stopPropagation(); speak(v[to], to); }}>
                  {v[to]}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center' }}>
        <button className="btn btn-primary" onClick={onRestart}>New Quiz</button>
        <button className="btn" onClick={onDashboard}>Dashboard</button>
      </div>
    </div>
  );
}

function ReadingResults({ score, total, items, passage, onRestart, onDashboard }) {
  const pct = Math.round((score / total) * 100);

  return (
    <div className="qr">
      <div className="qr-score">{pct}%</div>
      <div className="qr-label">
        {pct >= 80 ? 'Great work!' : pct >= 50 ? 'Keep going!' : "Don't give up!"}
      </div>
      <div className="qr-stats">
        <div>
          <div className="n" style={{ color: 'var(--green)' }}>{score}</div>
          <div className="l">correct</div>
        </div>
        <div>
          <div className="n" style={{ color: 'var(--red)' }}>{total - score}</div>
          <div className="l">missed</div>
        </div>
      </div>

      {items.length > 0 && (
        <div style={{ marginTop: 16, textAlign: 'left' }}>
          <div className="missed-title">Questions</div>
          {items.map((item, i) => (
            <div key={i} className="reading-result-item" style={{ opacity: item.ok ? 0.6 : 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 2 }}>
                <span style={{ color: item.ok ? 'var(--green)' : 'var(--red)', marginRight: 6 }}>
                  {item.ok ? '\u2713' : '\u2717'}
                </span>
                <CJKText text={item.question} />
              </div>
              {!item.ok && (
                <div style={{ fontSize: '0.72rem', color: 'var(--green)', marginLeft: 20 }}>
                  Correct: <CJKText text={item.correctAnswer} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center' }}>
        <button className="btn btn-primary" onClick={onRestart}>New Quiz</button>
        <button className="btn" onClick={onDashboard}>Dashboard</button>
      </div>
    </div>
  );
}

// ─── Main Quiz Component ───

export default function Quiz() {
  const { vocab } = useData();
  const { srsLevel, rate } = useSRS();
  const { settings, update } = useSettings();
  const { ask, cancel: cancelAI, isReady } = useAI();
  const navigate = useNavigate();

  const [phase, setPhase] = useState('setup');
  const [config, setConfig] = useState(null);
  const [pool, setPool] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState([]);

  // Reading mode state
  const [readingData, setReadingData] = useState(null);
  const [readIdx, setReadIdx] = useState(0);
  const [readScore, setReadScore] = useState(0);
  const [readResults, setReadResults] = useState([]);
  const [readGenerating, setReadGenerating] = useState(false);
  const [readError, setReadError] = useState(null);
  const readCancelledRef = useRef(false);

  const [hintText, setHintText] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState(null);
  const hintAbortRef = useRef(null);

  const [aiQuestion, setAiQuestion] = useState(null);
  const [aiQuestionLoading, setAiQuestionLoading] = useState(false);
  const [aiQuestionError, setAiQuestionError] = useState(null);
  const aiQuestionAbortRef = useRef(null);

  // AI-generated quiz options (Cloze-style batch generation)
  const [generatedQuiz, setGeneratedQuiz] = useState({});
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [genQuizError, setGenQuizError] = useState(null);
  const quizRequestIdRef = useRef(0);

  const currentFrom = pool[qIdx]?._from || config?.from;

  const currentOptions = useMemo(() => {
    if (phase !== 'playing' || !pool[qIdx]) return [];
    const v = pool[qIdx];
    const fromLang = v._from || config?.from;
    const aiKey = v[fromLang];
    if (generatedQuiz[aiKey]) return generatedQuiz[aiKey];
    const wrongs = shuffle(vocab.filter((w) => w[config.to] && w.id !== v.id)).slice(0, 3);
    return shuffle([
      ...wrongs.map((w) => ({ text: w[config.to], ph: primaryPhonetic(w, config.to), ok: false })),
      { text: v[config.to], ph: primaryPhonetic(v, config.to), ok: true },
    ]);
  }, [phase, pool, qIdx, config, vocab, generatedQuiz]);

  const handleStart = useCallback((cfg) => {
    let filtered;
    if (cfg.polyglot) {
      const otherLangs = settings.studyLangs.filter((l) => l !== cfg.to);
      filtered = vocab.filter((v) => v[cfg.to] && otherLangs.some((l) => v[l]));
    } else {
      filtered = vocab.filter((v) => v[cfg.from] && v[cfg.to]);
    }
    if (cfg.source === 'learning') filtered = filtered.filter((v) => { const l = srsLevel(v.id); return l >= 1 && l < 3; });
    if (cfg.source === 'known') filtered = filtered.filter((v) => srsLevel(v.id) >= 3);
    if (filtered.length < 4) return;

    let poolItems = shuffle(filtered).slice(0, cfg.count);
    if (cfg.polyglot) {
      const otherLangs = settings.studyLangs.filter((l) => l !== cfg.to);
      poolItems = poolItems.map((v) => {
        const available = otherLangs.filter((l) => v[l]);
        const fromLang = available[Math.floor(Math.random() * available.length)];
        return { ...v, _from: fromLang };
      });
    }

    cancelAI();
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    if (aiQuestionAbortRef.current) {
      aiQuestionAbortRef.current.abort();
      aiQuestionAbortRef.current = null;
    }
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
    setAiQuestion(null);
    setAiQuestionError(null);
    setAiQuestionLoading(false);
    quizRequestIdRef.current++;
    setGeneratedQuiz({});
    setGenQuizError(null);

    setConfig(cfg);
    setPool(poolItems);
    setQIdx(0);
    setScore(0);
    setResults([]);
    setPhase('playing');

    const toLang = cfg.to || 'en';
    const fromLang = cfg.polyglot ? null : cfg.from;
    const needAI = isReady && poolItems.length > 0;

    if (needAI) {
      const aiWords = poolItems.filter((v) => {
        const f = v._from || fromLang;
        return f && v[f];
      }).slice(0, Math.max(cfg.count, 5));

      if (aiWords.length > 0) {
        const thisRequestId = ++quizRequestIdRef.current;
        setGeneratingQuiz(true);
        const prompt = quizQuestionPrompt(
          aiWords.map((w) => ({
            word: w[w._from || fromLang],
            en: w.en,
            phonetic: primaryPhonetic(w, w._from || fromLang),
          })),
          fromLang || settings.primaryLang,
          toLang,
        );

        ask(prompt).then((reply) => {
          if (quizRequestIdRef.current !== thisRequestId) return;
          if (reply) {
            const parsed = parseQuizGenerated(reply);
            if (Object.keys(parsed).length > 0) {
              setGeneratedQuiz(parsed);
            }
          }
        }).catch((err) => {
          if (quizRequestIdRef.current === thisRequestId) {
            setGenQuizError(err.message || 'Failed to generate quiz questions');
          }
        }).finally(() => {
          if (quizRequestIdRef.current === thisRequestId) {
            setGeneratingQuiz(false);
          }
        });
      }
    }
  }, [vocab, srsLevel, settings.studyLangs, isReady, ask, cancelAI]);

  const handleStartReading = useCallback(async (cfg) => {
    cancelAI();
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    if (aiQuestionAbortRef.current) {
      aiQuestionAbortRef.current.abort();
      aiQuestionAbortRef.current = null;
    }
    readCancelledRef.current = false;
    setReadError(null);
    setReadGenerating(true);
    setReadingData(null);
    setReadIdx(0);
    setReadScore(0);
    setReadResults([]);
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
    setAiQuestion(null);
    setAiQuestionError(null);
    setAiQuestionLoading(false);
    quizRequestIdRef.current++;
    setGeneratedQuiz({});
    setGenQuizError(null);
    setGeneratingQuiz(false);
    setConfig(cfg);
    setPhase('reading-playing');

    const words = vocab.filter((v) => v[cfg.from] && v.en);
    if (words.length < 4) {
      setReadError('Need at least 4 words with translations');
      setReadGenerating(false);
      return;
    }

    const selected = shuffle(words).slice(0, 20);
    const prompt = readingQuizPrompt(
      selected.map((w) => ({ word: w[cfg.from], en: w.en })),
      cfg.from,
      cfg.count,
    );

    try {
      const reply = await ask(prompt);
      if (readCancelledRef.current) return;
      if (!reply) {
        setReadError('No response from AI');
        setReadGenerating(false);
        return;
      }
      const parsed = parseReadingJSON(reply);
      if (!parsed || !parsed.questions.length) {
        setReadError('Failed to generate reading quiz — try again');
        setReadGenerating(false);
        return;
      }
      setReadingData(parsed);
      setReadGenerating(false);
    } catch (err) {
      if (!readCancelledRef.current) {
        setReadError(err.message || 'Failed to generate reading quiz');
        setReadGenerating(false);
      }
    }
  }, [vocab, ask, cancelAI]);

  const handleAnswer = useCallback((correct) => {
    const v = pool[qIdx];
    if (correct) {
      setScore((s) => s + 1);
      setResults((r) => [...r, true]);
      rate(v.id, 'good');
    } else {
      setResults((r) => [...r, false]);
      rate(v.id, 'again');
    }
    setTimeout(() => {
      const next = qIdx + 1;
      if (next >= pool.length) {
        setPhase('results');
      } else {
        setQIdx(next);
      }
    }, correct ? 500 : 1200);
  }, [pool, qIdx, rate, score]);

  const handleReadAnswer = useCallback((correct) => {
    if (correct) setReadScore((s) => s + 1);
    setReadResults((r) => [...r, correct]);
    setTimeout(() => {
      const next = readIdx + 1;
      if (!readingData || next >= readingData.questions.length) {
        setPhase('reading-results');
      } else {
        setReadIdx(next);
      }
    }, correct ? 500 : 1200);
  }, [readIdx, readingData]);

  const missed = useMemo(() => {
    if (phase !== 'results') return [];
    return pool.filter((_, i) => !results[i]);
  }, [phase, pool, results]);

  const goPrev = useCallback(() => {
    if (qIdx > 0) setQIdx((i) => i - 1);
  }, [qIdx]);

  const goNext = useCallback(() => {
    if (qIdx < pool.length - 1) setQIdx((i) => i + 1);
  }, [qIdx, pool.length]);

  const toggleAutoplay = useCallback(() => {
    update({ autoplay: !settings.autoplay });
  }, [settings.autoplay, update]);

  const generateHint = useCallback(async () => {
    const v = pool[qIdx];
    if (!v || !isReady) return;
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    setHintError(null);
    setHintLoading(true);
    setHintText(null);

    const controller = new AbortController();
    hintAbortRef.current = controller;

    const fromLang = v._from || config?.from || settings.primaryLang;
    const word = v[fromLang];
    const en = v.en;
    const langName = LANG_NAMES[fromLang] || fromLang;
    const prompt = [
      { role: 'system', content: `You are a ${langName} language tutor. Give a short, helpful hint about the word without revealing the translation directly. Respond with ONLY the hint text — no labels, no quotes, no markdown.` },
      { role: 'user', content: `Give a brief hint (one sentence) to help a student guess the ${langName} word "${word}" which means "${en}" in English. Do NOT say the English word in the hint. Instead, describe its usage, context, or a related concept.` },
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
  }, [pool, qIdx, config, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel, settings.primaryLang]);

  const generateAIQuestion = useCallback(async () => {
    const v = pool[qIdx];
    if (!v || !isReady) return;
    if (aiQuestionAbortRef.current) {
      aiQuestionAbortRef.current.abort();
      aiQuestionAbortRef.current = null;
    }
    setAiQuestionError(null);
    setAiQuestionLoading(true);
    setAiQuestion(null);

    const controller = new AbortController();
    aiQuestionAbortRef.current = controller;

    const fromLang = v._from || config?.from || settings.primaryLang;
    const toLang = config?.to || 'en';
    const word = v[fromLang];
    const en = v.en;
    const answer = v[toLang];
    const langName = LANG_NAMES[fromLang] || fromLang;
    const answerLangName = LANG_NAMES[toLang] || toLang;
    const prompt = [
      { role: 'system', content: `You are a ${langName} language tutor. Create a short quiz question about the given word. Respond with ONLY the question text — no answer, no quotes, no markdown, no labels.` },
      { role: 'user', content: `Create a fill-in-the-blank or multiple-choice-style question about the ${langName} word "${word}" which means "${en}" in English. The answer is "${answer}" in ${answerLangName}. Do NOT reveal the answer in the question.` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const q = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      const newlineIdx = q.indexOf('\n');
      const cleaned = newlineIdx > 0 ? q.slice(0, newlineIdx) : q;
      if (cleaned) setAiQuestion(cleaned);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setAiQuestionError(err.message || 'Failed to generate question');
    } finally {
      setAiQuestionLoading(false);
      if (aiQuestionAbortRef.current === controller) {
        aiQuestionAbortRef.current = null;
      }
    }
  }, [pool, qIdx, config, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel, settings.primaryLang]);

  useEffect(() => {
    return () => {
      if (hintAbortRef.current) {
        hintAbortRef.current.abort();
        hintAbortRef.current = null;
      }
      if (aiQuestionAbortRef.current) {
        aiQuestionAbortRef.current.abort();
        aiQuestionAbortRef.current = null;
      }
    };
  }, []);

  // Reset hint and aiQuestion when question changes
  useEffect(() => {
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
    if (aiQuestionAbortRef.current) {
      aiQuestionAbortRef.current.abort();
      aiQuestionAbortRef.current = null;
    }
    setAiQuestion(null);
    setAiQuestionError(null);
    setAiQuestionLoading(false);
  }, [qIdx]);

  const goSetup = useCallback(() => {
    cancelAI();
    if (hintAbortRef.current) {
      hintAbortRef.current.abort();
      hintAbortRef.current = null;
    }
    if (aiQuestionAbortRef.current) {
      aiQuestionAbortRef.current.abort();
      aiQuestionAbortRef.current = null;
    }
    readCancelledRef.current = true;
    quizRequestIdRef.current++;
    setPhase('setup');
    setReadGenerating(false);
    setReadError(null);
    setHintText(null);
    setHintError(null);
    setHintLoading(false);
    setAiQuestion(null);
    setAiQuestionError(null);
    setAiQuestionLoading(false);
    setGeneratedQuiz({});
    setGenQuizError(null);
    setGeneratingQuiz(false);
  }, [cancelAI]);

  const speakPassage = useCallback(() => {
    if (readingData?.passage && config?.from) {
      speak(readingData.passage, config.from);
    }
  }, [readingData, config, speak]);

  // Reading results items
  const readResultItems = useMemo(() => {
    if (phase !== 'reading-results' || !readingData) return [];
    return readingData.questions.map((q, i) => {
      const correctChoice = q.choices.find((c) => c.ok);
      return {
        question: q.question,
        ok: readResults[i],
        correctAnswer: correctChoice ? correctChoice.text : '',
      };
    });
  }, [phase, readingData, readResults]);

  if (phase === 'setup') {
    return <QuizSetup onStart={handleStart} onStartReading={handleStartReading} />;
  }

  if (phase === 'results') {
    return (
      <QuizResults
        score={score}
        total={pool.length}
        missed={missed}
        from={config.polyglot ? null : config.from}
        to={config.to}
        polyglot={config.polyglot}
        onRestart={() => setPhase('setup')}
        onDashboard={() => navigate('/')}
      />
    );
  }

  if (phase === 'reading-playing') {
    if (readGenerating) {
      return <ReadingGenerating lang={config.from} progress={0.5} />;
    }
    if (readError) {
      return (
        <div className="quiz-stage">
          <div className="qr" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>Something went wrong</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--red)', textAlign: 'center' }}>{readError}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={() => handleStartReading(config)}>Try Again</button>
              <button className="btn" onClick={goSetup}>Back</button>
            </div>
          </div>
        </div>
      );
    }
    if (!readingData) return null;

    const q = readingData.questions[readIdx];
    if (!q) return null;

    return (
      <ReadingQuestion
        item={{ ...q, passage: readingData.passage, passageEn: readingData.passageEn }}
        onAnswer={handleReadAnswer}
        questionNum={readIdx}
        total={readingData.questions.length}
        results={readResults}
        onSpeakPassage={speakPassage}
      />
    );
  }

  if (phase === 'reading-results') {
    return (
      <ReadingResults
        score={readScore}
        total={readingData.questions.length}
        items={readResultItems}
        passage={readingData.passage}
        onRestart={() => setPhase('setup')}
        onDashboard={() => navigate('/')}
      />
    );
  }

  // Vocab playing
  if (!pool[qIdx]) return null;

  const isAIGenerated = pool[qIdx] && generatedQuiz[pool[qIdx][pool[qIdx]._from || config?.from]];

  return (
    <div style={{ display: 'contents' }}>
      <QuizQuestion
        key={qIdx}
        question={pool[qIdx]}
        options={currentOptions}
        from={currentFrom}
        onAnswer={handleAnswer}
        questionNum={qIdx}
        total={pool.length}
        results={results}
        onPrev={goPrev}
        onNext={goNext}
        autoplay={settings.autoplay}
        onToggleAutoplay={toggleAutoplay}
        hintText={hintText}
        hintLoading={hintLoading}
        hintError={hintError}
        isReady={isReady}
        onGenerateHint={generateHint}
        aiQuestion={aiQuestion}
        aiQuestionLoading={aiQuestionLoading}
        aiQuestionError={aiQuestionError}
        onGenerateAIQuestion={generateAIQuestion}
        isAIGenerated={!!isAIGenerated}
        generatingQuiz={generatingQuiz}
        genQuizError={genQuizError}
      />
    </div>
  );
}