import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import { createTheme, MantineProvider, virtualColor } from '@mantine/core'
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom'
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
import ExplorePage from './features/course-catalog/ExplorePage'
import UploadCoursePage from './features/course-catalog/UploadCoursePage'
import CourseEditorPage from './features/course-editor/CourseEditorPage'
import GenerateCoursePage from './features/generation/GenerateCoursePage'
import GenerationJobPage from './features/generation/GenerationJobPage'
import HelpPage from './features/help/HelpPage'
import ReportsPage from './features/help/ReportsPage'
import UnitPage from './features/lesson-viewer/UnitPage'
import { TourProvider } from './features/tour/TourContext'

const theme = createTheme({
  fontFamily: 'Jost, sans-serif',
  headings: {
    fontFamily: 'Jost, sans-serif',
    sizes: {
      h1: { fontSize: 'clamp(1.6rem, 6vw, 2.125rem)' },
      h2: { fontSize: 'clamp(1.35rem, 5vw, 1.625rem)' },
    },
  },
  primaryColor: 'primary',
  primaryShade: { light: 9, dark: 7 },
  defaultRadius: 'md',
  colors: {
    // Primary color, light mode: #7B00B9
    brandLight: [
      '#f8ebff',
      '#edd1fb',
      '#db9ef9',
      '#c968f9',
      '#b93df8',
      '#af25f8',
      '#ab1bf9',
      '#9611de',
      '#850bc6',
      '#7b00b9',
    ],
    // Primary color, dark mode: #B529B5
    brandDark: [
      '#ffecff',
      '#f8d8f8',
      '#edaeed',
      '#e282e2',
      '#d95cd8',
      '#d345d3',
      '#d138d1',
      '#b529b5',
      '#a522a6',
      '#911791',
    ],
    primary: virtualColor({
      name: 'primary',
      light: 'brandLight',
      dark: 'brandDark',
    }),
  },
})

function App() {
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <ErrorBoundary>
        <TourProvider>
          <BrowserRouter>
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
                <Route path="/reports" element={<ReportsPage />} />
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
                  <Route path="units/:unitId" element={<UnitPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </TourProvider>
      </ErrorBoundary>
    </MantineProvider>
  )
}

export default App
