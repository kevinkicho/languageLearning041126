import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ref, onValue, set as dbSet } from 'firebase/database';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import { SRS_INTERVALS } from '../utils/constants';

const SRSContext = createContext(null);

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function todayKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

export function SRSProvider({ children }) {
  const { user } = useAuth();
  const [srs, setSRS] = useState(() => loadLocal('pg2_srs', {}));
  const [streak, setStreak] = useState(() => loadLocal('pg2_str', { count: 0, lastDate: null }));
  const [dailyStats, setDailyStats] = useState(() => loadLocal('pg2_daily', {}));
  const [favorites, setFavorites] = useState(() => loadLocal('pg2_fav', []));
  const [wordLists, setWordLists] = useState(() => loadLocal('pg2_wl', []));
  const skipNextSync = useRef(false);
  const initialLoad = useRef(true);

  // Subscribe to Firebase when user is available
  useEffect(() => {
    if (!user) return;

    const srsRef = ref(db, `users/${user.uid}/srs`);
    const streakRef = ref(db, `users/${user.uid}/streak`);
    const dailyRef = ref(db, `users/${user.uid}/dailyStats`);

    const unsubSRS = onValue(srsRef, (snap) => {
      if (snap.exists()) {
        const remote = snap.val();
        setSRS((local) => {
          if (initialLoad.current) {
            const merged = { ...remote };
            for (const id of Object.keys(local)) {
              if (!merged[id] || (local[id].lastSeen || 0) > (merged[id].lastSeen || 0)) {
                merged[id] = local[id];
              }
            }
            initialLoad.current = false;
            localStorage.setItem('pg2_srs', JSON.stringify(merged));
            if (Object.keys(local).length > 0) {
              dbSet(srsRef, merged).catch(() => {});
            }
            return merged;
          }
          if (skipNextSync.current) {
            skipNextSync.current = false;
            return local;
          }
          localStorage.setItem('pg2_srs', JSON.stringify(remote));
          return remote;
        });
      } else if (Object.keys(srs).length > 0 && initialLoad.current) {
        initialLoad.current = false;
        dbSet(srsRef, srs).catch(() => {});
      } else {
        initialLoad.current = false;
      }
    });

    const unsubStreak = onValue(streakRef, (snap) => {
      if (snap.exists()) {
        const remote = snap.val();
        setStreak(remote);
        localStorage.setItem('pg2_str', JSON.stringify(remote));
      }
    });

    const unsubDaily = onValue(dailyRef, (snap) => {
      if (snap.exists()) {
        const remote = snap.val();
        setDailyStats(remote);
        localStorage.setItem('pg2_daily', JSON.stringify(remote));
      }
    });

    const favRef = ref(db, `users/${user.uid}/favorites`);
    const unsubFav = onValue(favRef, (snap) => {
      if (snap.exists()) {
        const remote = snap.val();
        setFavorites(Array.isArray(remote) ? remote : []);
        localStorage.setItem('pg2_fav', JSON.stringify(remote));
      }
    });

    const wlRef = ref(db, `users/${user.uid}/wordLists`);
    const unsubWL = onValue(wlRef, (snap) => {
      if (snap.exists()) {
        const remote = snap.val();
        setWordLists(Array.isArray(remote) ? remote : []);
        localStorage.setItem('pg2_wl', JSON.stringify(remote));
      }
    });

    return () => {
      unsubSRS();
      unsubStreak();
      unsubDaily();
      unsubFav();
      unsubWL();
      initialLoad.current = true;
    };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback((next) => {
    setSRS(next);
    localStorage.setItem('pg2_srs', JSON.stringify(next));
    if (user) {
      skipNextSync.current = true;
      dbSet(ref(db, `users/${user.uid}/srs`), next).catch(() => {});
    }
  }, [user]);

  const updateStreak = useCallback(() => {
    setStreak((prev) => {
      const today = new Date().toDateString();
      if (prev.lastDate === today) return prev;
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      const next = {
        count: prev.lastDate === yesterday ? prev.count + 1 : 1,
        lastDate: today,
      };
      localStorage.setItem('pg2_str', JSON.stringify(next));
      if (user) {
        dbSet(ref(db, `users/${user.uid}/streak`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const incrementDaily = useCallback(() => {
    setDailyStats((prev) => {
      const key = todayKey();
      const next = { ...prev, [key]: (prev[key] || 0) + 1 };
      localStorage.setItem('pg2_daily', JSON.stringify(next));
      if (user) {
        dbSet(ref(db, `users/${user.uid}/dailyStats`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const updateLeaderboard = useCallback(() => {
    if (!user) return;
    const known = Object.values(srs).filter((s) => s.level >= 3).length;
    const total = Object.values(srs).filter((s) => s.level >= 1).length;
    dbSet(ref(db, `leaderboard/${user.uid}`), {
      name: user.displayName || user.email || 'Anonymous',
      known,
      total,
      streak: streak.count,
      lastActive: Date.now(),
    }).catch(() => {});
  }, [user, srs, streak]);

  const toggleFavorite = useCallback((wordId) => {
    setFavorites((prev) => {
      const next = prev.includes(wordId)
        ? prev.filter((id) => id !== wordId)
        : [...prev, wordId];
      localStorage.setItem('pg2_fav', JSON.stringify(next));
      if (user) {
        dbSet(ref(db, `users/${user.uid}/favorites`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const isFavorite = useCallback((wordId) => favorites.includes(wordId), [favorites]);

  const saveWordList = useCallback((list) => {
    setWordLists((prev) => {
      const idx = prev.findIndex((l) => l.id === list.id);
      const next = idx >= 0 ? prev.map((l, i) => i === idx ? list : l) : [...prev, list];
      localStorage.setItem('pg2_wl', JSON.stringify(next));
      if (user) {
        dbSet(ref(db, `users/${user.uid}/wordLists`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const deleteWordList = useCallback((listId) => {
    setWordLists((prev) => {
      const next = prev.filter((l) => l.id !== listId);
      localStorage.setItem('pg2_wl', JSON.stringify(next));
      if (user) {
        dbSet(ref(db, `users/${user.uid}/wordLists`), next).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const rate = useCallback(
    (id, quality) => {
      setSRS((prev) => {
        const next = { ...prev };
        if (!next[id]) next[id] = { level: 0, nextReview: 0, lastSeen: 0 };
        const entry = { ...next[id] };
        const now = Date.now();

        if (quality === 'again') entry.level = Math.max(1, entry.level - 1);
        else if (quality === 'hard') entry.level = Math.max(1, entry.level);
        else if (quality === 'good') entry.level = Math.min(4, entry.level + 1);
        else if (quality === 'easy') entry.level = Math.min(4, entry.level + 2);

        entry.nextReview = now + (SRS_INTERVALS[entry.level] || 30) * 86400000;
        entry.lastSeen = now;
        next[id] = entry;

        localStorage.setItem('pg2_srs', JSON.stringify(next));
        if (user) {
          skipNextSync.current = true;
          dbSet(ref(db, `users/${user.uid}/srs`), next).catch(() => {});
        }
        return next;
      });
      updateStreak();
      incrementDaily();
    },
    [user, updateStreak, incrementDaily],
  );

  // Update leaderboard periodically when srs changes
  useEffect(() => {
    updateLeaderboard();
  }, [srs, streak]); // eslint-disable-line react-hooks/exhaustive-deps

  const srsLevel = useCallback((id) => srs[id]?.level ?? 0, [srs]);

  const dueWords = useCallback(
    (vocab) => {
      const now = Date.now();
      return vocab.filter((v) => {
        const s = srs[v.id];
        return s && s.level > 0 && s.level < 4 && s.nextReview <= now;
      });
    },
    [srs],
  );

  const newWords = useCallback(
    (vocab) => vocab.filter((v) => !srs[v.id] || srs[v.id].level === 0),
    [srs],
  );

  const knownCount = useCallback(
    () => Object.values(srs).filter((s) => s.level >= 3).length,
    [srs],
  );

  const learningCount = useCallback(
    () => Object.values(srs).filter((s) => s.level >= 1 && s.level < 3).length,
    [srs],
  );

  const todayCount = dailyStats[todayKey()] || 0;

  const resetProgress = useCallback(() => {
    persist({});
    setDailyStats({});
    localStorage.setItem('pg2_daily', '{}');
    if (user) {
      dbSet(ref(db, `users/${user.uid}/dailyStats`), {}).catch(() => {});
    }
  }, [persist, user]);

  const exportData = useCallback(() => {
    const blob = new Blob(
      [JSON.stringify({ srs, streak, dailyStats, date: new Date().toISOString() }, null, 2)],
      { type: 'application/json' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'polyglot-progress.json';
    a.click();
  }, [srs, streak, dailyStats]);

  return (
    <SRSContext.Provider
      value={{
        srs, rate, srsLevel, dueWords, newWords,
        knownCount, learningCount, streak, dailyStats, todayCount,
        resetProgress, exportData,
        favorites, toggleFavorite, isFavorite,
        wordLists, saveWordList, deleteWordList,
      }}
    >
      {children}
    </SRSContext.Provider>
  );
}

export function useSRS() {
  const ctx = useContext(SRSContext);
  if (!ctx) throw new Error('useSRS must be inside SRSProvider');
  return ctx;
}
