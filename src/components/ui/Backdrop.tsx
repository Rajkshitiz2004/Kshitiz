import { useEffect, useRef, useState } from 'react';
import { portfolio } from '../../data/portfolio.config';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { MOTION_OK } from '../../lib/motion';

/** Fixed site-wide background: looping muted video with poster and reduced-motion fallback. */
export function Backdrop() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const animate = useMediaQuery(MOTION_OK);
  const [failed, setFailed] = useState(false);

  const showVideo = !!portfolio.backgroundVideo && animate && !failed;

  useEffect(() => {
    if (!showVideo) return;
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) video.pause();
      else void video.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [showVideo]);

  return (
    <div className="backdrop" aria-hidden="true">
      {showVideo ? (
        <video
          ref={videoRef}
          src={portfolio.backgroundVideo}
          poster={portfolio.background}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onError={() => setFailed(true)}
        />
      ) : (
        portfolio.background && <img src={portfolio.background} alt="" />
      )}
    </div>
  );
}
