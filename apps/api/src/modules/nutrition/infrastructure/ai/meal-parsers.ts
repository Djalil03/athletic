import type { Locale } from '@athletic/core';
import type { Provider } from '@nestjs/common';
import { CONFIG, type AppConfig } from '../../../../shared/config/config.js';
import { modelItems, type MealItem } from '../../domain/meal-parse.js';
import { MEAL_PARSER, type MealParser } from '../../domain/ports.js';
import { AI_TIMEOUT_MS, systemPrompt } from './prompt.js';

/** Default models: the free tier of each (Groq first, SPEC app-v2 decision 5). */
const DEFAULT_MODELS = {
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'meta-llama/llama-3.3-70b-instruct',
  gemini: 'gemini-2.0-flash',
} as const;

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${String(res.status)} from the model`);
  return res.json();
}

/** Groq and OpenRouter speak the OpenAI chat API: JSON mode, temperature 0. */
export class OpenAiCompatibleMealParser implements MealParser {
  constructor(
    readonly provider: 'groq' | 'openrouter',
    private readonly url: string,
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async parse(text: string, locale: Locale): Promise<MealItem[]> {
    const answer = (await postJson(
      this.url,
      { authorization: `Bearer ${this.apiKey}` },
      {
        model: this.model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt(locale) },
          { role: 'user', content: text },
        ],
      },
    )) as { choices?: { message?: { content?: string } }[] };
    const content = answer.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('no content');
    return modelItems(JSON.parse(content));
  }
}

/** Gemini: generateContent with a JSON answer, temperature 0. */
export class GeminiMealParser implements MealParser {
  readonly provider = 'gemini';
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async parse(text: string, locale: Locale): Promise<MealItem[]> {
    const answer = (await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
      { 'x-goog-api-key': this.apiKey },
      {
        systemInstruction: { parts: [{ text: systemPrompt(locale) }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      },
    )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const content = answer.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof content !== 'string') throw new Error('no content');
    return modelItems(JSON.parse(content));
  }
}

/** The model of `AI_PROVIDER`, or null (`none`, no key): then every reading is the basic one. */
export const mealParserProvider: Provider = {
  provide: MEAL_PARSER,
  inject: [CONFIG],
  useFactory: ({ ai }: AppConfig): MealParser | null => {
    switch (ai.provider) {
      case 'groq':
        return new OpenAiCompatibleMealParser(
          'groq',
          'https://api.groq.com/openai/v1/chat/completions',
          ai.apiKey,
          ai.model ?? DEFAULT_MODELS.groq,
        );
      case 'openrouter':
        return new OpenAiCompatibleMealParser(
          'openrouter',
          'https://openrouter.ai/api/v1/chat/completions',
          ai.apiKey,
          ai.model ?? DEFAULT_MODELS.openrouter,
        );
      case 'gemini':
        return new GeminiMealParser(ai.apiKey, ai.model ?? DEFAULT_MODELS.gemini);
      case 'none':
        return null;
    }
  },
};
