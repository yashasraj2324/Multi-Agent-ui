import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== "MY_GEMINI_API_KEY");
}

export function getGeminiClient(): GoogleGenAI {
  if (!hasConfiguredGeminiKey()) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedClient;
}

export function formatGeminiError(err: unknown): {
  message: string;
  nextStep: string;
  code: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    raw === "GEMINI_API_KEY_MISSING" ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("403")
  ) {
    return {
      code: "API_KEY_ERROR",
      message: "The server could not authenticate with the Gemini API.",
      nextStep:
        "Check your GEMINI_API_KEY in Settings > Secrets, or open a finished sample report below.",
    };
  }

  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      code: "RATE_LIMITED",
      message: "The upstream model quota was temporarily exceeded.",
      nextStep:
        "Wait a few seconds and retry, or open a finished sample report.",
    };
  }

  if (lower.includes("aborted") || lower.includes("aborterror")) {
    return {
      code: "ABORTED",
      message: "Research run was stopped before completion.",
      nextStep: "Edit your question or run a new query whenever ready.",
    };
  }

  return {
    code: "UPSTREAM_ERROR",
    message: "An upstream model error interrupted this research stage.",
    nextStep: "Retry your question or inspect a finished sample report.",
  };
}
