import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { useAI } from '../hooks/useAI';
import { LANG_NAMES, LANG_COLORS } from '../utils/constants';
import { GRAMMAR, CULTURE, COGNATES, FALSE_FRIENDS, KANJI_BRIDGE, ETYMOLOGY } from '../utils/referenceData';
import { grammarExplanationPrompt } from '../services/tutorPrompts';

const TABS = ['grammar', 'culture', 'cognates', 'falsefriends', 'kanji', 'etymology'];
const TAB_LABELS = {
  grammar: 'Grammar',
  culture: 'Culture',
  cognates: 'Cognates',
  falsefriends: 'False Friends',
  kanji: 'Kanji Bridge',
  etymology: 'Etymology',
};

export default function Reference() {
  const { settings } = useSettings();
  const { ask, cancel: cancelAI, isReady } = useAI();
  const [tab, setTab] = useState('grammar');
  const [grammarLang, setGrammarLang] = useState(settings.primaryLang);

  const [aiTopic, setAiTopic] = useState(null);
  const [aiExplanation, setAiExplanation] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const requestIdRef = useRef(0);

  const grammar = GRAMMAR[grammarLang];
  const culture = CULTURE[grammarLang];

  const relevantEtymology = useMemo(() =>
    ETYMOLOGY.filter((e) =>
      e.langs.some((l) => settings.studyLangs.includes(l) || l === 'en'),
    ),
    [settings.studyLangs],
  );

  const generateExplanation = useCallback(async (item) => {
    cancelAI();
    const thisRequestId = ++requestIdRef.current;
    setAiTopic(item);
    setAiExplanation(null);
    setAiError(null);
    setAiLoading(true);

    const prompt = grammarExplanationPrompt(item, grammarLang);

    try {
      const reply = await ask(prompt);
      if (requestIdRef.current !== thisRequestId) return;
      if (reply) {
        setAiExplanation(reply);
      }
    } catch (err) {
      if (requestIdRef.current !== thisRequestId) return;
      setAiError(err.message || 'Failed to generate explanation');
    } finally {
      if (requestIdRef.current === thisRequestId) {
        setAiLoading(false);
      }
    }
  }, [ask, cancelAI, grammarLang]);

  const closeExplanation = useCallback(() => {
    cancelAI();
    requestIdRef.current++;
    setAiTopic(null);
    setAiExplanation(null);
    setAiError(null);
    setAiLoading(false);
  }, [cancelAI]);

  useEffect(() => {
    return () => {
      cancelAI();
      requestIdRef.current++;
    };
  }, [cancelAI]);

  return (
    <div className="ref-stage">
      <div className="sec-t">Reference</div>

      <div className="ref-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            className={`ref-tab${tab === t ? ' active' : ''}`}
            onClick={() => { setTab(t); closeExplanation(); }}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Grammar Tab */}
      {tab === 'grammar' && (
        <div className="ref-content">
          <div className="ref-lang-select">
            {settings.studyLangs.map((l) => (
              <button
                key={l}
                className={`ref-lang-btn${grammarLang === l ? ' active' : ''}`}
                style={{ '--lc': LANG_COLORS[l] }}
                onClick={() => { setGrammarLang(l); closeExplanation(); }}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
          {grammar ? (
            <div className="ref-grammar">
              <div className="ref-grammar-title">{grammar.title}</div>
              {grammar.sections.map((sec, si) => (
                <div key={si} className="ref-section">
                  <div className="ref-section-title">{sec.title}</div>
                  <div className="ref-items">
                    {sec.items.map((item, ii) => (
                      <div key={ii} className="ref-item">
                        <div className="ref-item-header">
                          <div className="ref-item-term">{item.term}</div>
                          {isReady && (
                            <button
                              className="ref-item-ai-btn"
                              onClick={() => generateExplanation(item)}
                              disabled={aiLoading}
                              title="Get AI explanation"
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 2a10 10 0 0110 10 10 10 0 01-10 10A10 10 0 012 12 10 10 0 0112 2z" />
                                <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
                              </svg>
                            </button>
                          )}
                        </div>
                        <div className="ref-item-desc">{item.desc}</div>
                        <div className="ref-item-ex">{item.ex}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="ref-empty">No grammar reference available for {LANG_NAMES[grammarLang]} yet.</div>
          )}

          {aiTopic && (
            <div className="ref-ai-panel">
              <div className="ref-ai-panel-header">
                <div className="ref-ai-panel-title">{aiTopic.term}</div>
                <button className="ref-ai-panel-close" onClick={closeExplanation} title="Close">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              {aiLoading && (
                <div className="cloze-generating">
                  <div className="cloze-spinner" />
                  <div className="cloze-generating-text">Generating explanation...</div>
                </div>
              )}
              {aiError && (
                <div className="cloze-ai-error">{aiError}</div>
              )}
              {aiExplanation && (
                <div className="ref-ai-explanation">
                  <div className="cloze-ai-tag" style={{ marginBottom: 8 }}>AI-generated</div>
                  <div className="ref-ai-text" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{aiExplanation}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Culture Tab */}
      {tab === 'culture' && (
        <div className="ref-content">
          <div className="ref-lang-select">
            {settings.studyLangs.map((l) => (
              <button
                key={l}
                className={`ref-lang-btn${grammarLang === l ? ' active' : ''}`}
                style={{ '--lc': LANG_COLORS[l] }}
                onClick={() => setGrammarLang(l)}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
          {culture ? (
            <div className="ref-culture">
              {culture.map((note, i) => (
                <div key={i} className="ref-culture-card">
                  <div className="ref-culture-title">{note.title}</div>
                  <div className="ref-culture-text">{note.text}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="ref-empty">No cultural notes available for {LANG_NAMES[grammarLang]} yet.</div>
          )}
        </div>
      )}

      {/* Cognates Tab */}
      {tab === 'cognates' && (
        <div className="ref-content">
          <div className="ref-cognates">
            {COGNATES.map((c, i) => (
              <div key={i} className="ref-cognate-card">
                <div className="ref-cognate-root">{c.root}</div>
                <div className="ref-cognate-words">
                  {Object.entries(c).filter(([k]) => k !== 'root' && LANG_NAMES[k]).map(([k, v]) => (
                    <span key={k} className="ref-cognate-word" style={{ borderColor: LANG_COLORS[k] }}>
                      <span className="ref-cognate-lang">{k.toUpperCase()}</span> {v}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* False Friends Tab */}
      {tab === 'falsefriends' && (
        <div className="ref-content">
          <div className="ref-false-friends">
            {FALSE_FRIENDS.map((ff, i) => (
              <div key={i} className="ref-ff-card">
                <div className="ref-ff-word">{ff.word}</div>
                <div className="ref-ff-note">{ff.note}</div>
                <div className="ref-ff-langs">
                  {Object.entries(ff.langs).map(([k, v]) => (
                    <div key={k} className="ref-ff-lang">
                      <span className="ref-ff-lang-code" style={{ color: LANG_COLORS[k] }}>{k.toUpperCase()}</span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Kanji Bridge Tab */}
      {tab === 'kanji' && (
        <div className="ref-content">
          <div className="ref-kanji">
            {KANJI_BRIDGE.map((kb, i) => (
              <div key={i} className={`ref-kanji-card ${kb.same ? 'same' : 'different'}`}>
                <div className="ref-kanji-char">{kb.char}</div>
                {kb.note && <div className="ref-kanji-note">{kb.note}</div>}
                <div className="ref-kanji-langs">
                  {kb.ja && <div className="ref-kanji-lang"><span style={{ color: LANG_COLORS.ja }}>JA</span> {kb.ja}</div>}
                  {kb.zh && <div className="ref-kanji-lang"><span style={{ color: LANG_COLORS.zh }}>ZH</span> {kb.zh}</div>}
                  {kb.ko && <div className="ref-kanji-lang"><span style={{ color: LANG_COLORS.ko }}>KO</span> {kb.ko}</div>}
                </div>
                <div className={`ref-kanji-badge ${kb.same ? 'same' : 'diff'}`}>
                  {kb.same ? 'Same meaning' : 'Different meanings!'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Etymology Tab */}
      {tab === 'etymology' && (
        <div className="ref-content">
          <div className="ref-etymology">
            {relevantEtymology.map((e, i) => (
              <div key={i} className="ref-etym-card">
                <div className="ref-etym-word">{e.word}</div>
                <div className="ref-etym-origin">{e.origin}</div>
                <div className="ref-etym-langs">
                  {e.langs.map((l) => (
                    <span key={l} className="ref-etym-lang" style={{ color: LANG_COLORS[l] }}>
                      {LANG_NAMES[l] || l}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}