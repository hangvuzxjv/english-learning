import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

const AppLayout = lazy(() => import('./layouts/AppLayout'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const CoursesPage = lazy(() => import('./pages/CoursesPage'));
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'));
const QuestionsPage = lazy(() => import('./pages/QuestionsPage'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage'));
const QuestsPage = lazy(() => import('./pages/QuestsPage'));
const QuestionStatsPage = lazy(() => import('./pages/QuestionStatsPage'));

export default function App() {
  const { checkingSession } = useAuth();
  if (checkingSession) {
    return <div className="app-loading"><span className="spinner" /></div>;
  }

  return (
    <Suspense fallback={<div className="app-loading"><span className="spinner" /></div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:courseId" element={<CourseDetailPage />} />
            <Route path="/questions" element={<QuestionsPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/quests" element={<QuestsPage />} />
            <Route path="/stats" element={<QuestionStatsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
