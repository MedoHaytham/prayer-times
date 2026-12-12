import React, { useEffect, useRef, useState } from 'react';

const AudioBar = (props) => {

    const [progress, setProgress] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef(null);

    // لما السورة تتغير نرجّع الشريط للصفر
    useEffect(() => {
      setProgress(0);
      setIsPlaying(false);
    }, [props.audio]);

    const handleTimeUpdate = () => {
      const audio = audioRef.current;
      if (audio && audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const handleSeek = (e) => {
      const audio = audioRef.current;
      if (!audio || !audio.duration) return;

      const rect = e.currentTarget.getBoundingClientRect();
      // الشريط بيتملي من الشمال (justify-content: flex-end مع RTL)
      const offsetX = e.clientX - rect.left;
      const clickedPercent = Math.max(0, Math.min(1, offsetX / rect.width));

      audio.currentTime = clickedPercent * audio.duration;
    };

    const togglePlay = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        audio.play().catch(() => setIsPlaying(false));
      } else {
        audio.pause();
      }
    };

  return (
    <div className='container aduoi-cont'>
        {props.audio && (
          <>
            <audio
              ref={audioRef}
              src={props.audio}
              onTimeUpdate={handleTimeUpdate}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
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
