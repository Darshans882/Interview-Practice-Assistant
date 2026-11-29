import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import AnswerFeedbackPage from "./pages/AnswerFeedbackPage";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import InterviewHistoryPage from "./pages/InterviewHistoryPage";
import InterviewSetupPage from "./pages/InterviewSetupPage";
import LandingPage from "./pages/LandingPage";
import LiveInterviewPage from "./pages/LiveInterviewPage";
import PerformanceReportPage from "./pages/PerformanceReportPage";
import ProgressAnalyticsPage from "./pages/ProgressAnalyticsPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage defaultMode="login" />} />
              <Route path="/register" element={<AuthPage defaultMode="register" />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/setup"
                element={
                  <ProtectedRoute>
                    <InterviewSetupPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interview/:sessionId"
                element={
                  <ProtectedRoute>
                    <LiveInterviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interview/:sessionId/feedback"
                element={
                  <ProtectedRoute>
                    <AnswerFeedbackPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interview/:sessionId/feedback/:questionId"
                element={
                  <ProtectedRoute>
                    <AnswerFeedbackPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/:sessionId"
                element={
                  <ProtectedRoute>
                    <PerformanceReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <InterviewHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute>
                    <ProgressAnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
