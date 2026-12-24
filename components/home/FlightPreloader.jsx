'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { site } from '@/data/site';

export default function FlightPreloader() {
  const [hidden, setHidden] = useState(false);
  const [removed, setRemoved] = useState(false);
  const videoRef = useRef(null);
  const dismissedRef = useRef(false);
  const readyFiredRef = useRef(false);

  const fireHeroReady = useCallback(() => {
    if (readyFiredRef.current) return;
    readyFiredRef.current = true;
    document.documentElement.classList.remove('is-preloading');
    document.documentElement.classList.add('skip-preloader');
    document.body.style.overflow = '';
    window.dispatchEvent(new Event('hero:ready'));
  }, []);

  const dismissNow = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setHidden(true);
    fireHeroReady();
    setTimeout(() => setRemoved(true), 580);
  }, [fireHeroReady]);

  useEffect(() => {
    let alreadyVisited = false;
    try {
      alreadyVisited = sessionStorage.getItem('yuevaan_site_visited') === '1';
      sessionStorage.setItem('yuevaan_site_visited', '1');
    } catch {}

    const hasPreloadingFlag = document.documentElement.classList.contains('is-preloading');
    const skip =
      document.documentElement.classList.contains('skip-preloader') ||
      (alreadyVisited && !hasPreloadingFlag);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (skip || reduceMotion || !site.media.preloaderVideo) {
      const id = requestAnimationFrame(() => {
        setHidden(true);
        setRemoved(true);
        fireHeroReady();
      });
      return () => cancelAnimationFrame(id);
    }

    document.body.style.overflow = 'hidden';

    const vid = videoRef.current;
    if (vid) {
      vid.muted = true;
      vid.playsInline = true;
      vid.currentTime = 0;
      const playPromise = vid.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // If autoplay is blocked, fall through to hard-stop timer cleanly
        });
      }
    }

    // Hard stop at 4,200 ms (video is 3.2s) so slow connections never stall
    const hardStopTimer = setTimeout(() => {
      dismissNow();
    }, 4200);

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !dismissedRef.current) {
        dismissNow();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(hardStopTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [dismissNow, fireHeroReady]);

  if (removed || !site.media.preloaderVideo) return null;

  return (
    <div
      id="flight-preloader"
      className={`flight-preloader flight-preloader--video${hidden ? ' is-hidden' : ''}`}
      aria-hidden="true"
      onClick={dismissNow}
    >
      <video
        ref={videoRef}
        className="preloader-video"
        src={site.media.preloaderVideo}
        autoPlay
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        onEnded={dismissNow}
        onError={dismissNow}
      />
    </div>
  );
}
