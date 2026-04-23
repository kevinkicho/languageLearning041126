import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';

const PAGE_SIZE = 48;

export default function Dictionary() {
  const { dict } = useData();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { isReady } = useAI();

  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const [aiExplanation, setAiExplanation] = useState(null);
  const [aiExplanationLoading, setAiExplanationLoading] = useState(false);
  const [aiExplanationError, setAiExplanationError] = useState(null);
  const aiAbortRef = useRef(null);

  const filtered = useMemo(() => {
    if (!query) return dict;
    const q = query.toLowerCase();
    return dict.filter(
      (d) =>
        d.s.includes(q) ||
        d.t.includes(q) ||
        d.p.toLowerCase().includes(q) ||
        d.e.toLowerCase().includes(q) ||
        d.k.toLowerCase().includes(q),
    );
  }, [dict, query]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const generateAIExplanation = useCallback(async (d) => {
    if (!d || !isReady) return;
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiExplanationError(null);
    setAiExplanationLoading(true);
    setAiExplanation(null);

    const controller = new AbortController();
    aiAbortRef.current = controller;

    const char = d.s;
    const meaning = d.e;
    const reading = d.p;
    const prompt = [
      { role: 'system', content: 'You are a Chinese character expert. Explain the given character clearly and concisely. Include: meaning, usage, radical/component breakdown, and common compound words. Respond in plain text — no markdown, no quotes, no labels.' },
      { role: 'user', content: `Explain the Chinese character "${char}" (${meaning}). Pinyin: ${reading}.` },
    ];

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const text = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      if (text) setAiExplanation(text);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setAiExplanationError(err.message || 'Failed to generate explanation');
    } finally {
      setAiExplanationLoading(false);
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
      }
    }
  }, [isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  useEffect(() => {
    return () => {
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
        aiAbortRef.current = null;
      }
    };
  }, []);

  // Reset AI explanation when selected character changes
  useEffect(() => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiExplanation(null);
    setAiExplanationError(null);
    setAiExplanationLoading(false);
  }, [selected]);

  return (
    <div>
      <div className="sec-t">漢字</div>
      <div className="sec-s">{dict.length.toLocaleString()} entries</div>

      <div className="exp-wrap">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          className="exp-input"
          placeholder="Character, pinyin, meaning, Korean..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); setSelected(null); }}
        />
      </div>

      <div className="dict-grid">
        {pageItems.map((d) => (
          <div
            key={`${d.s}-${d.id}`}
            className={`d-card${selected === d.id ? ' active' : ''}`}
            onClick={() => setSelected(selected === d.id ? null : d.id)}
          >
            <div className="d-top">
              <div className="d-char-col">
                <span className="d-ch">{d.s}</span>
                {d.s !== d.t && <span className="d-tr">{d.t}</span>}
              </div>
              <div className="d-readings">
                {d.p && <span className="d-pin">{d.p}</span>}
                {d.k && <span className="d-kr">{d.k}</span>}
              </div>
            </div>
            <div className="d-en">{d.e}</div>
          </div>
        ))}
      </div>

      {selected && (() => {
        const d = pageItems.find((item) => item.id === selected);
        if (!d) return null;
        return (
          <div className="dict-detail">
            <div className="dict-detail-header">
              <span className="dict-detail-char" onClick={() => speak(d.s, 'zh')}>{d.s}</span>
              {d.s !== d.t && <span className="dict-detail-trad">{d.t}</span>}
              <div className="dict-detail-info">
                {d.p && <span className="dict-detail-pin">{d.p}</span>}
                {d.k && <span className="dict-detail-kr">{d.k}</span>}
                <span className="dict-detail-en">{d.e}</span>
              </div>
              <button className="dict-detail-close" onClick={() => setSelected(null)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            {isReady && !aiExplanation && !aiExplanationLoading && (
              <button className="btn" style={{ marginTop: 8, fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => generateAIExplanation(d)}>
                AI Explain
              </button>
            )}
            {aiExplanationLoading && (
              <div className="cloze-generating" style={{ marginTop: 8 }}>
                <div className="cloze-spinner" />
                <div className="cloze-generating-text">Explaining...</div>
              </div>
            )}
            {aiExplanation && (
              <div className="cloze-ai-tag" style={{ marginTop: 8, cursor: 'default', textAlign: 'left', lineHeight: 1.4 }}>
                {aiExplanation}
              </div>
            )}
            {aiExplanationError && (
              <div className="cloze-ai-error" style={{ marginTop: 4 }}>
                {aiExplanationError}
              </div>
            )}
          </div>
        );
      })()}

      {filtered.length > PAGE_SIZE && (
        <div className="pag">
          <button disabled={page === 0} onClick={() => setPage(0)}>{'\u00AB'}</button>
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>{'\u2039'}</button>
          <span className="pi">
            {page * PAGE_SIZE + 1}&ndash;{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <button disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>{'\u203A'}</button>
          <button disabled={page >= totalPages - 1} onClick={() => setPage(totalPages - 1)}>{'\u00BB'}</button>
        </div>
      )}
    </div>
  );
}
