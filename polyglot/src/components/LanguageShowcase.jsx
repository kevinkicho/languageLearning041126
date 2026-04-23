import { useMemo } from 'react';
import { useTTS } from '../hooks/useTTS';
import { useSettings } from '../contexts/SettingsContext';
import { LANGS, LANG_COLORS, LANG_SCRIPT } from '../utils/constants';
import { getPhonetics } from '../utils/helpers';
import CJKText from './CJKText';

function BlockTile({ word, lang }) {
  const { speak } = useTTS();
  const text = word[lang];
  const phonetics = getPhonetics(word, lang);
  if (!text) return null;

  return (
    <div
      className="showcase-tile showcase-block"
      style={{ '--tile-accent': LANG_COLORS[lang] }}
      onClick={() => speak(text, lang)}
    >
      <div className="showcase-block-word"><CJKText text={text} /></div>
      {phonetics.length > 0 && (
        <div className="showcase-block-ph">
          {phonetics.map((p, i) => (
            <span key={i} style={i > 0 ? { opacity: 0.35 } : undefined}>{p}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function TranslitTile({ word, lang }) {
  const { speak } = useTTS();
  const text = word[lang];
  const phonetics = getPhonetics(word, lang);
  if (!text) return null;

  return (
    <div
      className="showcase-tile showcase-translit"
      style={{ '--tile-accent': LANG_COLORS[lang] }}
      onClick={() => speak(text, lang)}
    >
      <div className="showcase-translit-word">{text}</div>
      {phonetics.length > 0 && (
        <div className="showcase-translit-ph">{phonetics[0]}</div>
      )}
    </div>
  );
}

function LinearTile({ word, lang }) {
  const { speak } = useTTS();
  const text = word[lang];
  const phonetics = getPhonetics(word, lang);
  if (!text) return null;

  return (
    <div
      className="showcase-tile showcase-linear"
      style={{ '--tile-accent': LANG_COLORS[lang] }}
      onClick={() => speak(text, lang)}
    >
      <div className="showcase-linear-word">{text}</div>
      {phonetics.length > 0 && (
        <span className="showcase-linear-ph">{phonetics[0]}</span>
      )}
      <svg className="showcase-speak" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <path d="M15.54 8.46a5 5 0 010 7.08" />
      </svg>
    </div>
  );
}

function GridTile({ word, lang }) {
  const { speak } = useTTS();
  const text = word[lang];
  const phonetics = getPhonetics(word, lang);
  const isBlock = LANG_SCRIPT[lang] === 'block';
  if (!text) return null;

  return (
    <div
      className="showcase-tile showcase-grid-tile"
      style={{ '--tile-accent': LANG_COLORS[lang] }}
      onClick={() => speak(text, lang)}
    >
      <div className={`showcase-grid-word${isBlock ? ' cjk' : ''}`}>
        {isBlock ? <CJKText text={text} /> : text}
      </div>
      {phonetics.length > 0 && (
        <div className="showcase-grid-ph">{phonetics[0]}</div>
      )}
    </div>
  );
}

function ListTile({ word, lang }) {
  const { speak } = useTTS();
  const text = word[lang];
  const ex = word[lang + '_ex'];
  const phonetics = getPhonetics(word, lang);
  const isBlock = LANG_SCRIPT[lang] === 'block';
  if (!text) return null;

  return (
    <div
      className="showcase-tile showcase-list-tile"
      style={{ '--tile-accent': LANG_COLORS[lang] }}
      onClick={() => speak(ex || text, lang)}
    >
      <div className="showcase-list-main">
        <div className={`showcase-list-word${isBlock ? ' cjk' : ''}`}>
          {isBlock ? <CJKText text={text} /> : text}
        </div>
        {phonetics.length > 0 && (
          <span className="showcase-list-ph">{phonetics[0]}</span>
        )}
      </div>
      {ex && (
        <div className={`showcase-list-ex${isBlock ? ' cjk' : ''}`}>
          {isBlock ? <CJKText text={ex} /> : ex}
        </div>
      )}
    </div>
  );
}

export default function LanguageShowcase({ word, excludeLang, layout = 'split', visibleLangs }) {
  const { settings } = useSettings();
  const { blockLangs, translitLangs, linearLangs, allLangs } = useMemo(() => {
    const block = [];
    const translit = [];
    const linear = [];
    const all = [];
    const langList = visibleLangs || settings.studyLangs || LANGS;
    for (const l of langList) {
      if (l === excludeLang || !word[l]) continue;
      all.push(l);
      const script = LANG_SCRIPT[l];
      if (script === 'block') block.push(l);
      else if (script === 'translit') translit.push(l);
      else linear.push(l);
    }
    return { blockLangs: block, translitLangs: translit, linearLangs: linear, allLangs: all };
  }, [word, excludeLang, visibleLangs, settings.studyLangs]);

  if (layout === 'grid') {
    return (
      <div className="showcase">
        <div className="showcase-uniform-grid">
          {allLangs.map((l) => (
            <GridTile key={l} word={word} lang={l} />
          ))}
        </div>
      </div>
    );
  }

  if (layout === 'list') {
    return (
      <div className="showcase">
        <div className="showcase-list">
          {allLangs.map((l) => (
            <ListTile key={l} word={word} lang={l} />
          ))}
        </div>
      </div>
    );
  }

  // Default: split layout
  return (
    <div className="showcase">
      {blockLangs.length > 0 && (
        <div className="showcase-block-grid">
          {blockLangs.map((l) => (
            <BlockTile key={l} word={word} lang={l} />
          ))}
        </div>
      )}
      {translitLangs.length > 0 && (
        <div className="showcase-translit-grid">
          {translitLangs.map((l) => (
            <TranslitTile key={l} word={word} lang={l} />
          ))}
        </div>
      )}
      {linearLangs.length > 0 && (
        <div className="showcase-linear-grid">
          {linearLangs.map((l) => (
            <LinearTile key={l} word={word} lang={l} />
          ))}
        </div>
      )}
    </div>
  );
}
