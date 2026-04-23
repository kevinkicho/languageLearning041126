import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useSRS } from '../contexts/SRSContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTTS } from '../hooks/useTTS';
import { useAI } from '../hooks/useAI';
import { practiceGenerationPrompt } from '../services/tutorPrompts';
import CJKText from '../components/CJKText';

function parsePracticeJSON(json) {
  try {
    const obj = JSON.parse(json);
    if (obj.title && Array.isArray(obj.items) && obj.items.length > 0) {
      const valid = obj.items.filter((it) =>
        it.question && it.answer && (it.type === 'fill' || it.type === 'translate' || it.type === 'match'),
      );
      if (valid.length > 0) {
        return {
          title: obj.title,
          instructions: obj.instructions || '',
          items: valid.map((it) => ({
            type: it.type,
            question: it.question,
            answer: it.answer,
            options: it.type === 'match' && Array.isArray(it.options) && it.options.length >= 2 ? it.options : null,
          })),
        };
      }
    }
  } catch { /* try markdown extraction */ }

  const match = json.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const obj = JSON.parse(match[0]);
      if (obj.title && Array.isArray(obj.items) && obj.items.length > 0) {
        const valid = obj.items.filter((it) =>
          it.question && it.answer && (it.type === 'fill' || it.type === 'translate' || it.type === 'match'),
        );
        if (valid.length > 0) {
          return {
            title: obj.title,
            instructions: obj.instructions || '',
            items: valid.map((it) => ({
              type: it.type,
              question: it.question,
              answer: it.answer,
              options: it.type === 'match' && Array.isArray(it.options) && it.options.length >= 2 ? it.options : null,
            })),
          };
        }
      }
    } catch { /* fall through */ }
  }

  console.warn('[WordLists] Failed to parse practice response:', json.slice(0, 200));
  return null;
}

function PracticeView({ practice, onFinish }) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState([]);
  const [inputVal, setInputVal] = useState('');

  const total = practice.items.length;
  const done = total === 0 || idx >= total;

  if (total === 0) {
    return (
      <div className="wl-practice-results">
        <div className="wl-practice-title">{practice.title}</div>
        <div className="wl-practice-label">No questions generated</div>
        <div className="wl-practice-actions">
          <button className="btn btn-primary" onClick={onFinish}>Back to List</button>
        </div>
      </div>
    );
  }

  const item = practice.items[idx];

  const matchOptions = useMemo(() => {
    if (!item || item.type !== 'match' || !item.options) return [];
    const correct = item.options[0];
    const wrongs = item.options.slice(1);
    const all = [correct, ...wrongs].slice(0, 4);
    while (all.length < 4) all.push('');
    return [...all].sort(() => Math.random() - 0.5);
  }, [item]);

  if (done) {
    const pct = Math.round((score / total) * 100);
    return (
      <div className="wl-practice-results">
        <div className="wl-practice-title">{practice.title}</div>
        <div className="wl-practice-score">{pct}%</div>
        <div className="wl-practice-label">{score}/{total} correct</div>
        {results.map((r, i) => (
          <div key={i} className={`wl-practice-item ${r.ok ? 'ok' : 'no'}`}>
            <span className="wl-practice-marker">{r.ok ? '\u2713' : '\u2717'}</span>
            <span>{practice.items[i].question}</span>
            {!r.ok && <div className="wl-practice-correct">Answer: {practice.items[i].answer}</div>}
          </div>
        ))}
        <div className="wl-practice-actions">
          <button className="btn btn-primary" onClick={onFinish}>Back to List</button>
        </div>
      </div>
    );
  }

  const handleAnswer = (correct) => {
    if (answered) return;
    setAnswered(true);
    if (correct) setScore((s) => s + 1);
    setResults((r) => [...r, { ok: correct }]);
    setTimeout(() => {
      setAnswered(false);
      setSelected(null);
      setInputVal('');
      setIdx((i) => i + 1);
    }, correct ? 500 : 1200);
  };

  if (item.type === 'match') {
    if (!item.options) {
      setTimeout(() => setIdx((i) => i + 1), 0);
      return <div className="wl-practice-card"><div className="wl-practice-counter">Skipped</div></div>;
    }
    return (
      <div className="wl-practice-card">
        <div className="wl-practice-counter">{idx + 1}/{total}</div>
        <div className="wl-practice-title">{practice.title}</div>
        {practice.instructions && <div className="wl-practice-instructions">{practice.instructions}</div>}
        <div className="wl-practice-question"><CJKText text={item.question} /></div>
        <div className="wl-practice-options">
          {matchOptions.map((opt, i) => {
            const isCorrect = opt === item.options[0];
            let cls = 'wl-practice-opt';
            if (answered) {
              if (isCorrect) cls += ' correct';
              else if (selected === i) cls += ' wrong';
            }
            return (
              <button key={i} className={cls} disabled={answered} onClick={() => { setSelected(i); handleAnswer(isCorrect); }}>
                {opt || '\u2014'}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="wl-practice-card">
      <div className="wl-practice-counter">{idx + 1}/{total}</div>
      <div className="wl-practice-title">{practice.title}</div>
      {practice.instructions && <div className="wl-practice-instructions">{practice.instructions}</div>}
      <div className="wl-practice-question"><CJKText text={item.question} /></div>
      <div className="wl-practice-type">{item.type === 'fill' ? 'Fill in the blank' : 'Translate'}</div>
      <input
        className="wl-practice-input"
        placeholder="Your answer..."
        value={inputVal}
        disabled={answered}
        onChange={(e) => setInputVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && inputVal.trim()) {
            const correct = inputVal.trim().toLowerCase() === item.answer.trim().toLowerCase();
            handleAnswer(correct);
          }
        }}
      />
      {answered && (
        <div className={`wl-practice-feedback ${results[results.length - 1]?.ok ? 'ok' : 'no'}`}>
          {results[results.length - 1]?.ok ? 'Correct!' : `Not quite — the answer is: ${item.answer}`}
        </div>
      )}
      {!answered && <div className="wl-practice-hint">Press Enter to submit</div>}
    </div>
  );
}

export default function WordLists() {
  const { vocab } = useData();
  const { favorites, toggleFavorite, isFavorite, wordLists, saveWordList, deleteWordList, srsLevel } = useSRS();
  const { settings } = useSettings();
  const { speak } = useTTS();
  const { ask, cancel: cancelAI, isReady } = useAI();

  const [view, setView] = useState('favorites');
  const [newListName, setNewListName] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [addingTo, setAddingTo] = useState(null);

  const [practice, setPractice] = useState(null);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceError, setPracticeError] = useState(null);
  const practiceIdRef = useRef(0);

  const lang = settings.primaryLang;

  const favoriteWords = useMemo(() =>
    vocab.filter((v) => favorites.includes(v.id)),
    [vocab, favorites],
  );

  const currentList = useMemo(() => {
    if (view === 'favorites') return null;
    return wordLists.find((l) => l.id === view);
  }, [view, wordLists]);

  const currentListWords = useMemo(() => {
    if (!currentList) return [];
    return vocab.filter((v) => currentList.wordIds.includes(v.id));
  }, [currentList, vocab]);

  const displayWords = view === 'favorites' ? favoriteWords : currentListWords;

  const searchResults = useMemo(() => {
    if (!searchQ.trim()) return [];
    const q = searchQ.toLowerCase();
    return vocab.filter((v) =>
      v.en?.toLowerCase().includes(q) ||
      v[lang]?.toLowerCase().includes(q),
    ).slice(0, 20);
  }, [searchQ, vocab, lang]);

  const createList = useCallback(() => {
    if (!newListName.trim()) return;
    const list = {
      id: Date.now().toString(),
      name: newListName.trim(),
      wordIds: [],
      created: Date.now(),
    };
    saveWordList(list);
    setNewListName('');
    setView(list.id);
  }, [newListName, saveWordList]);

  const addToList = useCallback((listId, wordId) => {
    const list = wordLists.find((l) => l.id === listId);
    if (!list || list.wordIds.includes(wordId)) return;
    saveWordList({ ...list, wordIds: [...list.wordIds, wordId] });
  }, [wordLists, saveWordList]);

  const removeFromList = useCallback((listId, wordId) => {
    const list = wordLists.find((l) => l.id === listId);
    if (!list) return;
    saveWordList({ ...list, wordIds: list.wordIds.filter((id) => id !== wordId) });
  }, [wordLists, saveWordList]);

  const generatePractice = useCallback(async () => {
    if (!isReady || displayWords.length < 3) return;
    cancelAI();
    const thisId = ++practiceIdRef.current;
    setPractice(null);
    setPracticeError(null);
    setPracticeLoading(true);

    const words = displayWords.slice(0, 10);
    const prompt = practiceGenerationPrompt(
      words.map((w) => ({ word: w[lang], en: w.en })),
      lang,
    );

    try {
      const reply = await ask(prompt);
      if (practiceIdRef.current !== thisId) return;
      if (reply) {
        const parsed = parsePracticeJSON(reply);
        if (parsed) {
          setPractice(parsed);
        } else {
          setPracticeError('Could not parse the practice exercise. Try again.');
        }
      }
    } catch (err) {
      if (practiceIdRef.current === thisId) {
        setPracticeError(err.message || 'Failed to generate practice');
      }
    } finally {
      if (practiceIdRef.current === thisId) {
        setPracticeLoading(false);
      }
    }
  }, [isReady, displayWords, lang, ask, cancelAI]);

  const closePractice = useCallback(() => {
    cancelAI();
    practiceIdRef.current++;
    setPractice(null);
    setPracticeError(null);
    setPracticeLoading(false);
  }, [cancelAI]);

  useEffect(() => {
    return () => {
      cancelAI();
      practiceIdRef.current++;
    };
  }, [cancelAI]);

  if (practice) {
    return (
      <div className="wl-stage">
        <PracticeView practice={practice} onFinish={closePractice} />
      </div>
    );
  }

  return (
    <div className="wl-stage">
      <div className="sec-t">Word Lists</div>

      <div className="wl-tabs">
        <button
          className={`wl-tab${view === 'favorites' ? ' active' : ''}`}
          onClick={() => setView('favorites')}
        >
          Favorites ({favorites.length})
        </button>
        {wordLists.map((list) => (
          <button
            key={list.id}
            className={`wl-tab${view === list.id ? ' active' : ''}`}
            onClick={() => setView(list.id)}
          >
            {list.name} ({list.wordIds.length})
          </button>
        ))}
      </div>

      <div className="wl-create">
        <input
          className="set-input"
          placeholder="New list name..."
          value={newListName}
          onChange={(e) => setNewListName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && createList()}
        />
        <button className="btn btn-sm btn-primary" onClick={createList} disabled={!newListName.trim()}>
          Create
        </button>
      </div>

      {currentList && (
        <div className="wl-list-actions">
          <button
            className="btn btn-sm"
            onClick={() => { if (window.confirm(`Delete "${currentList.name}"?`)) { deleteWordList(currentList.id); setView('favorites'); } }}
          >
            Delete List
          </button>
          <button className="btn btn-sm" onClick={() => setAddingTo(addingTo ? null : currentList.id)}>
            {addingTo ? 'Done Adding' : 'Add Words'}
          </button>
          {isReady && displayWords.length >= 3 && (
            <button className="btn btn-sm btn-accent" onClick={generatePractice} disabled={practiceLoading}>
              {practiceLoading ? 'Generating...' : 'Practice with AI'}
            </button>
          )}
        </div>
      )}

      {view === 'favorites' && isReady && favoriteWords.length >= 3 && (
        <div className="wl-list-actions">
          <button className="btn btn-sm btn-accent" onClick={generatePractice} disabled={practiceLoading}>
            {practiceLoading ? 'Generating...' : 'Practice with AI'}
          </button>
        </div>
      )}

      {practiceLoading && (
        <div className="wl-practice-loading">
          <div className="cloze-spinner" />
          <div>Generating practice exercise...</div>
        </div>
      )}
      {practiceError && (
        <div className="cloze-ai-error" style={{ margin: '8px 0' }}>{practiceError}</div>
      )}

      {addingTo && (
        <div className="wl-search">
          <input
            className="set-input"
            placeholder="Search words to add..."
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            autoFocus
          />
          {searchResults.length > 0 && (
            <div className="wl-search-results">
              {searchResults.map((w) => {
                const inList = currentList?.wordIds.includes(w.id);
                return (
                  <div key={w.id} className="wl-search-item">
                    <span className="wl-search-word">
                      <CJKText text={w[lang] || w.en} />
                      <span className="wl-search-en">{w.en}</span>
                    </span>
                    <button
                      className="btn btn-sm"
                      onClick={() => inList ? removeFromList(addingTo, w.id) : addToList(addingTo, w.id)}
                    >
                      {inList ? 'Remove' : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="wl-words">
        {displayWords.length === 0 && (
          <div className="wl-empty">
            {view === 'favorites'
              ? 'No favorites yet. Tap the heart icon on flashcards to add words!'
              : 'This list is empty. Tap "Add Words" to search and add.'}
          </div>
        )}
        {displayWords.map((w) => (
          <div key={w.id} className="wl-word-item">
            <div className="wl-word-main" onClick={() => speak(w[lang], lang)}>
              <div className="wl-word-target">
                <CJKText text={w[lang]} />
              </div>
              <div className="wl-word-en">{w.en}</div>
            </div>
            <div className="wl-word-actions">
              <span className="wl-word-level" style={{
                color: srsLevel(w.id) >= 3 ? 'var(--green)' : srsLevel(w.id) >= 1 ? 'var(--amber)' : 'var(--text3)',
              }}>
                L{srsLevel(w.id)}
              </span>
              {view === 'favorites' ? (
                <button className="wl-heart" onClick={() => toggleFavorite(w.id)}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /></svg></button>
              ) : (
                <button className="btn btn-sm" onClick={() => removeFromList(view, w.id)}>
                  {'x'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}