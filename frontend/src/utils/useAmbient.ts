import { useEffect } from 'react'

// the room takes on the film's color: sets --ambient on <html>, index.css turns it into a soft wash
// at the top of the page. leaving the page fades it back to plain dark
export function useAmbient(color: string | null | undefined) {
  useEffect(() => {
    const root = document.documentElement
    if (color) root.style.setProperty('--ambient', color)
    else root.style.removeProperty('--ambient')
    return () => {
      root.style.removeProperty('--ambient')
    }
  }, [color])
}
