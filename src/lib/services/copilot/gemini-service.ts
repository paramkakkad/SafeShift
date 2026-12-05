import { GoogleGenAI } from "@google/genai";
import { getServerEnv } from "@/lib/env";
import { buildCopilotSystemInstruction } from "@/lib/services/copilot/prompt";
import type { AppLanguage } from "@/types";

export interface CopilotHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export type CopilotServiceErrorCode =
  | "missing_credentials"
  | "timeout"
  | "upstream_error";

export interface CopilotGenerateSuccess {
  ok: true;
  reply: string;
  model: string;
}

export interface CopilotGenerateFailure {
  ok: false;
  code: CopilotServiceErrorCode;
  message: string;
}

export type CopilotGenerateResult =
  | CopilotGenerateSuccess
  | CopilotGenerateFailure;

const GEMINI_TIMEOUT_MS = 25_000;

export async function generateCopilotReply(params: {
  message: string;
  language: AppLanguage;
  history: CopilotHistoryTurn[];
  contextBlock: string;
}): Promise<CopilotGenerateResult> {
  const { geminiApiKey, geminiModel } = getServerEnv();

  if (!geminiApiKey) {
    return {
      ok: false,
      code: "missing_credentials",
      message:
        "Gemini API key is not configured on the server (GEMINI_API_KEY missing).",
    };
  }

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const contents = [
      ...params.history.map((turn) => ({
        role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: turn.content }],
      })),
      {
        role: "user" as const,
        parts: [
          {
            text: `${params.contextBlock}\n\nUser message:\n${params.message}`,
          },
        ],
      },
    ];

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents,
      config: {
        systemInstruction: buildCopilotSystemInstruction(params.language),
        temperature: 0.3,
        maxOutputTokens: 1024,
        abortSignal: controller.signal,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return {
        ok: false,
        code: "upstream_error",
        message: "Gemini returned an empty response.",
      };
    }

    return {
      ok: true,
      reply: text,
      model: geminiModel,
    };
  } catch (err) {
    if (
      controller.signal.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      return {
        ok: false,
        code: "timeout",
        message: "Gemini API request timed out. Please try again.",
      };
    }

    return {
      ok: false,
      code: "upstream_error",
      message:
        "Unable to reach the configured Gemini model right now. Please try again or use offline Emergency / Safe Havens controls.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
