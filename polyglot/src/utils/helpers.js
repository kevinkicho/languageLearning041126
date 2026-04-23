export function isCJK(ch) {
  const c = ch.charCodeAt(0);
  return (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff);
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function getPhonetics(word, lang) {
  if (lang === 'ja') {
    const r = [];
    if (word.ja_furi) r.push(word.ja_furi);
    if (word.ja_roma) r.push(word.ja_roma);
    return r;
  }
  if (lang === 'ko') return word.ko_roma ? [word.ko_roma] : [];
  if (lang === 'zh') return word.zh_pin ? [word.zh_pin] : [];
  if (lang === 'ru') return word.ru_tr ? [word.ru_tr] : [];
  return [];
}

export function primaryPhonetic(word, lang) {
  return getPhonetics(word, lang)[0] || '';
}

export function findCharacters(word, charIdx) {
  if (!word) return [];
  const result = [];
  const seen = new Set();
  for (const ch of word) {
    if (isCJK(ch) && !seen.has(ch)) {
      seen.add(ch);
      const entry = charIdx[ch];
      if (entry) result.push(entry);
    }
  }
  return result.slice(0, 12);
}

export function masteryLevel(srs, id) {
  const level = srs[id]?.level ?? 0;
  if (level === 0) return 'new';
  if (level < 3) return 'learning';
  return 'known';
}

export function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getDayIndex(vocabLength) {
  return Math.floor(Date.now() / 86400000) % vocabLength;
}

export function parseGenerated(json) {
  let parsed = {};
  try {
    const arr = JSON.parse(json);
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item.id && item.sentence) {
          parsed[item.id] = item.sentence;
        }
      }
    }
    if (Object.keys(parsed).length > 0) return parsed;
  } catch {
    // AI may wrap JSON in markdown — try to extract
  }

  const match = json.match(/\[[\s\S]*\]/);
  if (match) {
    try {
      const arr = JSON.parse(match[0]);
      const map = {};
      for (const item of arr) {
        if (item.id && item.sentence) map[item.id] = item.sentence;
      }
      if (Object.keys(map).length > 0) return map;
    } catch { /* fall through */ }
  }

  console.warn('[parseGenerated] Failed to parse AI sentence response:', json.slice(0, 200));
  return {};
}
