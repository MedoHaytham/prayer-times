import React, { useEffect, useRef, useState } from 'react';

const AudioBar = ({ audio, onTime, onPlayingChange }) => {

    const [progress, setProgress] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef(null);
    const rafRef = useRef(null);

    // نفس الـ callbacks دايمًا من غير ما نعيد تشغيل الـ loop
    const onTimeRef = useRef(onTime);
    const onPlayingRef = useRef(onPlayingChange);
    onTimeRef.current = onTime;
    onPlayingRef.current = onPlayingChange;

    const emitTime = () => {
      const a = audioRef.current;
      if (!a) return;
      if (a.duration) setProgress((a.currentTime / a.duration) * 100);
      if (onTimeRef.current) onTimeRef.current(a.currentTime * 1000);
    };

    const stopLoop = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };

    // loop بيقرا وقت الصوت كل فريم عشان تمليس الكلمات يبقى ناعم
    const startLoop = () => {
      stopLoop();
      const loop = () => {
        emitTime();
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    };

    // لما السورة تتغير نرجّع الشريط للصفر
    useEffect(() => {
      setProgress(0);
      setIsPlaying(false);
      stopLoop();
      if (onPlayingRef.current) onPlayingRef.current(false);
    }, [audio]);

    useEffect(() => stopLoop, []);

    const handleSeek = (e) => {
      const a = audioRef.current;
      if (!a || !a.duration) return;

      const rect = e.currentTarget.getBoundingClientRect();
      // الشريط بيتملي من الشمال (justify-content: flex-end مع RTL)
      const offsetX = e.clientX - rect.left;
      const clickedPercent = Math.max(0, Math.min(1, offsetX / rect.width));

      a.currentTime = clickedPercent * a.duration;
      emitTime();
    };

    const togglePlay = () => {
      const a = audioRef.current;
      if (!a) return;
      if (a.paused) {
        a.play().catch(() => setIsPlaying(false));
      } else {
        a.pause();
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      startLoop();
      if (onPlayingRef.current) onPlayingRef.current(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
      stopLoop();
      emitTime();
    };

  return (
    <div className='container aduoi-cont'>
        {audio && (
          <>
            <audio
              ref={audioRef}
              src={audio}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={() => { setIsPlaying(false); stopLoop(); emitTime(); }}
              onSeeked={emitTime}
            />
            <div className="progress-container" onClick={handleSeek}>
              <div className="progress-fill" style={{ width: `${progress}%` }}/>
            </div>
            <div
              className="play-pause-btn"
              role="button"
              tabIndex={0}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              onClick={togglePlay}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  togglePlay();
                }
              }}
            >
              {isPlaying ? <i className="fa-solid fa-pause"></i> : <i className="fa-solid fa-play"></i>}
            </div>
          </>
        )}
    </div>
  );
}

export default AudioBar;
