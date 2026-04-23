import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { ai } from '../services/ai';
import { LANG_NAMES } from '../utils/constants';
import { buildLearningSystemPrompt } from '../services/ai';

/**
 * React hook for AI interactions.
 * Keeps the AI service in sync with user settings and provides
 * convenience methods for language-learning use cases.
 *
 * If a messages array already starts with a system message,
 * it is used as-is. Otherwise a default learning system prompt is prepended.
 */
export function useAI() {
  const { settings } = useSettings();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  // Keep AI service config in sync with settings
  useEffect(() => {
    ai.configure({
      endpoint: settings.aiEndpoint,
      apiKey: settings.aiApiKey,
      model: settings.aiModel,
    });
  }, [settings.aiEndpoint, settings.aiApiKey, settings.aiModel]);

  const isReady = !!(settings.aiEnabled && settings.aiEndpoint);

  /** Cancel any in-flight request */
  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setLoading(false);
  }, []);

  /** Build messages array, prepending system prompt only if needed */
  const buildMessages = useCallback((input) => {
    if (Array.isArray(input)) {
      // If caller already provided a system message, use as-is
      if (input[0]?.role === 'system') return input;
      // Otherwise prepend default
      return [
        { role: 'system', content: buildLearningSystemPrompt(settings.primaryLang, LANG_NAMES) },
        ...input,
      ];
    }
    // Simple string → wrap with default system prompt
    return [
      { role: 'system', content: buildLearningSystemPrompt(settings.primaryLang, LANG_NAMES) },
      { role: 'user', content: input },
    ];
  }, [settings.primaryLang]);

  /**
   * Send a chat message.
   * @param {string|Array} userMessage - string or full messages array
   * @param {object} opts - { temperature, maxTokens }
   * @returns {Promise<string>}
   */
  const ask = useCallback(async (userMessage, opts = {}) => {
    cancel();
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const messages = buildMessages(userMessage);
      const reply = await ai.chat(messages, { ...opts, signal: controller.signal });
      setLoading(false);
      return reply;
    } catch (err) {
      if (err.name === 'AbortError') {
        setLoading(false);
        return null;
      }
      setError(err.message);
      setLoading(false);
      throw err;
    }
  }, [buildMessages, cancel]);

  /**
   * Stream a chat response, calling onChunk for each piece.
   * @param {string|Array} userMessage
   * @param {function} onChunk - called with (chunk, fullTextSoFar)
   * @param {object} opts
   * @returns {Promise<string>} full response when done
   */
  const stream = useCallback(async (userMessage, onChunk, opts = {}) => {
    cancel();
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const messages = buildMessages(userMessage);
      let full = '';
      for await (const chunk of ai.chatStream(messages, { ...opts, signal: controller.signal })) {
        full += chunk;
        onChunk?.(chunk, full);
      }
      setLoading(false);
      return full;
    } catch (err) {
      if (err.name === 'AbortError') {
        setLoading(false);
        return null;
      }
      setError(err.message);
      setLoading(false);
      throw err;
    }
  }, [buildMessages, cancel]);

  return { ask, stream, cancel, loading, error, isReady };
}
