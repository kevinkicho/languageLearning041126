import { useTTS } from '../hooks/useTTS';
import { LANG_COLORS } from '../utils/constants';
import { getPhonetics } from '../utils/helpers';
import CJKText from './CJKText';

export default function LanguagePill({ word, lang, cjk = false, showExample = false }) {
  const { speak } = useTTS();
  const text = word[lang];
  if (!text) return null;

  const phonetics = getPhonetics(word, lang);
  const speakText = showExample ? (word[lang + '_ex'] || text) : text;
  const color = LANG_COLORS[lang] || '#94a3b8';
  const isCJKLang = ['ja', 'ko', 'zh'].includes(lang);

  return (
    <span
      className={`lp${isCJKLang ? ' lp-cjk' : ''}`}
      style={{ '--lp-accent': color }}
      onClick={(e) => {
        e.stopPropagation();
        speak(speakText, lang);
      }}
    >
      <span className="lp-word">
        {cjk ? <CJKText text={text} /> : text}
      </span>
      {phonetics.length > 0 && (
        <span className="lp-sub">
          {phonetics.map((p, i) => (
            <span key={i} className="lp-ph" style={i > 0 ? { opacity: 0.3 } : undefined}>
              {p}
            </span>
          ))}
        </span>
      )}
      <svg className="lp-speak" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <path d="M15.54 8.46a5 5 0 010 7.08" />
      </svg>
    </span>
  );
}
