import { useEffect, useRef } from "react"

let activeVideo = null

export default function AutoplayVideo({
  autoPlayWhenVisible = true,
  className,
  controls = true,
  muted = true,
  onPlay,
  onPause,
  playsInline = true,
  preload = "metadata",
  src,
  ...videoProps
}) {
  const videoRef = useRef(null)
  const handlePlay = (event) => {
    const video = event.currentTarget
    if (activeVideo && activeVideo !== video) activeVideo.pause()
    activeVideo = video
    onPlay?.(event)
  }
  const handlePause = (event) => {
    if (activeVideo === event.currentTarget) activeVideo = null
    onPause?.(event)
  }

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined

    if (!autoPlayWhenVisible || typeof IntersectionObserver === "undefined") {
      if (!autoPlayWhenVisible) video.pause()
      return () => {
        if (activeVideo === video) activeVideo = null
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        video.play().catch(() => {})
      } else {
        video.pause()
      }
    }, { threshold: [0, 0.5] })

    observer.observe(video)
    return () => {
      observer.disconnect()
      video.pause()
      if (activeVideo === video) activeVideo = null
    }
  }, [autoPlayWhenVisible, src])

  return (
    <video
      {...videoProps}
      ref={videoRef}
      className={className}
      src={src}
      controls={controls}
      muted={muted}
      playsInline={playsInline}
      preload={preload}
      onPlay={handlePlay}
      onPause={handlePause}
    />
  )
}
