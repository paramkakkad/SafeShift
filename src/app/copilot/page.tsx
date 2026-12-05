"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Check,
  Loader2,
  Mic,
  Phone,
  Send,
  ShieldAlert,
  ShieldPlus,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { COPILOT_SUGGESTED_QUESTIONS } from "@/lib/demo-data";
import { SAFE_HAVEN_VERIFICATION_LABELS } from "@/data/demo-safe-havens";
import { useSafeHavenReports } from "@/lib/storage/safe-havens-storage";
import {
  detectImmediateDanger,
  IMMEDIATE_DANGER_GUIDANCE,
} from "@/lib/services/copilot/danger";
import {
  isSensitiveSafetyResponse,
  SPEECH_LANGUAGE_NAMES,
  SPEECH_LOCALE_MAP,
  useSpeechInput,
  useSpeechOutput,
} from "@/lib/voice/speech";
import { LanguageSelect } from "@/components/layout/LanguageSelect";
import { HazardReportComposer } from "@/components/hazard/HazardReportComposer";
import type {
  AppLanguage,
  CopilotMessage,
  SafeHavenVerificationStatus,
} from "@/types";

interface SafeHavenReference {
  id: string;
  name: string;
  category: string;
  area: string;
  address: string;
  openingStatus: string;
  sanitaryPadAvailability: string;
  verificationStatus: SafeHavenVerificationStatus;
  dataSource: string;
  isDemoData: boolean;
}

interface CopilotApiResponse {
  available: boolean;
  provider?: string;
  model?: string;
  reply?: string;
  reason?: string;
  error?: string;
  immediateDanger?: boolean;
  emergencyGuidance?: string | null;
  safeHavensUsed?: SafeHavenReference[];
  disclaimer?: string;
}

const INITIAL_GREETING: Record<AppLanguage, string> = {
  en: "Ask SafeShift about night travel in Pune, cab or auto precautions, harassment or stalking concerns, women's washrooms, menstrual hygiene, or Safe Havens. Chat history stays in memory only and clears anytime.",
  hi: "पुणे में रात के सफर, ऑटो/कैब सावधानियों, पीछा या उत्पीड़न से जुड़ी मदद, महिला शौचालय, सैनिटरी पैड या Safe Havens के बारे में पूछें। चैट इतिहास स्थायी रूप से सेव नहीं होता।",
  mr: "पुण्यातील रात्रीचा प्रवास, रिक्षा/कॅब खबरदारी, पाठलाग किंवा छळाबद्दल मदत, महिला स्वच्छतागृहे, सॅनिटरी पॅड किंवा Safe Havens बद्दल विचारा. चॅट इतिहास कायमस्वरूपी जतन केला जात नाही.",
};

function sanitizeAreaLabel(raw: string): string {
  return raw
    .replace(
      /\b-?\d{1,2}\.\d{3,}\s*°?\s*[NSns]?,?\s*-?\d{1,3}\.\d{3,}\s*°?\s*[EWew]?\b/g,
      "Pune"
    )
    .replace(/Current Location\s*\([^)]*\)/gi, "Pune")
    .trim();
}

export default function CopilotPage() {
  const { language, journeyDraft, safeTrip, privacy } = useAppState();
  const communityReports = useSafeHavenReports();

  const [activeTab, setActiveTab] = useState<"chat" | "report">("chat");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [immediateDangerActive, setImmediateDangerActive] = useState(false);
  const [aiStatusBanner, setAiStatusBanner] = useState<{
    available: boolean;
    label: string;
  } | null>(null);
  const [referencedHavens, setReferencedHavens] = useState<
    SafeHavenReference[]
  >([]);

  const msgCounterRef = useRef(1);

  const [messages, setMessages] = useState<
    (CopilotMessage & { sensitive?: boolean })[]
  >([
    {
      id: "init-1",
      role: "assistant",
      content: INITIAL_GREETING.en,
      timestamp: "Ready (ephemeral session)",
      language: "en",
      sensitive: false,
    },
  ]);

  const speechInput = useSpeechInput(language);
  const speechOutput = useSpeechOutput(language);

  const handleClearConversation = () => {
    speechInput.stopListening();
    speechInput.clearTranscriptDraft();
    speechOutput.stopSpeaking();
    setImmediateDangerActive(false);
    setReferencedHavens([]);
    setAiStatusBanner(null);
    msgCounterRef.current += 1;
    setMessages([
      {
        id: `init-${msgCounterRef.current}`,
        role: "assistant",
        content: INITIAL_GREETING[language],
        timestamp: "Cleared (ephemeral session)",
        language,
        sensitive: false,
      },
    ]);
  };

  const handleSend = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || isLoading) return;

    if (detectImmediateDanger(prompt)) {
      setImmediateDangerActive(true);
    }

    msgCounterRef.current += 1;
    const userMessage: CopilotMessage = {
      id: `u-${msgCounterRef.current}`,
      role: "user",
      content: prompt,
      timestamp: "Just now",
      language,
    };

    const historyForRequest = messages
      .filter((m) => m.id !== "init-1" && m.role !== "system_error")
      .slice(-6)
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMessage]);
    if (!textOverride) setInput("");
    setIsLoading(true);

    try {
      const originArea = sanitizeAreaLabel(journeyDraft.origin);
      const destinationArea = sanitizeAreaLabel(journeyDraft.destination);

      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt,
          language,
          history: historyForRequest,
          locationContext: {
            approved: privacy.allowGeolocationLookup,
            areaLabel: privacy.allowGeolocationLookup
              ? originArea || "Pune"
              : undefined,
          },
          tripContext: {
            status: safeTrip.status,
            vehicleType: safeTrip.vehicleType,
            originArea,
            destinationArea,
          },
          communityNotes: communityReports.slice(0, 5).map((rep) => ({
            safeHavenId: rep.safeHavenId,
            safeHavenName: rep.safeHavenName,
            sanitaryPadAvailability: rep.sanitaryPadAvailability,
            womensWashroomAvailable: rep.womensWashroomAvailable,
            cleanlinessObservation: rep.cleanlinessObservation,
            openingHoursObserved: rep.openingHoursObserved,
            accessRestrictionsObserved: rep.accessRestrictionsObserved,
          })),
        }),
      });

      const data = (await response.json()) as CopilotApiResponse;

      if (data.immediateDanger) {
        setImmediateDangerActive(true);
      }

      if (Array.isArray(data.safeHavensUsed)) {
        setReferencedHavens(data.safeHavensUsed);
      }

      msgCounterRef.current += 1;
      const replyId = `a-${msgCounterRef.current}`;

      if (!response.ok || !data.available || !data.reply) {
        setAiStatusBanner({
          available: false,
          label:
            data.reason === "missing_credentials"
              ? "Gemini API key not configured — unavailable"
              : "Gemini unavailable right now",
        });

        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "system_error",
            content:
              data.error ??
              "Gemini Copilot is currently unavailable. Emergency 112 and Safe Havens remain accessible directly.",
            timestamp: "Unavailable (no AI fallback fabricated)",
            language,
            sensitive: true,
          },
        ]);
        return;
      }

      setAiStatusBanner({
        available: true,
        label: `Connected (${data.model ?? "Gemini Flash"})`,
      });

      const sensitive = isSensitiveSafetyResponse(
        data.reply,
        Boolean(data.immediateDanger)
      );

      const assistantReply: CopilotMessage & { sensitive?: boolean } = {
        id: replyId,
        role: "assistant",
        content: data.reply,
        timestamp: data.model ? `Gemini • ${data.model}` : "Gemini Copilot",
        language,
        sensitive,
      };

      setMessages((prev) => [...prev, assistantReply]);

      // Sensitive responses must NEVER auto-play aloud without explicit user tap consent
      if (
        speechOutput.autoSpeakEnabled &&
        !speechOutput.isMuted &&
        !sensitive
      ) {
        speechOutput.speak(data.reply, replyId, language);
      }
    } catch {
      setAiStatusBanner({
        available: false,
        label: "Network / Copilot request failed",
      });
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${msgCounterRef.current}`,
          role: "system_error",
          content:
            "Unable to reach /api/copilot. Emergency 112 and offline Saved Safe Havens remain available independently.",
          timestamp: "Error state",
          language,
          sensitive: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmTranscriptSend = () => {
    const confirmed = speechInput.transcriptDraft.trim();
    if (!confirmed) return;
    speechInput.stopListening();
    speechInput.clearTranscriptDraft();
    void handleSend(confirmed);
  };

  const handleMoveTranscriptToInput = () => {
    const edited = speechInput.transcriptDraft.trim();
    if (edited) {
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${edited}` : edited));
    }
    speechInput.clearTranscriptDraft();
  };

  const suggested = COPILOT_SUGGESTED_QUESTIONS[language];

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Gemini Copilot
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Voice &amp; text guidance in English, Hindi, and Marathi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelect showFullLabel align="left" />

          {/* Auto-Read Toggle */}
          <button
            type="button"
            onClick={() =>
              speechOutput.setAutoSpeakEnabled((prev) => !prev)
            }
            aria-pressed={speechOutput.autoSpeakEnabled}
            aria-label="Toggle automatic read aloud for non-sensitive replies"
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              speechOutput.autoSpeakEnabled && !speechOutput.isMuted
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>Auto-read</span>
          </button>

          {/* Mute Toggle */}
          <button
            type="button"
            onClick={speechOutput.toggleMute}
            aria-pressed={speechOutput.isMuted}
            aria-label={
              speechOutput.isMuted ? "Unmute voice output" : "Mute voice output"
            }
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              speechOutput.isMuted
                ? "border-[var(--emergency-red)] bg-[var(--emergency-soft)] text-[var(--emergency-red)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {speechOutput.isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            <span>{speechOutput.isMuted ? "Muted" : "Mute"}</span>
          </button>

          {/* Clear Conversation */}
          <button
            type="button"
            onClick={handleClearConversation}
            aria-label="Clear conversation"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Persistent Independent Emergency Bar (Never waits on Gemini) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--emergency-red)]/30 bg-[var(--emergency-soft)] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--emergency-red)]" />
          <span>
            Need immediate help? Emergency actions work independently of AI.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="tel:112"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--emergency-red)] px-3 text-xs font-semibold text-white"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Dial 112</span>
          </a>
          <Link
            href="/emergency"
            className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            Emergency Screen
          </Link>
        </div>
      </div>

      {/* Mode Switch: Chat vs Hazard Reporting */}
      <div
        role="tablist"
        aria-label="Copilot modes"
        className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "chat"}
          onClick={() => setActiveTab("chat")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
            activeTab === "chat"
              ? "bg-[var(--accent-primary)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Ask Copilot</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "report"}
          onClick={() => setActiveTab("report")}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors ${
            activeTab === "report"
              ? "bg-[var(--accent-primary)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Report Hazard</span>
        </button>
      </div>

      {activeTab === "report" ? (
        <HazardReportComposer />
      ) : (
        <div className="space-y-4">
          {/* Immediate Danger Guidance Card (instant, independent of Gemini) */}
          {immediateDangerActive && (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--emergency-red)] bg-[var(--emergency-soft)] p-4 text-xs text-[var(--text-primary)]"
            >
              <div className="font-semibold text-[var(--emergency-red)]">
                Immediate Safety Guidance
              </div>
              <p className="mt-1 leading-relaxed">
                {IMMEDIATE_DANGER_GUIDANCE[language]}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--emergency-red)] px-4 font-semibold text-white"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call 112</span>
                </a>
                <Link
                  href="/safe-havens"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 font-semibold text-[var(--text-primary)]"
                >
                  <ShieldPlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>Safe Havens</span>
                </Link>
              </div>
            </div>
          )}

          {/* Active Voice Playback Control Bar */}
          {speechOutput.speakingMsgId && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft-purple)] px-4 py-2.5 text-xs text-[var(--text-primary)]"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>
                  Reading aloud in {SPEECH_LANGUAGE_NAMES[language]}...
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={speechOutput.stopSpeaking}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)]"
                >
                  <Square className="h-3 w-3" />
                  <span>Stop playback</span>
                </button>
                <button
                  type="button"
                  onClick={speechOutput.toggleMute}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)]"
                >
                  <VolumeX className="h-3 w-3" />
                  <span>Mute</span>
                </button>
              </div>
            </div>
          )}

          {/* Missing Language Voice or Output Notice */}
          {(speechOutput.outputNotice ||
            (speechOutput.missingLanguageVoice && language !== "en")) && (
            <div
              role="status"
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]"
            >
              {speechOutput.outputNotice ??
                `No dedicated ${SPEECH_LANGUAGE_NAMES[language]} voice was detected on this browser/OS. Text replies remain fully readable, and playback will use a fallback voice if available.`}
            </div>
          )}

          {/* Status Banner when Gemini is unavailable */}
          {aiStatusBanner && !aiStatusBanner.available && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]"
            >
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong className="text-[var(--text-primary)]">
                  {aiStatusBanner.label}:
                </strong>{" "}
                No fabricated AI response was generated. Use the Safe Havens
                directory or Emergency controls above anytime.
              </span>
            </div>
          )}

          {/* Suggested Prompts */}
          <div className="flex flex-wrap gap-2">
            {suggested.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void handleSend(q)}
                disabled={isLoading}
                className="min-h-11 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Conversation Card */}
          <div className="flex min-h-[340px] flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xs">
            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {messages.map((msg) => {
                const isSpeakingThis = speechOutput.speakingMsgId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                        msg.role === "user"
                          ? "bg-[var(--accent-primary)] text-white"
                          : msg.role === "system_error"
                            ? "border border-[var(--emergency-red)]/40 bg-[var(--emergency-soft)] text-[var(--emergency-red)]"
                            : "border border-[var(--border-hairline)] bg-[var(--bg-app)] text-[var(--text-primary)]"
                      }`}
                    >
                      {msg.role !== "user" && (
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-3 text-[11px] font-medium text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1.5">
                            {msg.role === "system_error" ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-[var(--emergency-red)]" />
                            ) : (
                              <Bot className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                            )}
                            <span>{msg.timestamp}</span>
                          </span>

                          {msg.role === "assistant" && (
                            <button
                              type="button"
                              onClick={() =>
                                isSpeakingThis
                                  ? speechOutput.stopSpeaking()
                                  : speechOutput.speak(
                                      msg.content,
                                      msg.id,
                                      msg.language
                                    )
                              }
                              aria-label={
                                isSpeakingThis
                                  ? "Stop playback"
                                  : "Read response aloud"
                              }
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-soft-purple)]"
                            >
                              {isSpeakingThis ? (
                                <>
                                  <Square className="h-3 w-3" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" />
                                  <span>Read aloud</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}

                      <p className="whitespace-pre-line [overflow-wrap:anywhere]">
                        {msg.content}
                      </p>

                      {msg.role === "assistant" && msg.sensitive && (
                        <p className="mt-2 border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--text-secondary)]">
                          Sensitive safety guidance — never auto-played without
                          your tap on Read aloud.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-primary)]" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Speech Input Status, Editable Transcript Preview & Input Dock */}
            <div className="space-y-3 border-t border-[var(--border-hairline)] p-3 sm:p-4">
              {/* Listening Indicator */}
              {speechInput.isListening && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--accent-soft-purple)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--emergency-red)]" />
                    <span className="font-semibold">
                      Listening ({SPEECH_LOCALE_MAP[language]})...
                    </span>
                    {speechInput.interimTranscript && (
                      <span className="italic text-[var(--text-secondary)]">
                        “{speechInput.interimTranscript}”
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={speechInput.stopListening}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <Square className="h-3 w-3 text-[var(--emergency-red)]" />
                    <span>Stop recording</span>
                  </button>
                </div>
              )}

              {/* Speech Input Error */}
              {speechInput.error && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
                >
                  <span>{speechInput.error.message}</span>
                  <button
                    type="button"
                    onClick={speechInput.clearTranscriptDraft}
                    aria-label="Dismiss speech error"
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Editable Transcript Preview & Confirmation Before Sending */}
              {speechInput.hasTranscriptDraft && (
                <div className="space-y-2.5 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-app)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="copilot-transcript-edit"
                      className="text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Transcript Preview ({SPEECH_LOCALE_MAP[language]}) — Edit
                      &amp; Confirm Before Sending
                    </label>
                    <button
                      type="button"
                      onClick={speechInput.clearTranscriptDraft}
                      aria-label="Discard transcript"
                      className="inline-flex min-h-8 items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Discard</span>
                    </button>
                  </div>

                  <textarea
                    id="copilot-transcript-edit"
                    rows={2}
                    value={speechInput.transcriptDraft}
                    onChange={(e) =>
                      speechInput.setTranscriptDraft(e.target.value)
                    }
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Browser speech recognition may use an online service. Raw
                      audio is not retained.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleMoveTranscriptToInput}
                        className="inline-flex min-h-10 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)]"
                      >
                        Move to Text Box
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmTranscriptSend}
                        disabled={
                          !speechInput.transcriptDraft.trim() || isLoading
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Confirm &amp; Send</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tap-to-Speak Microphone + Text Input Fallback */}
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    speechInput.isListening
                      ? speechInput.stopListening()
                      : speechInput.startListening()
                  }
                  aria-label={
                    speechInput.isListening
                      ? "Stop recording"
                      : `Tap to speak in ${SPEECH_LANGUAGE_NAMES[language]}`
                  }
                  aria-pressed={speechInput.isListening}
                  title={`Tap to speak (${SPEECH_LOCALE_MAP[language]})`}
                  className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    speechInput.isListening
                      ? "border-[var(--emergency-red)] bg-[var(--emergency-red)] text-white"
                      : "border-[var(--border-hairline)] bg-[var(--accent-soft-purple)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                  }`}
                >
                  {speechInput.isListening ? (
                    <Square className="h-5 w-5" />
                  ) : (
                    <Mic className="h-6 w-6" />
                  )}
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                  className="flex w-full items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={1000}
                    placeholder={`Type or tap mic (${SPEECH_LOCALE_MAP[language]})...`}
                    aria-label="Message Gemini Copilot"
                    className="h-12 min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-4 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    aria-label="Send message"
                    className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </div>

              <p className="text-[11px] text-[var(--text-secondary)]">
                Mic permission is requested only when you tap to speak. Browser
                speech recognition may require an online speech service; raw
                audio is never saved.
              </p>
            </div>
          </div>

          {/* Safe Haven Records Retrieved via Provider */}
          {referencedHavens.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldPlus className="h-4 w-4 text-[var(--accent-primary)]" />
                  <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                    Safe Haven Context Used (No live distance calculated)
                  </h2>
                </div>
                <Link
                  href="/safe-havens"
                  className="text-xs font-medium text-[var(--accent-primary)] underline"
                >
                  Open Directory
                </Link>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {referencedHavens.map((place) => (
                  <div
                    key={place.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 text-xs"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">
                      {place.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {place.address}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-[var(--accent-soft-purple)] px-2 py-0.5 font-medium text-[var(--accent-primary)]">
                        {
                          SAFE_HAVEN_VERIFICATION_LABELS[
                            place.verificationStatus
                          ]
                        }
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        Pads: {place.sanitaryPadAvailability}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
