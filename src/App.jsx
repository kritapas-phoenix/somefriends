import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import './App.css'
import { isSupabaseConfigured } from './lib/supabase'
import AuthProvider from './context/AuthProvider'
import { useAuth } from './context/auth'
import { PublicOnly, RequireAuth, RequireOnboarded } from './components/RouteGuards'
import AppShell from './components/AppShell'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import OnboardingPage from './pages/OnboardingPage'
import HomePage from './pages/HomePage'
import ChatPage from './pages/ChatPage'
import AdminPage from './pages/AdminPage'

function MissingConfig() {
  return (
    <div className="screen-center">
      <div className="card status-card">
        <p className="eyebrow">Setup needed</p>
        <h1 className="display status-title">Supabase isn’t configured.</h1>
        <p className="muted">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code>, then
          restart the dev server.
        </p>
      </div>
    </div>
  )
}

function ChatRoute() {
  const { chatId } = useParams()
  return <ChatPage key={chatId} chatId={chatId} />
}

function AdminRoute() {
  const { account } = useAuth()
  if (account?.role !== 'admin') return <Navigate to="/" replace />
  return <AdminPage />
}

export default function App() {
  if (!isSupabaseConfigured) return <MissingConfig />

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="/welcome" element={<OnboardingPage />} />
            <Route element={<RequireOnboarded />}>
              <Route path="/admin" element={<AdminRoute />} />
              <Route element={<AppShell />}>
                <Route index element={<HomePage />} />
                <Route path="/chat/:chatId" element={<ChatRoute />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}