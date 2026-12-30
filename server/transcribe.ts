import { GoogleGenAI } from '@google/genai';

let cachedAudioAi: GoogleGenAI | null = null;
let cachedTextAi: GoogleGenAI | null = null;

function getClients(apiKey: string) {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  if (!cachedTextAi) {
    cachedTextAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return { audioAi: cachedAudioAi, textAi: cachedTextAi };
}

export class TranscriptionConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = 'TranscriptionConfigError';
  }
}

export class NoSpeechDetectedError extends Error {
  status = 422;
  constructor(message: string) {
    super(message);
    this.name = 'NoSpeechDetectedError';
  }
}

export function normalizeAudioMimeType(raw?: string): string {
  const base = (raw || 'audio/webm').split(';')[0]?.trim().toLowerCase() || 'audio/webm';
  const map: Record<string, string> = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/mp3': 'audio/mpeg',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'video/webm': 'audio/webm',
    'audio/ogg': 'audio/ogg',
    'audio/opus': 'audio/ogg',
    'audio/webm': 'audio/webm',
    'audio/mp4': 'audio/mp4',
    'audio/mpeg': 'audio/mpeg',
    'audio/wav': 'audio/wav',
    'audio/aac': 'audio/aac',
    'audio/flac': 'audio/flac',
    'audio/x-flac': 'audio/flac',
  };
  return map[base] || '';
}

export interface TranscriptionResult {
  content: string;
  summary: string;
  wordCount: number;
}

export async function transcribeAudioBuffer(
  buffer: Buffer,
  mimeType: string,
  title: string,
  options?: { includeSummary?: boolean },
): Promise<TranscriptionResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new TranscriptionConfigError(
      'Server audio transcription is not configured yet. Set GEMINI_API_KEY in your environment variables, then try again.',
    );
  }

  const normalizedMime = normalizeAudioMimeType(mimeType) || 'audio/webm';
  const { audioAi, textAi } = getClients(apiKey);
  const base64Audio = buffer.toString('base64');

  const safeTitle = title.trim() || 'Voice Recording';
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: normalizedMime,
      },
      {
        type: 'text',
        text: `Transcribe ONLY the exact words spoken in this audio recording titled "${safeTitle}". Do not invent extra content, examples, or notes that were not spoken. Add natural punctuation and paragraph breaks. If the audio is silent or completely unintelligible, return an empty string.`,
      },
    ],
    store: false,
  });

  const transcriptText = (interaction.output_text || '').trim();
  if (!transcriptText) {
    throw new NoSpeechDetectedError(
      'No clear speech was detected in your recording. Please speak closer to the microphone and try again.',
    );
  }

  let summary = '';
  if (options?.includeSummary !== false) {
    try {
      const summaryInteraction = await textAi.interactions.create({
        model: 'gemini-helium',
        input: `Summarize the following lecture transcript in 2 concise study sentences:\n\n${transcriptText.slice(0, 6000)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      summary = (summaryInteraction.output_text || '').trim();
    } catch {
      summary = transcriptText.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 240);
    }
  }

  const wordCount = transcriptText.split(/\s+/).filter(Boolean).length;

  return {
    content: transcriptText,
    summary,
    wordCount,
  };
}

export interface StructuredNotePayload {
  title: string;
  sections: Array<{ heading: string; bullets: string[] }>;
  definitions: Array<{ term: string; meaning: string }>;
  summary: string;
  examQuestions: string[];
}

function splitIntoUserBullets(rawText: string): string[] {
  const byLine = rawText
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length > 0);

  if (byLine.length >= 2) {
    return byLine;
  }

  const bySentence = rawText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return bySentence.length > 0 ? bySentence : [rawText.trim()];
}

function deterministicStructureFromUserText(
  courseCode: string,
  title: string,
  rawText: string,
): StructuredNotePayload {
  const bullets = splitIntoUserBullets(rawText);
  const cleanTitle = title.trim() || `${courseCode.toUpperCase()} Lecture Notes`;
  const splitIdx = bullets.length > 3 ? Math.ceil(bullets.length / 2) : bullets.length;
  const sections: Array<{ heading: string; bullets: string[] }> = [
    {
      heading: 'Captured Lecture Points',
      bullets: bullets.slice(0, splitIdx),
    },
  ];
  if (splitIdx < bullets.length) {
    sections.push({
      heading: 'Additional Details',
      bullets: bullets.slice(splitIdx),
    });
  }

  const summary =
    bullets.length <= 2
      ? bullets.join(' ')
      : `${bullets[0]} ${bullets[bullets.length - 1]}`.slice(0, 360);

  const definitions: Array<{ term: string; meaning: string }> = [];
  for (const line of bullets) {
    const colonMatch = line.match(/^([A-Za-z0-9\s/-]{2,36})\s*[:\-–]\s*(.{8,})$/);
    if (colonMatch && colonMatch[1] && colonMatch[2] && definitions.length < 4) {
      definitions.push({
        term: colonMatch[1].trim(),
        meaning: colonMatch[2].trim(),
      });
    }
  }

  return {
    title: cleanTitle,
    sections,
    definitions,
    summary,
    examQuestions: [
      `Summarize the main points from "${cleanTitle}" in your own words.`,
      ...bullets.slice(0, 2).map((b) => `Explain this point in detail: "${b.slice(0, 120)}"`),
    ].slice(0, 3),
  };
}

export async function convertTextToStructuredNote(input: {
  courseCode: string;
  title: string;
  rawText: string;
}): Promise<{ note: StructuredNotePayload; usedAi: boolean }> {
  const courseCode = input.courseCode.trim().toUpperCase() || 'GST 101';
  const rawText = input.rawText.trim();
  if (!rawText) {
    throw new Error('Cannot convert empty text into notes.');
  }
  const fallbackTitle =
    input.title.trim() ||
    rawText.split(/\s+/).slice(0, 6).join(' ').replace(/[.,;:!?]+$/, '') ||
    `${courseCode} Lecture Notes`;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      note: deterministicStructureFromUserText(courseCode, fallbackTitle, rawText),
      usedAi: false,
    };
  }

  try {
    const { textAi } = getClients(apiKey);
    const interaction = await textAi.interactions.create({
      model: 'gemini-helium',
      input: [
        'Convert ONLY the student text below into clean, structured, print-ready university lecture notes.',
        'STRICT RULE: Stay faithful strictly to what the student recorded or typed. Do NOT replace it with unrelated lecture topics or invent facts not supported by the text.',
        `Course: ${courseCode}`,
        `Suggested Title: ${fallbackTitle}`,
        'Student Text:',
        rawText.slice(0, 24000),
      ].join('\n'),
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['heading', 'bullets'],
            },
          },
          definitions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                term: { type: 'string' },
                meaning: { type: 'string' },
              },
              required: ['term', 'meaning'],
            },
          },
          summary: { type: 'string' },
          examQuestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'sections', 'definitions', 'summary', 'examQuestions'],
      },
      store: false,
    });

    const parsed = JSON.parse((interaction.output_text || '').trim()) as Partial<StructuredNotePayload>;
    const cleanSections = Array.isArray(parsed.sections)
      ? parsed.sections
          .map((s) => ({
            heading: typeof s?.heading === 'string' && s.heading.trim() ? s.heading.trim() : 'Key Points',
            bullets: Array.isArray(s?.bullets)
              ? s.bullets.map((b) => String(b).trim()).filter(Boolean)
              : [],
          }))
          .filter((s) => s.bullets.length > 0)
      : [];

    if (cleanSections.length === 0) {
      return {
        note: deterministicStructureFromUserText(courseCode, fallbackTitle, rawText),
        usedAi: false,
      };
    }

    return {
      note: {
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : fallbackTitle,
        sections: cleanSections,
        definitions: Array.isArray(parsed.definitions)
          ? parsed.definitions
              .map((d) => ({
                term: typeof d?.term === 'string' ? d.term.trim() : '',
                meaning: typeof d?.meaning === 'string' ? d.meaning.trim() : '',
              }))
              .filter((d) => d.term && d.meaning)
          : [],
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : rawText.slice(0, 260),
        examQuestions: Array.isArray(parsed.examQuestions)
          ? parsed.examQuestions.map((q) => String(q).trim()).filter(Boolean).slice(0, 5)
          : [],
      },
      usedAi: true,
    };
  } catch (err) {
    console.warn('Gemini note structuring fallback to deterministic parser:', err);
    return {
      note: deterministicStructureFromUserText(courseCode, fallbackTitle, rawText),
      usedAi: false,
    };
  }
}
