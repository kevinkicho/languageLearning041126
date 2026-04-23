import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { LANGS, LANG_COLORS, LANG_NAMES } from '../utils/constants';
import { getPhonetics, primaryPhonetic, masteryLevel, findCharacters, shuffle } from '../utils/helpers';
import CJKText from '../components/CJKText';
import CharacterCard from '../components/CharacterCard';
import LanguageShowcase from '../components/LanguageShowcase';

const PAGE_SIZE = 25;
const MASTERY_TABS = ['all', 'new', 'learning', 'known'];
const MAX_HISTORY = 8;

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem('pg2_search') || '[]');
  } catch { return []; }
}

function saveHistory(list) {
  localStorage.setItem('pg2_search', JSON.stringify(list.slice(0, MAX_HISTORY)));
}

export default function Explore() {
  const { vocab, charIdx } = useData();
  const { srs } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { isReady } = useAI();

  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(null);
  const [tab, setTab] = useState('all');
  const [spotlight, setSpotlight] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [explText, setExplText] = useState(null);
  const [explLoading, setExplLoading] = useState(false);
  const [explError, setExplError] = useState(null);
  const explAbortRef = useRef(null);

  const addToHistory = useCallback((q) => {
    if (!q.trim()) return;
    setHistory((prev) => {
      const next = [q, ...prev.filter((h) => h !== q)].slice(0, MAX_HISTORY);
      saveHistory(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
  }, []);

  const filtered = useMemo(() => {
    let list = vocab;

    // Search filter
    if (query) {
      const q = query.toLowerCase();
      list = list.filter((v) => {
        for (const l of LANGS) {
          if (v[l]?.toLowerCase().includes(q)) return true;
          if (v[l + '_ex']?.toLowerCase().includes(q)) return true;
        }
        return (
          v.ja_furi?.toLowerCase().includes(q) ||
          v.ja_roma?.toLowerCase().includes(q) ||
          v.ko_roma?.toLowerCase().includes(q) ||
          v.ru_tr?.toLowerCase().includes(q) ||
          v.zh_pin?.toLowerCase().includes(q)
        );
      });
    }

    // Mastery filter
    if (tab !== 'all') {
      list = list.filter((v) => masteryLevel(srs, v.id) === tab);
    }

    return list;
  }, [vocab, query, tab, srs]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const studyLangs = settings.studyLangs.length ? settings.studyLangs : ['ja', 'zh'];
  const primaryLang = settings.primaryLang;

  const handleSurprise = useCallback(() => {
    const pool = filtered.length ? filtered : vocab;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) setSpotlight(pick);
  }, [filtered, vocab]);

  const clearSpotlight = useCallback(() => setSpotlight(null), []);

  const generateExplanation = useCallback(async (v) => {
    if (!v || !isReady) return;
    if (explAbortRef.current) {
      explAbortRef.current.abort();
      explAbortRef.current = null;
    }
    setExplError(null);
    setExplLoading(true);
    setExplText(null);

    const controller = new AbortController();
    explAbortRef.current = controller;

    const lang = primaryLang;
    const w = v[lang] || v.en;
    const en = v.en;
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
      if (text) setExplText(text);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setExplError(err.message || 'Failed to generate explanation');
    } finally {
      setExplLoading(false);
      if (explAbortRef.current === controller) {
        explAbortRef.current = null;
      }
    }
  }, [primaryLang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (explAbortRef.current) {
        explAbortRef.current.abort();
        explAbortRef.current = null;
      }
    };
  }, []);

  // Reset explanation when expanded word changes
  useEffect(() => {
    if (explAbortRef.current) {
      explAbortRef.current.abort();
      explAbortRef.current = null;
    }
    setExplText(null);
    setExplError(null);
    setExplLoading(false);
  }, [expanded]);

  // Spotlight overlay
  if (spotlight) {
    const v = spotlight;
    const level = masteryLevel(srs, v.id);
    const chars = findCharacters(v.ja || v.zh, charIdx);
    return (
      <div className="exp-spotlight">
        <button className="exp-spot-close" onClick={clearSpotlight}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div className="exp-spot-main" onClick={() => v[primaryLang] && speak(v[primaryLang], primaryLang)}>
          <div className="exp-spot-word"><CJKText text={v[primaryLang] || v.en} /></div>
          {v[primaryLang] && getPhonetics(v, primaryLang).length > 0 && (
            <div className="exp-spot-ph">{getPhonetics(v, primaryLang)[0]}</div>
          )}
          <div className="exp-spot-en">{v.en}</div>
          <span className={`exp-spot-badge m-${level}`}>{level}</span>
        </div>

        <LanguageShowcase word={v} excludeLang="en" layout="grid" />

        {chars.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="micro" style={{ marginBottom: 6 }}>characters</div>
            <div className="ch-grid" style={{ justifyContent: 'flex-start' }}>
              {chars.map((ch) => <CharacterCard key={ch.s} char={ch} />)}
            </div>
          </div>
        )}

        {v.html && v.html.replace(/<[^>]*>/g, '').trim() && (
          <div className="notes" style={{ marginTop: 14 }} dangerouslySetInnerHTML={{ __html: v.html }} />
        )}

        <button className="btn btn-primary" style={{ marginTop: 20, width: '100%' }} onClick={handleSurprise}>
          Another random word
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="sec-t">Explore</div>

      {/* Search */}
      <div className="exp-wrap">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          className="exp-input"
          placeholder="Search any language, phonetic, meaning..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); setExpanded(null); setShowHistory(false); }}
          onFocus={() => !query && history.length > 0 && setShowHistory(true)}
          onBlur={() => setTimeout(() => setShowHistory(false), 200)}
          onKeyDown={(e) => { if (e.key === 'Enter' && query.trim()) { addToHistory(query.trim()); setShowHistory(false); } }}
        />
        {showHistory && history.length > 0 && (
          <div className="exp-history">
            {history.map((h, i) => (
              <button key={i} className="exp-history-item"
                onMouseDown={(e) => { e.preventDefault(); setQuery(h); setPage(0); setExpanded(null); setShowHistory(false); addToHistory(h); }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v5h5" /><path d="M3 8a9 9 0 1118 0 9 9 0 01-18 0" /></svg>
                {h}
              </button>
            ))}
            <button className="exp-history-clear" onMouseDown={(e) => { e.preventDefault(); clearHistory(); setShowHistory(false); }}>
              Clear history
            </button>
          </div>
        )}
      </div>

      {/* Tabs + surprise */}
      <div className="exp-toolbar">
        <div className="exp-tabs">
          {MASTERY_TABS.map((t) => (
            <button
              key={t}
              className={`exp-tab${tab === t ? ' active' : ''}`}
              onClick={() => { setTab(t); setPage(0); setExpanded(null); }}
            >
              {t === 'all' ? 'All' : t === 'new' ? 'New' : t === 'learning' ? 'Learning' : 'Known'}
            </button>
          ))}
        </div>
        <button className="exp-surprise" onClick={handleSurprise}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 018 4" />
            <polyline points="20 2 20 6 16 6" />
            <path d="M22 12c0 5.5-4.5 10-10 10a10 10 0 01-8-4" />
            <polyline points="4 22 4 18 8 18" />
          </svg>
        </button>
      </div>

      <div className="exp-count">{filtered.length} words</div>

      {/* Word list */}
      {pageItems.length === 0 ? (
        <div className="empty"><div style={{ fontSize: '0.88rem' }}>No results</div></div>
      ) : (
        <div className="exp-list">
          {pageItems.map((v) => {
            const isExpanded = expanded === v.id;
            const level = masteryLevel(srs, v.id);
            return (
              <div
                key={v.id}
                className={`exp-card${isExpanded ? ' expanded' : ''}`}
              >
                <div className="exp-head" onClick={() => setExpanded(isExpanded ? null : v.id)}>
                  <div className="exp-head-top">
                    <span className={`exp-mastery m-${level}`} />
                    <span className="exp-en">{v.en}</span>
                    <svg className="exp-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                  <div className="exp-langs">
                    {studyLangs.map((l) => {
                      if (!v[l]) return null;
                      const ph = primaryPhonetic(v, l);
                      return (
                        <span
                          key={l}
                          className="exp-lang-chip"
                          style={{ '--chip-accent': LANG_COLORS[l] }}
                          onClick={(e) => { e.stopPropagation(); speak(v[l], l); }}
                        >
                          <span className="exp-lang-text"><CJKText text={v[l]} /></span>
                          {ph && <span className="exp-lang-ph">{ph}</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {isExpanded && (
                  <div className="exp-detail">
                    <LanguageShowcase word={v} excludeLang="en" layout="grid" />

                    {(() => {
                      const chars = findCharacters(v.ja || v.zh, charIdx);
                      if (!chars.length) return null;
                      return (
                        <div style={{ marginTop: 12 }}>
                          <div className="micro" style={{ marginBottom: 6 }}>characters</div>
                          <div className="ch-grid" style={{ justifyContent: 'flex-start' }}>
                            {chars.map((ch) => <CharacterCard key={ch.s} char={ch} />)}
                          </div>
                        </div>
                      );
                    })()}

                    {v.html && v.html.replace(/<[^>]*>/g, '').trim() && (
                      <div className="notes" dangerouslySetInnerHTML={{ __html: v.html }} />
                    )}

                    <div style={{ marginTop: 10 }}>
                      {isReady && !explText && !explLoading && (
                        <button className="btn" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => generateExplanation(v)}>
                          Get AI Explanation
                        </button>
                      )}
                      {explLoading && (
                        <div className="cloze-generating" style={{ marginTop: 4 }}>
                          <div className="cloze-spinner" />
                          <div className="cloze-generating-text">Explaining...</div>
                        </div>
                      )}
                      {explText && (
                        <div className="cloze-ai-tag" style={{ marginTop: 4, cursor: 'default', textAlign: 'left', lineHeight: 1.4 }}>
                          {explText}
                        </div>
                      )}
                      {explError && (
                        <div className="cloze-ai-error" style={{ marginTop: 4 }}>
                          {explError}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className="pag">
          <button disabled={page === 0} onClick={() => { setPage(0); setExpanded(null); }}>{'\u00AB'}</button>
          <button disabled={page === 0} onClick={() => { setPage((p) => p - 1); setExpanded(null); }}>{'\u2039'}</button>
          <span className="pi">
            {page * PAGE_SIZE + 1}&ndash;{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <button disabled={page >= totalPages - 1} onClick={() => { setPage((p) => p + 1); setExpanded(null); }}>{'\u203A'}</button>
          <button disabled={page >= totalPages - 1} onClick={() => { setPage(totalPages - 1); setExpanded(null); }}>{'\u00BB'}</button>
        </div>
      )}
    </div>
  );
}
