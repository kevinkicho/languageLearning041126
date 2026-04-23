import { useState, useCallback, useEffect, useRef } from 'react';
import { useAI } from '../hooks/useAI';
import { ai } from '../services/ai';
import { useSettings } from '../contexts/SettingsContext';
import { getPhonetics } from '../utils/helpers';
import { flashcardMnemonicPrompt, flashcardExampleSentencePrompt } from '../services/tutorPrompts';
import Flashcards from './Flashcards';

function AIHintOverlay({ word, lang, onReset }) {
  const { settings } = useSettings();
  const isReady = !!(settings.aiEnabled && settings.aiEndpoint);

  const [mnemonic, setMnemonic] = useState(null);
  const [mnemonicLoading, setMnemonicLoading] = useState(false);
  const [mnemonicError, setMnemonicError] = useState(null);
  const mnemonicAbortRef = useRef(null);

  const [example, setExample] = useState(null);
  const [exampleLoading, setExampleLoading] = useState(false);
  const [exampleError, setExampleError] = useState(null);
  const exampleAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (mnemonicAbortRef.current) {
        mnemonicAbortRef.current.abort();
        mnemonicAbortRef.current = null;
      }
      if (exampleAbortRef.current) {
        exampleAbortRef.current.abort();
        exampleAbortRef.current = null;
      }
    };
  }, []);

  const getMnemonic = useCallback(async () => {
    if (!word || !isReady) return;
    if (mnemonicAbortRef.current) {
      mnemonicAbortRef.current.abort();
      mnemonicAbortRef.current = null;
    }
    setMnemonicError(null);
    setMnemonicLoading(true);
    setMnemonic(null);

    const controller = new AbortController();
    mnemonicAbortRef.current = controller;

    const prompt = flashcardMnemonicPrompt(word[lang], word.en, lang);

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const cleaned = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      if (cleaned) setMnemonic(cleaned);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setMnemonicError(err.message || 'Failed to generate mnemonic');
    } finally {
      setMnemonicLoading(false);
      if (mnemonicAbortRef.current === controller) {
        mnemonicAbortRef.current = null;
      }
    }
  }, [word, lang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  const getExample = useCallback(async () => {
    if (!word || !isReady) return;
    if (exampleAbortRef.current) {
      exampleAbortRef.current.abort();
      exampleAbortRef.current = null;
    }
    setExampleError(null);
    setExampleLoading(true);
    setExample(null);

    const controller = new AbortController();
    exampleAbortRef.current = controller;

    const phonetic = getPhonetics(word, lang)[0] || '';
    const prompt = flashcardExampleSentencePrompt(word[lang], word.en, lang, phonetic);

    try {
      ai.configure({ endpoint: settings.aiEndpoint, apiKey: settings.aiApiKey, model: settings.aiModel });
      const reply = await ai.chat(prompt, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const cleaned = (reply || '').trim().replace(/^["'`]|["'`]$/g, '');
      if (cleaned) setExample(cleaned);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setExampleError(err.message || 'Failed to generate example');
    } finally {
      setExampleLoading(false);
      if (exampleAbortRef.current === controller) {
        exampleAbortRef.current = null;
      }
    }
  }, [word, lang, isReady, settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  if (!isReady) return null;

  const anyLoading = mnemonicLoading || exampleLoading;

  return (
    <div className="ai-flash-overlay">
      <div className="ai-flash-btns">
        <button className="btn btn-sm" onClick={getMnemonic} disabled={mnemonicLoading}>
          {mnemonicLoading ? 'Generating…' : mnemonic ? 'New Mnemonic' : 'AI Mnemonic'}
        </button>
        <button className="btn btn-sm" onClick={getExample} disabled={exampleLoading}>
          {exampleLoading ? 'Generating…' : example ? 'New Example' : 'AI Example'}
        </button>
      </div>

      {mnemonicLoading && (
        <div className="cloze-generating" style={{ marginTop: 8 }}>
          <div className="cloze-spinner" />
          <div className="cloze-generating-text">Generating mnemonic…</div>
        </div>
      )}
      {mnemonicError && (
        <div className="cloze-ai-error" style={{ marginTop: 4 }}>{mnemonicError}</div>
      )}
      {mnemonic && !mnemonicLoading && (
        <div className="ai-flash-result" style={{ marginTop: 8 }}>
          <div className="cloze-ai-tag" style={{ marginBottom: 4 }}>AI-generated</div>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{mnemonic}</div>
        </div>
      )}

      {exampleLoading && (
        <div className="cloze-generating" style={{ marginTop: 8 }}>
          <div className="cloze-spinner" />
          <div className="cloze-generating-text">Generating example…</div>
        </div>
      )}
      {exampleError && (
        <div className="cloze-ai-error" style={{ marginTop: 4 }}>{exampleError}</div>
      )}
      {example && !exampleLoading && (
        <div className="ai-flash-result" style={{ marginTop: 8 }}>
          <div className="cloze-ai-tag" style={{ marginBottom: 4 }}>AI-generated</div>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{example}</div>
        </div>
      )}
    </div>
  );
}

export default function FlashcardsAI() {
  const [activeWord, setActiveWord] = useState(null);
  const [activeLang, setActiveLang] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const { isReady } = useAI();

  const handleCardFlip = useCallback((word, lang) => {
    setActiveWord(word);
    setActiveLang(lang);
    setShowHint(false);
  }, []);

  const toggleHint = useCallback(() => setShowHint((v) => !v), []);

  return (
    <div className="flashcards-ai-wrapper">
      <Flashcards onCardFlip={handleCardFlip} />
      {isReady && activeWord && (
        <div className="ai-hint-toggle">
          <button className="btn btn-sm btn-accent" onClick={toggleHint}>
            {showHint ? 'Hide AI' : 'AI Tools'}
          </button>
        </div>
      )}
      {showHint && activeWord && (
        <AIHintOverlay key={activeWord.id} word={activeWord} lang={activeLang} onReset={() => setShowHint(false)} />
      )}
    </div>
  );
}