// ===== DATA =====
let DATA = { dictionary: [], vocab: [] }, vocab = [], dict = [], charIdx = {};
const LANGS = ['en', 'ja', 'ko', 'zh', 'de', 'es', 'fr', 'it', 'pt', 'ru'];
const LN = { en: 'English', de: 'Deutsch', es: 'Espa\u00f1ol', fr: 'Fran\u00e7ais', it: 'Italiano', ja: '\u65e5\u672c\u8a9e', ko: '\ud55c\uad6d\uc5b4', pt: 'Portugu\u00eas', ru: '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', zh: '\u4e2d\u6587' };
const LF = { en: '\u{1F1EC}\u{1F1E7}', de: '\u{1F1E9}\u{1F1EA}', es: '\u{1F1EA}\u{1F1F8}', fr: '\u{1F1EB}\u{1F1F7}', it: '\u{1F1EE}\u{1F1F9}', ja: '\u{1F1EF}\u{1F1F5}', ko: '\u{1F1F0}\u{1F1F7}', pt: '\u{1F1E7}\u{1F1F7}', ru: '\u{1F1F7}\u{1F1FA}', zh: '\u{1F1E8}\u{1F1F3}' };
const VL = { en: 'en-US', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', ja: 'ja-JP', ko: 'ko-KR', pt: 'pt-BR', ru: 'ru-RU', zh: 'zh-CN' };
const LC = { ja: 'var(--l-ja)', ko: 'var(--l-ko)', zh: 'var(--l-zh)', ru: 'var(--l-ru)', de: 'var(--l-de)', es: 'var(--l-es)', fr: 'var(--l-fr)', it: 'var(--l-it)', pt: 'var(--l-pt)', en: 'var(--l-en)' };
const SRS_D = [0, 1, 3, 7, 30];

let srs = {}, settings = { studyLangs: ['ja', 'ko', 'zh'], primaryLang: 'ja', sessionSize: 10 }, streakData = { count: 0, lastDate: null };
let curSec = 'dashboard';

// ===== PERSIST =====
// Writes are wrapped because localStorage can throw (private mode, quota exceeded).
// We log once per key on first failure so the app keeps running without data loss in memory.
const _storageWarned = {};
function _safeSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) {
    if (!_storageWarned[key]) {
      _storageWarned[key] = true;
      console.warn('localStorage write failed for ' + key + ' — progress won\'t persist this session:', e.message);
    }
    return false;
  }
}
function load() { try { const a = localStorage.getItem('pg2_srs'); if (a) srs = JSON.parse(a); const b = localStorage.getItem('pg2_set'); if (b) settings = { ...settings, ...JSON.parse(b) }; const c = localStorage.getItem('pg2_str'); if (c) streakData = JSON.parse(c) } catch (e) { } }
function saveSRS() { _safeSet('pg2_srs', JSON.stringify(srs)) }
function saveSet() { _safeSet('pg2_set', JSON.stringify(settings)) }
function saveStr() { _safeSet('pg2_str', JSON.stringify(streakData)) }

function updStreak() {
  const t = new Date().toDateString();
  if (streakData.lastDate === t) return;
  const y = new Date(Date.now() - 864e5).toDateString();
  streakData.count = streakData.lastDate === y ? streakData.count + 1 : 1;
  streakData.lastDate = t; saveStr();
}

// ===== SRS =====
function sLv(id) { return srs[id]?.level ?? 0 }
function mst(id) { const l = sLv(id); return l === 0 ? 'new' : l < 3 ? 'learning' : 'known' }
function dueW() { const n = Date.now(); return vocab.filter(v => { const s = srs[v.id]; return s && s.level > 0 && s.level < 4 && s.nextReview <= n }) }
function newW() { return vocab.filter(v => !srs[v.id] || srs[v.id].level === 0) }
function knCt() { return Object.values(srs).filter(s => s.level >= 3).length }
function lrCt() { return Object.values(srs).filter(s => s.level >= 1 && s.level < 3).length }

function rate(id, q) {
  if (!srs[id]) srs[id] = { level: 0, nextReview: 0, lastSeen: 0 };
  const e = srs[id], now = Date.now();
  if (q === 'again') e.level = Math.max(1, e.level - 1);
  else if (q === 'hard') e.level = Math.max(1, e.level);
  else if (q === 'good') e.level = Math.min(4, e.level + 1);
  else if (q === 'easy') e.level = Math.min(4, e.level + 2);
  e.nextReview = now + (SRS_D[e.level] || 30) * 864e5;
  e.lastSeen = now;
  saveSRS(); updStreak();
}

// ===== TTS =====
function say(text, lang, el) {
  if (!text || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = VL[lang] || 'en-US'; u.rate = 0.85;
    const clearSpeaking = () => { if (el) el.classList.remove('speaking'); };
    if (el) {
      el.classList.add('speaking');
      u.onend = clearSpeaking;
      u.onerror = (ev) => {
        clearSpeaking();
        if (ev.error && ev.error !== 'canceled' && ev.error !== 'interrupted') {
          console.warn('TTS error:', ev.error);
        }
      };
    }
    speechSynthesis.speak(u);
  } catch (e) {
    if (el) el.classList.remove('speaking');
    console.warn('TTS failed:', e.message);
  }
}

// ===== HELPERS =====
function esc(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }
function escA(s) { return (s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' ') }
function isCJK(ch) { const c = ch.charCodeAt(0); return (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3400 && c <= 0x4DBF) || (c >= 0xF900 && c <= 0xFAFF) }
function shuf(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

function getPh(v, l) {
  if (l === 'ja') { const r = []; if (v.ja_furi) r.push(v.ja_furi); if (v.ja_roma) r.push(v.ja_roma); return r }
  if (l === 'ko') return v.ko_roma ? [v.ko_roma] : [];
  if (l === 'zh') return v.zh_pin ? [v.zh_pin] : [];
  if (l === 'ru') return v.ru_tr ? [v.ru_tr] : [];
  return [];
}

function ph1(v, l) { return getPh(v, l)[0] || '' }

function findCh(word) {
  if (!word) return []; const r = [], seen = new Set();
  for (const ch of word) { if (isCJK(ch) && !seen.has(ch)) { seen.add(ch); const e = charIdx[ch]; if (e) r.push(e) } }
  return r.slice(0, 12);
}

function cw(text) {
  if (!text) return ''; let o = '';
  for (const ch of text) {
    if (isCJK(ch) && charIdx[ch]) o += `<span class="cjk" data-c="${esc(ch)}">${esc(ch)}</span>`;
    else o += esc(ch);
  } return o;
}

function pill(v, lang, opts = {}) {
  const w = v[lang]; if (!w) return '';
  const ps = getPh(v, lang), spk = opts.ex ? (v[lang + '_ex'] || w) : w;
  let phHtml = '';
  if (ps.length) { phHtml = `<span class="lp-sub">${ps.map((p, i) => `<span class="lp-ph" ${i > 0 ? 'style="opacity:0.3"' : ''}>${esc(p)}</span>`).join('')}</span>` }
  return `<span class="lp" style="--lp-accent:${LC[lang]}" onclick="event.stopPropagation();say('${escA(spk)}','${lang}',this)">
    <span class="lp-word">${opts.cjk ? cw(w) : esc(w)}</span>${phHtml}
    <svg class="lp-speak" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.08"/></svg>
  </span>`;
}

function burst(emoji) {
  const d = document.createElement('div'); d.className = 'burst'; d.textContent = emoji;
  document.body.appendChild(d); setTimeout(() => d.remove(), 800);
}

// ===== TOOLTIP =====
const ttEl = document.getElementById('tt');
let ttTO;

document.addEventListener('mouseover', e => {
  const el = e.target.closest('.cjk'); if (!el) return;
  const ch = el.dataset.c, entry = charIdx[ch]; if (!entry) return;
  clearTimeout(ttTO);
  ttEl.innerHTML = `<span class="tt-ch">${esc(entry.s)}</span>${entry.s !== entry.t ? `<span class="tt-tr">${esc(entry.t)}</span>` : ''}<div class="tt-pin">${esc(entry.p)}</div><div class="tt-en">${esc(entry.e)}</div><div class="tt-kr">${esc(entry.k)}</div>`;
  ttEl.classList.add('vis');
  const r = el.getBoundingClientRect();
  let left = r.left, top = r.bottom + 8;
  const tw = ttEl.offsetWidth, th = ttEl.offsetHeight;
  if (left + tw > window.innerWidth - 12) left = window.innerWidth - tw - 12;
  if (left < 4) left = 4;
  if (top + th > window.innerHeight - 12) top = r.top - th - 8;
  ttEl.style.left = left + 'px'; ttEl.style.top = top + 'px';
});

document.addEventListener('mouseout', e => { if (e.target.closest('.cjk')) ttTO = setTimeout(() => ttEl.classList.remove('vis'), 200) });
ttEl.addEventListener('mouseenter', () => clearTimeout(ttTO));
ttEl.addEventListener('mouseleave', () => ttEl.classList.remove('vis'));

// ===== NAV =====
function go(s) {
  curSec = s;
  document.querySelectorAll('.section').forEach(el => el.classList.remove('active'));
  document.getElementById('sec-' + s)?.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.nav === s));
  document.getElementById('sb').classList.remove('open');
  document.getElementById('ov').classList.remove('open');
  ({ dashboard: renderDash, learn: startLearn, review: startRev, quiz: renderQuizSetup, explore: renderExp, dict: renderDict, settings: renderSet })[s]?.();
}

function toggleSb() { document.getElementById('sb').classList.toggle('open'); document.getElementById('ov').classList.toggle('open') }
function updBadges() { const r = dueW().length, n = newW().length; document.getElementById('revB').textContent = r > 0 ? r : ''; document.getElementById('learnB').textContent = n > 0 ? (n > 99 ? '99+' : n) : '' }

// ===== DASHBOARD =====
function renderDash() {
  const el = document.getElementById('sec-dashboard');
  const h = new Date().getHours();
  const g = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const rv = dueW(), nw = newW(), kn = knCt(), lr = lrCt();
  const di = Math.floor(Date.now() / 864e5) % vocab.length;
  const w = vocab[di], lang = settings.primaryLang;
  const ps = getPh(w, lang);

  let pills = '';
  const show = ['en', ...settings.studyLangs.filter(l => l !== 'en')];
  show.forEach(l => { pills += pill(w, l, { cjk: true }) });

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div class="dash-hello">${g}</div>
      ${streakData.count > 0 ? `<div class="streak">${streakData.count} day streak</div>` : ''}
    </div>
    <div class="dash-sub"><b>${kn}</b> mastered &nbsp; <b>${lr}</b> learning &nbsp; <b>${rv.length}</b> to review</div>

    <div class="stats-row">
      <div class="stat"><div class="stat-n" style="color:var(--green)">${kn}</div><div class="stat-l">mastered</div></div>
      <div class="stat"><div class="stat-n" style="color:var(--amber)">${lr}</div><div class="stat-l">learning</div></div>
      <div class="stat"><div class="stat-n" style="color:var(--accent)">${rv.length}</div><div class="stat-l">review</div></div>
      <div class="stat"><div class="stat-n" style="color:var(--pink)">${nw.length}</div><div class="stat-l">new</div></div>
    </div>

    <div class="wotd">
      <div class="micro" style="margin-bottom:12px">word of the day</div>
      <div class="wotd-word" onclick="say('${escA(w[lang])}','${lang}')">${cw(w[lang])}</div>
      ${ps.map((p, i) => `<div class="wotd-ph" ${i > 0 ? 'style="opacity:0.3"' : ''}>${esc(p)}</div>`).join('')}
      <div class="wotd-en">${esc(w.en)}</div>
      <div class="wotd-pills">${pills}</div>
      ${w[lang + '_ex'] ? `<div class="wotd-ex" onclick="say('${escA(w[lang + '_ex'])}','${lang}')">${cw(w[lang + '_ex'])}</div>` : ''}
    </div>

    ${rv.length > 0 ? `<div class="act" onclick="go('review')"><div class="act-icon" style="background:rgba(251,191,36,0.08)">\u{1F504}</div><div class="act-text"><div class="act-title">${rv.length} words ready for review</div><div class="act-sub">strengthen your memory</div></div><div class="act-arrow">\u203A</div></div>` : ''}
    <div class="act" onclick="go('learn')"><div class="act-icon" style="background:var(--accent-dim)">\u{1F4D6}</div><div class="act-text"><div class="act-title">Learn new words</div><div class="act-sub">${nw.length} undiscovered</div></div><div class="act-arrow">\u203A</div></div>
    <div class="act" onclick="go('quiz')"><div class="act-icon" style="background:rgba(232,112,154,0.08)">\u{1F9E0}</div><div class="act-text"><div class="act-title">Test yourself</div><div class="act-sub">multiple choice quiz</div></div><div class="act-arrow">\u203A</div></div>
  `;
}

// ===== LEARN =====
let learnQ = [], learnI = 0, learnS = 0;

function startLearn() {
  const nw = newW();
  if (!nw.length) { document.getElementById('sec-learn').innerHTML = `<div class="empty"><div class="empty-icon">\u{1F389}</div><div style="font-size:0.88rem">You've seen every word!<br><a href="#" onclick="go('review');return false" style="color:var(--accent)">Review</a> instead</div></div>`; return }
  learnQ = shuf(nw).slice(0, settings.sessionSize); learnI = 0; learnS = 0;
  renderLearn();
}

function renderLearn() {
  const el = document.getElementById('sec-learn');
  if (learnI >= learnQ.length) {
    burst('\u{1F31F}');
    el.innerHTML = `<div style="text-align:center;padding:50px 0;animation:popIn 0.3s ease"><div style="font-size:2.5rem;margin-bottom:10px">\u{1F31F}</div><div class="sec-t">Session Complete</div><div class="sec-s">${learnQ.length} new words discovered</div><div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-primary btn-lg" onclick="startLearn()">Learn More</button><button class="btn btn-lg" onclick="go('dashboard')">Dashboard</button></div></div>`;
    updBadges(); return;
  }

  const v = learnQ[learnI], lang = settings.primaryLang;
  const steps = buildSteps(v, lang);
  const pct = ((learnI / learnQ.length) * 100).toFixed(0);
  const step = Math.min(learnS, steps.length - 1);
  const isLast = learnS >= steps.length - 1;

  el.innerHTML = `
    <div class="learn-bar"><span class="learn-counter">${learnI + 1} of ${learnQ.length}</span><button class="btn btn-sm btn-ghost" onclick="go('dashboard')">Exit</button></div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="stage">${steps[step]}</div>
    <div class="learn-actions">
      ${!isLast ?
      `<button class="btn btn-primary btn-lg" onclick="learnS++;renderLearn()">Continue</button>` :
      `<div class="micro" style="margin-bottom:10px">how well did you learn this?</div>
         <div class="rate">
           <button class="btn btn-red" onclick="rateNext(${v.id},'again')">Again</button>
           <button class="btn btn-amber" onclick="rateNext(${v.id},'hard')">Hard</button>
           <button class="btn btn-primary" onclick="rateNext(${v.id},'good')">Good</button>
           <button class="btn btn-green" onclick="rateNext(${v.id},'easy')">Easy</button>
         </div>`
    }
    </div>
  `;
}

function buildSteps(v, lang) {
  const ps = getPh(v, lang), steps = [];

  let s1 = `<div class="big-word" onclick="say('${escA(v[lang])}','${lang}')">${cw(v[lang])}</div>`;
  if (ps.length) s1 += `<div class="ph-stack">${ps.map((p, i) => `<div class="${i ? 'ph-alt' : 'ph-main'}">${esc(p)}</div>`).join('')}</div>`;
  s1 += `<div class="en-text blur" onclick="this.classList.add('on')">${esc(v.en)}</div><div class="hint">tap to peek at meaning</div>`;
  steps.push(s1);

  let s2 = `<div class="big-word" onclick="say('${escA(v[lang])}','${lang}')">${cw(v[lang])}</div>`;
  if (ps.length) s2 += `<div class="ph-stack">${ps.map((p, i) => `<div class="${i ? 'ph-alt' : 'ph-main'}">${esc(p)}</div>`).join('')}</div>`;
  s2 += `<div class="en-text">${esc(v.en)}</div>`;
  if (v[lang + '_ex']) {
    const exPh = lang === 'ja' ? v.ja_roma : lang === 'zh' ? v.zh_pin : lang === 'ko' ? v.ko_roma : lang === 'ru' ? v.ru_tr : '';
    s2 += `<div class="ex-box" onclick="say('${escA(v[lang + '_ex'])}','${lang}',this)">
      <div class="ex-main">${cw(v[lang + '_ex'])}</div>
      ${exPh ? `<div class="ex-ph">${esc(exPh)}</div>` : ''}
      <div class="ex-en">${esc(v.en_ex)}</div>
    </div>`;
  }
  steps.push(s2);

  const chars = findCh(v[lang] || v.zh || v.ja);
  if (chars.length) {
    let s3 = `<div class="micro" style="margin-bottom:16px">character breakdown</div>`;
    s3 += `<div style="font-size:2.2rem;font-weight:800;margin-bottom:16px;cursor:pointer" onclick="say('${escA(v[lang])}','${lang}')">${cw(v[lang])}</div>`;
    s3 += `<div class="ch-grid">${chars.map(ch => `<div class="ch-card" onclick="say('${escA(ch.s)}','zh',this)"><div class="ch-char">${esc(ch.s)}</div><div class="ch-pin">${esc(ch.p)}</div><div class="ch-en">${esc(ch.e.split(',')[0].trim())}</div></div>`).join('')}</div>`;
    steps.push(s3);
  }

  if (settings.studyLangs.length > 0) {
    let s4 = `<div class="micro" style="margin-bottom:14px">across your languages</div>`;
    s4 += `<div style="font-size:1rem;color:var(--text2);margin-bottom:12px">${esc(v.en)}</div>`;
    s4 += `<div class="lg">`;
    [lang, ...settings.studyLangs.filter(l => l !== lang)].forEach(l => {
      if (!v[l]) return;
      const lps = getPh(v, l);
      s4 += `<div class="lg-item" style="--lg-accent:${LC[l]}" onclick="say('${escA(v[l])}','${l}',this)">
        <div class="lg-word">${cw(v[l])}</div>
        ${lps.map((p, i) => `<div class="lg-ph" ${i > 0 ? 'style="opacity:0.3"' : ''}>${esc(p)}</div>`).join('')}
        ${v[l + '_ex'] ? `<div class="lg-ex">${esc(v[l + '_ex'])}</div>` : ''}
      </div>`;
    });
    s4 += `</div>`;
    steps.push(s4);
  }

  let s5 = `<div class="micro" style="margin-bottom:12px">complete overview</div>`;
  s5 += `<div style="font-size:1.6rem;font-weight:700;margin-bottom:2px;cursor:pointer" onclick="say('${escA(v[lang])}','${lang}')">${cw(v[lang])}</div>`;
  if (ps.length) s5 += `<div style="font-size:0.72rem;color:var(--green);opacity:0.5;margin-bottom:8px">${esc(ps[0])}</div>`;
  s5 += `<div style="color:var(--text3);font-size:0.85rem;margin-bottom:14px">${esc(v.en)}</div>`;
  s5 += `<div class="lg" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">`;
  LANGS.forEach(l => {
    if (!v[l] || l === 'en') return;
    const lps = getPh(v, l);
    s5 += `<div class="lg-item" style="--lg-accent:${LC[l]}" onclick="say('${escA(v[l])}','${l}',this)"><div class="lg-word">${cw(v[l])}</div>${lps.length ? `<div class="lg-ph">${esc(lps[0])}</div>` : ''}</div>`;
  });
  s5 += `</div>`;
  if (v.html && v.html.replace(/<[^>]*>/g, '').trim()) s5 += `<div class="notes">${v.html}</div>`;
  steps.push(s5);

  return steps;
}

function rateNext(id, q) { rate(id, q); if (q === 'easy') burst('\u{1F525}'); learnI++; learnS = 0; renderLearn() }

// ===== REVIEW =====
let rvQ = [], rvI = 0, rvShow = false;

function startRev() {
  const due = dueW();
  if (!due.length) { document.getElementById('sec-review').innerHTML = `<div class="empty"><div class="empty-icon">\u2705</div><div style="font-size:0.88rem">All caught up!<br><a href="#" onclick="go('learn');return false" style="color:var(--accent)">Learn new words</a></div></div>`; return }
  rvQ = shuf(due).slice(0, 30); rvI = 0; rvShow = false;
  renderRev();
}

function renderRev() {
  const el = document.getElementById('sec-review');
  if (rvI >= rvQ.length) {
    burst('\u{1F4AA}');
    el.innerHTML = `<div style="text-align:center;padding:50px 0;animation:popIn 0.3s ease"><div style="font-size:2.5rem;margin-bottom:10px">\u{1F4AA}</div><div class="sec-t">Review Complete</div><div class="sec-s">${rvQ.length} words reviewed</div><button class="btn btn-primary btn-lg" onclick="go('dashboard')">Dashboard</button></div>`;
    updBadges(); return;
  }

  const v = rvQ[rvI], lang = settings.primaryLang;
  const ps = getPh(v, lang);
  const pct = ((rvI / rvQ.length) * 100).toFixed(0);

  let ans = '';
  if (rvShow) {
    ans = `<div class="rev-sep"></div><div>
      <div class="rev-ans-word">${esc(v.en)}</div>
      ${v[lang + '_ex'] ? `<div class="ex-box" onclick="say('${escA(v[lang + '_ex'])}','${lang}',this)" style="margin:12px auto;max-width:380px"><div class="ex-main">${cw(v[lang + '_ex'])}</div><div class="ex-en">${esc(v.en_ex)}</div></div>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:10px">
        ${settings.studyLangs.filter(l => l !== lang).map(l => pill(v, l, { cjk: true })).join('')}
      </div>
    </div>`;
  }

  el.innerHTML = `
    <div class="learn-bar"><span class="learn-counter">${rvI + 1} of ${rvQ.length}</span><button class="btn btn-sm btn-ghost" onclick="go('dashboard')">Exit</button></div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    <div class="rev-card">
      <div class="rev-q">what does this mean?</div>
      <div class="rev-word" onclick="say('${escA(v[lang])}','${lang}')">${cw(v[lang])}</div>
      ${ps.length ? `<div class="rev-ph">${ps.map((p, i) => `<span ${i > 0 ? 'style="opacity:0.3;margin-left:10px"' : ''}>${esc(p)}</span>`).join('')}</div>` : ''}
      ${ans}
    </div>
    ${!rvShow ?
      `<div class="learn-actions"><button class="btn btn-primary btn-lg" onclick="rvShow=true;renderRev()">Reveal</button></div>` :
      `<div class="rate" style="margin-top:4px">
        <button class="btn btn-red" onclick="rate(${v.id},'again');rvI++;rvShow=false;renderRev()">Again</button>
        <button class="btn btn-amber" onclick="rate(${v.id},'hard');rvI++;rvShow=false;renderRev()">Hard</button>
        <button class="btn btn-primary" onclick="rate(${v.id},'good');rvI++;rvShow=false;renderRev()">Good</button>
        <button class="btn btn-green" onclick="rate(${v.id},'easy');rvI++;rvShow=false;renderRev()">Easy</button>
      </div>`
    }
  `;
}

// ===== QUIZ =====
let qPool = [], qI = 0, qSc = 0, qRes = [], qAns = false, qF = '', qT = '';

function renderQuizSetup() {
  const el = document.getElementById('sec-quiz'), lang = settings.primaryLang;
  el.innerHTML = `
    <div class="sec-t">Quiz</div>
    <div class="sec-s">test your knowledge</div>
    <div class="set-card">
      <div class="set-row"><label>Question in</label><select class="set-select" id="qF">${LANGS.map(l => `<option value="${l}" ${l === lang ? 'selected' : ''}>${LN[l]}</option>`).join('')}</select></div>
      <div class="set-row"><label>Answer in</label><select class="set-select" id="qT">${LANGS.map(l => `<option value="${l}" ${l === 'en' ? 'selected' : ''}>${LN[l]}</option>`).join('')}</select></div>
      <div class="set-row"><label>Questions</label><select class="set-select" id="qN"><option value="5">5</option><option value="10" selected>10</option><option value="20">20</option><option value="50">50</option></select></div>
      <div class="set-row"><label>Source</label><select class="set-select" id="qS"><option value="all">All words</option><option value="learning">Learning</option><option value="known">Known</option></select></div>
      <div style="margin-top:14px"><button class="btn btn-primary btn-lg" onclick="startQuiz()">Start</button></div>
    </div>
  `;
}

function startQuiz() {
  qF = document.getElementById('qF').value; qT = document.getElementById('qT').value;
  const n = +document.getElementById('qN').value, src = document.getElementById('qS').value;
  let pool = vocab.filter(v => v[qF] && v[qT]);
  if (src === 'learning') pool = pool.filter(v => { const l = sLv(v.id); return l >= 1 && l < 3 });
  if (src === 'known') pool = pool.filter(v => sLv(v.id) >= 3);
  if (pool.length < 4) { document.getElementById('sec-quiz').innerHTML = `<div class="empty"><div class="empty-icon">\u{1F914}</div><div style="font-size:0.88rem">Not enough words. Try "All words".</div></div>`; return }
  qPool = shuf(pool).slice(0, n); qI = 0; qSc = 0; qRes = []; qAns = false;
  renderQ();
}

function renderQ() {
  const el = document.getElementById('sec-quiz');
  if (qI >= qPool.length) { renderQEnd(); return }

  const v = qPool[qI], ps = getPh(v, qF);
  const wrongs = shuf(vocab.filter(w => w[qT] && w.id !== v.id)).slice(0, 3);
  const opts = shuf([...wrongs.map(w => ({ t: w[qT], ph: ph1(w, qT), ok: false })), { t: v[qT], ph: ph1(v, qT), ok: true }]);
  const keys = ['A', 'B', 'C', 'D'];

  let dots = ''; for (let i = 0; i < qPool.length; i++) { let c = 'q-dot'; if (i < qRes.length) c += qRes[i] ? ' ok' : ' no'; else if (i === qI) c += ' now'; dots += `<div class="${c}"></div>` }

  el.innerHTML = `
    <div class="q-dots">${dots}</div>
    <div class="q-card">
      <div class="q-word" onclick="say('${escA(v[qF])}','${qF}')">${cw(v[qF])}</div>
      ${ps.length ? `<div class="q-ph">${ps.map((p, i) => `<span ${i > 0 ? 'style="opacity:0.3;margin-left:8px"' : ''}>${esc(p)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="q-opts" id="qO">
      ${opts.map((o, i) => `<div class="q-opt" data-ok="${o.ok}" onclick="qAnsF(this)">
        <span class="q-key">${keys[i]}</span>
        <span class="q-opt-word">${esc(o.t)}</span>
        ${o.ph ? `<span class="q-opt-ph">${esc(o.ph)}</span>` : ''}
      </div>`).join('')}
    </div>
  `;
}

function qAnsF(el) {
  if (qAns) return; qAns = true;
  const ok = el.dataset.ok === 'true', v = qPool[qI];
  if (ok) { el.classList.add('correct'); qSc++; qRes.push(true); rate(v.id, 'good') }
  else {
    el.classList.add('wrong'); qRes.push(false); rate(v.id, 'again');
    document.querySelectorAll('.q-opt').forEach(o => { if (o.dataset.ok === 'true') o.classList.add('correct'); else o.classList.add('done') })
  }
  document.querySelectorAll('.q-opt').forEach(o => { if (!o.classList.contains('correct') && !o.classList.contains('wrong')) o.classList.add('done') });
  setTimeout(() => { qI++; qAns = false; renderQ() }, ok ? 500 : 1200);
}

function renderQEnd() {
  const el = document.getElementById('sec-quiz'), pct = Math.round((qSc / qPool.length) * 100);
  if (pct >= 80) burst('\u{1F389}');
  const missed = qPool.filter((_, i) => !qRes[i]);

  let mHtml = '';
  if (missed.length) {
    mHtml = `<div style="margin-top:16px;text-align:left"><div class="missed-title">words to practice</div>`;
    missed.forEach(v => { mHtml += `<div class="missed-item" onclick="say('${escA(v[qF])}','${qF}')"><span>${cw(v[qF])} ${ph1(v, qF) ? `<span style="font-size:0.68rem;color:var(--green);opacity:0.5">${esc(ph1(v, qF))}</span>` : ''}</span><span class="missed-right" onclick="event.stopPropagation();say('${escA(v[qT])}','${qT}')">${esc(v[qT])}</span></div>` });
    mHtml += `</div>`;
  }

  el.innerHTML = `<div class="qr">
    <div class="qr-score">${pct}%</div>
    <div class="qr-label">${pct >= 80 ? 'Great work!' : pct >= 50 ? 'Keep going!' : 'Don\'t give up!'}</div>
    <div class="qr-stats"><div><div class="n" style="color:var(--green)">${qSc}</div><div class="l">correct</div></div><div><div class="n" style="color:var(--red)">${qPool.length - qSc}</div><div class="l">missed</div></div></div>
    ${mHtml}
    <div style="margin-top:20px;display:flex;gap:8px;justify-content:center"><button class="btn btn-primary" onclick="renderQuizSetup()">New Quiz</button><button class="btn" onclick="go('dashboard')">Dashboard</button></div>
  </div>`;
  updBadges();
}

// Keyboard
document.addEventListener('keydown', e => {
  if (curSec === 'quiz' && !qAns && qPool.length && qI < qPool.length) { const m = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 }; const i = m[e.key.toLowerCase()]; if (i !== undefined) { const o = document.querySelectorAll('.q-opt'); if (o[i]) qAnsF(o[i]) } }
  if (curSec === 'review' && !rvShow && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); rvShow = true; renderRev() }
  if (curSec === 'learn' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); const b = document.querySelector('.learn-actions .btn-primary'); if (b) b.click() }
});

// ===== EXPLORE =====
let eQ = '', ePg = 0, eExp = null; const EP = 25;

function renderExp() {
  const el = document.getElementById('sec-explore');
  el.innerHTML = `
    <div class="sec-t">Explore</div>
    <div class="exp-wrap"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input class="exp-input" id="eI" placeholder="Search any language, phonetic, meaning..." value="${esc(eQ)}" oninput="eQ=this.value;ePg=0;eExp=null;renderEL()"></div>
    <div id="eL"></div><div id="eP" class="pag"></div>
  `; renderEL();
}

function filtE() {
  if (!eQ) return vocab; const q = eQ.toLowerCase();
  return vocab.filter(v => {
    for (const l of LANGS) { if (v[l]?.toLowerCase().includes(q)) return true; if (v[l + '_ex']?.toLowerCase().includes(q)) return true }
    return (v.ja_furi?.toLowerCase().includes(q)) || (v.ja_roma?.toLowerCase().includes(q)) || (v.ko_roma?.toLowerCase().includes(q)) || (v.ru_tr?.toLowerCase().includes(q)) || (v.zh_pin?.toLowerCase().includes(q));
  });
}

function renderEL() {
  const f = filtE(), total = f.length, pages = Math.ceil(total / EP), start = ePg * EP, page = f.slice(start, start + EP);
  const c = document.getElementById('eL'); c.innerHTML = '';
  if (!page.length) { c.innerHTML = `<div class="empty"><div style="font-size:0.88rem">No results</div></div>`; document.getElementById('eP').innerHTML = ''; return }

  const sl = settings.studyLangs.length ? settings.studyLangs : ['ja', 'zh'];

  page.forEach(v => {
    const isE = eExp === v.id;
    const card = document.createElement('div');
    card.className = 'exp-card' + (isE ? ' expanded' : '');

    let wHtml = sl.map(l => {
      if (!v[l]) return '';
      const p = ph1(v, l);
      return `<span class="exp-w" onclick="event.stopPropagation();say('${escA(v[l])}','${l}',this)">${esc(v[l])}${p ? `<span class="exp-w-ph">${esc(p)}</span>` : ''}</span>`;
    }).join('');

    let dHtml = '';
    if (isE) {
      dHtml = `<div class="exp-detail"><div class="lg">`;
      LANGS.forEach(l => {
        if (!v[l]) return;
        const ps = getPh(v, l);
        dHtml += `<div class="lg-item" style="--lg-accent:${LC[l]}" onclick="say('${escA(v[l])}','${l}',this)"><div class="lg-word">${cw(v[l])}</div>${ps.map(p => `<div class="lg-ph">${esc(p)}</div>`).join('')}${v[l + '_ex'] ? `<div class="lg-ex">${esc(v[l + '_ex'])}</div>` : ''}</div>`;
      });
      dHtml += `</div>`;
      const chars = findCh(v.ja || v.zh);
      if (chars.length) {
        dHtml += `<div style="margin-top:12px"><div class="micro" style="margin-bottom:6px">characters</div><div class="ch-grid" style="justify-content:flex-start">${chars.map(ch => `<div class="ch-card" onclick="say('${escA(ch.s)}','zh',this)"><div class="ch-char">${esc(ch.s)}</div><div class="ch-pin">${esc(ch.p)}</div><div class="ch-en">${esc(ch.e.split(',')[0].trim())}</div></div>`).join('')}</div></div>`;
      }
      if (v.html && v.html.replace(/<[^>]*>/g, '').trim()) dHtml += `<div class="notes">${v.html}</div>`;
      dHtml += `</div>`;
    }

    card.innerHTML = `<div class="exp-head" onclick="eExp=eExp===${v.id}?null:${v.id};renderEL()"><span class="exp-en">${esc(v.en)}</span><div class="exp-words">${wHtml}</div><span class="m-dot m-${mst(v.id)}"></span></div>${dHtml}`;
    c.appendChild(card);
  });

  document.getElementById('eP').innerHTML = total > EP ? `
    <button onclick="ePg=0;eExp=null;renderEL()" ${ePg === 0 ? 'disabled' : ''}>\u00AB</button>
    <button onclick="ePg--;eExp=null;renderEL()" ${ePg === 0 ? 'disabled' : ''}>\u2039</button>
    <span class="pi">${start + 1}\u2013${Math.min(start + EP, total)} of ${total}</span>
    <button onclick="ePg++;eExp=null;renderEL()" ${ePg >= pages - 1 ? 'disabled' : ''}>\u203A</button>
    <button onclick="ePg=${pages - 1};eExp=null;renderEL()" ${ePg >= pages - 1 ? 'disabled' : ''}>\u00BB</button>
  ` : '';
}

// ===== DICTIONARY =====
let dQ = '', dPg = 0; const DP = 48;

function renderDict() {
  const el = document.getElementById('sec-dict');
  el.innerHTML = `
    <div class="sec-t">Characters</div>
    <div class="sec-s">${dict.length.toLocaleString()} entries</div>
    <div class="exp-wrap"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input class="exp-input" id="dI" placeholder="Character, pinyin, meaning, Korean..." value="${esc(dQ)}" oninput="dQ=this.value;dPg=0;renderDL()"></div>
    <div id="dL" class="dict-grid"></div><div id="dP" class="pag"></div>
  `; renderDL();
}

function filtD() { if (!dQ) return dict; const q = dQ.toLowerCase(); return dict.filter(d => d.s.includes(q) || d.t.includes(q) || d.p.toLowerCase().includes(q) || d.e.toLowerCase().includes(q) || d.k.toLowerCase().includes(q)) }

function renderDL() {
  const f = filtD(), total = f.length, pages = Math.ceil(total / DP), start = dPg * DP, page = f.slice(start, start + DP);
  const c = document.getElementById('dL'); c.innerHTML = '';
  page.forEach(d => {
    const card = document.createElement('div');
    card.className = 'd-card';
    card.onclick = () => say(d.s, 'zh', card);
    card.innerHTML = `<div class="d-top"><span class="d-ch">${esc(d.s)}</span>${d.s !== d.t ? `<span class="d-tr">${esc(d.t)}</span>` : ''}</div><div class="d-pin">${esc(d.p)}</div><div class="d-en">${esc(d.e)}</div><div class="d-kr">${esc(d.k)}</div>`;
    c.appendChild(card);
  });
  document.getElementById('dP').innerHTML = total > DP ? `
    <button onclick="dPg=0;renderDL()" ${dPg === 0 ? 'disabled' : ''}>\u00AB</button>
    <button onclick="dPg--;renderDL()" ${dPg === 0 ? 'disabled' : ''}>\u2039</button>
    <span class="pi">${start + 1}\u2013${Math.min(start + DP, total)} of ${total}</span>
    <button onclick="dPg++;renderDL()" ${dPg >= pages - 1 ? 'disabled' : ''}>\u203A</button>
    <button onclick="dPg=${pages - 1};renderDL()" ${dPg >= pages - 1 ? 'disabled' : ''}>\u00BB</button>
  ` : '';
}

// ===== SETTINGS =====
function renderSet() {
  const el = document.getElementById('sec-settings');
  el.innerHTML = `
    <div class="sec-t">Settings</div>
    <div class="set-card">
      <div class="set-title">Study Languages</div>
      <div class="set-langs">${LANGS.filter(l => l !== 'en').map(l => `<div class="set-lang"><input type="checkbox" id="sl_${l}" ${settings.studyLangs.includes(l) ? 'checked' : ''} onchange="togLang('${l}')"><label for="sl_${l}">${LN[l]}</label></div>`).join('')}</div>
    </div>
    <div class="set-card">
      <div class="set-title">Primary Language</div>
      <div class="set-sub">main language for learn mode</div>
      <select class="set-select" onchange="settings.primaryLang=this.value;saveSet()">${LANGS.filter(l => l !== 'en').map(l => `<option value="${l}" ${settings.primaryLang === l ? 'selected' : ''}>${LN[l]}</option>`).join('')}</select>
    </div>
    <div class="set-card">
      <div class="set-title">Words Per Session</div>
      <select class="set-select" onchange="settings.sessionSize=+this.value;saveSet()">${[5, 10, 15, 20, 30].map(n => `<option value="${n}" ${settings.sessionSize === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
    </div>
    <div class="set-card">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" onclick="if(confirm('Reset all progress?')){srs={};saveSRS();updBadges();renderSet()}">Reset Progress</button>
        <button class="btn btn-sm" onclick="xport()">Export</button>
      </div>
    </div>
  `;
}

function togLang(l) { const i = settings.studyLangs.indexOf(l); if (i >= 0) settings.studyLangs.splice(i, 1); else settings.studyLangs.push(l); saveSet() }
function xport() { const b = new Blob([JSON.stringify({ srs, settings, streakData, date: new Date().toISOString() }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'polyglot.json'; a.click() }

// ===== INIT =====
load();
fetch('vocab041126-default-rtdb-export.json').then(r => r.json()).then(d => {
  DATA = d;
  dict = d.dictionary.filter(e => e !== null);
  vocab = Object.values(d.vocab).filter(e => e !== null);
  dict.forEach(e => { charIdx[e.s] = e; if (e.t !== e.s) charIdx[e.t] = e });
  updBadges(); renderDash();
});
