import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ref, onValue, set as dbSet } from 'firebase/database';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import { DEFAULT_SETTINGS, RTL_LANGS } from '../utils/constants';

const SettingsContext = createContext(null);

function loadSettings() {
  try {
    const raw = localStorage.getItem('pg2_set');
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

const NOTO_URL = 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700;800&family=Noto+Sans+JP:wght@400;600;700;800&family=Noto+Sans+KR:wght@400;600;700;800&family=Noto+Sans+SC:wght@400;600;700;800&display=swap';
let notoLinkEl = null;

function applyFontSize(size) {
  document.documentElement.setAttribute('data-fontsize', size || 'medium');
}

function applyFont(font) {
  if (font === 'noto') {
    if (!notoLinkEl) {
      notoLinkEl = document.createElement('link');
      notoLinkEl.rel = 'stylesheet';
      notoLinkEl.href = NOTO_URL;
      document.head.appendChild(notoLinkEl);
    }
    document.documentElement.setAttribute('data-font', 'noto');
  } else {
    document.documentElement.removeAttribute('data-font');
  }
}

export function SettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(loadSettings);
  const skipNextSync = useRef(false);
  const initialLoad = useRef(true);

  // Subscribe to Firebase
  useEffect(() => {
    if (!user) return;

    const settingsRef = ref(db, `users/${user.uid}/settings`);
    const unsub = onValue(settingsRef, (snap) => {
      if (snap.exists()) {
        const remote = { ...DEFAULT_SETTINGS, ...snap.val() };
        if (initialLoad.current) {
          initialLoad.current = false;
          // On first load, push local settings if no remote
          setSettings((local) => {
            const merged = { ...DEFAULT_SETTINGS, ...remote };
            localStorage.setItem('pg2_set', JSON.stringify(merged));
            return merged;
          });
        } else if (skipNextSync.current) {
          skipNextSync.current = false;
        } else {
          setSettings(remote);
          localStorage.setItem('pg2_set', JSON.stringify(remote));
        }
      } else if (initialLoad.current) {
        initialLoad.current = false;
        // No remote data — push local up
        const local = loadSettings();
        dbSet(settingsRef, local).catch(() => {});
      }
    });

    return () => {
      unsub();
      initialLoad.current = true;
    };
  }, [user]);

  // Apply theme on mount and when it changes
  useEffect(() => {
    applyTheme(settings.theme || 'dark');
  }, [settings.theme]);

  // Apply font on mount and when it changes
  useEffect(() => {
    applyFont(settings.font || 'system');
  }, [settings.font]);

  // Apply font size
  useEffect(() => {
    applyFontSize(settings.fontSize || 'medium');
  }, [settings.fontSize]);

  // Apply RTL for primary language
  useEffect(() => {
    if (RTL_LANGS.includes(settings.primaryLang)) {
      document.documentElement.setAttribute('dir', 'rtl');
    } else {
      document.documentElement.removeAttribute('dir');
    }
  }, [settings.primaryLang]);

  const update = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('pg2_set', JSON.stringify(next));
      if (user) {
        skipNextSync.current = true;
        dbSet(ref(db, `users/${user.uid}/settings`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const toggleLang = useCallback((lang) => {
    setSettings((prev) => {
      const langs = prev.studyLangs.includes(lang)
        ? prev.studyLangs.filter((l) => l !== lang)
        : [...prev.studyLangs, lang];
      const next = { ...prev, studyLangs: langs };
      localStorage.setItem('pg2_set', JSON.stringify(next));
      if (user) {
        skipNextSync.current = true;
        dbSet(ref(db, `users/${user.uid}/settings`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  return (
    <SettingsContext.Provider value={{ settings, update, toggleLang }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be inside SettingsProvider');
  return ctx;
}
