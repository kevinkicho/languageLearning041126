import { createContext, useContext, useEffect, useState } from 'react';
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase';

const DataContext = createContext(null);

function loadCachedData() {
  try {
    const raw = localStorage.getItem('pg2_data_cache');
    if (raw) {
      const d = JSON.parse(raw);
      return { vocab: d.vocab || [], dict: d.dict || [], charIdx: d.charIdx || {} };
    }
  } catch {}
  return null;
}

function cacheData(vocab, dict, charIdx) {
  try {
    localStorage.setItem('pg2_data_cache', JSON.stringify({ vocab, dict, charIdx }));
  } catch {
    // localStorage might be full — that's ok, we just skip caching
  }
}

export function DataProvider({ children }) {
  const cached = loadCachedData();
  const [vocab, setVocab] = useState(cached?.vocab || []);
  const [dict, setDict] = useState(cached?.dict || []);
  const [charIdx, setCharIdx] = useState(cached?.charIdx || {});
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    const vocabRef = ref(db, 'vocab');
    const dictRef = ref(db, 'dictionary');

    let vocabData = null;
    let dictData = null;

    function processIfReady() {
      if (!vocabData || !dictData) return;
      const dictionary = dictData.filter((e) => e !== null);
      const vocabulary = Object.values(vocabData).filter((e) => e !== null);
      const idx = {};
      dictionary.forEach((e) => {
        idx[e.s] = e;
        if (e.t !== e.s) idx[e.t] = e;
      });
      setDict(dictionary);
      setVocab(vocabulary);
      setCharIdx(idx);
      setLoading(false);
      cacheData(vocabulary, dictionary, idx);
    }

    const unsubVocab = onValue(vocabRef, (snap) => {
      if (snap.exists()) {
        vocabData = snap.val();
        processIfReady();
      }
    }, { onlyOnce: true });

    const unsubDict = onValue(dictRef, (snap) => {
      if (snap.exists()) {
        dictData = snap.val();
        processIfReady();
      }
    }, { onlyOnce: true });

    return () => {
      unsubVocab();
      unsubDict();
    };
  }, []);

  return (
    <DataContext.Provider value={{ vocab, dict, charIdx, loading }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be inside DataProvider');
  return ctx;
}
