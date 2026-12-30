import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

// Audio transcription uses v1beta for gemini-3.5-transcribe
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const textAi = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export interface TranscriptionResult {
  content: string;
  summary: string;
  wordCount: number;
}

export async function transcribeAudioBuffer(
  buffer: Buffer,
  mimeType: string,
  title: string,
): Promise<TranscriptionResult> {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Audio transcription is unavailable because GEMINI_API_KEY is not configured on the server.',
    );
  }

  const base64Audio = buffer.toString('base64');

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: mimeType || 'audio/wav',
      },
      {
        type: 'text',
        text: `Transcribe this student lecture recording titled "${title}" accurately with clear paragraphs and punctuation.`,
      },
    ],
    store: false,
  });

  const transcriptText = (interaction.output_text || '').trim();
  if (!transcriptText) {
    throw new Error('No speech was detected in this recording. Try recording closer to the microphone.');
  }

  let summary = '';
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

  const wordCount = transcriptText.split(/\s+/).filter(Boolean).length;

  return {
    content: transcriptText,
    summary,
    wordCount,
  };
}
