import { config } from '../config';

export class AIProviderError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export const geminiEnabled = () => !!config.geminiApiKey;

interface GeminiRequest {
  system: string;
  contents: { role: 'user' | 'model'; text: string }[];
  json?: boolean;
  image?: { mimeType: string; base64: string };
  temperature?: number;
  maxTokens?: number;
}

/** Chamada ao Gemini feita apenas no servidor: a chave nunca é enviada ao navegador (RNF04). */
export async function callGemini(req: GeminiRequest): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.aiTimeoutMs);
  try {
    const contents = req.contents.map((c, i) => {
      const parts: Record<string, unknown>[] = [{ text: c.text }];
      if (req.image && i === req.contents.length - 1) {
        parts.unshift({ inline_data: { mime_type: req.image.mimeType, data: req.image.base64 } });
      }
      return { role: c.role, parts };
    });
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiApiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents,
        generationConfig: {
          temperature: req.temperature ?? 0.7,
          maxOutputTokens: req.maxTokens ?? 1024,
          ...(req.json ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    if (res.status === 429) throw new AIProviderError('Limite de requisições do serviço de IA atingido. Tente novamente em alguns minutos.', 429);
    if (!res.ok) {
      console.error('[gemini] erro', res.status, (await res.text()).slice(0, 300));
      throw new AIProviderError('O serviço de IA está indisponível no momento.');
    }
    const data = (await res.json()) as any;
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
    if (!text) throw new AIProviderError('O serviço de IA não retornou resposta.');
    return text;
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    if ((err as Error).name === 'AbortError') throw new AIProviderError('O serviço de IA demorou demais para responder.', 504);
    throw new AIProviderError('Falha ao contatar o serviço de IA.');
  } finally {
    clearTimeout(timer);
  }
}

export function parseJsonLoose(text: string): unknown {
  const cleaned = text.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned);
}
