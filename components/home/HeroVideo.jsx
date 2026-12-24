'use client';

import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/icons';
import { site } from '@/data/site';
import styles from './Home.module.css';

export default function HeroVideo() {
  const sectionRef = useRef(null);
  const videoRef = useRef(null);
  const cornerMenuRef = useRef(null);
  const manualStopRef = useRef(false);

  const [controlsOpen, setControlsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    vid.muted = true;
    vid.playsInline = true;
    vid.loop = true;

    if (vid.readyState >= 2) {
      const id = requestAnimationFrame(() => setVideoReady(true));
      void id;
    }

    const startPlayback = () => {
      if (manualStopRef.current) return;
      vid.preload = 'auto';
      const p = vid.play();
      if (p !== undefined) {
        p.catch(() => {
          const playOnTap = () => {
            if (!manualStopRef.current) {
              vid.play().catch(() => {});
            }
          };
          window.addEventListener('click', playOnTap, { once: true });
          window.addEventListener('touchstart', playOnTap, { once: true });
        });
      }
    };

    const warmBuffer = () => {
      vid.preload = 'auto';
    };

    if (!document.documentElement.classList.contains('is-preloading')) {
      startPlayback();
    } else {
      if (!vid.paused) vid.pause();
      if (vid.readyState >= 1 && vid.currentTime > 0.05) {
        vid.currentTime = 0;
      }
      warmBuffer();
    }

    const onReady = () => startPlayback();
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('hero:ready', onReady);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('load', warmBuffer);
      window.removeEventListener('hero:ready', onReady);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!controlsOpen) return undefined;

    const onPointerDown = (e) => {
      if (cornerMenuRef.current && !cornerMenuRef.current.contains(e.target)) {
        setControlsOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setControlsOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [controlsOpen]);

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      manualStopRef.current = false;
      setIsStopped(false);
      vid.play().catch(() => {});
    } else {
      manualStopRef.current = true;
      vid.pause();
    }
  };

  const handleStop = () => {
    const vid = videoRef.current;
    if (!vid) return;
    manualStopRef.current = true;
    vid.pause();
    vid.currentTime = 0;
    setIsPlaying(false);
    setIsStopped(true);
  };

  const handleReplay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    manualStopRef.current = false;
    setIsStopped(false);
    vid.currentTime = 0;
    vid.play().catch(() => {});
  };

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    if (!nextMuted && vid.volume === 0) {
      vid.volume = 1;
    }
    setIsMuted(nextMuted);
  };

  const handleToggleFullscreen = async () => {
    const container = sectionRef.current;
    const vid = videoRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (vid?.webkitEnterFullscreen) {
        vid.webkitEnterFullscreen();
      }
    } catch {}
  };

  const actionTabIndex = controlsOpen ? 0 : -1;

  return (
    <section
      ref={sectionRef}
      className="hero-carousel hero-video-only"
      aria-label="Featured Bhutan Journey"
    >
      <div className="carousel-slide active" data-slide="0">
        <video
          ref={videoRef}
          className={`carousel-img${videoReady ? ' is-ready' : ''}`}
          loop
          muted
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          preload="auto"
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => setVideoReady(true)}
          onPlay={() => {
            setVideoReady(true);
            setIsPlaying(true);
            setIsStopped(false);
          }}
          onPause={() => {
            setIsPlaying(false);
          }}
          onVolumeChange={(e) => {
            setIsMuted(e.currentTarget.muted || e.currentTarget.volume === 0);
          }}
        >
          {site.media.heroVideos.map((src) => (
            <source key={src} src={src} type="video/mp4" />
          ))}
        </video>
        <div className="carousel-overlay" />
        <div className={`container ${styles.heroContainer}`}>
          <div className="hero-content">
            <h1 className="hero-title">Land in the Last Shangri-La</h1>
            <p className="hero-description">
              Experience the world’s most breathtaking mountain flight into Paro Valley, surrounded by sacred Himalayan
              peaks, ancient fortress dzongs, and authentic Bhutanese hospitality.
            </p>
            <div className="hero-actions">
              <Button href="/tours" variant="outline-white" size="lg">
                Explore itineraries
              </Button>
            </div>
            <div className="hero-trust-row">
              <span><span className="trust-dot" aria-hidden="true" /> All-inclusive transparent quotes</span>
              <span><span className="trust-dot" aria-hidden="true" /> Official Bhutan SDF &amp; visa handled</span>
              <span><span className="trust-dot" aria-hidden="true" /> 24-hour itinerary turnaround</span>
            </div>
          </div>
        </div>

        {/* Minimal Side-Corner Expandable Vertical Video Controls */}
        <div
          ref={cornerMenuRef}
          className={styles.heroCornerControls}
          role="group"
          aria-label="Hero video controls"
        >
          <div
            id="hero-video-vertical-actions"
            className={`${styles.heroVerticalStack}${controlsOpen ? ` ${styles.heroVerticalStackOpen}` : ''}`}
            aria-hidden={!controlsOpen}
          >
            <button
              type="button"
              tabIndex={actionTabIndex}
              className={styles.heroActionCircle}
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen video' : 'Fullscreen video'}
              data-tooltip={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              <Icon name={isFullscreen ? 'minimize' : 'maximize'} size={16} />
            </button>

            <button
              type="button"
              tabIndex={actionTabIndex}
              className={`${styles.heroActionCircle}${!isMuted ? ` ${styles.heroActionCircleActive}` : ''}`}
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute video sound' : 'Mute video sound'}
              aria-pressed={!isMuted}
              data-tooltip={isMuted ? 'Sound On' : 'Mute Sound'}
            >
              <Icon name={isMuted ? 'volumeX' : 'volume2'} size={16} />
            </button>

            <button
              type="button"
              tabIndex={actionTabIndex}
              className={styles.heroActionCircle}
              onClick={handleReplay}
              aria-label="Replay video from start"
              data-tooltip="Replay"
            >
              <Icon name="rotateCcw" size={16} />
            </button>

            <button
              type="button"
              tabIndex={actionTabIndex}
              className={styles.heroActionCircle}
              onClick={handleStop}
              disabled={isStopped && !isPlaying}
              aria-label="Stop video"
              data-tooltip="Stop"
            >
              <Icon name="stop" size={15} />
            </button>

            <button
              type="button"
              tabIndex={actionTabIndex}
              className={`${styles.heroActionCircle} ${styles.heroActionCirclePrimary}`}
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              data-tooltip={isPlaying ? 'Pause' : 'Play'}
            >
              <Icon name={isPlaying ? 'pause' : 'play'} size={16} />
            </button>
          </div>

          <button
            type="button"
            className={`${styles.heroCornerTrigger}${controlsOpen ? ` ${styles.heroCornerTriggerOpen}` : ''}`}
            onClick={() => setControlsOpen((prev) => !prev)}
            aria-expanded={controlsOpen}
            aria-controls="hero-video-vertical-actions"
            aria-label={controlsOpen ? 'Close video controls' : 'Open video controls'}
            title={controlsOpen ? 'Close controls' : 'Video controls'}
          >
            <Icon name={controlsOpen ? 'x' : 'sliders'} size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
