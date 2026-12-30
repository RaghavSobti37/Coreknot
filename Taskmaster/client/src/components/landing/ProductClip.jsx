import React, { useEffect, useRef } from 'react';

/** Silent looping product scene. Loads and plays only while it is on screen. */
export default function ProductClip({ src, poster, label, playing, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    if (!playing) {
      video.pause();
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play()?.catch(() => {});
      else video.pause();
    }, { threshold: 0.25 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [playing]);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      aria-label={label}
      className={className}
      preload="none"
      muted
      loop
      playsInline
      disablePictureInPicture
    />
  );
}
