import { useCallback, useState } from 'react'

// tells when an <img> really has its picture, so css can fade it in then and not on mount.
// tied to src: a new picture in the same element starts out not ready again.
// the ref covers pictures that come straight out of the cache
export function useImageReady(src: string | null | undefined) {
  const [readySrc, setReadySrc] = useState<string | null>(null)
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (src && el?.complete && el.naturalWidth > 0) setReadySrc(src)
  }, [src])
  const onLoad = () => {
    if (src) setReadySrc(src)
  }
  return { ready: !!src && readySrc === src, ref, onLoad }
}
