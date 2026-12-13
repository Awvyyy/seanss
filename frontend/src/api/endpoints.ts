import { api } from './client'
import type {
  AdminBooking, AdminHall, AdminMovie, AdminScreening, AdminUser, AuthResponse, Booking, BookingStatus, CinemaOverview,
  CinemaScreenings, DayCount, Genre, MovieCard, MovieDetails, MovieForm, OmdbMovie, Page, PaymentRequest, Role, ScreeningDetails,
  ScreeningFormat, ScreeningForm, SearchHit, SeatMap, TicketCheck, User,
} from './types'

export const authApi = {
  login: (email: string, password: string) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (email: string, password: string, fullName: string) =>
    api<AuthResponse>('/auth/register', { method: 'POST', body: { email, password, fullName } }),
  me: () => api<User>('/auth/me'),
}

export const profileApi = {
  update: (fullName: string) => api<User>('/users/me', { method: 'PUT', body: { fullName } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<void>('/users/me/password', { method: 'PUT', body: { currentPassword, newPassword } }),
  // comes back as an object, the page turns it into a .json download
  exportData: () => api<unknown>('/users/me/export'),
  deleteAccount: (password: string) => api<void>('/users/me/delete', { method: 'POST', body: { password } }),
}

export interface MovieFilter {
  date: string
  cinemaId?: string | null
  genre?: Genre | null
  language?: string | null
  format?: ScreeningFormat | null
  q?: string | null
}

export const catalogApi = {
  cinemas: () => api<CinemaOverview[]>('/cinemas'),
  movies: (filter: MovieFilter) => api<MovieCard[]>('/movies', { params: { ...filter } }),
  search: (q: string) => api<SearchHit[]>('/movies/search', { params: { q } }),
  movie: (id: number) => api<MovieDetails>(`/movies/${id}`),
  movieDays: (id: number, cinemaId?: string | null) => api<DayCount[]>(`/movies/${id}/days`, { params: { cinemaId } }),
  movieScreenings: (id: number, date: string, cinemaId?: string | null) =>
    api<CinemaScreenings[]>(`/movies/${id}/screenings`, { params: { date, cinemaId } }),
  screening: (id: number) => api<ScreeningDetails>(`/screenings/${id}`),
  seats: (id: number) => api<SeatMap>(`/screenings/${id}/seats`),
}

export const bookingApi = {
  create: (screeningId: number, seatIds: number[]) =>
    api<Booking>('/bookings', { method: 'POST', body: { screeningId, seatIds } }),
  my: () => api<Booking[]>('/bookings/my'),
  get: (id: number) => api<Booking>(`/bookings/${id}`),
  cancel: (id: number) => api<void>(`/bookings/${id}`, { method: 'DELETE' }),
  pay: (id: number, payment: PaymentRequest) => api<Booking>(`/bookings/${id}/pay`, { method: 'POST', body: payment }),
  refund: (id: number) => api<Booking>(`/bookings/${id}/refund`, { method: 'POST' }),
}

export const adminApi = {
  movies: () => api<AdminMovie[]>('/admin/movies'),
  movie: (id: number) => api<AdminMovie>(`/admin/movies/${id}`),
  createMovie: (form: MovieForm) => api<AdminMovie>('/admin/movies', { method: 'POST', body: form }),
  updateMovie: (id: number, form: MovieForm) => api<AdminMovie>(`/admin/movies/${id}`, { method: 'PUT', body: form }),
  deleteMovie: (id: number) => api<void>(`/admin/movies/${id}`, { method: 'DELETE' }),
  omdb: (query: string) => api<OmdbMovie>('/admin/movies/omdb', { params: { query } }),

  halls: () => api<AdminHall[]>('/admin/halls'),
  screenings: (params: { date: string; cinemaId?: string | null; movieId?: string | null }) =>
    api<AdminScreening[]>('/admin/screenings', { params }),
  createScreening: (form: ScreeningForm) => api<AdminScreening>('/admin/screenings', { method: 'POST', body: form }),
  updateScreening: (id: number, form: ScreeningForm) =>
    api<AdminScreening>(`/admin/screenings/${id}`, { method: 'PUT', body: form }),
  deleteScreening: (id: number) => api<void>(`/admin/screenings/${id}`, { method: 'DELETE' }),

  bookings: (params: { status?: BookingStatus | null; q?: string; page: number; size?: number }) =>
    api<Page<AdminBooking>>('/admin/bookings', { params }),

  users: (params: { q?: string; role?: Role | null; page: number; size?: number }) =>
    api<Page<AdminUser>>('/admin/users', { params }),
  setRole: (id: number, role: Role) => api<AdminUser>(`/admin/users/${id}/role`, { method: 'PUT', body: { role } }),
}

export const staffApi = {
  check: (code: string, cinemaId: number | null) =>
    api<TicketCheck>('/staff/tickets/check', { method: 'POST', body: { code, cinemaId } }),
}
