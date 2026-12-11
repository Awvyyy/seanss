import { Navigate, Outlet, useLocation } from 'react-router'
import { PageLoader } from '../components/PageState'
import { useAuth } from './useAuth'

// no user: an expired session goes to the login form and comes back here after,
// someone who just logged out (or deleted their account) goes home instead of being asked to log in again
export function RequireAuth() {
  const { user, loading, signedOut } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!user && signedOut) return <Navigate to="/" replace />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

export function RequireAdmin() {
  const { user, loading, signedOut } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!user && signedOut) return <Navigate to="/" replace />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />
  return <Outlet />
}

// door staff and admins: the ticket check page
export function RequireStaff() {
  const { user, loading, signedOut } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!user && signedOut) return <Navigate to="/" replace />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== 'STAFF' && user.role !== 'ADMIN') return <Navigate to="/" replace />
  return <Outlet />
}
