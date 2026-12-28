import { GoogleGenAI } from '@google/genai';

/**
 * Resolves the server-side Gemini API key, supporting both GEMINI_KEY
 * and the default GEMINI_API_KEY environment variable names.
 */
export function getGeminiApiKey(): string {
  return process.env.GEMINI_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || '';
}

/**
 * Creates a server-side @google/genai client with required telemetry header.
 * Never call from browser/client code.
 */
export function createGeminiClient(apiKey?: string): GoogleGenAI | null {
  const resolved = (apiKey ?? getGeminiApiKey()).trim();
  if (!resolved) return null;
  return new GoogleGenAI({
    apiKey: resolved,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}
