import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Mic, Pause, Play, Square, Upload } from 'lucide-react';
import { DEMO_DICTATION_LINES, buildCleanNoteFromTranscript } from '../lib/mockNotes';
import { COURSE_FOLDERS, type LectureNote } from '../lib/redstarTypes';

interface RecordLecturePageProps {
  onBack: () => void;
  onConverted: (note: LectureNote) => void;
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RecordLecturePage({ onBack, onConverted }: RecordLecturePageProps) {
  const [courseCode, setCourseCode] = useState('GST 101');
  const [lectureTitle, setLectureTitle] = useState('');
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [usingDemoMic, setUsingDemoMic] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [waveLevels, setWaveLevels] = useState<number[]>(Array(24).fill(18));

  const timerRef = useRef<number | null>(null);
  const demoLineRef = useRef<number | null>(null);
  const demoIdxRef = useRef(0);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopAllStreams = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (demoLineRef.current) {
      window.clearInterval(demoLineRef.current);
      demoLineRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => () => stopAllStreams(), []);

  const startDemoTranscriptLoop = () => {
    if (demoLineRef.current) window.clearInterval(demoLineRef.current);
    // Emit first line promptly so the student immediately sees live dictation working
    if (demoIdxRef.current === 0) {
      setLiveTranscript(DEMO_DICTATION_LINES[0] || '');
      demoIdxRef.current = 1;
    }
    demoLineRef.current = window.setInterval(() => {
      const nextLine = DEMO_DICTATION_LINES[demoIdxRef.current % DEMO_DICTATION_LINES.length];
      demoIdxRef.current += 1;
      setLiveTranscript((prev) => (prev ? `${prev} ${nextLine}` : nextLine || ''));
    }, 2800);
  };

  const startTimerAndWaves = (hasRealAnalyser: boolean) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
      if (!hasRealAnalyser) {
        setWaveLevels(
          Array.from({ length: 24 }, () => Math.floor(20 + Math.random() * 80)),
        );
      }
    }, 1000);
  };

  const handleStartRecording = async () => {
    setStatus('recording');
    setUploadedName(null);
    if (status === 'idle') {
      setSeconds(0);
      setLiveTranscript('');
      demoIdxRef.current = 0;
    }

    let micActive = false;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        micActive = true;
        setUsingDemoMic(false);

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const bins = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(bins);
            setWaveLevels(
              Array.from({ length: 24 }, (_, i) => {
                const v = bins[i % bins.length] ?? 0;
                return Math.max(14, Math.round((v / 255) * 100));
              }),
            );
            rafRef.current = requestAnimationFrame(tick);
          };
          tick();
        }

        // Start Web Speech API live transcription if available in browser
        const w = window as unknown as {
          SpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-NG';
          rec.onresult = (event) => {
            const chunks: string[] = [];
            for (let i = 0; i < event.results.length; i++) {
              const r = event.results[i];
              if (r && r[0]?.transcript) chunks.push(r[0].transcript);
            }
            setLiveTranscript(chunks.join(' '));
          };
          rec.onerror = () => {
            setUsingDemoMic(true);
            startDemoTranscriptLoop();
          };
          rec.start();
          recognitionRef.current = rec;
        } else {
          // Real mic works, browser lacks SpeechRecognition -> pair with demo transcript stream
          startDemoTranscriptLoop();
        }
      }
    } catch {
      micActive = false;
      setUsingDemoMic(true);
    }

    if (!micActive) {
      setUsingDemoMic(true);
      startDemoTranscriptLoop();
    }

    startTimerAndWaves(micActive);
  };

  const handlePause = () => {
    stopAllStreams();
    setStatus('paused');
  };

  const handleStop = () => {
    stopAllStreams();
    setStatus('stopped');
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopAllStreams();
    setUploadedName(file.name);
    if (!lectureTitle) {
      setLectureTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    setSeconds(1680); // 28 min sample display
    setLiveTranscript(DEMO_DICTATION_LINES.join(' '));
    setStatus('stopped');
  };

  const handleConvert = () => {
    stopAllStreams();
    setConverting(true);
    window.setTimeout(() => {
      const note = buildCleanNoteFromTranscript({
        courseCode,
        title: lectureTitle || `${courseCode.toUpperCase()} Lecture Notes`,
        rawTranscript: liveTranscript,
        durationSeconds: Math.max(60, seconds),
      });
      setConverting(false);
      onConverted(note);
    }, 900);
  };

  return (
    <div className="bg-[#FAFAFB] min-h-[calc(100vh-140px)] py-8 md:py-12 px-5 md:px-10">
      <div className="max-w-[920px] mx-auto space-y-7">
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
            Record Lecture
          </h1>
          <p className="text-[15px] text-[#52525B] mt-1">
            Tap to record your lecturer&apos;s dictation or upload class audio, then convert to clean notes.
          </p>
        </div>

        {/* Inputs */}
        <div className="bg-white rounded-3xl border border-neutral-200 p-6 sm:p-8 space-y-6 shadow-[0_8px_30px_rgba(12,12,14,0.04)]">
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
                Lecture Title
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

          {/* Big Red Round Record Button + Timer + Waves */}
          <div className="rounded-2xl bg-[#0E0E10] text-white py-9 px-6 flex flex-col items-center gap-6">
            <div className="font-display font-extrabold text-[40px] sm:text-[46px] leading-none tabular-nums">
              {formatClock(seconds)}
            </div>

            {/* Sound wave animation */}
            <div className="h-12 flex items-center justify-center gap-1.5 w-full max-w-[380px]" aria-hidden="true">
              {waveLevels.map((lvl, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-150 ${
                    status === 'recording' ? 'bg-[#E10D19]' : 'bg-white/25'
                  }`}
                  style={{ height: `${status === 'recording' ? lvl : 18}%` }}
                />
              ))}
            </div>

            {status === 'idle' || status === 'stopped' ? (
              <button
                type="button"
                onClick={handleStartRecording}
                className="cursor-pointer w-[142px] h-[142px] rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white flex flex-col items-center justify-center gap-2 shadow-[0_0_0_12px_rgba(225,13,25,0.18)] transition-transform active:scale-95"
              >
                <Mic className="w-10 h-10" />
                <span className="text-[13px] font-bold">Tap to Record</span>
              </button>
            ) : (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={status === 'recording' ? handlePause : handleStartRecording}
                  className="cursor-pointer px-6 py-3 rounded-full bg-white text-[#0E0E10] font-bold text-sm inline-flex items-center gap-2 hover:bg-neutral-100"
                >
                  {status === 'recording' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {status === 'recording' ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="cursor-pointer px-6 py-3 rounded-full bg-[#E10D19] hover:bg-[#C30B16] text-white font-bold text-sm inline-flex items-center gap-2"
                >
                  <Square className="w-4 h-4 fill-white" />
                  Stop
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-400">
              <span>
                {status === 'recording'
                  ? usingDemoMic
                    ? 'Demo dictation active (microphone unavailable)'
                    : 'Listening to microphone...'
                  : uploadedName
                    ? `Uploaded: ${uploadedName}`
                    : status === 'stopped'
                      ? 'Recording captured — ready to convert'
                      : 'Ready to capture classroom dictation'}
              </span>
              <span aria-hidden="true">·</span>
              <label className="cursor-pointer inline-flex items-center gap-1.5 text-white hover:text-[#FF7A81] font-semibold">
                <Upload className="w-3.5 h-3.5" />
                Upload Audio
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Live Transcript Box */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="live-transcript-box" className="text-xs font-bold text-[#18181B]">
                Live Transcript
              </label>
              <span className="text-xs text-[#52525B]">Updates as you record</span>
            </div>
            <textarea
              id="live-transcript-box"
              rows={6}
              value={liveTranscript}
              onChange={(e) => setLiveTranscript(e.target.value)}
              placeholder="Start recording or upload audio — your lecturer's spoken words will appear here in real time..."
              className="w-full p-4 rounded-2xl bg-[#FAFAFB] border border-neutral-200 text-[15px] leading-[1.7] text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#E10D19]/25 focus:border-[#E10D19] resize-y"
            />
          </div>

          {/* Convert to Notes CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[#52525B]">
              We will organize headings, bullet points, key definitions, summary, and exam questions.
            </p>
            <button
              type="button"
              onClick={handleConvert}
              disabled={converting}
              className="cursor-pointer w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#E10D19] hover:bg-[#C30B16] disabled:opacity-60 text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(225,13,25,0.24)] whitespace-nowrap"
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
