import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '../utils/cn';
import { useTTS } from '../hooks/useTTS';

/**
 * Reusable chat interface with streaming support.
 *
 * Props:
 *   messages: Array<{ role: 'user'|'assistant', content: string }>
 *   onSend: (text: string) => void
 *   loading: boolean
 *   lang: string (for TTS)
 *   placeholder?: string
 *   disabled?: boolean
 */
export default function ChatUI({ messages, onSend, loading, lang, placeholder, disabled }) {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const { speak } = useTTS();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text || loading || disabled) return;
    onSend(text);
    setInput('');
  }, [input, loading, disabled, onSend]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Messages area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-3 space-y-3 mobile:px-1 mobile:py-2">
        {messages.length === 0 && !loading && (
          <div className="flex items-center justify-center h-full text-text3 text-sm">
            Start a conversation...
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble
            key={i}
            role={msg.role}
            content={msg.content}
            lang={lang}
            onSpeak={speak}
          />
        ))}

        {loading && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex items-start gap-2 max-w-[85%]">
            <div className={cn(
              'px-3.5 py-2.5 rounded-2xl rounded-tl-sm',
              'bg-surface2 border border-border',
            )}>
              <TypingIndicator />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className={cn(
        'shrink-0 px-2 py-2 border-t border-border bg-surface/80 backdrop-blur-sm',
        'mobile:px-1.5 mobile:py-1.5',
      )}>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            className={cn(
              'flex-1 min-h-[40px] max-h-[120px] resize-none',
              'px-3.5 py-2.5 rounded-xl',
              'bg-surface2 border border-border text-text text-sm',
              'placeholder:text-text3 outline-none',
              'focus:border-accent/50 transition-colors',
              'mobile:text-[16px]', // prevent iOS zoom
            )}
            placeholder={placeholder || 'Type a message...'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={disabled || loading}
          />
          <button
            className={cn(
              'shrink-0 w-10 h-10 rounded-xl flex items-center justify-center',
              'transition-all',
              input.trim() && !loading && !disabled
                ? 'bg-accent text-white hover:bg-accent/80'
                : 'bg-surface2 text-text3 cursor-not-allowed',
            )}
            onClick={handleSend}
            disabled={!input.trim() || loading || disabled}
            aria-label="Send message"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ role, content, lang, onSpeak }) {
  const isUser = role === 'user';

  return (
    <div className={cn(
      'flex items-start gap-2',
      isUser ? 'flex-row-reverse' : 'flex-row',
      isUser ? 'ml-auto' : 'mr-auto',
      'max-w-[85%] mobile:max-w-[92%]',
    )}>
      <div className={cn(
        'px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed',
        'whitespace-pre-wrap break-words',
        isUser
          ? 'bg-accent text-white rounded-tr-sm'
          : 'bg-surface2 border border-border text-text rounded-tl-sm',
      )}>
        {content}
      </div>

      {/* TTS button for assistant messages */}
      {!isUser && content && (
        <button
          className="shrink-0 mt-1 p-1 text-text3 hover:text-accent transition-colors opacity-0 hover:opacity-100 focus:opacity-100 group-hover:opacity-100"
          onClick={() => onSpeak(content, lang)}
          aria-label="Listen"
          style={{ opacity: undefined }} // reset for CSS hover
          onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
          onMouseLeave={(e) => e.currentTarget.style.opacity = 0.3}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <path d="M15.54 8.46a5 5 0 010 7.08" />
          </svg>
        </button>
      )}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-1 items-center h-5 px-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-text3 animate-bounce"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: '0.8s' }}
        />
      ))}
    </div>
  );
}
