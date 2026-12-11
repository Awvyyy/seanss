import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { catalogApi } from '../api/endpoints'
import { useLang } from '../i18n/useLang'

// starts loading a film page when the pointer rests on a link to it (or focus lands there), so by the
// click it is usually here already and the page opens without a spinner. same keys as MoviePage.
// the short wait skips films the mouse only passes over on its way somewhere else
export function usePrefetchFilm(id: number, date: string, cinemaId: string | null = null) {
  const client = useQueryClient()
  const lang = useLang()
  const timer = useRef<number | undefined>(undefined)

  const load = () => {
    void client.prefetchQuery({ queryKey: ['movie', id, lang], queryFn: () => catalogApi.movie(id) })
    void client.prefetchQuery({ queryKey: ['movie-days', id, cinemaId], queryFn: () => catalogApi.movieDays(id, cinemaId) })
    void client.prefetchQuery({
      queryKey: ['movie-screenings', id, date, cinemaId],
      queryFn: () => catalogApi.movieScreenings(id, date, cinemaId),
    })
  }

  return {
    onPointerEnter: () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(load, 120)
    },
    onPointerLeave: () => window.clearTimeout(timer.current),
    onFocus: load,
  }
}
