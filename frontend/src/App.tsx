import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom'
import ColorScheme from './features/layout/ColorScheme'
import AppLayout from './features/layout/AppLayout'
import ErrorBoundary from './features/layout/ErrorBoundary'
import { CourseProgressProvider } from './hooks/CourseProgressContext'
import HomeRoute from './features/marketing/HomeRoute'
import SignInPage from './features/auth/SignInPage'
import SignUpPage from './features/auth/SignUpPage'
import VerifyEmailPage from './features/auth/VerifyEmailPage'
import ForgotPasswordPage from './features/auth/ForgotPasswordPage'
import ResetPasswordPage from './features/auth/ResetPasswordPage'
import CourseTreePage from './features/course-catalog/CourseTreePage'
import ChangeCoverPage from './features/books/ChangeCoverPage'
import ExplorePage from './features/course-catalog/ExplorePage'
import UploadCoursePage from './features/course-catalog/UploadCoursePage'
import CourseEditorPage from './features/course-editor/CourseEditorPage'
import GenerateCoursePage from './features/generation/GenerateCoursePage'
import GenerationJobPage from './features/generation/GenerationJobPage'
import HelpPage from './features/help/HelpPage'
import AdminPage from './features/admin/AdminPage'
import UnitPage from './features/lesson-viewer/UnitPage'
import { TourProvider } from './features/tour/TourContext'

function App() {
  return (
    <BrowserRouter>
      <ColorScheme>
        <ErrorBoundary>
          <TourProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomeRoute />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/sign-up" element={<SignUpPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/help" element={<HelpPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route
                  path="/reports"
                  element={<Navigate to="/admin?tab=reports" replace />}
                />
                <Route path="/courses/new" element={<UploadCoursePage />} />
                <Route
                  path="/courses/generate"
                  element={<GenerateCoursePage />}
                />
                <Route
                  path="/courses/generate/:jobId"
                  element={<GenerationJobPage />}
                />
                <Route
                  path="/courses/:courseId"
                  element={
                    <CourseProgressProvider>
                      <Outlet />
                    </CourseProgressProvider>
                  }
                >
                  <Route index element={<CourseTreePage />} />
                  <Route path="edit" element={<CourseEditorPage />} />
                  <Route path="cover" element={<ChangeCoverPage />} />
                  <Route path="units/:unitId" element={<UnitPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </TourProvider>
        </ErrorBoundary>
      </ColorScheme>
    </BrowserRouter>
  )
}

export default App
