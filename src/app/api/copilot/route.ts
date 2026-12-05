import { NextRequest, NextResponse } from "next/server";
import {
  buildUntrustedContextBlock,
  retrieveRelevantSafeHavens,
  type CopilotCommunityNoteInput,
  type CopilotLocationContextInput,
  type CopilotTripContextInput,
} from "@/lib/services/copilot/context-builder";
import {
  detectImmediateDanger,
  IMMEDIATE_DANGER_GUIDANCE,
} from "@/lib/services/copilot/danger";
import {
  generateCopilotReply,
  type CopilotHistoryTurn,
} from "@/lib/services/copilot/gemini-service";
import { checkCopilotRateLimit } from "@/lib/services/copilot/rate-limit";
import type { AppLanguage } from "@/types";

const MAX_REQUEST_BYTES = 16_384;
const MAX_MESSAGE_CHARS = 1000;
const MAX_HISTORY_TURNS = 6;
const MAX_TURN_CHARS = 800;

const VALID_LANGUAGES = new Set<AppLanguage>(["en", "hi", "mr"]);

function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local-client";
}

export async function POST(req: NextRequest) {
  const rate = checkCopilotRateLimit(getClientIdentifier(req));
  if (!rate.allowed) {
    return NextResponse.json(
      {
        available: false,
        reason: "rate_limited",
        error: "Too many Copilot requests. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: "Request payload too large (max 16 KB)." },
        { status: 413 }
      );
    }
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Request payload too large (max 16 KB)." },
      { status: 413 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  // Validate message
  if (typeof body.message !== "string" || !body.message.trim()) {
    return NextResponse.json(
      { error: "'message' must be a non-empty string." },
      { status: 400 }
    );
  }
  const message = body.message.trim();
  if (message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json(
      {
        error: `'message' exceeds maximum length of ${MAX_MESSAGE_CHARS} characters.`,
      },
      { status: 400 }
    );
  }

  // Validate language
  let language: AppLanguage = "en";
  if (body.language !== undefined) {
    if (
      typeof body.language !== "string" ||
      !VALID_LANGUAGES.has(body.language as AppLanguage)
    ) {
      return NextResponse.json(
        { error: "'language' must be one of 'en', 'hi', or 'mr'." },
        { status: 400 }
      );
    }
    language = body.language as AppLanguage;
  }

  // Validate limited conversation context
  const history: CopilotHistoryTurn[] = [];
  if (body.history !== undefined) {
    if (!Array.isArray(body.history)) {
      return NextResponse.json(
        { error: "'history' must be an array when provided." },
        { status: 400 }
      );
    }
    for (const item of body.history.slice(-MAX_HISTORY_TURNS)) {
      if (
        item &&
        typeof item === "object" &&
        ((item as { role?: unknown }).role === "user" ||
          (item as { role?: unknown }).role === "assistant") &&
        typeof (item as { content?: unknown }).content === "string"
      ) {
        const text = (item as { content: string }).content.trim();
        if (text) {
          history.push({
            role: (item as { role: "user" | "assistant" }).role,
            content: text.slice(0, MAX_TURN_CHARS),
          });
        }
      }
    }
  }

  const locationContext =
    body.locationContext &&
    typeof body.locationContext === "object" &&
    !Array.isArray(body.locationContext)
      ? (body.locationContext as CopilotLocationContextInput)
      : undefined;

  const tripContext =
    body.tripContext &&
    typeof body.tripContext === "object" &&
    !Array.isArray(body.tripContext)
      ? (body.tripContext as CopilotTripContextInput)
      : undefined;

  const communityNotes = Array.isArray(body.communityNotes)
    ? (body.communityNotes as CopilotCommunityNoteInput[])
    : undefined;

  const immediateDanger = detectImmediateDanger(message);
  const emergencyGuidance = immediateDanger
    ? IMMEDIATE_DANGER_GUIDANCE[language]
    : null;

  const areaHint =
    locationContext?.approved && typeof locationContext.areaLabel === "string"
      ? locationContext.areaLabel
      : tripContext?.originArea ?? "";

  const relevantSafeHavens = await retrieveRelevantSafeHavens({
    message,
    areaHint,
  });

  const contextBlock = buildUntrustedContextBlock({
    safeHavens: relevantSafeHavens,
    locationContext,
    tripContext,
    communityNotes,
  });

  const aiResult = await generateCopilotReply({
    message,
    language,
    history,
    contextBlock,
  });

  if (!aiResult.ok) {
    const status =
      aiResult.code === "missing_credentials"
        ? 503
        : aiResult.code === "timeout"
          ? 504
          : 502;

    return NextResponse.json(
      {
        available: false,
        reason: aiResult.code,
        error: aiResult.message,
        immediateDanger,
        emergencyGuidance,
        safeHavensUsed: relevantSafeHavens,
      },
      { status }
    );
  }

  return NextResponse.json(
    {
      available: true,
      provider: "gemini",
      model: aiResult.model,
      reply: aiResult.reply,
      immediateDanger,
      emergencyGuidance,
      safeHavensUsed: relevantSafeHavens,
      disclaimer:
        "AI responses use available demo/community Safe Haven context and never guarantee safety.",
    },
    { status: 200 }
  );
}
