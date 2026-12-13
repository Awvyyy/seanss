import { lazy, useEffect } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { RequireAdmin, RequireAuth, RequireStaff } from './auth/guards'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { MoviePage } from './pages/MoviePage'
import { NotFoundPage } from './pages/NotFoundPage'

// the pages almost every visit starts on ship in the main file. everything else is its own file, loaded
// when someone opens it, so a first visit doesn't download the admin, the door check or the qr code library
const loadSeats = () => import('./pages/SeatsPage')
const loadAuth = () => import('./pages/AuthPages')
const loadCheckout = () => import('./pages/CheckoutPage')

const SeatsPage = lazy(() => loadSeats().then((m) => ({ default: m.SeatsPage })))
const LoginPage = lazy(() => loadAuth().then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => loadAuth().then((m) => ({ default: m.RegisterPage })))
const CheckoutPage = lazy(() => loadCheckout().then((m) => ({ default: m.CheckoutPage })))
const CinemasPage = lazy(() => import('./pages/CinemasPage').then((m) => ({ default: m.CinemasPage })))
const LegalPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })))
const MyTicketsPage = lazy(() => import('./pages/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage })))
const TicketPage = lazy(() => import('./pages/TicketPage').then((m) => ({ default: m.TicketPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const StaffCheckPage = lazy(() => import('./pages/StaffCheckPage').then((m) => ({ default: m.StaffCheckPage })))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const AdminMoviesPage = lazy(() => import('./pages/admin/AdminMoviesPage').then((m) => ({ default: m.AdminMoviesPage })))
const AdminMovieFormPage = lazy(() =>
  import('./pages/admin/AdminMovieFormPage').then((m) => ({ default: m.AdminMovieFormPage })))
const AdminScreeningsPage = lazy(() =>
  import('./pages/admin/AdminScreeningsPage').then((m) => ({ default: m.AdminScreeningsPage })))
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })))

// the buying path (seats, log in, payment) is fetched in the background once the first page is up,
// so picking a showtime never waits for a download
function preloadPurchasePages() {
  const load = () => void Promise.all([loadSeats(), loadAuth(), loadCheckout()]).catch(() => {})
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 4000 })
  else setTimeout(load, 2000)
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/movies/:id', element: <MoviePage /> },
      { path: '/cinemas', element: <CinemasPage /> },
      { path: '/screenings/:id', element: <SeatsPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/terms', element: <LegalPage doc="terms" /> },
      { path: '/privacy', element: <LegalPage doc="privacy" /> },
      { path: '/cookies', element: <LegalPage doc="cookies" /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/checkout/:bookingId', element: <CheckoutPage /> },
          { path: '/tickets', element: <MyTicketsPage /> },
          { path: '/tickets/:bookingId', element: <TicketPage /> },
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
      {
        element: <RequireStaff />,
        children: [{ path: '/staff', element: <StaffCheckPage /> }],
      },
      {
        path: '/admin',
        element: <RequireAdmin />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="/admin/movies" replace /> },
              { path: 'movies', element: <AdminMoviesPage /> },
              { path: 'movies/new', element: <AdminMovieFormPage /> },
              { path: 'movies/:id', element: <AdminMovieFormPage /> },
              { path: 'screenings', element: <AdminScreeningsPage /> },
              { path: 'bookings', element: <AdminBookingsPage /> },
              { path: 'users', element: <AdminUsersPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  useEffect(preloadPurchasePages, [])
  return <RouterProvider router={router} />
}
