// AI service for the legacy vanilla-JS app. Reads the default endpoint from
// localStorage ('pg2_ai_endpoint') if the caller doesn't pass one; otherwise
// falls back to a common local Ollama default. The polyglot/ React version
// has its own richer implementation at polyglot/src/services/ai.js.

const DEFAULT_ENDPOINT = "http://localhost:11434"; // Ollama desktop default

function readSavedEndpoint() {
  try {
    return localStorage.getItem("pg2_ai_endpoint") || "";
  } catch {
    return "";
  }
}

class AIService {
  constructor(endpoint, model) {
    this.endpoint = endpoint || readSavedEndpoint() || DEFAULT_ENDPOINT;
    this.model = model || "";
  }
  configure({ endpoint, model } = {}) {
    if (endpoint !== undefined) {
      this.endpoint = endpoint || DEFAULT_ENDPOINT;
      try { localStorage.setItem("pg2_ai_endpoint", this.endpoint); } catch {}
    }
    if (model !== undefined) this.model = model;
  }
  async testConnection() {
    try {
      const res = await fetch(this.endpoint + "/api/tags");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      return (data.models || []).map(m => m.name);
    } catch (e) {
      throw new Error("Cannot connect to " + this.endpoint + ": " + e.message);
    }
  }
  async chat(messages, options = {}) {
    const res = await fetch(this.endpoint + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
        options: { temperature: options.temperature ?? 0.7 },
      }),
    });
    if (!res.ok) throw new Error("Chat failed: " + res.status);
    let text = "";
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value, { stream: true }).split("\n")) {
        if (!line.trim()) continue;
        try {
          const o = JSON.parse(line);
          if (o.message?.content) text += o.message.content;
        } catch {}
      }
    }
    return text;
  }
  async generate(prompt, options = {}) {
    const res = await fetch(this.endpoint + "/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        prompt,
        stream: false,
        options: { temperature: options.temperature ?? 0.7 },
      }),
    });
    if (!res.ok) throw new Error("Generate failed: " + res.status);
    const data = await res.json();
    return data.response || "";
  }
}
window.AIService = AIService;
