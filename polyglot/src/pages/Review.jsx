import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANG_NAMES } from '../utils/constants';
import { shuffle, getPhonetics } from '../utils/helpers';
import CJKText from '../components/CJKText';
import LanguagePill from '../components/LanguagePill';
import ProgressBar from '../components/ProgressBar';


const _canvas = document.createElement('canvas');
const _ctx = _canvas.getContext('2d');

function measureTextWidth(text, fontSizePx) {
  _ctx.font = `800 ${fontSizePx}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  return _ctx.measureText(text).width;
}

function useFitWord(text) {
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
    raf1 = requestAnimationFrame(() => { raf2 = requestAnimationFrame(fit); });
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

export default function Review() {
  const { vocab } = useData();
  const { dueWords, rate } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { isReady } = useAI();
  const navigate = useNavigate();

  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [explLoading, setExplLoading] = useState(false);
  const [explError, setExplError] = useState(null);
  const explAbortRef = useRef(null);


  const lang = settings.primaryLang;
  const word = queue[idx];
  const wordText = word ? word[lang] : '';
  const { cardRef, fontSize } = useFitWord(wordText);

  useEffect(() => {
    const due = dueWords(vocab);
    if (due.length) {
      if (explAbortRef.current) {
        explAbortRef.current.abort();
        explAbortRef.current = null;
      }
      setQueue(shuffle(due).slice(0, 30));
      setIdx(0);
      setRevealed(false);
      setExplanation(null);
      setExplError(null);
      setExplLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRate = useCallback((quality) => {
    const word = queue[idx];
    if (!word) return;
    rate(word.id, quality);
    const nextIdx = idx + 1;
    setIdx(nextIdx);
    setRevealed(false);
  }, [queue, idx, rate]);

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
      if ((e.key === ' ' || e.key === 'Enter') && !revealed) {
        e.preventDefault();
        setRevealed(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed]);

  if (!vocab.length) return null;

  if (queue.length === 0 || (dueWords(vocab).length === 0 && queue.length === 0)) {
    return (
      <div className="review-stage">
        <div className="review-middle" style={{ justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ fontSize: '0.88rem', textAlign: 'center' }}>
            All caught up!<br />
            <a href="#" onClick={(e) => { e.preventDefault(); navigate('/learn'); }} style={{ color: 'var(--accent)' }}>
              Learn new words
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (idx >= queue.length) {
    return (
      <div className="review-stage">
        <div className="review-middle" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          <div className="sec-t">Review Complete</div>
          <div className="sec-s">{queue.length} words reviewed</div>
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/')}>Dashboard</button>
        </div>
      </div>
    );
  }

  const phonetics = getPhonetics(word, lang);

  return (
    <div className="review-stage">
      <div className="review-top">
        <div className="review-bar">
          <span className="learn-counter">{idx + 1} / {queue.length}</span>
          <button className="btn btn-sm btn-ghost" onClick={() => navigate('/')}>Exit</button>
        </div>
        <ProgressBar value={idx} max={queue.length} />
      </div>

      <div className="review-middle">
        <div className="rev-card">
          <div ref={cardRef} className="rev-card-top">
            <div className="rev-q">what does this mean?</div>
            <div
              className="rev-word"
              style={{ fontSize, opacity: fontSize ? 1 : 0 }}
              onClick={() => speak(word[lang], lang)}
            >
              <CJKText text={word[lang]} />
            </div>
          </div>

          <div className="rev-card-bottom">
            {phonetics.length > 0 && (
              <div className="rev-ph">
                {phonetics.map((p, i) => (
                  <span key={i} style={i > 0 ? { opacity: 0.3, marginLeft: 10 } : undefined}>{p}</span>
                ))}
              </div>
            )}
            {revealed && (
              <>
                {word[lang + '_ex'] && (
                  <div className="ex-box" onClick={() => speak(word[lang + '_ex'], lang)} style={{ margin: '12px auto', maxWidth: 380 }}>
                    <div className="ex-main"><CJKText text={word[lang + '_ex']} /></div>
                    <div className="ex-en">{word.en_ex}</div>
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 10 }}>
                  {settings.studyLangs.filter((l) => l !== lang).map((l) => (
                    <LanguagePill key={l} word={word} lang={l} cjk />
                  ))}
                </div>
                <div style={{ marginTop: 10 }}>
                  {isReady && !explanation && !explLoading && (
                    <button className="btn" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={generateExplanation}>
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
              </>
            )}
          </div>
        </div>
      </div>

      <div className="review-bottom">
        {!revealed && (
          <button className="review-reveal-btn" onClick={() => setRevealed(true)}>
            Reveal
          </button>
        )}
        <div className="review-rate-grid" style={!revealed ? { visibility: 'hidden' } : undefined}>
          <button className="learn-rate-btn rate-again" onClick={() => handleRate('again')}>Again</button>
          <button className="learn-rate-btn rate-hard" onClick={() => handleRate('hard')}>Hard</button>
          <button className="learn-rate-btn rate-good" onClick={() => handleRate('good')}>Good</button>
          <button className="learn-rate-btn rate-easy" onClick={() => handleRate('easy')}>Easy</button>
        </div>
      </div>
    </div>
  );
}
