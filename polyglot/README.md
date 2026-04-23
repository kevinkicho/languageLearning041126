# PolyGlot

A multilingual vocabulary learning app powered by AI, built with React 19 and Vite 8.

## Features

### AI Tutor (Ollama-powered)
- **Grammar mode** — AI picks grammar topics tailored to your vocabulary level
- **Conversation mode** — practice chatting in your target language
- **Review mode** — deep-dive into weak words with etymology, fun facts, memory hooks, and example sentences
- Supports local Ollama (via ollama-4-android or desktop) and Ollama cloud with API key
- Streaming chat responses

### Spaced Repetition System (SRS)
- 5-level SRS (unseen, learning, weak, known, mastered)
- Daily review queue with smart scheduling
- Progress tracking with streaks and daily goals

### Study Activities
- **Learn** — discover new vocabulary with phonetics and example sentences
- **Review** — SRS-driven review sessions
- **Quiz** — multiple choice testing
- **Flashcards** — card flipping with self-rating
- **Type Practice** — type answers in the target language
- **Fill in the Blank (Cloze)** — complete sentences with missing words
- **Sentence Builder** — rebuild scrambled sentences
- **Timed Challenge** — answer as many as you can before time runs out

### Other
- **Word of the Day** — immersive display with auto-fit text sizing
- **Word Lists** — browse and manage vocabulary
- **Explore** — search and discover words
- **Kanji Dictionary** — CJK character lookup
- **Reference** — grammar and language reference
- **Analytics** — study statistics and progress charts
- **Leaderboard** — compete with other learners
- **Achievements** — unlock badges for milestones
- **Share Card** — generate progress images

## Tech Stack

- **Frontend**: React 19, React Router 7
- **Build**: Vite 8
- **Styling**: Tailwind CSS v4 + legacy CSS (coexisting during migration)
- **Backend**: Firebase Realtime Database + Firebase Auth
- **AI**: Ollama API (local or cloud)
- **Animation**: Framer Motion

## Responsive Design

Fully responsive across desktop, tablet, and mobile (portrait and landscape):
- Desktop: sidebar navigation
- Mobile portrait: bottom tab bar with "More" sheet
- Mobile landscape: right sidebar nav with compact layout
- Custom Tailwind variants: `mobile:`, `ls:` (landscape), `xs:` (extra small)

## Getting Started

```bash
cd polyglot
npm install
npm run dev
```

The dev server runs on `http://localhost:64036`.

### AI Setup

1. Install [Ollama](https://ollama.ai) or use ollama-4-android on mobile
2. Open Settings in the app
3. Set the Ollama port (default: 11434) or enter a cloud endpoint + API key
4. Select a model and test the connection
