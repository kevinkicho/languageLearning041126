import { useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { LANGS, LANG_NAMES } from '../utils/constants';
import LangDropdown from './LangDropdown';

const STEPS = [
  { key: 'welcome' },
  { key: 'languages' },
  { key: 'ready' },
];

export default function Onboarding({ onComplete }) {
  const { settings, update, toggleLang } = useSettings();
  const [step, setStep] = useState(0);

  const next = () => {
    if (step >= STEPS.length - 1) {
      localStorage.setItem('pg2_onboarded', '1');
      onComplete();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <div className="ob-overlay">
      <div className="ob-card">
        {step === 0 && (
          <>
            <div className="ob-title">Welcome to PolyGlot</div>
            <div className="ob-text">
              Learn vocabulary across 10 languages with spaced repetition.
              Words you struggle with come back more often. Words you know well
              appear less frequently.
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="ob-title">Pick your languages</div>
            <div className="ob-text">Select the languages you want to study. You can change this anytime in Settings.</div>
            <div className="ob-langs">
              {LANGS.map((l) => (
                <button
                  key={l}
                  className={`ob-lang-btn${settings.studyLangs.includes(l) ? ' active' : ''}`}
                  onClick={() => toggleLang(l)}
                >
                  <span>{LANG_NAMES[l]}</span>
                </button>
              ))}
            </div>
            <div className="ob-text" style={{ marginTop: 10, fontSize: '0.7rem' }}>
              Primary language:
            </div>
            <LangDropdown
              value={settings.primaryLang}
              langs={settings.studyLangs.filter((l) => l !== 'en')}
              onChange={(v) => update({ primaryLang: v })}
            />
          </>
        )}

        {step === 2 && (
          <>
            <div className="ob-title">You're all set!</div>
            <div className="ob-text">
              Start with <strong>Learn</strong> to discover new words, then <strong>Review</strong> to
              strengthen your memory. Try <strong>Quiz</strong>, <strong>Type Practice</strong>, and <strong>Sentence
              Builder</strong> to test yourself in different ways.
            </div>
          </>
        )}

        <div className="ob-actions">
          {step > 0 && (
            <button className="btn btn-sm" onClick={() => setStep((s) => s - 1)}>Back</button>
          )}
          <button className="btn btn-primary btn-sm" onClick={next}>
            {step >= STEPS.length - 1 ? "Let's go!" : 'Next'}
          </button>
        </div>

        <div className="ob-dots">
          {STEPS.map((_, i) => (
            <div key={i} className={`ob-dot${i === step ? ' active' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
