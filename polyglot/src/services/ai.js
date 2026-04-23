/**
 * AI Service — unified client for Ollama (local via ollama-4-android or cloud).
 *
 * Both endpoints use the OpenAI-compatible chat completions API:
 *   POST {baseUrl}/v1/chat/completions
 *
 * Local (ollama-4-android):  http://localhost:{port}  — no API key needed
 * Cloud (Ollama Max):        https://chat.ollama.com   — requires API key
 */

const OLLAMA_CHAT_PATH = '/api/chat';

export class AIService {
  constructor({ endpoint, apiKey, model }) {
    this.endpoint = (endpoint || '').replace(/\/+$/, '');
    this.apiKey = apiKey || '';
    this.model = model || 'llama3.1';
  }

  /** Update config without creating a new instance */
  configure({ endpoint, apiKey, model }) {
    if (endpoint !== undefined) this.endpoint = (endpoint || '').replace(/\/+$/, '');
    if (apiKey !== undefined) this.apiKey = apiKey || '';
    if (model !== undefined) this.model = model || 'llama3.1';
  }

  get isConfigured() {
    return !!this.endpoint;
  }

  /**
   * Send a chat completion request.
   * @param {Array<{role: string, content: string}>} messages
   * @param {object} opts - { temperature, maxTokens, stream }
   * @returns {Promise<string>} assistant reply text
   */
  async chat(messages, opts = {}) {
    if (!this.isConfigured) {
      throw new Error('AI endpoint not configured. Go to Settings to set up.');
    }

    const { temperature = 0.7, maxTokens = 1024, signal } = opts;

    const headers = { 'Content-Type': 'application/json' };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    // Ollama native API: POST /api/chat
    const body = {
      model: this.model,
      messages,
      stream: false,
      options: {
        temperature,
        num_predict: maxTokens,
      },
    };

    const res = await fetch(`${this.endpoint}${OLLAMA_CHAT_PATH}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AI request failed (${res.status}): ${errText}`);
    }

    const data = await res.json();

    // Ollama native response: { message: { role, content } }
    if (data.message?.content) return data.message.content;
    // OpenAI-compatible response
    if (data.choices?.[0]?.message?.content) return data.choices[0].message.content;

    throw new Error('Unexpected AI response format');
  }

  /**
   * Stream a chat completion response.
   * Yields content chunks as they arrive.
   * @param {Array<{role: string, content: string}>} messages
   * @param {object} opts
   * @returns {AsyncGenerator<string>}
   */
  async *chatStream(messages, opts = {}) {
    if (!this.isConfigured) {
      throw new Error('AI endpoint not configured. Go to Settings to set up.');
    }

    const { temperature = 0.7, maxTokens = 1024, signal } = opts;

    const headers = { 'Content-Type': 'application/json' };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const body = {
      model: this.model,
      messages,
      stream: true,
      options: {
        temperature,
        num_predict: maxTokens,
      },
    };

    const res = await fetch(`${this.endpoint}${OLLAMA_CHAT_PATH}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AI request failed (${res.status}): ${errText}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Ollama streams newline-delimited JSON
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const chunk = JSON.parse(line);
          // Ollama native streaming: { message: { content } }
          if (chunk.message?.content) {
            yield chunk.message.content;
          }
          // OpenAI-compatible streaming
          else if (chunk.choices?.[0]?.delta?.content) {
            yield chunk.choices[0].delta.content;
          }
        } catch {
          // skip malformed lines
        }
      }
    }

    // Process remaining buffer
    if (buffer.trim()) {
      try {
        const chunk = JSON.parse(buffer);
        if (chunk.message?.content) yield chunk.message.content;
        else if (chunk.choices?.[0]?.delta?.content) yield chunk.choices[0].delta.content;
      } catch { /* ignore */ }
    }
  }

  /**
   * List available models from the endpoint.
   * @returns {Promise<Array<{name: string, size: number}>>}
   */
  async listModels() {
    if (!this.isConfigured) return [];

    const headers = {};
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    try {
      const res = await fetch(`${this.endpoint}/api/tags`, { headers });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.models || []).map((m) => ({
        name: m.name,
        size: m.size,
        modified: m.modified_at,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Quick connectivity check.
   * @returns {Promise<boolean>}
   */
  async testConnection() {
    try {
      const models = await this.listModels();
      return models.length > 0;
    } catch {
      return false;
    }
  }
}

// Singleton instance — configured from settings
export const ai = new AIService({});

// ── Language Learning Prompt Helpers ──

/**
 * Build a system prompt for language learning context.
 */
export function buildLearningSystemPrompt(primaryLang, langNames) {
  const langName = langNames[primaryLang] || primaryLang;
  return [
    `You are a helpful language learning tutor specializing in ${langName}.`,
    `The student is learning vocabulary and wants to improve their understanding.`,
    `Keep responses concise, friendly, and educational.`,
    `When showing examples, include the target language with translations.`,
    `Adapt your explanations to the student's current level based on their known vocabulary.`,
  ].join(' ');
}

/**
 * Generate a contextual sentence using a specific word.
 */
export function sentencePrompt(word, lang, langNames) {
  const langName = langNames[lang] || lang;
  return {
    role: 'user',
    content: `Create 2 example sentences using the ${langName} word "${word}". For each sentence, provide:\n1. The sentence in ${langName}\n2. A pronunciation guide (romanization if applicable)\n3. English translation\n\nKeep sentences natural and at an intermediate level.`,
  };
}

/**
 * Generate a mini quiz for a set of words.
 */
export function quizPrompt(words, lang, langNames) {
  const langName = langNames[lang] || lang;
  const wordList = words.map((w) => `"${w}"`).join(', ');
  return {
    role: 'user',
    content: `Create a short quiz (3 questions) using these ${langName} words: ${wordList}.\n\nFor each question, provide:\n- A fill-in-the-blank sentence in ${langName}\n- 4 multiple choice options (label A-D)\n- The correct answer\n- A brief explanation\n\nFormat as JSON array: [{ "sentence": "...", "blank": "___", "options": ["A...", "B...", "C...", "D..."], "answer": "A", "explanation": "..." }]`,
  };
}

/**
 * Explain a word's usage, nuances, and related expressions.
 */
export function explainWordPrompt(word, lang, langNames) {
  const langName = langNames[lang] || lang;
  return {
    role: 'user',
    content: `Explain the ${langName} word "${word}" in detail:\n1. Core meaning and common translations\n2. Usage notes (formality level, common contexts)\n3. Related words or expressions\n4. One common mistake learners make with this word\n\nKeep it concise but informative.`,
  };
}
