export const LANGS = ['en', 'ja', 'ko', 'zh', 'ar', 'de', 'es', 'fr', 'it', 'pt', 'ru'];

export const LANG_NAMES = {
  en: 'English', de: 'Deutsch', es: 'Espa\u00f1ol', fr: 'Fran\u00e7ais',
  it: 'Italiano', ja: '\u65e5\u672c\u8a9e', ko: '\ud55c\uad6d\uc5b4',
  pt: 'Portugu\u00eas', ru: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', zh: '\u4e2d\u6587',
  ar: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629',
};

export const LANG_FLAGS = {
  en: '\u{1F1EC}\u{1F1E7}', de: '\u{1F1E9}\u{1F1EA}', es: '\u{1F1EA}\u{1F1F8}',
  fr: '\u{1F1EB}\u{1F1F7}', it: '\u{1F1EE}\u{1F1F9}', ja: '\u{1F1EF}\u{1F1F5}',
  ko: '\u{1F1F0}\u{1F1F7}', pt: '\u{1F1E7}\u{1F1F7}', ru: '\u{1F1F7}\u{1F1FA}',
  zh: '\u{1F1E8}\u{1F1F3}', ar: '\u{1F1F8}\u{1F1E6}',
};

export const VOICE_LOCALES = {
  en: 'en-US', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT',
  ja: 'ja-JP', ko: 'ko-KR', pt: 'pt-BR', ru: 'ru-RU', zh: 'zh-CN',
  ar: 'ar-SA',
};

export const LANG_COLORS = {
  ja: '#a78bfa', ko: '#60a5fa', zh: '#f87171', ru: '#22d3ee',
  de: '#fbbf24', es: '#fb923c', fr: '#a78bfa', it: '#34d399',
  pt: '#4ade80', en: '#94a3b8', ar: '#f59e0b',
};

export const LANG_SCRIPT = {
  ja: 'block', ko: 'block', zh: 'block',
  ar: 'block',
  ru: 'translit',
  en: 'linear', de: 'linear', es: 'linear', fr: 'linear',
  it: 'linear', pt: 'linear',
};

export const RTL_LANGS = ['ar'];

export const SRS_INTERVALS = [0, 1, 3, 7, 30];

export const DEFAULT_SETTINGS = {
  studyLangs: [],
  primaryLang: 'ja',
  sessionSize: 10,
  autoplay: true,
  showcaseLayout: null,
  theme: 'dark',
  font: 'system',
  dailyGoal: 10,
  srsIntervals: [0, 1, 3, 7, 30],
  ttsSpeed: 0.85, // 0.5 = slow, 0.85 = normal, 1.2 = fast
  fontSize: 'medium', // 'small' | 'medium' | 'large'
  // AI settings
  aiMode: 'local', // 'local' (localhost) or 'cloud'
  aiPort: 11434, // port for local Ollama — set same port in ollama-4-android
  aiCloudUrl: '', // cloud endpoint URL
  aiEndpoint: '', // resolved endpoint (computed from mode + port/url)
  aiApiKey: '', // API key for cloud endpoints
  aiModel: '', // e.g. 'llama3.1', 'gemma2', etc.
  aiEnabled: false,
};

export const ACHIEVEMENTS = [
  { id: 'first_word', title: 'First Step', desc: 'Study your first word', icon: '1', check: (s) => s.totalStudied >= 1 },
  { id: 'ten_words', title: 'Getting Started', desc: 'Study 10 words', icon: '10', check: (s) => s.totalStudied >= 10 },
  { id: 'fifty_words', title: 'Half Century', desc: 'Study 50 words', icon: '50', check: (s) => s.totalStudied >= 50 },
  { id: 'century', title: 'Century Club', desc: 'Know 100 words', icon: '100', check: (s) => s.known >= 100 },
  { id: 'five_hundred', title: 'Word Collector', desc: 'Know 500 words', icon: '500', check: (s) => s.known >= 500 },
  { id: 'thousand', title: 'Polyglot', desc: 'Know 1000 words', icon: '1K', check: (s) => s.known >= 1000 },
  { id: 'streak_3', title: 'On a Roll', desc: '3-day streak', icon: '3d', check: (s) => s.streak >= 3 },
  { id: 'streak_7', title: 'Week Warrior', desc: '7-day streak', icon: '7d', check: (s) => s.streak >= 7 },
  { id: 'streak_30', title: 'Month Master', desc: '30-day streak', icon: '30d', check: (s) => s.streak >= 30 },
  { id: 'streak_100', title: 'Unstoppable', desc: '100-day streak', icon: '100d', check: (s) => s.streak >= 100 },
  { id: 'daily_goal', title: 'Daily Champion', desc: 'Hit your daily goal', icon: '*', check: (s) => s.todayCount >= s.dailyGoal },
  { id: 'explorer', title: 'Explorer', desc: 'Study all languages', icon: 'all', check: (s) => s.langsStudied >= 9 },
];
