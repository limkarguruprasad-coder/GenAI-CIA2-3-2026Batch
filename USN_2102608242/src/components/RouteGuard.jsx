import { Navigate, useLocation } from 'react-router-dom'
import LoadingState from './LoadingState'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth(); const location = useLocation()
  if (loading) return <LoadingState label="Checking your session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
export function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingState label="Checking your session…" />
  if (user) return <Navigate to="/" replace />
  return children
}
