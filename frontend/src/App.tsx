import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { RequireAdmin, RequireAuth, RequireStaff } from './auth/guards'
import { Layout } from './components/Layout'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage'
import { AdminMovieFormPage } from './pages/admin/AdminMovieFormPage'
import { AdminMoviesPage } from './pages/admin/AdminMoviesPage'
import { AdminScreeningsPage } from './pages/admin/AdminScreeningsPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { CinemasPage } from './pages/CinemasPage'
import { HomePage } from './pages/HomePage'
import { LegalPage } from './pages/LegalPage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { MoviePage } from './pages/MoviePage'
import { MyTicketsPage } from './pages/MyTicketsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProfilePage } from './pages/ProfilePage'
import { SeatsPage } from './pages/SeatsPage'
import { StaffCheckPage } from './pages/StaffCheckPage'
import { TicketPage } from './pages/TicketPage'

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
  return <RouterProvider router={router} />
}
