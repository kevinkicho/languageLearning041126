import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAI } from '../hooks/useAI';
import { LANG_NAMES } from '../utils/constants';
import { cn } from '../utils/cn';
import ChatUI from '../components/ChatUI';
import {
  buildVocabContext,
  getWeakWords,
  grammarSystemPrompt,
  conversationSystemPrompt,
  vocabReviewSystemPrompt,
} from '../services/tutorPrompts';

const MODES = [
  {
    id: 'grammar',
    label: 'Grammar',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 7h16M4 12h10M4 17h13" />
      </svg>
    ),
    desc: 'AI teaches grammar topics tailored to your level',
  },
  {
    id: 'conversation',
    label: 'Talk',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
      </svg>
    ),
    desc: 'Practice conversation in your target language',
  },
  {
    id: 'review',
    label: 'Review',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z" />
        <path d="M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z" />
      </svg>
    ),
    desc: 'Deep-dive into words you missed — etymology, stories, quotes',
  },
];

export default function AITutor() {
  const { vocab } = useData();
  const { srs } = useSRS();
  const { settings } = useSettings();
  const { stream, cancel, loading, error, isReady } = useAI();
  const navigate = useNavigate();

  const [mode, setMode] = useState(null);
  const [messages, setMessages] = useState([]);
  const systemPromptRef = useRef('');
  const lang = settings.primaryLang;
  const langName = LANG_NAMES[lang] || lang;

  // Build system prompt and kick off the session when mode is selected
  const startSession = useCallback(async (selectedMode) => {
    setMode(selectedMode);
    setMessages([]);
    cancel();

    const vocabCtx = buildVocabContext(vocab, srs, lang);
    let sysPrompt;
    let initialUserMsg;

    switch (selectedMode) {
      case 'grammar':
        sysPrompt = grammarSystemPrompt(lang, vocabCtx);
        initialUserMsg = `Start a grammar lesson for me. Pick a topic you think is most useful based on my current vocabulary level. Teach me step by step.`;
        break;
      case 'conversation':
        sysPrompt = conversationSystemPrompt(lang, vocabCtx);
        initialUserMsg = `Start a conversation with me in ${langName}. Greet me and ask me a simple question to get us talking.`;
        break;
      case 'review': {
        const weakWords = getWeakWords(vocab, srs, lang);
        if (weakWords.length === 0) {
          setMessages([{
            role: 'assistant',
            content: `Great news — you don't have any weak words right now! Keep studying and come back when you have words to review. Try "Grammar" or "Talk" mode instead.`,
          }]);
          return;
        }
        sysPrompt = vocabReviewSystemPrompt(lang, vocabCtx, weakWords);
        initialUserMsg = `Start reviewing my weak words. Pick the first 2-3 words and teach me about them — etymology, fun facts, memory hooks, and example sentences. Make them unforgettable!`;
        break;
      }
      default:
        return;
    }

    systemPromptRef.current = sysPrompt;

    // Stream the AI's opening response
    const fullMessages = [
      { role: 'system', content: sysPrompt },
      { role: 'user', content: initialUserMsg },
    ];

    // Add a placeholder assistant message for streaming
    setMessages([{ role: 'assistant', content: '' }]);

    try {
      await stream(
        fullMessages.slice(1), // useAI prepends system prompt, but we want our custom one
        (chunk, full) => {
          setMessages([{ role: 'assistant', content: full }]);
        },
      );
    } catch {
      // error is handled by useAI hook
    }
  }, [vocab, srs, lang, langName, stream, cancel]);

  // Handle user sending a message
  const handleSend = useCallback(async (text) => {
    const userMsg = { role: 'user', content: text };
    const prev = [...messages, userMsg];
    setMessages(prev);

    // Build full conversation for AI (with system prompt)
    const apiMessages = [
      { role: 'system', content: systemPromptRef.current },
      ...prev,
    ];

    // Add placeholder for streaming
    setMessages([...prev, { role: 'assistant', content: '' }]);

    try {
      const full = await stream(
        apiMessages.slice(1),
        (chunk, fullText) => {
          setMessages([...prev, { role: 'assistant', content: fullText }]);
        },
      );

      if (full) {
        setMessages([...prev, { role: 'assistant', content: full }]);
      }
    } catch {
      // Remove empty assistant message on error
      setMessages(prev);
    }
  }, [messages, stream]);

  // Reset to mode selection
  const goBack = useCallback(() => {
    cancel();
    setMode(null);
    setMessages([]);
  }, [cancel]);

  // Not configured state
  if (!isReady) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-surface2 flex items-center justify-center">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text3">
            <path d="M12 2a10 10 0 0110 10 10 10 0 01-10 10A10 10 0 012 12 10 10 0 0112 2z" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
        </div>
        <div>
          <div className="text-sm font-semibold text-text mb-1">AI Tutor not configured</div>
          <div className="text-xs text-text3 max-w-xs">
            Set up your Ollama connection in Settings to start using the AI tutor.
          </div>
        </div>
        <button
          className="btn btn-sm btn-primary"
          onClick={() => navigate('/settings')}
        >
          Go to Settings
        </button>
      </div>
    );
  }

  // Mode selection screen
  if (!mode) {
    return (
      <div className="flex flex-col gap-4 mobile:gap-3">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center',
            'bg-gradient-to-br from-accent/20 to-pink/20',
          )}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent">
              <path d="M12 2a10 10 0 0110 10 10 10 0 01-10 10A10 10 0 012 12 10 10 0 0112 2z" />
              <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-bold text-text">AI Tutor</div>
            <div className="text-xs text-text2">Choose a learning mode for {langName}</div>
          </div>
        </div>

        {/* Mode cards */}
        {MODES.map((m) => {
          const isReviewDisabled = m.id === 'review' && getWeakWords(vocab, srs, lang).length === 0;

          return (
            <button
              key={m.id}
              className={cn(
                'flex items-center gap-3.5 p-4 rounded-xl text-left transition-all',
                'bg-surface border border-border',
                'hover:border-accent/30 hover:bg-surface2 active:scale-[0.98]',
                isReviewDisabled && 'opacity-40 cursor-not-allowed hover:border-border hover:bg-surface',
              )}
              onClick={() => !isReviewDisabled && startSession(m.id)}
              disabled={isReviewDisabled}
            >
              <div className={cn(
                'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
                'bg-surface2 text-text2',
              )}>
                {m.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-text">{m.label}</div>
                <div className="text-xs text-text3 mt-0.5">{m.desc}</div>
                {isReviewDisabled && (
                  <div className="text-[0.6rem] text-amber mt-1">No weak words yet — keep studying!</div>
                )}
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text3 shrink-0">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          );
        })}

        {/* Stats context */}
        <div className="flex gap-3 mt-2 px-1">
          {[
            { label: 'Known', value: Object.values(srs).filter((s) => s.level >= 3).length, color: 'text-green' },
            { label: 'Learning', value: Object.values(srs).filter((s) => s.level >= 1 && s.level < 3).length, color: 'text-amber' },
            { label: 'Weak', value: getWeakWords(vocab, srs, lang).length, color: 'text-red' },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-1.5 text-xs text-text3">
              <span className={cn('font-bold', s.color)}>{s.value}</span>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Active chat session
  const currentMode = MODES.find((m) => m.id === mode);

  return (
    <div className="tutor-stage flex flex-col h-full mobile:h-full min-h-0">
      {/* Session header */}
      <div className={cn(
        'shrink-0 flex items-center gap-2.5 px-2 py-2',
        'border-b border-border',
        'mobile:px-1.5',
      )}>
        <button
          className="p-1.5 rounded-lg text-text3 hover:text-text hover:bg-surface2 transition-all"
          onClick={goBack}
          aria-label="Back to modes"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-text2">{currentMode?.icon}</span>
          <span className="text-xs font-semibold text-text truncate">{currentMode?.label}</span>
          <span className="text-[0.6rem] text-text3">({langName})</span>
        </div>
        <button
          className={cn(
            'px-2.5 py-1 rounded-lg text-[0.65rem] font-semibold transition-all',
            'border border-border text-text3 hover:text-accent hover:border-accent/30',
          )}
          onClick={() => startSession(mode)}
        >
          New Session
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="shrink-0 px-3 py-2 bg-red/10 border-b border-red/20 text-red text-xs">
          {error}
        </div>
      )}

      {/* Chat */}
      <ChatUI
        messages={messages.filter((m) => m.content)} // hide empty streaming placeholders
        onSend={handleSend}
        loading={loading}
        lang={lang}
        placeholder={
          mode === 'conversation'
            ? `Type in ${langName} or English...`
            : 'Ask a question or reply...'
        }
      />
    </div>
  );
}
