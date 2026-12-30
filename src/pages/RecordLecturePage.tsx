import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Keyboard,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
} from 'lucide-react';
import { buildCleanNoteFromTranscript } from '../lib/mockNotes';
import { COURSE_FOLDERS, type LectureNote } from '../lib/redstarTypes';

interface RecordLecturePageProps {
  onBack: () => void;
  onConverted: (note: LectureNote) => void;
}

type InputMode = 'voice' | 'type';
type RecordState = 'idle' | 'recording' | 'paused' | 'stopped';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the recorded audio file.'));
    reader.readAsDataURL(blob);
  });
}

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

export function RecordLecturePage({ onBack, onConverted }: RecordLecturePageProps) {
  const [mode, setMode] = useState<InputMode>('voice');
  const [courseCode, setCourseCode] = useState('GST 101');
  const [lectureTitle, setLectureTitle] = useState('');

  // Voice recording state
  const [recordState, setRecordState] = useState<RecordState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [waveLevels, setWaveLevels] = useState<number[]>(Array(24).fill(16));
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [livePreviewText, setLivePreviewText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [transcribedFromServer, setTranscribedFromServer] = useState(false);

  // Typed notes state
  const [typedText, setTypedText] = useState('');

  // Shared status
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalSpeechRef = useRef<string>('');
  const isRecordingActiveRef = useRef(false);
  const currentAudioUrlRef = useRef<string | null>(null);

  const clearTimerAndWaves = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setWaveLevels(Array(24).fill(16));
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
  };

  const teardownHardware = () => {
    isRecordingActiveRef.current = false;
    clearTimerAndWaves();
    stopSpeechRecognition();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const replaceAudioUrl = (nextBlob: Blob | null) => {
    if (currentAudioUrlRef.current) {
      URL.revokeObjectURL(currentAudioUrlRef.current);
      currentAudioUrlRef.current = null;
    }
    if (nextBlob) {
      const url = URL.createObjectURL(nextBlob);
      currentAudioUrlRef.current = url;
      setAudioUrl(url);
    } else {
      setAudioUrl(null);
    }
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      teardownHardware();
      if (currentAudioUrlRef.current) {
        URL.revokeObjectURL(currentAudioUrlRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startAnalyser = (stream: MediaStream) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    src.connect(analyser);
    const bins = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!isRecordingActiveRef.current) return;
      analyser.getByteFrequencyData(bins);
      setWaveLevels(
        Array.from({ length: 24 }, (_, i) => {
          const val = bins[i % bins.length] ?? 0;
          return Math.max(14, Math.round((val / 255) * 100));
        }),
      );
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  };

  const startSpeechPreview = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-NG';
      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res?.[0]?.transcript || '';
          if (res?.isFinal) {
            finalSpeechRef.current = `${finalSpeechRef.current} ${text}`.trim();
          } else {
            interim += text;
          }
        }
        const combined = `${finalSpeechRef.current} ${interim}`.trim();
        setLivePreviewText(combined);
      };
      rec.onerror = () => {
        // Silent best-effort live preview; real audio is still captured by MediaRecorder
      };
      rec.onend = () => {
        if (isRecordingActiveRef.current && recognitionRef.current === rec) {
          try {
            rec.start();
          } catch {
            // ignore
          }
        }
      };
      rec.start();
      recognitionRef.current = rec;
    } catch {
      // Ignore if browser rejects SpeechRecognition
    }
  };

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        'This browser does not support microphone recording. Upload an audio file or switch to Type Notes.',
      );
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        'Audio recording is not supported in this browser. Upload an audio file or switch to Type Notes.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const chosenMime = pickSupportedAudioMime();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      finalSpeechRef.current = '';
      setLivePreviewText('');
      setTranscript('');
      setTranscribedFromServer(false);
      setUploadedName(null);
      setAudioBlob(null);
      replaceAudioUrl(null);
      setSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        teardownHardware();
        if (blob.size < 250) {
          setRecordState('idle');
          setErrorMsg('No audio was captured. Please check your microphone and record again.');
          return;
        }
        setAudioBlob(blob);
        replaceAudioUrl(blob);
        setRecordState('stopped');
        setInfoMsg('Recording saved! Tap "Transcribe Recording" below to turn your voice into text.');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      isRecordingActiveRef.current = true;
      setRecordState('recording');
      startTimer();
      startAnalyser(stream);
      startSpeechPreview();
    } catch (err) {
      teardownHardware();
      setRecordState('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Microphone permission was denied. Allow microphone access in your browser settings and tap Record again.',
        );
      } else if (name === 'NotFoundError') {
        setErrorMsg('No microphone was found on this device. You can upload an audio file or switch to Type Notes.');
      } else {
        setErrorMsg('Could not access your microphone. Please check permissions and try again.');
      }
    }
  };

  const handlePauseOrResume = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (recordState === 'recording' && recorder.state === 'recording') {
      recorder.pause();
      isRecordingActiveRef.current = false;
      clearTimerAndWaves();
      stopSpeechRecognition();
      setRecordState('paused');
    } else if (recordState === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      isRecordingActiveRef.current = true;
      setRecordState('recording');
      startTimer();
      if (mediaStreamRef.current) {
        startAnalyser(mediaStreamRef.current);
      }
      startSpeechPreview();
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      teardownHardware();
      setRecordState('idle');
    }
  };

  const handleResetRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    teardownHardware();
    audioChunksRef.current = [];
    finalSpeechRef.current = '';
    setAudioBlob(null);
    replaceAudioUrl(null);
    setUploadedName(null);
    setLivePreviewText('');
    setTranscript('');
    setTranscribedFromServer(false);
    setSeconds(0);
    setRecordState('idle');
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 24 * 1024 * 1024) {
      setErrorMsg('Audio file is larger than 24 MB. Please pick a shorter recording.');
      return;
    }

    handleResetRecording();
    setUploadedName(file.name);
    setAudioBlob(file);
    replaceAudioUrl(file);
    setRecordState('stopped');
    if (!lectureTitle.trim()) {
      setLectureTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    setInfoMsg('Audio file loaded! Tap "Transcribe Recording" below to transcribe it immediately.');
  };

  const handleTranscribeNow = async () => {
    if (!audioBlob) {
      setErrorMsg('Record your voice or upload an audio file first.');
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setTranscribing(true);

    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const mimeType = audioBlob.type || 'audio/webm';
      const resp = await fetch('/api/public/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          title: lectureTitle.trim() || `${courseCode.toUpperCase()} Voice Note`,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        transcript?: string;
        wordCount?: number;
        error?: string;
      };

      if (!resp.ok || !data.transcript) {
        // If server key is unavailable and browser captured genuine live speech, offer it honestly
        const capturedLive = livePreviewText.trim();
        if (resp.status === 503 && capturedLive) {
          setTranscript(capturedLive);
          setTranscribedFromServer(false);
          setErrorMsg(
            `${data.error || 'Server transcription is not configured yet.'} Your browser's live speech capture has been placed below so you can edit or convert it.`,
          );
          return;
        }
        throw new Error(data.error || 'Could not transcribe this recording. Please try again.');
      }

      setTranscript(data.transcript);
      setTranscribedFromServer(true);
      setInfoMsg(
        `Transcribed ${data.wordCount || countWords(data.transcript)} words directly from your recording! Review below and tap "Convert to Notes".`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Transcription failed. Please check your connection and try again.';
      setErrorMsg(msg);
    } finally {
      setTranscribing(false);
    }
  };

  const handleConvertToNotes = async () => {
    const sourceText = (mode === 'type' ? typedText : transcript).trim();
    if (!sourceText) {
      if (mode === 'voice') {
        setErrorMsg(
          audioBlob
            ? 'Tap "Transcribe Recording" first so we have your real spoken words to convert.'
            : 'Record a voice note (and transcribe it) or switch to Type Notes first.',
        );
      } else {
        setErrorMsg('Type or paste your lecture text before converting to notes.');
      }
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setConverting(true);

    const cleanCourse = courseCode.trim().toUpperCase() || 'GST 101';
    const cleanTitle = lectureTitle.trim();
    const dateStr = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const durationMinutes =
      mode === 'voice' ? Math.max(1, Math.round(Math.max(60, seconds) / 60)) : 1;

    try {
      const resp = await fetch('/api/public/convert-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseCode: cleanCourse,
          title: cleanTitle,
          text: sourceText,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        note?: {
          title: string;
          sections: LectureNote['sections'];
          definitions: LectureNote['definitions'];
          summary: string;
          examQuestions: string[];
        };
        error?: string;
      };

      if (!resp.ok || !data.note) {
        throw new Error(data.error || 'Server conversion unavailable.');
      }

      const newNote: LectureNote = {
        id: `note-${Date.now()}`,
        courseCode: cleanCourse,
        title: data.note.title,
        date: dateStr,
        durationMinutes,
        sections: data.note.sections,
        definitions: data.note.definitions,
        summary: data.note.summary,
        examQuestions: data.note.examQuestions,
        rawTranscript: sourceText,
      };
      onConverted(newNote);
    } catch {
      // Deterministic client-side formatting strictly from the USER'S exact text (never fake/old notes)
      const fallbackNote = buildCleanNoteFromTranscript({
        courseCode: cleanCourse,
        title: cleanTitle,
        rawTranscript: sourceText,
        durationSeconds: mode === 'voice' ? seconds : 60,
      });
      onConverted(fallbackNote);
    } finally {
      setConverting(false);
    }
  };

  const activeWordCount = countWords(mode === 'type' ? typedText : transcript);

  return (
    <div className="bg-[#FAFAFB] min-h-[calc(100vh-140px)] py-8 md:py-12 px-5 md:px-10">
      <div className="max-w-[920px] mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer inline-flex items-center gap-2 text-sm font-semibold text-[#52525B] hover:text-[#0E0E10]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[36px] tracking-[-0.03em] text-[#0E0E10]">
            Create Lecture Notes
          </h1>
          <p className="text-[15px] text-[#52525B] mt-1">
            Choose whether to record a voice note and transcribe it immediately, or type your notes directly.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-neutral-200 p-5 sm:p-8 space-y-6 shadow-[0_8px_30px_rgba(12,12,14,0.04)]">
          {/* Course Code & Lecture Title */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-2">
              <label htmlFor="course-code-input" className="block text-xs font-bold text-[#18181B]">
                Course Code
              </label>
              <input
                id="course-code-input"
                type="text"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="e.g. GST 101"
                className="w-full px-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm font-semibold text-[#0E0E10] uppercase focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {COURSE_FOLDERS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCourseCode(c)}
                    className={`cursor-pointer px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      courseCode.toUpperCase() === c
                        ? 'bg-[#0E0E10] text-white'
                        : 'bg-neutral-100 text-[#52525B] hover:text-[#0E0E10]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-8 space-y-2">
              <label htmlFor="lecture-title-input" className="block text-xs font-bold text-[#18181B]">
                Lecture Title <span className="font-normal text-[#71717A]">(optional)</span>
              </label>
              <input
                id="lecture-title-input"
                type="text"
                value={lectureTitle}
                onChange={(e) => setLectureTitle(e.target.value)}
                placeholder="e.g. Introduction to Communication & Essay Writing"
                className="w-full px-4 py-3 rounded-xl bg-[#FAFAFB] border border-neutral-200 text-sm text-[#0E0E10] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19]"
              />
            </div>
          </div>

          {/* Explicit Input Mode Choice: Voice Note vs Type Notes */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#18181B]">How do you want to add this lecture?</span>
            <div className="grid grid-cols-2 gap-3 p-1.5 rounded-2xl bg-neutral-100 border border-neutral-200">
              <button
                type="button"
                onClick={() => {
                  setMode('voice');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`cursor-pointer py-3 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
                  mode === 'voice'
                    ? 'bg-[#E10D19] text-white shadow-[0_4px_12px_rgba(225,13,25,0.28)]'
                    : 'text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                <Mic className="w-4 h-4" />
                Voice Note
              </button>
              <button
                type="button"
                onClick={() => {
                  if (recordState === 'recording' || recordState === 'paused') {
                    handleStopRecording();
                  }
                  setMode('type');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`cursor-pointer py-3 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
                  mode === 'type'
                    ? 'bg-[#0E0E10] text-white shadow-[0_4px_12px_rgba(14,14,16,0.2)]'
                    : 'text-[#52525B] hover:text-[#0E0E10]'
                }`}
              >
                <Keyboard className="w-4 h-4" />
                Type Notes
              </button>
            </div>
          </div>

          {/* Feedback Banners */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm"
            >
              <AlertCircle className="w-5 h-5 text-[#E10D19] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#F4F4F5] border border-neutral-200 text-[#18181B] text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#E10D19] shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === 'voice' ? (
            <div className="space-y-6">
              {/* Recorder Panel */}
              <div className="rounded-2xl bg-[#0E0E10] text-white py-8 px-5 sm:px-6 flex flex-col items-center gap-5">
                <div className="font-display font-extrabold text-[38px] sm:text-[46px] leading-none tabular-nums">
                  {formatClock(seconds)}
                </div>

                <div
                  className="h-12 flex items-center justify-center gap-1.5 w-full max-w-[380px]"
                  aria-hidden="true"
                >
                  {waveLevels.map((lvl, i) => (
                    <span
                      key={i}
                      className={`w-1.5 rounded-full transition-all duration-100 ${
                        recordState === 'recording' ? 'bg-[#E10D19]' : 'bg-white/25'
                      }`}
                      style={{ height: `${recordState === 'recording' ? lvl : 16}%` }}
                    />
                  ))}
                </div>

                {recordState === 'idle' && (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    className="cursor-pointer w-[138px] h-[138px] rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white flex flex-col items-center justify-center gap-2 shadow-[0_0_0_12px_rgba(225,13,25,0.2)] transition-transform active:scale-95"
                  >
                    <Mic className="w-10 h-10" />
                    <span className="text-[13px] font-bold">Tap to Record</span>
                  </button>
                )}

                {(recordState === 'recording' || recordState === 'paused') && (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handlePauseOrResume}
                      className="cursor-pointer px-6 py-3 rounded-full bg-white text-[#0E0E10] font-bold text-sm inline-flex items-center gap-2 hover:bg-neutral-100"
                    >
                      {recordState === 'recording' ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                      {recordState === 'recording' ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="cursor-pointer px-6 py-3 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-sm inline-flex items-center gap-2"
                    >
                      <Square className="w-4 h-4 fill-white" />
                      Stop &amp; Save
                    </button>
                  </div>
                )}

                {recordState === 'stopped' && audioUrl && (
                  <div className="w-full max-w-[520px] space-y-4">
                    <div className="rounded-xl bg-white/10 p-3 space-y-2">
                      <p className="text-xs font-semibold text-neutral-300 text-center">
                        {uploadedName ? `Uploaded: ${uploadedName}` : 'Your recorded voice note'}
                      </p>
                      <audio controls src={audioUrl} className="w-full h-10" />
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleTranscribeNow}
                        disabled={transcribing}
                        className="cursor-pointer w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-65 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(225,13,25,0.3)]"
                      >
                        {transcribing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Transcribing Your Audio...
                          </>
                        ) : (
                          <>
                            <FileText className="w-4 h-4" />
                            {transcribedFromServer ? 'Transcribe Again' : 'Transcribe Recording'}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleResetRecording}
                        disabled={transcribing}
                        className="cursor-pointer w-full sm:w-auto px-5 py-3.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Record New
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-neutral-400">
                  <span>
                    {recordState === 'recording'
                      ? 'Recording your voice live...'
                      : recordState === 'paused'
                        ? 'Recording paused'
                        : recordState === 'stopped'
                          ? 'Ready — tap Transcribe Recording to get your exact text'
                          : 'Records real microphone audio directly on your device'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 text-white hover:text-[#FF7A81] font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Audio
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleUploadAudio}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Optional live speech preview during recording */}
              {recordState === 'recording' && livePreviewText && (
                <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-neutral-200 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#E10D19]">
                    Live Microphone Preview
                  </p>
                  <p className="text-sm text-[#18181B] leading-relaxed">{livePreviewText}</p>
                </div>
              )}

              {/* Transcript Output Box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="transcript-box" className="text-xs font-bold text-[#18181B]">
                    Transcribed Text
                  </label>
                  <span className="text-xs text-[#52525B] tabular-nums">
                    {countWords(transcript)} {countWords(transcript) === 1 ? 'word' : 'words'}
                  </span>
                </div>
                <textarea
                  id="transcript-box"
                  rows={7}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder='After stopping your recording, tap "Transcribe Recording" above — your exact spoken words will appear here immediately.'
                  className="w-full p-4 rounded-2xl bg-[#FAFAFB] border border-neutral-200 text-[15px] leading-[1.7] text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19] resize-y"
                />
              </div>
            </div>
          ) : (
            /* Type Notes Mode */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="typed-notes-box" className="text-xs font-bold text-[#18181B]">
                  Type or Paste Lecture Text
                </label>
                <span className="text-xs text-[#52525B] tabular-nums">
                  {activeWordCount} {activeWordCount === 1 ? 'word' : 'words'}
                </span>
              </div>
              <textarea
                id="typed-notes-box"
                rows={10}
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Type or paste what your lecturer said here. When you tap Convert to Notes, redstar will organize your exact text into headings, bullet points, definitions, summary, and exam questions..."
                className="w-full p-4 rounded-2xl bg-[#FAFAFB] border border-neutral-200 text-[15px] leading-[1.7] text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19] resize-y"
              />
            </div>
          )}

          {/* Convert to Notes CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-neutral-100">
            <p className="text-xs text-[#52525B]">
              {mode === 'voice'
                ? 'Only your actual transcribed words will be converted into a brand-new clean note.'
                : 'Only the text you typed above will be organized into headings, bullets, summary, and exam questions.'}
            </p>
            <button
              type="button"
              onClick={handleConvertToNotes}
              disabled={converting || transcribing || activeWordCount === 0}
              className="cursor-pointer w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(225,13,25,0.24)] whitespace-nowrap"
            >
              {converting ? (
                <>
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  Convert to Notes
                  <ArrowRight className="w-4.5 h-4.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
