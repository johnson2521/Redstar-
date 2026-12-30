import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, Square, Upload, X } from 'lucide-react';
import { api, formatClock } from '../lib/api';
import type { RecordingItem } from '../lib/types';

interface LectureRecorderModalProps {
  open: boolean;
  initialTab?: 'record' | 'upload';
  onClose: () => void;
  onSaved: (recording: RecordingItem, shouldTranscribe: boolean) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

function getAudioDurationFromBlob(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.max(1, Math.round(audio.duration)) : 1;
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(60);
    };
    audio.src = url;
  });
}

export function LectureRecorderModal({
  open,
  initialTab = 'record',
  onClose,
  onSaved,
}: LectureRecorderModalProps) {
  const [tab, setTab] = useState<'record' | 'upload'>(initialTab);
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('General');
  const [autoTranscribe, setAutoTranscribe] = useState(true);

  // Recorder state
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(20).fill(12));
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState('audio/webm');

  // Upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDuration, setUploadDuration] = useState(0);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) {
      cleanupMedia();
      setRecState('idle');
      setElapsed(0);
      setRecordedBlob(null);
      setUploadFile(null);
      setUploadDuration(0);
      setTitle('');
      setCourse('General');
      setError(null);
    }
  }, [open]);

  const cleanupMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => () => cleanupMedia(), []);

  if (!open) return null;

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone recording is not supported in this browser. Try uploading an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      setRecordedMime(recorder.mimeType || 'audio/webm');

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setRecordedBlob(blob);
        cleanupMedia();
        setRecState('stopped');
      };

      // Live visualizer
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const next = Array.from({ length: 20 }, (_, i) => {
            const val = data[i % data.length] ?? 0;
            return Math.max(10, Math.round((val / 255) * 100));
          });
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      }

      recorder.start(250);
      setElapsed(0);
      setRecState('recording');
      timerRef.current = window.setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch {
      setError('Microphone permission was denied. Allow microphone access or upload an audio file.');
    }
  };

  const pauseOrResume = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      recorder.pause();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecState('paused');
    } else if (recorder.state === 'paused') {
      recorder.resume();
      timerRef.current = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
      setRecState('recording');
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setError('File exceeds the 25 MB limit.');
      return;
    }
    setUploadFile(file);
    if (!title) {
      const cleaned = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleaned);
    }
    const dur = await getAudioDurationFromBlob(file);
    setUploadDuration(dur);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const activeBlob = tab === 'record' ? recordedBlob : uploadFile;
    if (!activeBlob) {
      setError(tab === 'record' ? 'Record some audio first.' : 'Please choose an audio file.');
      return;
    }
    const finalTitle =
      title.trim() ||
      `Lecture – ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

    setSaving(true);
    try {
      const audioBase64 = await blobToBase64(activeBlob);
      const mimeType = tab === 'record' ? recordedMime : uploadFile?.type || 'audio/mpeg';
      const durationSeconds = tab === 'record' ? Math.max(1, elapsed) : Math.max(1, uploadDuration);

      const { recording } = await api.createRecording({
        title: finalTitle,
        course: course.trim() || 'General',
        durationSeconds,
        mimeType,
        audioBase64,
      });
      onSaved(recording, autoTranscribe);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save lecture.');
    } finally {
      setSaving(false);
    }
  };

  const canSave = (tab === 'record' && Boolean(recordedBlob)) || (tab === 'upload' && Boolean(uploadFile));

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-[540px] bg-white rounded-3xl shadow-2xl border border-neutral-200 overflow-hidden">
        <div className="px-7 py-5 border-b border-neutral-100 flex items-center justify-between">
          <h2 className="font-display font-extrabold text-xl text-[#0E0E10]">Add Lecture Recording</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#0E0E10]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-7 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab('record');
              }}
              className={`cursor-pointer py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                tab === 'record' ? 'bg-white text-[#0E0E10] shadow-sm' : 'text-neutral-600 hover:text-[#0E0E10]'
              }`}
            >
              <Mic className="w-4 h-4 text-[#E10D19]" />
              Record Live
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                cleanupMedia();
                if (recState === 'recording' || recState === 'paused') setRecState('idle');
                setTab('upload');
              }}
              className={`cursor-pointer py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                tab === 'upload' ? 'bg-white text-[#0E0E10] shadow-sm' : 'text-neutral-600 hover:text-[#0E0E10]'
              }`}
            >
              <Upload className="w-4 h-4 text-[#E10D19]" />
              Upload Audio
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="p-7 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {tab === 'record' ? (
            <div className="rounded-2xl bg-[#FAFAFB] border border-neutral-200 p-6 flex flex-col items-center gap-4">
              {/* Live Soundwave Bars */}
              <div className="h-14 flex items-center justify-center gap-1.5" aria-hidden="true">
                {levels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-100 ${
                      recState === 'recording' ? 'bg-[#E10D19]' : 'bg-neutral-300'
                    }`}
                    style={{ height: `${Math.max(12, recState === 'recording' ? lvl : 16)}%` }}
                  />
                ))}
              </div>

              <div className="font-display font-extrabold text-3xl text-[#0E0E10] tabular-nums">
                {formatClock(elapsed)}
              </div>

              <div className="flex items-center gap-3">
                {recState === 'idle' && (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-semibold text-sm flex items-center gap-2 shadow-sm"
                  >
                    <Mic className="w-4 h-4" />
                    Start Recording
                  </button>
                )}

                {(recState === 'recording' || recState === 'paused') && (
                  <>
                    <button
                      type="button"
                      onClick={pauseOrResume}
                      className="cursor-pointer px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-[#111113] font-semibold text-sm flex items-center gap-2"
                    >
                      {recState === 'recording' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {recState === 'recording' ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="cursor-pointer px-5 py-2.5 rounded-full bg-[#0E0E10] hover:bg-neutral-800 text-white font-semibold text-sm flex items-center gap-2"
                    >
                      <Square className="w-3.5 h-3.5 fill-white" />
                      Stop
                    </button>
                  </>
                )}

                {recState === 'stopped' && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-neutral-700">Recording ready to save</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordedBlob(null);
                        setElapsed(0);
                        setRecState('idle');
                      }}
                      className="cursor-pointer text-sm font-semibold text-[#E10D19] hover:underline"
                    >
                      Re-record
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <label className="cursor-pointer block rounded-2xl border-2 border-dashed border-neutral-300 hover:border-[#E10D19] bg-[#FAFAFB] p-7 text-center transition-colors">
              <input
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/webm,audio/ogg,audio/mp4,audio/m4a,audio/aac,audio/flac"
                onChange={handleFileChange}
                className="sr-only"
              />
              <Upload className="w-8 h-8 text-[#E10D19] mx-auto mb-2" />
              {uploadFile ? (
                <>
                  <p className="text-sm font-bold text-[#0E0E10] truncate">{uploadFile.name}</p>
                  <p className="text-xs text-neutral-500 mt-1 tabular-nums">
                    {(uploadFile.size / (1024 * 1024)).toFixed(2)} MB · {formatClock(uploadDuration)}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#111113]">Click to select an audio file</p>
                  <p className="text-xs text-neutral-500 mt-1">MP3, WAV, M4A, WebM, OGG, AAC, or FLAC (max 25 MB)</p>
                </>
              )}
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-title" className="block text-xs font-semibold text-[#27272A] mb-1.5">
                Lecture Title
              </label>
              <input
                id="rec-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Biology Lecture"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
              />
            </div>
            <div>
              <label htmlFor="rec-course" className="block text-xs font-semibold text-[#27272A] mb-1.5">
                Course / Subject
              </label>
              <input
                id="rec-course"
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="e.g. Biology 101"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/30 focus:border-[#E10D19]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#27272A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoTranscribe}
              onChange={(e) => setAutoTranscribe(e.target.checked)}
              className="w-4 h-4 accent-[#E10D19] rounded"
            />
            <span>Transcribe lecture automatically after saving</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer px-5 py-2.5 rounded-full border border-neutral-300 text-sm font-semibold text-[#27272A] hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave || saving}
              className="cursor-pointer px-6 py-2.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Recording</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
