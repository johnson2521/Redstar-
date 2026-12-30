import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, X } from 'lucide-react';
import { api, formatClock } from '../lib/api';
import type { RecordingItem } from '../lib/types';

interface AudioPlayerBarProps {
  recording: RecordingItem | null;
  onClose: () => void;
  onDownload: (recording: RecordingItem) => void;
}

export function AudioPlayerBar({ recording, onClose, onDownload }: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (!recording) {
      setBlobUrl(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setCurrentTime(0);
    setDuration(0);

    api
      .fetchAudioBlobUrl(recording.id)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setBlobUrl(url);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load audio.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [recording]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !blobUrl) return;
    audio.playbackRate = speed;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [blobUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  if (!recording) return null;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
    setCurrentTime(val);
  };

  const cycleSpeed = () => {
    const next = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
  };

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 bg-[#0E0E10] text-white border-t border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.22)]">
      {blobUrl && (
        <audio
          ref={audioRef}
          src={blobUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onEnded={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      )}
      <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-3 flex flex-wrap md:flex-nowrap items-center gap-3 md:gap-6">
        <button
          type="button"
          onClick={togglePlay}
          disabled={loading || Boolean(error)}
          className="cursor-pointer w-10 h-10 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-50 flex items-center justify-center shrink-0 transition-colors"
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-white text-white" /> : <Play className="w-4 h-4 fill-white text-white ml-0.5" />}
        </button>

        <div className="min-w-0 flex-1 md:flex-none md:w-64">
          <p className="text-sm font-semibold truncate">{recording.title}</p>
          <p className="text-xs text-neutral-400 truncate">
            {loading ? 'Loading audio...' : error ? error : `${recording.course} · ${recording.recordedDate}`}
          </p>
        </div>

        <div className="w-full md:flex-1 flex items-center gap-3 order-3 md:order-none">
          <span className="text-xs text-neutral-400 tabular-nums w-10 text-right">{formatClock(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 1}
            step={0.1}
            value={Math.min(currentTime, duration > 0 ? duration : 1)}
            onChange={handleSeek}
            disabled={loading || Boolean(error)}
            className="flex-1 h-1.5 accent-[#E10D19] bg-neutral-700 rounded-full cursor-pointer"
            aria-label="Audio playback progress"
          />
          <span className="text-xs text-neutral-400 tabular-nums w-10">{formatClock(duration)}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto md:ml-0">
          <button
            type="button"
            onClick={cycleSpeed}
            className="cursor-pointer px-2.5 py-1 rounded-md border border-white/20 text-xs font-semibold tabular-nums hover:bg-white/10 transition-colors"
            title="Change playback speed"
          >
            {speed}x
          </button>
          <button
            type="button"
            onClick={() => onDownload(recording)}
            className="cursor-pointer p-2 rounded-md border border-white/20 hover:bg-white/10 transition-colors"
            aria-label="Download recording"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-2 rounded-md hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
            aria-label="Close player"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
