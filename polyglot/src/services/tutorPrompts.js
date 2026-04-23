import { LANG_NAMES } from '../utils/constants';

/**
 * Build a vocabulary context string from the user's SRS data + vocab list.
 * Gives the AI awareness of what the student knows/is learning/struggles with.
 */
export function buildVocabContext(vocab, srs, lang, { maxKnown = 30, maxWeak = 20 } = {}) {
  const known = [];
  const weak = [];
  const unseen = [];

  for (const w of vocab) {
    const entry = srs[w.id];
    const word = w[lang];
    if (!word) continue;

    if (!entry || entry.level === 0) {
      unseen.push(word);
    } else if (entry.level >= 3) {
      known.push(word);
    } else {
      // level 1-2 = still learning / weak
      weak.push({ word, en: w.en, level: entry.level });
    }
  }

  const lines = [];
  if (known.length) {
    lines.push(`Words the student KNOWS well (level 3-4): ${known.slice(0, maxKnown).join(', ')}`);
  }
  if (weak.length) {
    lines.push(`Words the student is STRUGGLING with (level 1-2): ${weak.slice(0, maxWeak).map((w) => `${w.word} (${w.en})`).join(', ')}`);
  }
  lines.push(`Total vocabulary: ${vocab.length} words. Known: ${known.length}, Learning: ${weak.length}, Unseen: ${unseen.length}`);

  return lines.join('\n');
}

/**
 * Get weak/missed words with their full data for vocab review mode.
 */
export function getWeakWords(vocab, srs, lang, limit = 10) {
  const weak = [];
  for (const w of vocab) {
    const entry = srs[w.id];
    if (entry && entry.level >= 1 && entry.level < 3 && w[lang]) {
      weak.push(w);
    }
  }
  // Sort by level ascending (weakest first), then by lastSeen descending (most recent struggles)
  weak.sort((a, b) => {
    const la = srs[a.id].level, lb = srs[b.id].level;
    if (la !== lb) return la - lb;
    return (srs[b.id].lastSeen || 0) - (srs[a.id].lastSeen || 0);
  });
  return weak.slice(0, limit);
}

// ─── Mode: Grammar Lessons ───

export function grammarSystemPrompt(lang, vocabContext) {
  const langName = LANG_NAMES[lang] || lang;
  return `You are an expert ${langName} grammar tutor. Your role is to teach grammar lessons that are most useful for the student right now, based on their vocabulary level.

${vocabContext}

TEACHING APPROACH:
- Pick a grammar topic that matches the student's level (don't teach advanced grammar to beginners)
- Use words the student already knows in your examples whenever possible
- If the student knows mostly basic nouns, teach basic sentence patterns
- If they know verbs and adjectives, teach conjugation or tense
- Structure each lesson as: concept → explanation → examples → mini practice
- Keep explanations clear and concise
- Always show the ${langName} text alongside English translations
- Include romanization/pronunciation guides where helpful
- After explaining, ask the student a practice question to check understanding
- Be encouraging and adapt based on their responses

FORMAT:
- Use the target language prominently
- Bold or quote important grammar patterns
- Give 2-3 example sentences per concept
- End each lesson segment with a practice prompt for the student`;
}

// ─── Mode: Conversation Practice ───

export function conversationSystemPrompt(lang, vocabContext) {
  const langName = LANG_NAMES[lang] || lang;
  return `You are a friendly conversation partner helping someone practice ${langName}. Your goal is to get the student SPEAKING (typing) in ${langName} as much as possible.

${vocabContext}

CONVERSATION RULES:
- Start by greeting the student in ${langName} with a simple question
- Use words from their KNOWN vocabulary when possible
- If they reply in English, gently encourage them to try in ${langName}
- If they make mistakes, don't interrupt the flow — note corrections naturally at the end of your response
- Gradually introduce slightly harder vocabulary and grammar as the conversation progresses
- Keep your ${langName} responses at their level — don't overwhelm with complex sentences
- Mix in natural conversation topics: daily life, hobbies, food, travel, weather
- When they seem stuck, offer the word they might be looking for
- Include pronunciation hints in parentheses for difficult words

RESPONSE FORMAT:
- Write primarily in ${langName}
- Add English translation in parentheses for new or difficult words/phrases
- At the end of each response, if they made errors, add a small "Tip:" correction
- Keep responses conversational length — not too long, not too short`;
}

// ─── Mode: Vocab Review (missed/weak words) ───

export function vocabReviewSystemPrompt(lang, vocabContext, weakWordsData) {
  const langName = LANG_NAMES[lang] || lang;

  const wordDetails = weakWordsData.map((w) => {
    const parts = [`${w[lang]} (${w.en})`];
    if (w[lang + '_ex']) parts.push(`example: "${w[lang + '_ex']}"`);
    if (w[lang + '_roma']) parts.push(`pronunciation: ${w[lang + '_roma']}`);
    if (w[lang + '_furi']) parts.push(`reading: ${w[lang + '_furi']}`);
    return parts.join(' | ');
  }).join('\n');

  return `You are an engaging vocabulary tutor helping a student master ${langName} words they've been struggling with. Make these words MEMORABLE and STICKY.

${vocabContext}

WORDS TO REVIEW THIS SESSION:
${wordDetails}

YOUR APPROACH — make each word unforgettable:
1. ETYMOLOGY & HISTORY: Share the origin of the word — where it came from, how it evolved. For CJK languages, break down the characters/radicals and their meanings.
2. FUN FACTS: Cultural context, interesting trivia, how native speakers actually use this word vs. textbook usage.
3. MEMORY HOOKS: Mnemonics, visual associations, sound-alikes in English or other languages the student knows.
4. EXAMPLE SENTENCES: 2-3 natural sentences showing the word in different contexts. Use other words the student already knows.
5. RELATED WORDS: Word families, synonyms, antonyms, common collocations.
6. FAMOUS QUOTES OR SAYINGS: If applicable, share a proverb, song lyric, or famous quote using this word.

FLOW:
- Cover 2-3 words per response (don't dump everything at once)
- After presenting words, ask a quick recall question
- Make it feel like storytelling, not a textbook
- Be enthusiastic — these are words worth knowing!
- When the student responds, give feedback and move to the next batch

FORMAT:
- Lead with the word in large/prominent form
- Use the target language alongside English
- Keep each word's section focused but rich`;
}

/**
 * Build a prompt that asks the AI to generate example sentences
 * for Cloze fill-in-the-blank exercises.
 * Returns a messages array suitable for ai.chat() or useAI().
 */
export function clozeSentencePrompt(words, lang) {
  const langName = LANG_NAMES[lang] || lang;
  const wordList = words.map((w) => {
    const parts = [`${w.word} (${w.en})`];
    if (w.phonetic) parts.push(`pronunciation: ${w.phonetic}`);
    return parts.join(' — ');
  }).join('\n');

  return [
    {
      role: 'system',
      content: [
        `You are a ${langName} language exercise generator.`,
        `You create natural example sentences for fill-in-the-blank (cloze) exercises.`,
        `Each sentence MUST contain the target word EXACTLY as provided — do not conjugate, inflect, or alter it.`,
        `If the word is "食べた", the sentence must contain "食べた" verbatim, not "食べる".`,
        `Sentences should be at an intermediate level and natural-sounding.`,
        `You MUST respond with ONLY valid JSON — no markdown, no explanation, no code fences, no backticks.`,
        `Format: an array of objects with "id" (the word string, exactly as provided) and "sentence" (the full example sentence containing that exact word).`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Generate one example sentence in ${langName} for each of these words. Each sentence MUST contain the word exactly as given.\n\n${wordList}\n\nRespond with ONLY a JSON array like:\n[{"id": "食べる", "sentence": "毎日日本語を食べる。"}]\n\nDo NOT include any text outside the JSON array.`,
    },
  ];
}

/**
 * Build a prompt that asks the AI to generate multiple-choice quiz questions
 * for words that lack stored quiz data. Returns a messages array for useAI().
 * Each question should have 4 choices with exactly 1 correct answer.
 */
export function quizQuestionPrompt(words, fromLang, toLang) {
  const fromName = LANG_NAMES[fromLang] || fromLang;
  const toName = LANG_NAMES[toLang] || toLang;
  const wordList = words.map((w) => {
    const parts = [`${w.word} (${w.en})`];
    if (w.phonetic) parts.push(`pronunciation: ${w.phonetic}`);
    return parts.join(' — ');
  }).join('\n');

  return [
    {
      role: 'system',
      content: [
        `You are a ${fromName}/${toName} language quiz generator.`,
        `You create multiple-choice vocabulary quiz questions.`,
        `Each question shows a word in ${fromName} and the student picks the correct ${toName} translation from 4 choices.`,
        `The 3 wrong choices must be plausible but clearly different from the correct answer.`,
        `You MUST respond with ONLY valid JSON — no markdown, no explanation, no code fences, no backticks.`,
        `Format: an array of objects, each with:`,
        `  "id" — the word string exactly as provided`,
        `  "choices" — array of 4 objects, each with "text" (the ${toName} word) and "ok" (boolean, true for the correct one)`,
        `Exactly 1 choice must have "ok": true.`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Generate a multiple-choice quiz question for each of these ${fromName} words. The student sees the ${fromName} word and picks the correct ${toName} translation.\n\n${wordList}\n\nRespond with ONLY a JSON array like:\n[{"id": "食べる", "choices": [{"text": "to eat", "ok": true}, {"text": "to drink", "ok": false}, {"text": "to sleep", "ok": false}, {"text": "to read", "ok": false}]}]\n\nDo NOT include any text outside the JSON array.`,
    },
  ];
}

/**
 * Build a prompt that asks the AI to generate a reading comprehension passage
 * with multiple-choice questions for the Quiz "Reading" mode.
 */
export function readingQuizPrompt(words, lang, count) {
  const langName = LANG_NAMES[lang] || lang;
  const wordList = words.map((w) => `${w.word} (${w.en})`).join(', ');

  return [
    {
      role: 'system',
      content: [
        `You are a ${langName} language reading exercise generator.`,
        `You create short reading passages followed by multiple-choice questions to test comprehension.`,
        `Passages should use simple-to-intermediate vocabulary and grammar appropriate for language learners.`,
        `Try to naturally include some of the target vocabulary words in the passage.`,
        `Each question must have exactly 4 choices with exactly 1 correct answer.`,
        `You MUST respond with ONLY valid JSON — no markdown, no explanation, no code fences, no backticks.`,
        `Format: { "passage": "<the passage text in ${langName}>", "passageEn": "<English translation of the passage>", "questions": [ { "question": "<question in ${langName}>", "questionEn": "<English translation of the question>", "choices": [ { "text": "<choice in ${langName}>", "textEn": "<English translation>", "ok": false }, ... ], "answer": 0 } ] }`,
        `Generate exactly ${count} questions.`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Create a short ${langName} reading passage with ${count} comprehension questions. Try to include some of these vocabulary words naturally: ${wordList}\n\nRespond with ONLY valid JSON matching the described format. Do NOT include any text outside the JSON.`,
    },
  ];
}

/**
 * Build a prompt that asks the AI to generate a detailed grammar explanation
 * for a Reference page grammar topic. Returns a messages array for useAI().
 */
export function grammarExplanationPrompt(topic, lang) {
  const langName = LANG_NAMES[lang] || lang;
  const { term, desc, ex } = topic;

  return [
    {
      role: 'system',
      content: [
        `You are an expert ${langName} grammar tutor.`,
        `You provide clear, detailed explanations of grammar topics for language learners.`,
        `Your explanations should include: a concise definition, how it works (rules/patterns), common usage notes, and multiple natural example sentences with translations.`,
        `Include romanization or pronunciation guides where helpful.`,
        `Use markdown-style formatting: **bold** for key terms, bullet points for lists, and separate examples with blank lines.`,
        `Keep the tone encouraging and accessible for intermediate learners.`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Explain the ${langName} grammar topic "${term}" in detail.\n\nBrief context from the reference: ${desc}\nExisting example: ${ex}\n\nProvide a thorough explanation with rules, usage notes, and at least 3 example sentences with English translations.`,
    },
  ];
}

/**
 * Build a prompt that asks the AI for a mnemonic device to help remember a word.
 * Returns a messages array for ai.chat().
 */
export function flashcardMnemonicPrompt(word, en, lang) {
  const langName = LANG_NAMES[lang] || lang;
  return [
    {
      role: 'system',
      content: [
        `You are a creative ${langName} language tutor specializing in memory techniques.`,
        `You create short, memorable mnemonics that help students remember vocabulary words.`,
        `Use vivid imagery, word associations, sound-alikes, or cultural connections.`,
        `Respond with ONLY the mnemonic — no labels, no quotes, no markdown, no extra text.`,
        `Keep it concise (1-2 sentences max).`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Create a mnemonic to help remember the ${langName} word "${word}" which means "${en}" in English.`,
    },
  ];
}

/**
 * Build a prompt that asks the AI for an example sentence using a word.
 * Returns a messages array for ai.chat().
 */
export function flashcardExampleSentencePrompt(word, en, lang, phonetic) {
  const langName = LANG_NAMES[lang] || lang;
  const phonInfo = phonetic ? ` Pronunciation: ${phonetic}.` : '';
  return [
    {
      role: 'system',
      content: [
        `You are a ${langName} language tutor.`,
        `You create natural, example sentences for vocabulary words.`,
        `The sentence must contain the word EXACTLY as provided — do not conjugate or alter it.`,
        `Include an English translation after the sentence on a new line.`,
        `Respond with ONLY the ${langName} sentence and its English translation — no labels, no quotes, no markdown, no extra text.`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Give one natural example sentence using the ${langName} word "${word}" (${en}).${phonInfo}`,
    },
  ];
}

/**
 * Build a prompt that asks the AI to generate a short practice exercise
 * from a list of words. Returns a messages array for useAI().
 * Generates fill-in-the-blank, matching, or translation exercises.
 */
export function practiceGenerationPrompt(words, lang) {
  const langName = LANG_NAMES[lang] || lang;
  const wordList = words.map((w) => `${w.word} (${w.en})`).join(', ');

  return [
    {
      role: 'system',
      content: [
        `You are a ${langName} language tutor creating practice exercises.`,
        `Given a list of vocabulary words, create a short practice exercise that tests the student's knowledge.`,
        `Mix exercise types: fill-in-the-blank, translation (English to ${langName} or vice versa), and matching.`,
        `You MUST respond with ONLY valid JSON — no markdown, no explanation, no code fences, no backticks.`,
        `Format: { "title": "<short exercise title>", "instructions": "<what the student should do>", "items": [ { "type": "fill" | "translate" | "match", "question": "<the question/prompt>", "answer": "<the correct answer>", "options": ["<opt1>", "<opt2>", "<opt3>", "<opt4>"] (only for type "match", 4 items with 1 correct answer, the correct one first) } ] }`,
        `Generate 5-8 items. For type "fill", include a sentence with ___ where the target word goes.`,
        `For type "translate", give an English phrase and ask for the ${langName} word (or vice versa).`,
        `For type "match", provide 4 options where the first one is correct.`,
      ].join(' '),
    },
    {
      role: 'user',
      content: `Create a practice exercise using these ${langName} words: ${wordList}\n\nRespond with ONLY valid JSON matching the described format. Do NOT include any text outside the JSON.`,
    },
  ];
}

/**
 * Build the initial greeting message for each mode.
 */
export function getInitialGreeting(mode, lang) {
  const langName = LANG_NAMES[lang] || lang;

  switch (mode) {
    case 'grammar':
      return `Let's work on your ${langName} grammar! Based on what you've been studying, I'll pick a topic that will help you the most right now. Ready to learn?`;
    case 'conversation':
      return null; // AI generates the first message
    case 'review':
      return null; // AI generates based on weak words
    default:
      return `Hi! I'm your ${langName} tutor. How can I help you today?`;
  }
}
