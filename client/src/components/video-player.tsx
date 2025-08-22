import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

interface VideoPlayerProps {
  src: string;
  title?: string;
  className?: string;
}

export default function VideoPlayer({ src, title, className = "" }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [qualities, setQualities] = useState<{ level: number; height: number; bitrate: number }[]>([]);
  const [currentQuality, setCurrentQuality] = useState(-1); // -1 for auto

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari)
      video.src = src;
    } else if (Hls.isSupported()) {
      // Use HLS.js for other browsers
      const hls = new Hls({
        enableWorker: false,
      });
      
      hlsRef.current = hls;
      hls.loadSource(src);
      hls.attachMedia(video);
      
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // Extract quality levels
        const levels = hls.levels.map((level, index) => ({
          level: index,
          height: level.height,
          bitrate: level.bitrate
        }));
        setQualities(levels);
        setCurrentQuality(-1); // Auto quality
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error('HLS Error:', data);
      });

      return () => {
        hls.destroy();
      };
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [src]);

  const handleQualityChange = (level: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = level;
      setCurrentQuality(level);
    }
  };

  return (
    <div className={`video-player-container ${className}`}>
      <video
        ref={videoRef}
        controls
        className="w-full h-full"
        title={title}
        crossOrigin="anonymous"
        playsInline
      />
      
      {qualities.length > 0 && (
        <div className="quality-selector absolute top-4 right-4 bg-black bg-opacity-75 rounded-lg p-2">
          <select
            value={currentQuality}
            onChange={(e) => handleQualityChange(Number(e.target.value))}
            className="bg-transparent text-white text-sm border-none outline-none"
          >
            <option value={-1}>Auto</option>
            {qualities
              .sort((a, b) => b.height - a.height)
              .map((quality) => (
                <option key={quality.level} value={quality.level}>
                  {quality.height}p ({Math.round(quality.bitrate / 1000)}k)
                </option>
              ))}
          </select>
        </div>
      )}
    </div>
  );
}