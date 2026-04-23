import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANGS, LANG_COLORS, LANG_NAMES } from '../utils/constants';
import { shuffle, getPhonetics } from '../utils/helpers';
import CJKText from '../components/CJKText';
import LanguageShowcase from '../components/LanguageShowcase';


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

/* ─── Step components ─── */

function StepIntro({ word, lang, speak, fontSize, cardRef }) {
  const phonetics = getPhonetics(word, lang);
  return (
    <>
      <div ref={cardRef} className="learn-content-top">
        <div
          className="learn-word learn-word-fit"
          style={{ fontSize, opacity: fontSize ? 1 : 0 }}
          onClick={() => speak(word[lang], lang)}
        >
          <CJKText text={word[lang]} />
        </div>
        {phonetics.length > 0 && (
          <div className="learn-phonetics">
            {phonetics.map((p, i) => (
              <span key={i} style={i > 0 ? { opacity: 0.3 } : undefined}>{p}</span>
            ))}
          </div>
        )}
      </div>
      <div className="learn-content-bottom">
        <div className="learn-meaning-blur" onClick={(e) => e.currentTarget.classList.add('revealed')}>
          {word.en}
        </div>
      </div>
    </>
  );
}

function StepMeaning({ word, lang, speak, fontSize, cardRef, explanation, explLoading, explError, isReady, onGenerateExplanation }) {
  const phonetics = getPhonetics(word, lang);
  const exKey = lang + '_ex';
  const exPhKey = lang === 'ja' ? 'ja_roma' : lang === 'zh' ? 'zh_pin' : lang === 'ko' ? 'ko_roma' : lang === 'ru' ? 'ru_tr' : '';
  return (
    <>
      <div ref={cardRef} className="learn-content-top">
        <div
          className="learn-word learn-word-fit"
          style={{ fontSize, opacity: fontSize ? 1 : 0 }}
          onClick={() => speak(word[lang], lang)}
        >
          <CJKText text={word[lang]} />
        </div>
        {phonetics.length > 0 && (
          <div className="learn-phonetics">
            {phonetics.map((p, i) => (
              <span key={i} style={i > 0 ? { opacity: 0.3 } : undefined}>{p}</span>
            ))}
          </div>
        )}
      </div>
      <div className="learn-content-bottom">
        <div className="learn-meaning">{word.en}</div>
        {word[exKey] && (
          <div className="learn-example" onClick={() => speak(word[exKey], lang)}>
            <div className="learn-ex-main"><CJKText text={word[exKey]} /></div>
            {exPhKey && word[exPhKey] && <div className="learn-ex-ph">{word[exPhKey]}</div>}
            {word.en_ex && <div className="learn-ex-en">{word.en_ex}</div>}
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          {isReady && !explanation && !explLoading && (
            <button className="btn" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={onGenerateExplanation}>
              Get AI Explanation
            </button>
          )}
          {explLoading && (
            <div className="cloze-generating" style={{ marginTop: 4 }}>
              <div className="cloze-spinner" />
              <div className="cloze-generating-text">Explaining...</div>
            </div>
          )}
          {explanation && (
            <div className="cloze-ai-tag" style={{ marginTop: 4, cursor: 'default', textAlign: 'left', lineHeight: 1.4 }}>
              {explanation}
            </div>
          )}
          {explError && (
            <div className="cloze-ai-error" style={{ marginTop: 4 }}>
              {explError}
            </div>
          )}
        </div>
      </div>
    </>
  );
}


function StepLanguages({ word, lang, cardRef }) {
  return (
    <>
      <div ref={cardRef} className="learn-content-top">
        <div className="learn-step-label micro">across your languages</div>
        <div className="learn-meaning" style={{ marginBottom: 12 }}>{word.en}</div>
      </div>
      <div className="learn-content-bottom">
        <LanguageShowcase word={word} excludeLang={lang} layout="grid" />
      </div>
    </>
  );
}

function StepOverview({ word, lang, hasOtherLangs, speak, fontSize, cardRef }) {
  const phonetics = getPhonetics(word, lang);
  return (
    <>
      <div ref={cardRef} className="learn-content-top">
        <div
          className="learn-word learn-word-fit"
          style={{ fontSize, opacity: fontSize ? 1 : 0 }}
          onClick={() => speak(word[lang], lang)}
        >
          <CJKText text={word[lang]} />
        </div>
        {phonetics.length > 0 && (
          <div className="learn-phonetics">
            {phonetics.map((p, i) => (
              <span key={i} style={i > 0 ? { opacity: 0.3 } : undefined}>{p}</span>
            ))}
          </div>
        )}
      </div>
      <div className="learn-content-bottom">
        <div className="learn-meaning" style={{ marginBottom: 14 }}>{word.en}</div>
        {hasOtherLangs && <LanguageShowcase word={word} excludeLang={lang} layout="grid" />}
        {word.html && word.html.replace(/<[^>]*>/g, '').trim() && (
          <div className="notes" style={{ marginTop: 14, width: '100%' }} dangerouslySetInnerHTML={{ __html: word.html }} />
        )}
      </div>
    </>
  );
}

/* ─── Main Learn component ─── */

export default function Learn() {
  const { vocab } = useData();
  const { newWords, rate } = useSRS();
  const { settings, update } = useSettings();
  const { speak } = useTTS();
  const { isReady } = useAI();
  const navigate = useNavigate();

  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [explanation, setExplanation] = useState(null);
  const [explLoading, setExplLoading] = useState(false);
  const [explError, setExplError] = useState(null);
  const explAbortRef = useRef(null);

  const lang = settings.primaryLang;

  const startSession = useCallback(() => {
    const nw = newWords(vocab);
    if (!nw.length) return;
    if (explAbortRef.current) {
      explAbortRef.current.abort();
      explAbortRef.current = null;
    }
    setQueue(shuffle(nw).slice(0, settings.sessionSize));
    setIdx(0);
    setStep(0);
    setExplanation(null);
    setExplError(null);
    setExplLoading(false);
  }, [newWords, vocab, settings.sessionSize]);

  useEffect(() => {
    startSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const word = queue[idx];

  // Other study langs besides the primary and English
  const otherLangs = settings.studyLangs.filter((l) => l !== 'en' && l !== lang);

  const steps = useMemo(() => {
    if (!word) return [];
    const s = ['intro', 'meaning'];
    if (otherLangs.length > 0) s.push('languages');
    s.push('overview');
    return s;
  }, [word, otherLangs.length]);

  const isLastStep = step >= steps.length - 1;

  const wordText = word ? word[lang] : '';
  const { cardRef, fontSize } = useFitWidth(wordText);

  useEffect(() => {
    if (!word || !settings.autoplay) return;
    if (word[lang]) speak(word[lang], lang);
  }, [idx, settings.autoplay, settings.primaryLang]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRate = useCallback((quality) => {
    if (!word) return;
    rate(word.id, quality);
    setIdx((i) => i + 1);
    setStep(0);
  }, [word, rate, idx, queue.length]);

  const generateExplanation = useCallback(async () => {
    if (!word || !isReady) return;
    if (explAbortRef.current) {
      explAbortRef.current.abort();
      explAbortRef.current = null;
    }
    setExplError(null);
    setExplLoading(true);
    setExplanation(null);

    const controller = new AbortController();
    explAbortRef.current = controller;

    const w = word[lang];
    const en = word.en;
    const langName = LANG_NAMES[lang] || lang;
    const prompt = [
      { role: 'system', content: `You are a ${langName} language tutor. Explain the given word clearly and concisely. Include: core meaning, usage notes, and one common mistake learners make. Respond in plain text — no markdown, no quotes, no labels like "1." or "Usage:". Just write a short paragraph.` },
      { role: 'user', content: `Explain the ${langName} word "${w}" (${en} in English).` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const text = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      if (text) setExplanation(text);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setExplError(err.message || 'Failed to generate explanation');
    } finally {
      setExplLoading(false);
      if (explAbortRef.current === controller) {
        explAbortRef.current = null;
      }
    }
  }, [word, lang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (explAbortRef.current) {
        explAbortRef.current.abort();
        explAbortRef.current = null;
      }
    };
  }, []);

  // Reset explanation when word changes
  useEffect(() => {
    if (explAbortRef.current) {
      explAbortRef.current.abort();
      explAbortRef.current = null;
    }
    setExplanation(null);
    setExplError(null);
    setExplLoading(false);
  }, [idx]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!isLastStep) setStep((s) => s + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLastStep]);

  if (!vocab.length) return null;
  if (newWords(vocab).length === 0 && queue.length === 0) {
    return (
      <div className="learn-stage">
        <div className="learn-empty">
          <div className="learn-empty-text">You've seen every word!</div>
          <button
            className="learn-action-btn learn-action-primary"
            onClick={() => navigate('/review')}
          >
            Review instead
          </button>
        </div>
      </div>
    );
  }

  if (idx >= queue.length) {
    return (
      <div className="learn-stage">
          <div className="learn-complete">
          <div className="learn-complete-title">Session Complete</div>
          <div className="learn-complete-sub">{queue.length} new words discovered</div>
          <div className="learn-complete-actions">
            <button className="learn-action-btn learn-action-primary" onClick={startSession}>
              Learn More
            </button>
            <button className="learn-action-btn" onClick={() => navigate('/')}>
              Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const stepName = steps[Math.min(step, steps.length - 1)];

  return (
    <div className="learn-stage">
      <div className="learn-card">
        <div className="learn-float-left">
          <span className="learn-counter">{idx + 1} / {queue.length}</span>
        </div>
        <div className="learn-float-right">
          <button
            className={`wotd-float-btn${settings.autoplay ? ' active' : ''}`}
            onClick={() => update({ autoplay: !settings.autoplay })}
            aria-label={settings.autoplay ? 'Mute autoplay' : 'Enable autoplay'}
          >
            {settings.autoplay ? (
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
        </div>

        <div className="learn-dots">
          {steps.map((s, i) => (
            <div
              key={i}
              className={`learn-dot${i < step ? ' done' : i === step ? ' now' : ''}`}
            />
          ))}
        </div>

        <div className="learn-content">
          {stepName === 'intro' && <StepIntro word={word} lang={lang} speak={speak} fontSize={fontSize} cardRef={cardRef} />}
          {stepName === 'meaning' && <StepMeaning word={word} lang={lang} speak={speak} fontSize={fontSize} cardRef={cardRef} explanation={explanation} explLoading={explLoading} explError={explError} isReady={isReady} onGenerateExplanation={generateExplanation} />}
          {stepName === 'languages' && <StepLanguages word={word} lang={lang} cardRef={cardRef} />}
          {stepName === 'overview' && <StepOverview word={word} lang={lang} hasOtherLangs={otherLangs.length > 0} speak={speak} fontSize={fontSize} cardRef={cardRef} />}
        </div>
      </div>

      <div className="learn-bottom">
        {!isLastStep && (
          <div className="learn-nav-overlay">
            <button
              className="learn-action-btn"
              onClick={() => {
                setStep(0);
                setIdx((i) => i + 1);
              }}
              disabled={idx + 1 >= queue.length}
            >
              Skip
            </button>
            <button
              className="learn-action-btn learn-action-primary"
              onClick={() => setStep((s) => s + 1)}
            >
              Continue
            </button>
          </div>
        )}
        <div className="learn-rate-label micro" style={{ opacity: 0.1 }}>how well did you learn this?</div>
        <div className="learn-rate-grid" style={!isLastStep ? { visibility: 'hidden' } : undefined}>
          <button className="learn-rate-btn rate-again" onClick={() => handleRate('again')}>Again</button>
          <button className="learn-rate-btn rate-hard" onClick={() => handleRate('hard')}>Hard</button>
          <button className="learn-rate-btn rate-good" onClick={() => handleRate('good')}>Good</button>
          <button className="learn-rate-btn rate-easy" onClick={() => handleRate('easy')}>Easy</button>
        </div>
      </div>
    </div>
  );
}
