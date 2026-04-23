import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { useSRS } from '../contexts/SRSContext';
import { LANGS, LANG_NAMES, SRS_INTERVALS } from '../utils/constants';
import { ai } from '../services/ai';
import LangDropdown from '../components/LangDropdown';

function AccountSection() {
  const { user, loginWithGoogle, loginWithEmail, signupWithEmail, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isAnonymous = user?.isAnonymous;
  const displayName = user?.displayName || user?.email;

  const handleEmail = async () => {
    if (!email || !password) return;
    setError('');
    setBusy(true);
    try {
      if (mode === 'signup') await signupWithEmail(email, password);
      else await loginWithEmail(email, password);
    } catch (e) {
      setError(e.message?.replace('Firebase: ', '') || 'Something went wrong');
    }
    setBusy(false);
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (e) {
      setError(e.message?.replace('Firebase: ', '') || 'Something went wrong');
    }
    setBusy(false);
  };

  if (!isAnonymous && displayName) {
    return (
      <div className="set-card">
        <div className="set-row-inline">
          <div>
            <div className="set-title">Account</div>
            <div className="set-sub" style={{ marginBottom: 0 }}>Signed in as <strong>{displayName}</strong></div>
          </div>
          <button className="btn btn-sm" onClick={logout}>Sign Out</button>
        </div>
      </div>
    );
  }

  return (
    <div className="set-card">
      <div className="set-title">Account</div>
      <div className="set-sub">
        {isAnonymous
          ? 'Sign in to sync your progress across devices'
          : 'Link an account to keep your data'}
      </div>
      <button className="btn btn-google" onClick={handleGoogle} disabled={busy}>
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        Continue with Google
      </button>
      <div className="set-divider"><span>or</span></div>
      <div className="set-auth-form">
        <input type="email" className="set-input" placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} />
        <input type="password" className="set-input" placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleEmail()} />
        <button className="btn btn-primary btn-sm" onClick={handleEmail} disabled={busy}>
          {mode === 'signup' ? 'Create Account' : 'Sign In'}
        </button>
      </div>
      <button className="set-mode-toggle"
        onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
        {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
      </button>
      {error && <div className="set-error">{error}</div>}
    </div>
  );
}

function ToggleGroup({ value, options, onChange }) {
  return (
    <div className="set-toggle-group">
      {options.map((opt) => (
        <button
          key={opt.value}
          className={`set-tog${value === opt.value ? ' active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.icon && <span className="set-tog-icon">{opt.icon}</span>}
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function SRSSettings() {
  const { settings, update } = useSettings();
  const [expanded, setExpanded] = useState(false);
  const intervals = settings.srsIntervals || SRS_INTERVALS;

  const updateInterval = (idx, val) => {
    const next = [...intervals];
    next[idx] = Math.max(0, parseInt(val) || 0);
    update({ srsIntervals: next });
  };

  return (
    <div className="set-card">
      <div className="set-row-inline" onClick={() => setExpanded(!expanded)} style={{ cursor: 'pointer' }}>
        <div>
          <div className="set-title" style={{ marginBottom: 0 }}>Spaced Repetition</div>
          <div className="set-sub" style={{ marginBottom: 0 }}>review intervals per level</div>
        </div>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', opacity: 0.4 }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>
      {expanded && (
        <>
          <div className="srs-intervals" style={{ marginTop: 12 }}>
            {intervals.map((val, i) => (
              <div key={i} className="srs-interval-row">
                <label>Lv {i}</label>
                <input
                  type="number"
                  className="set-input srs-input"
                  value={val}
                  onChange={(e) => updateInterval(i, e.target.value)}
                  min="0"
                />
                <span className="srs-unit">days</span>
              </div>
            ))}
          </div>
          <button className="btn btn-sm" style={{ marginTop: 8 }}
            onClick={() => update({ srsIntervals: [...SRS_INTERVALS] })}>
            Reset to Default
          </button>
        </>
      )}
    </div>
  );
}

function AISettings() {
  const { settings, update } = useSettings();
  const [expanded, setExpanded] = useState(false);
  const [connStatus, setConnStatus] = useState(null); // null | 'testing' | 'ok' | 'fail'
  const [models, setModels] = useState([]);

  const isLocal = (settings.aiMode || 'local') === 'local';
  const port = settings.aiPort || 11434;

  // Derive the actual endpoint from mode + port/url
  const resolvedEndpoint = isLocal
    ? `http://localhost:${port}`
    : (settings.aiCloudUrl || '');

  const testConnection = async () => {
    setConnStatus('testing');
    ai.configure({
      endpoint: resolvedEndpoint,
      apiKey: isLocal ? '' : settings.aiApiKey,
      model: settings.aiModel,
    });
    const ok = await ai.testConnection();
    setConnStatus(ok ? 'ok' : 'fail');

    if (ok) {
      const m = await ai.listModels();
      setModels(m);
      // Auto-enable on successful connection
      if (!settings.aiEnabled) update({ aiEnabled: true });
    }
  };

  // Sync resolved endpoint back to aiEndpoint so the rest of the app uses it
  useEffect(() => {
    if (resolvedEndpoint && resolvedEndpoint !== settings.aiEndpoint) {
      update({ aiEndpoint: resolvedEndpoint });
    }
  }, [resolvedEndpoint]);

  // Auto-fetch models when endpoint changes
  useEffect(() => {
    if (!resolvedEndpoint) { setModels([]); return; }
    ai.configure({ endpoint: resolvedEndpoint, apiKey: isLocal ? '' : settings.aiApiKey });
    ai.listModels().then((m) => { if (m.length) setModels(m); }).catch(() => {});
  }, [resolvedEndpoint, settings.aiApiKey]);

  return (
    <div className="set-card">
      <div className="set-row-inline" onClick={() => setExpanded(!expanded)} style={{ cursor: 'pointer' }}>
        <div>
          <div className="set-title" style={{ marginBottom: 0 }}>AI Tutor</div>
          <div className="set-sub" style={{ marginBottom: 0 }}>
            {settings.aiEnabled
              ? isLocal ? `localhost:${port}` : 'cloud'
              : 'not configured'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {settings.aiEnabled && (
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: connStatus === 'ok' ? 'var(--green)' : connStatus === 'fail' ? 'var(--red)' : 'var(--amber)',
            }} />
          )}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', opacity: 0.4 }}>
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>
      {expanded && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Enable toggle */}
          <div className="set-row-labeled">
            <span className="set-label">Enable AI</span>
            <button
              className={`set-tog${settings.aiEnabled ? ' active' : ''}`}
              onClick={() => update({ aiEnabled: !settings.aiEnabled })}
              style={{ minWidth: 50 }}
            >
              {settings.aiEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Mode: Local vs Cloud */}
          <div className="set-row-labeled">
            <span className="set-label">Source</span>
            <ToggleGroup
              value={settings.aiMode || 'local'}
              options={[
                { value: 'local', label: 'Local' },
                { value: 'cloud', label: 'Cloud' },
              ]}
              onChange={(v) => update({ aiMode: v })}
            />
          </div>

          {isLocal ? (
            /* Local mode: just a port number */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label className="set-label">Ollama Port</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text3)', whiteSpace: 'nowrap' }}>localhost:</span>
                <input
                  type="number"
                  className="set-input"
                  placeholder="11434"
                  value={port}
                  onChange={(e) => update({ aiPort: parseInt(e.target.value) || 11434 })}
                  style={{ width: 90 }}
                  min="1"
                  max="65535"
                />
              </div>
              <span style={{ fontSize: '0.6rem', color: 'var(--text3)' }}>
                Set the same port in ollama-4-android
              </span>
            </div>
          ) : (
            /* Cloud mode: URL + API key */
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label className="set-label">Cloud URL</label>
                <input
                  type="url"
                  className="set-input"
                  placeholder="https://api.ollama.com"
                  value={settings.aiCloudUrl || ''}
                  onChange={(e) => update({ aiCloudUrl: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label className="set-label">API Key</label>
                <input
                  type="password"
                  className="set-input"
                  placeholder="sk-..."
                  value={settings.aiApiKey || ''}
                  onChange={(e) => update({ aiApiKey: e.target.value })}
                />
              </div>
            </>
          )}

          {/* Model */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label className="set-label">Model</label>
            {models.length > 0 ? (
              <select
                className="set-input"
                value={settings.aiModel || ''}
                onChange={(e) => update({ aiModel: e.target.value })}
                style={{ cursor: 'pointer' }}
              >
                <option value="">Select a model...</option>
                {models.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name} {m.size ? `(${(m.size / 1e9).toFixed(1)}GB)` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                className="set-input"
                placeholder="llama3.1"
                value={settings.aiModel || ''}
                onChange={(e) => update({ aiModel: e.target.value })}
              />
            )}
          </div>

          {/* Test connection */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="btn btn-sm"
              onClick={testConnection}
              disabled={!resolvedEndpoint || connStatus === 'testing'}
            >
              {connStatus === 'testing' ? 'Testing...' : 'Test Connection'}
            </button>
            {connStatus === 'ok' && (
              <span style={{ fontSize: '0.7rem', color: 'var(--green)', fontWeight: 600 }}>
                Connected ({models.length} model{models.length !== 1 ? 's' : ''})
              </span>
            )}
            {connStatus === 'fail' && (
              <span style={{ fontSize: '0.7rem', color: 'var(--red)', fontWeight: 600 }}>
                Connection failed
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const { settings, update, toggleLang } = useSettings();
  const { resetProgress, exportData } = useSRS();
  const navigate = useNavigate();

  const ttsLabel = (v) => {
    if (v <= 0.6) return 'Slow';
    if (v <= 0.95) return 'Normal';
    return 'Fast';
  };

  return (
    <div>
      <div className="set-header">
        <button className="set-back-btn" onClick={() => navigate(-1)} aria-label="Go back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <div className="sec-t" style={{ margin: 0 }}>Settings</div>
        <div className="set-autosave">auto-saved</div>
      </div>

      <AccountSection />

      {/* Appearance */}
      <div className="set-card">
        <div className="set-title">Appearance</div>

        <div className="set-row-labeled">
          <span className="set-label">Theme</span>
          <ToggleGroup
            value={settings.theme}
            options={[
              { value: 'dark', label: 'Dark', icon: '' },
              { value: 'light', label: 'Light', icon: '' },
            ]}
            onChange={(v) => update({ theme: v })}
          />
        </div>

        <div className="set-row-labeled">
          <span className="set-label">Font</span>
          <ToggleGroup
            value={settings.font}
            options={[
              { value: 'system', label: 'System' },
              { value: 'noto', label: 'Noto Sans' },
            ]}
            onChange={(v) => update({ font: v })}
          />
        </div>

        <div className="set-row-labeled">
          <span className="set-label">Size</span>
          <ToggleGroup
            value={settings.fontSize || 'medium'}
            options={[
              { value: 'small', label: 'A', icon: '' },
              { value: 'medium', label: 'A' },
              { value: 'large', label: 'A' },
            ]}
            onChange={(v) => update({ fontSize: v })}
          />
        </div>
      </div>

      {/* Study */}
      <div className="set-card">
        <div className="set-title">Study</div>

        <div className="set-row-labeled">
          <span className="set-label">TTS Speed</span>
          <ToggleGroup
            value={
              (settings.ttsSpeed || 0.85) <= 0.6 ? 0.5
              : (settings.ttsSpeed || 0.85) <= 0.95 ? 0.85
              : 1.2
            }
            options={[
              { value: 0.5, label: 'Slow' },
              { value: 0.85, label: 'Normal' },
              { value: 1.2, label: 'Fast' },
            ]}
            onChange={(v) => update({ ttsSpeed: v })}
          />
        </div>

        <div className="set-row-labeled">
          <span className="set-label">Daily Goal</span>
          <ToggleGroup
            value={settings.dailyGoal || 10}
            options={[
              { value: 5, label: '5' },
              { value: 10, label: '10' },
              { value: 20, label: '20' },
              { value: 50, label: '50' },
            ]}
            onChange={(v) => update({ dailyGoal: v })}
          />
        </div>

        <div className="set-row-labeled">
          <span className="set-label">Session Size</span>
          <ToggleGroup
            value={settings.sessionSize}
            options={[
              { value: 5, label: '5' },
              { value: 10, label: '10' },
              { value: 20, label: '20' },
              { value: 30, label: '30' },
            ]}
            onChange={(v) => update({ sessionSize: v })}
          />
        </div>
      </div>

      {/* Languages */}
      <div className="set-card">
        <div className="set-title">Languages</div>
        <div className="set-sub">tap to toggle visibility across the app</div>
        <div className="set-lang-chips">
          {LANGS.map((l) => (
            <button
              key={l}
              className={`set-lang-chip${settings.studyLangs.includes(l) ? ' active' : ''}`}
              onClick={() => toggleLang(l)}
            >
              <span>{LANG_NAMES[l]}</span>
            </button>
          ))}
        </div>

        <div className="set-row-labeled" style={{ marginTop: 14 }}>
          <span className="set-label">Primary</span>
          <LangDropdown
            value={settings.primaryLang}
            langs={settings.studyLangs.filter((l) => l !== 'en')}
            onChange={(v) => update({ primaryLang: v })}
          />
        </div>
      </div>

      <SRSSettings />

      <AISettings />

      {/* Data */}
      <div className="set-card">
        <div className="set-title">Data</div>
        <div className="set-data-actions">
          <button className="btn btn-sm" onClick={exportData}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export Progress
          </button>
          <button className="btn btn-sm btn-red"
            onClick={() => { if (window.confirm('Reset all progress? This cannot be undone.')) resetProgress(); }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
            Reset Progress
          </button>
        </div>
      </div>
    </div>
  );
}
