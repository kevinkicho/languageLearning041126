import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { SRSProvider } from './contexts/SRSContext';
import { SettingsProvider } from './contexts/SettingsContext';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Tooltip from './components/Tooltip';
import Onboarding from './components/Onboarding';

// Lazy-loaded pages
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Learn = lazy(() => import('./pages/Learn'));
const Review = lazy(() => import('./pages/Review'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Explore = lazy(() => import('./pages/Explore'));
const Dictionary = lazy(() => import('./pages/Dictionary'));
const Settings = lazy(() => import('./pages/Settings'));
const TypePractice = lazy(() => import('./pages/TypePractice'));
const SentenceBuilder = lazy(() => import('./pages/SentenceBuilder'));
const Flashcards = lazy(() => import('./pages/Flashcards'));
const TimedChallenge = lazy(() => import('./pages/TimedChallenge'));
const Cloze = lazy(() => import('./pages/Cloze'));
const WordLists = lazy(() => import('./pages/WordLists'));
const Reference = lazy(() => import('./pages/Reference'));
const Analytics = lazy(() => import('./pages/Analytics'));
const AITutor = lazy(() => import('./pages/AITutor'));
const FlashcardsAI = lazy(() => import('./pages/FlashcardsAI'));

function PageLoader() {
  return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text3)', fontSize: '0.82rem' }}>Loading...</div>;
}

function AppInner() {
  const [onboarded, setOnboarded] = useState(() => localStorage.getItem('pg2_onboarded') === '1');

  return (
    <>
      {!onboarded && <Onboarding onComplete={() => setOnboarded(true)} />}
      <Tooltip />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="learn" element={<Learn />} />
            <Route path="review" element={<Review />} />
            <Route path="quiz" element={<Quiz />} />
            <Route path="type" element={<TypePractice />} />
            <Route path="sentences" element={<SentenceBuilder />} />
            <Route path="flashcards" element={<Flashcards />} />
            <Route path="flashcards-ai" element={<FlashcardsAI />} />
            <Route path="timed" element={<TimedChallenge />} />
            <Route path="cloze" element={<Cloze />} />
            <Route path="wordlists" element={<WordLists />} />
            <Route path="reference" element={<Reference />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="explore" element={<Explore />} />
            <Route path="dictionary" element={<Dictionary />} />
            <Route path="tutor" element={<AITutor />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <DataProvider>
            <SRSProvider>
              <SettingsProvider>
                <AppInner />
              </SettingsProvider>
            </SRSProvider>
          </DataProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
