import { useEffect, useState, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
import { BottomNav } from './components/BottomNav';
import { ensureSeeded } from './data/content';
import { startActivityTracking } from './data/activity';
import { startSync } from './data/sync';
import { AdminHome } from './routes/admin/AdminHome';
import { AdminItem } from './routes/admin/AdminItem';
import { VoiceTest } from './routes/admin/VoiceTest';
import { History } from './routes/History';
import { Home } from './routes/Home';
import { Learn } from './routes/Learn';
import { MyWords } from './routes/MyWords';
import { NumberListening } from './routes/NumberListening';
import { Profile } from './routes/Profile';
import { QuickRecall } from './routes/QuickRecall';
import { SoundPairs } from './routes/SoundPairs';
import { NounClasses } from './routes/NounClasses';
import { WordFamilies } from './routes/WordFamilies';
import { Connections } from './routes/Connections';
import { WordBuilding } from './routes/WordBuilding';
import { Elision } from './routes/Elision';
import { Conversations } from './routes/Conversations';
import { HintList } from './routes/HintList';
import { Review } from './routes/Review';
import { Search } from './routes/Search';
import { SpeedSpeaking } from './routes/SpeedSpeaking';
import { Stories, StoryReader } from './routes/Stories';
import { DebugDot } from './routes/DebugMode';
import { PractiseTracker } from './routes/PractiseTracker';
import { AudioEditor } from './routes/AudioEditor';
import { Dialogs } from './routes/Dialogs';
import { Cousins } from './routes/Cousins';
import { StudyTimes } from './routes/StudyTimes';
import { Changelog } from './routes/Changelog';
import { Walk } from './routes/Walk';
import { RealTalk } from './routes/RealTalk';
import { Placement } from './routes/Placement';
import { StreakFreezeNotice } from './routes/StreakFreezeNotice';
import { Topics } from './routes/Topics';
import { VerbBuilder } from './routes/VerbBuilder';
import { UpdateBanner } from './routes/Update';
import { OfflineBanner } from './routes/OfflineBanner';
import { AccessGate } from './routes/Welcome';
import { hasFeature, type Feature } from './data/language';

/** A screen the course language doesn't have yet goes to Home (decision 296). */
function Only({ feature, children }: { feature: Feature; children: ReactNode }) {
  return hasFeature(feature) ? children : <Navigate to="/" replace />;
}

function TabsLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = pathname === '/' ? 'home' : pathname.slice(1);
  return (
    <>
      <main className="screen screen-tabs">
        <Outlet />
      </main>
      <div className="nav-dock">
        <BottomNav active={active} onSelect={(id) => navigate(id === 'home' ? '/' : `/${id}`)} />
      </div>
    </>
  );
}

export function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureSeeded().then(
      () => {
        setReady(true);
        startSync();
        startActivityTracking();
      },
      (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
    );
  }, []);

  if (error) {
    return (
      <p className="screen body" role="alert">
        This browser could not open the app's storage: {error}
      </p>
    );
  }
  if (!ready) return null;

  return (
    <>
      <UpdateBanner />
      <OfflineBanner />
      <DebugDot />
      <AccessGate>
        <BrowserRouter>
          <PractiseTracker />
          <Routes>
            <Route element={<TabsLayout />}>
              <Route index element={<Home />} />
              <Route path="search" element={<Search />} />
              <Route path="history" element={<History />} />
              <Route path="profile" element={<Profile />} />
            </Route>
            <Route path="learn/:deck" element={<Learn />} />
            <Route path="review" element={<Review />} />
            <Route
              path="verbs"
              element={
                <Only feature="verbs">
                  <VerbBuilder />
                </Only>
              }
            />
            <Route
              path="cousins"
              element={
                <Only feature="cousins">
                  <Cousins />
                </Only>
              }
            />
            <Route path="topics" element={<Topics />} />
            <Route path="words" element={<MyWords />} />
            <Route
              path="placement"
              element={
                <Only feature="placement">
                  <Placement />
                </Only>
              }
            />
            <Route path="changelog" element={<Changelog />} />
            <Route path="study" element={<StudyTimes />} />
            <Route
              path="drills/speaking"
              element={
                <Only feature="numberDrills">
                  <SpeedSpeaking />
                </Only>
              }
            />
            <Route
              path="drills/numbers"
              element={
                <Only feature="numberDrills">
                  <NumberListening />
                </Only>
              }
            />
            <Route path="drills/recall" element={<QuickRecall />} />
            <Route
              path="drills/pairs"
              element={
                <Only feature="soundPairs">
                  <SoundPairs />
                </Only>
              }
            />
            <Route
              path="drills/classes"
              element={
                <Only feature="nounClasses">
                  <NounClasses />
                </Only>
              }
            />
            <Route
              path="drills/families"
              element={
                <Only feature="wordFamilies">
                  <WordFamilies />
                </Only>
              }
            />
            <Route
              path="drills/connections"
              element={
                <Only feature="connections">
                  <Connections />
                </Only>
              }
            />
            <Route
              path="drills/building"
              element={
                <Only feature="wordBuilding">
                  <WordBuilding />
                </Only>
              }
            />
            <Route
              path="drills/elision"
              element={
                <Only feature="elision">
                  <Elision />
                </Only>
              }
            />
            <Route
              path="conversations"
              element={
                <Only feature="conversations">
                  <Conversations />
                </Only>
              }
            />
            <Route path="dialogs" element={<Dialogs />} />
            <Route path="talk" element={<RealTalk />} />
            <Route path="dialogs/:id" element={<Dialogs />} />
            <Route
              path="walk"
              element={
                <Only feature="walk">
                  <Walk />
                </Only>
              }
            />
            <Route
              path="hints"
              element={
                <Only feature="wordNotes">
                  <HintList />
                </Only>
              }
            />
            <Route path="audio" element={<AudioEditor />} />
            <Route
              path="stories"
              element={
                <Only feature="stories">
                  <Stories />
                </Only>
              }
            />
            <Route
              path="stories/:id"
              element={
                <Only feature="stories">
                  <StoryReader />
                </Only>
              }
            />
            <Route path="admin" element={<AdminHome />} />
            <Route path="admin/items/:id" element={<AdminItem />} />
            <Route path="admin/voices" element={<VoiceTest />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <StreakFreezeNotice />
        </BrowserRouter>
      </AccessGate>
    </>
  );
}
