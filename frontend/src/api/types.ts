export const GENRES = [
  'ACTION', 'ADVENTURE', 'ANIMATION', 'COMEDY', 'CRIME', 'DOCUMENTARY', 'DRAMA', 'FAMILY',
  'FANTASY', 'HISTORY', 'HORROR', 'MUSIC', 'MYSTERY', 'ROMANCE', 'SCI_FI', 'THRILLER',
] as const
export type Genre = (typeof GENRES)[number]

export const AGE_RATINGS = ['PERE', 'L', 'MS-6', 'MS-12', 'K-12', 'K-14', 'K-16', 'K-18'] as const

export const MOVIE_LANGUAGES = ['et', 'en', 'ru', 'fi', 'de', 'fr', 'es', 'it', 'sv', 'ja', 'ko'] as const
export type MovieLanguage = (typeof MOVIE_LANGUAGES)[number]

export type ScreeningFormat = 'TWO_D' | 'THREE_D'
export type SeatType = 'STANDARD' | 'VIP'
export type SeatStatus = 'FREE' | 'HELD' | 'SOLD' | 'MINE'
export type BookingStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED'
export type Role = 'USER' | 'STAFF' | 'ADMIN'

export interface User {
  id: number
  email: string
  fullName: string
  role: Role
  memberSince: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface Cinema {
  id: number
  name: string
  address: string
  district: string
}

export interface CinemaOverview extends Cinema {
  hallCount: number
  seatCount: number
  vipSeatCount: number
}

// one line of the header live search
export interface SearchHit {
  id: number
  title: string
  originalTitle: string
  posterUrl: string | null
  year: number | null
  imdbRating: number | null
  ageRating: string
  nextScreening: string
}

// screenings a film still has on one day
export interface DayCount {
  date: string
  screenings: number
}

export interface Showtime {
  screeningId: number
  startsAt: string
  cinemaName: string
  format: ScreeningFormat
}

export interface MovieCard {
  id: number
  title: string
  originalTitle: string
  posterUrl: string | null
  durationMin: number
  ageRating: string
  genres: Genre[]
  screeningCount: number
  showtimes: Showtime[]
  imdbRating: number | null
  accentColor: string | null
}

export interface MovieDetails {
  id: number
  title: string
  originalTitle: string
  description: string
  durationMin: number
  ageRating: string
  releaseDate: string | null
  posterUrl: string | null
  trailerUrl: string | null
  originalLanguage: string
  genres: Genre[]
  imdbId: string | null
  imdbRating: number | null
  director: string | null
  cast: string | null
  accentColor: string | null
}

export interface ScreeningBrief {
  id: number
  startsAt: string
  format: ScreeningFormat
  language: string
  subtitles: string[]
  hallName: string
  basePriceCents: number
  seatsTotal: number
  seatsFree: number
  vipFree: number
}

export interface CinemaScreenings {
  cinema: Cinema
  screenings: ScreeningBrief[]
}

export interface MovieBrief {
  id: number
  title: string
  posterUrl: string | null
  ageRating: string
  durationMin: number
  accentColor: string | null
}

export interface ScreeningDetails {
  id: number
  startsAt: string
  endsAt: string
  format: ScreeningFormat
  language: string
  subtitles: string[]
  basePriceCents: number
  movie: MovieBrief
  cinema: Cinema
  hallName: string
  bookingOpen: boolean
}

export interface SeatView {
  id: number
  seatNo: number
  type: SeatType
  priceCents: number
  status: SeatStatus
}

export interface SeatRow {
  rowNo: number
  seats: SeatView[]
}

export interface SeatMap {
  screeningId: number
  bookingOpen: boolean
  maxSeats: number
  rows: SeatRow[]
}

export interface BookedSeat {
  seatId: number
  rowNo: number
  seatNo: number
  type: SeatType
  priceCents: number
}

export interface Booking {
  id: number
  status: BookingStatus
  screening: {
    id: number
    startsAt: string
    format: ScreeningFormat
    language: string
    subtitles: string[]
    movie: MovieBrief
    cinema: Cinema
    hallName: string
  }
  seats: BookedSeat[]
  totalCents: number
  expiresAt: string
  ticketCode: string | null
  createdAt: string
  paidAt: string | null
  refundedAt: string | null
  checkedInAt: string | null
  refundable: boolean
  cardBrand: string | null
  cardLast4: string | null
}

export interface PaymentRequest {
  cardNumber: string
  cardHolder: string
  expiryMonth: number
  expiryYear: number
  cvv: string
}

export interface MovieText {
  title: string
  description: string
}

export interface MovieForm {
  originalTitle: string
  durationMin: number
  ageRating: string
  releaseDate: string | null
  posterUrl: string
  trailerUrl: string
  originalLanguage: string
  active: boolean
  genres: Genre[]
  translations: Partial<Record<'et' | 'en' | 'ru', MovieText>>
  imdbId: string
  imdbRating: number | null
  director: string
  castNames: string
}

// prefill from OMDb, null = OMDb doesnt know
export interface OmdbMovie {
  imdbId: string
  originalTitle: string
  plot: string | null
  durationMin: number | null
  ageRating: string
  usRating: string | null
  releaseDate: string | null
  posterUrl: string | null
  originalLanguage: string
  genres: Genre[]
  imdbRating: number | null
  director: string | null
  castNames: string | null
}

export interface AdminMovie extends MovieForm {
  id: number
  screeningCount: number
  accentColor: string | null
}

export interface ScreeningForm {
  movieId: number
  hallId: number
  startsAt: string
  format: ScreeningFormat
  language: string
  subtitles: string[]
  basePriceCents: number
}

export interface AdminScreening {
  id: number
  movieId: number
  movieTitle: string
  cinemaId: number
  cinemaName: string
  hallId: number
  hallName: string
  startsAt: string
  startsAtLocal: string
  endsAt: string
  format: ScreeningFormat
  language: string
  subtitles: string[]
  basePriceCents: number
  soldSeats: number
  totalSeats: number
}

export interface AdminHall {
  id: number
  name: string
  cinemaId: number
  cinemaName: string
  seatCount: number
}

export interface AdminBooking {
  id: number
  status: BookingStatus
  userEmail: string
  userName: string
  screeningId: number
  movieTitle: string
  cinemaName: string
  hallName: string
  startsAt: string
  seats: string[]
  totalCents: number
  createdAt: string
  paidAt: string | null
  refundedAt: string | null
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface AdminUser {
  id: number
  email: string
  fullName: string
  role: Role
  memberSince: string
  paidBookings: number
}

// what the door scanner gets back. only ADMIT lets the person in
export type CheckResult = 'ADMIT' | 'NOT_FOUND' | 'NOT_VALID' | 'ALREADY_USED' | 'WRONG_CINEMA' | 'ENDED' | 'TOO_EARLY'

export interface CheckedTicket {
  bookingId: number
  shortCode: string | null
  status: BookingStatus
  holderName: string
  movieTitle: string
  ageRating: string
  format: ScreeningFormat
  startsAt: string
  endsAt: string
  cinemaId: number
  cinemaName: string
  hallName: string
  seats: BookedSeat[]
  checkedInAt: string | null
}

export interface TicketCheck {
  result: CheckResult
  ticket: CheckedTicket | null
}
