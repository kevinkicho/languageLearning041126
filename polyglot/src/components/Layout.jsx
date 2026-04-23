import { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { getGreeting } from '../utils/helpers';
import KeyboardShortcuts from './KeyboardShortcuts';

const BOTTOM_NAV = [
  { to: '/', label: 'Home', icon: <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /> },
  { to: '/learn', label: 'Learn', icon: <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /> },
  { to: '/review', label: 'Review', icon: <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /> },
  { to: '/tutor', label: 'Tutor', icon: <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /> },
  { to: '/more', label: 'More', icon: <><circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none" /></> },
];

const MORE_ITEMS = [
  { to: '/quiz', label: 'Quiz', icon: <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /> },
  { to: '/flashcards', label: 'Flashcards', icon: <><rect x="2" y="3" width="20" height="18" rx="2" /><path d="M12 8v8M8 12h8" /></> },
  { to: '/timed', label: 'Timed Challenge', icon: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></> },
  { to: '/type', label: 'Type Practice', icon: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" /></> },
  { to: '/cloze', label: 'Fill in the Blank', icon: <><path d="M4 7h16M4 12h10M4 17h13" /><circle cx="20" cy="17" r="2" /></> },
  { to: '/sentences', label: 'Sentence Builder', icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 17h7M14 21h7" /></> },
  { to: '/wordlists', label: 'Word Lists', icon: <><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2z" /><path d="M12 8l-4 4h3v4h2v-4h3l-4-4z" /></> },
  { to: '/explore', label: 'Explore', icon: <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /> },
  { to: '/reference', label: 'Reference', icon: <><path d="M4 19.5A2.5 2.5 0 016.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" /></> },
  { to: '/analytics', label: 'Analytics', icon: <><path d="M18 20V10M12 20V4M6 20v-6" /></> },
  { to: '/dictionary', label: 'Kanji Dictionary', icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></> },
  { to: '/settings', label: 'Settings', icon: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></> },
];

// Full sidebar nav (desktop)
const SIDEBAR_NAV = [
  { to: '/', label: 'Dashboard', icon: <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /> },
  { to: '/tutor', label: 'Tutor', icon: <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /> },
  { to: '/learn', label: 'Learn', icon: <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /> },
  { to: '/review', label: 'Review', icon: <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /> },
  { to: '/quiz', label: 'Quiz', icon: <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /> },
  { to: '/flashcards', label: 'Flash', icon: <><rect x="2" y="3" width="20" height="18" rx="2" /><path d="M12 8v8M8 12h8" /></> },
  { to: '/timed', label: 'Timed', icon: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></> },
  { to: '/type', label: 'Type', icon: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" /></> },
  { to: '/cloze', label: 'Cloze', icon: <><path d="M4 7h16M4 12h10M4 17h13" /><circle cx="20" cy="17" r="2" /></> },
  { to: '/sentences', label: 'Build', icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 17h7M14 21h7" /></> },
  { to: '/wordlists', label: 'Lists', icon: <><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2z" /><path d="M12 8l-4 4h3v4h2v-4h3l-4-4z" /></> },
  { to: '/explore', label: 'Explore', icon: <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /> },
  { to: '/reference', label: 'Ref', icon: <><path d="M4 19.5A2.5 2.5 0 016.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" /></> },
  { to: '/analytics', label: 'Stats', icon: <><path d="M18 20V10M12 20V4M6 20v-6" /></> },
  { to: '/dictionary', label: '\u6F22\u5B57', icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></> },
];

export default function Layout() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);
  const location = useLocation();
  const { vocab } = useData();
  const { dueWords, newWords, knownCount, learningCount, streak } = useSRS();

  useEffect(() => {
    setMoreOpen(false);
  }, [location]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }, []);

  // Global keyboard shortcut listener
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        setShowShortcuts((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dueCount = dueWords(vocab).length;
  const newCount = newWords(vocab).length;
  const kn = knownCount();
  const lr = learningCount();

  // Check if current path is one of the "more" items
  const isMoreActive = MORE_ITEMS.some((item) =>
    location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to)),
  );

  return (
    <div className="mobile-shell">
      {showShortcuts && <KeyboardShortcuts onClose={() => setShowShortcuts(false)} />}

      {/* Mobile top bar — compact status */}
      <div className="mobile-bar">
        <div className="mobile-bar-left">
          <span className="mobile-greeting">{getGreeting()}</span>
          {streak.count > 0 && (
            <span className="topbar-streak">{streak.count}d</span>
          )}
        </div>
        <div className="mobile-bar-right">
          <div className="topbar-stats">
            <span className="topbar-chip" style={{ '--chip-color': 'var(--green)' }}>{kn}</span>
            <span className="topbar-chip" style={{ '--chip-color': 'var(--amber)' }}>{lr}</span>
            <span className="topbar-chip" style={{ '--chip-color': 'var(--accent)' }}>{dueCount}</span>
          </div>
          <button className="mobile-settings-btn" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            {isFullscreen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile "More" sheet */}
      {moreOpen && (
        <div className="overlay" onClick={() => setMoreOpen(false)} />
      )}
      {moreOpen && (
        <div className="more-sheet">
          <div className="more-sheet-handle" />
          <div className="more-sheet-grid">
            {MORE_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `more-item${isActive ? ' active' : ''}`}
                onClick={() => setMoreOpen(false)}
              >
                <div className="more-item-icon">
                  <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    {item.icon}
                  </svg>
                </div>
                <span className="more-item-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="app">
        <aside className="sidebar desktop-only">
          <div className="sidebar-header" />
          <nav className="sidebar-nav">
            {SIDEBAR_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  {item.icon}
                </svg>
                <span className="nav-text">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-footer">
            <NavLink to="/settings" className={({ isActive }) => `settings-link${isActive ? ' active' : ''}`}>
              Settings
            </NavLink>
          </div>
        </aside>

        <main className="content">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="bottom-nav mobile-only">
        {BOTTOM_NAV.map((item) => {
          if (item.to === '/more') {
            return (
              <button
                key="more"
                className={`bottom-nav-item${moreOpen || isMoreActive ? ' active' : ''}`}
                onClick={() => setMoreOpen((o) => !o)}
              >
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  {item.icon}
                </svg>
                <span>{item.label}</span>
              </button>
            );
          }
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `bottom-nav-item${isActive ? ' active' : ''}`}
            >
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                {item.icon}
              </svg>
              <span>{item.label}</span>
              {item.to === '/review' && dueCount > 0 && (
                <span className="bottom-nav-badge">{dueCount}</span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
