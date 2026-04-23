import { useCallback, useRef, useState } from 'react';
import { VOICE_LOCALES } from '../utils/constants';
import { useSettings } from '../contexts/SettingsContext';

export function useTTS() {
  const speakingRef = useRef(null);
  const { settings } = useSettings();
  const [error, setError] = useState(null);

  const speak = useCallback((text, lang) => {
    if (!text) return;
    if (!window.speechSynthesis) {
      setError('Text-to-speech is not supported in this browser');
      return;
    }
    try {
      speechSynthesis.cancel();
      let cleaned = text;
      if (lang === 'ja') cleaned = cleaned.split('·')[0];
      const u = new SpeechSynthesisUtterance(cleaned);
      u.lang = VOICE_LOCALES[lang] || 'en-US';
      u.rate = settings.ttsSpeed || 0.85;
      u.onerror = (ev) => {
        if (ev.error && ev.error !== 'canceled' && ev.error !== 'interrupted') {
          setError(`Speech error: ${ev.error}`);
        }
      };
      setError(null);
      speechSynthesis.speak(u);
    } catch (e) {
      setError(`Speech failed: ${e.message}`);
    }
  }, [settings.ttsSpeed]);

  return { speak, error, clearError: () => setError(null) };
}
