"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { detectImmediateDanger } from "@/lib/services/copilot/danger";
import type { AppLanguage } from "@/types";

export const SPEECH_LOCALE_MAP: Record<AppLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

export const SPEECH_LANGUAGE_NAMES: Record<AppLanguage, string> = {
  en: "English (en-IN)",
  hi: "Hindi (hi-IN)",
  mr: "Marathi (mr-IN)",
};

export type SpeechInputErrorCode =
  | "unsupported"
  | "permission_denied"
  | "no_speech"
  | "network"
  | "aborted"
  | "unknown";

export interface SpeechInputError {
  code: SpeechInputErrorCode;
  message: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as Record<string, unknown>;
  const ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  return typeof ctor === "function"
    ? (ctor as SpeechRecognitionConstructor)
    : null;
}

function mapRecognitionError(errorCode: string): SpeechInputError {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        code: "permission_denied",
        message:
          "Microphone permission was denied. Allow mic access in your browser settings or type your message below.",
      };
    case "no-speech":
      return {
        code: "no_speech",
        message:
          "No speech was detected. Try speaking closer to the microphone or use text input below.",
      };
    case "network":
      return {
        code: "network",
        message:
          "Speech recognition network error. Browser speech recognition may require an active online speech service; text input remains available.",
      };
    case "audio-capture":
      return {
        code: "permission_denied",
        message:
          "No microphone was found on this device. Please use text input below.",
      };
    case "aborted":
      return {
        code: "aborted",
        message: "Voice recording stopped.",
      };
    default:
      return {
        code: "unknown",
        message:
          "Unable to transcribe speech right now. Please type your message below.",
      };
  }
}

export function useSpeechInput(language: AppLanguage) {
  const [isListening, setIsListening] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [hasTranscriptDraft, setHasTranscriptDraft] = useState(false);
  const [error, setError] = useState<SpeechInputError | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopListening = useCallback(() => {
    const instance = recognitionRef.current;
    if (instance) {
      try {
        instance.stop();
      } catch {
        // Ignore stop errors when already inactive
      }
    }
    setIsListening(false);
  }, []);

  const clearTranscriptDraft = useCallback(() => {
    setTranscriptDraft("");
    setInterimTranscript("");
    setHasTranscriptDraft(false);
    setError(null);
  }, []);

  // Stop active recognition cleanly if component unmounts or language changes
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const startListening = useCallback(() => {
    setError(null);

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError({
        code: "unsupported",
        message:
          "Browser speech recognition is not supported on this device (works best in Chrome or Edge). Text input remains available below.",
      });
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new Ctor();
      recognition.lang = SPEECH_LOCALE_MAP[language];
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognitionRef.current = recognition;

      let receivedResult = false;

      recognition.onstart = () => {
        setIsListening(true);
        setInterimTranscript("");
      };

      recognition.onresult = (event) => {
        receivedResult = true;
        let finalChunk = "";
        let interimChunk = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? "";
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }

        if (finalChunk.trim()) {
          setTranscriptDraft((prev) =>
            prev.trim()
              ? `${prev.trim()} ${finalChunk.trim()}`
              : finalChunk.trim()
          );
          setHasTranscriptDraft(true);
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setInterimTranscript("");
        setError(mapRecognitionError(event.error));
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript("");
        if (!receivedResult) {
          setError((prev) =>
            prev
              ? prev
              : {
                  code: "no_speech",
                  message:
                    "No speech was captured. Tap the mic to try again or type your message below.",
                }
          );
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
      setError({
        code: "unknown",
        message:
          "Unable to start browser speech recognition. Text input remains available below.",
      });
    }
  }, [language]);

  return {
    isListening,
    transcriptDraft,
    setTranscriptDraft,
    interimTranscript,
    hasTranscriptDraft,
    setHasTranscriptDraft,
    error,
    startListening,
    stopListening,
    clearTranscriptDraft,
  };
}

/**
 * Determines whether an assistant response contains sensitive safety,
 * harassment, stalking, or emergency content that should NOT auto-play aloud
 * without explicit user consent.
 */
export function isSensitiveSafetyResponse(
  text: string,
  immediateDanger = false
): boolean {
  if (immediateDanger || detectImmediateDanger(text)) {
    return true;
  }
  return /\b(harass|harassment|stalking|stalker|assault|threat|danger|112|1091|police|unsafe|emergency)\b|उत्पीड़न|पीछा|खतरा|पुलिस|112|पाठलाग|धोका|पोलीस|छळ/i.test(
    text
  );
}

export function selectVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  language: AppLanguage
): { voice: SpeechSynthesisVoice | null; exactOrFamilyMatch: boolean } {
  if (voices.length === 0) {
    return { voice: null, exactOrFamilyMatch: false };
  }
  const targetLocale = SPEECH_LOCALE_MAP[language].toLowerCase();
  const langPrefix = language.toLowerCase();

  const exact = voices.find((v) => v.lang.toLowerCase() === targetLocale);
  if (exact) return { voice: exact, exactOrFamilyMatch: true };

  const family = voices.find((v) =>
    v.lang.toLowerCase().startsWith(`${langPrefix}-`) ||
    v.lang.toLowerCase() === langPrefix
  );
  if (family) return { voice: family, exactOrFamilyMatch: true };

  return { voice: null, exactOrFamilyMatch: false };
}

export function useSpeechOutput(language: AppLanguage) {
  const [autoSpeakEnabled, setAutoSpeakEnabled] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [outputNotice, setOutputNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      setVoices(synth.getVoices());
    };
    syncVoices();
    synth.addEventListener?.("voiceschanged", syncVoices);

    return () => {
      synth.removeEventListener?.("voiceschanged", syncVoices);
      synth.cancel();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
      }
      return next;
    });
  }, []);

  const voiceMatch = selectVoiceForLanguage(voices, language);
  const missingLanguageVoice =
    voices.length > 0 && !voiceMatch.exactOrFamilyMatch;

  const speak = useCallback(
    (text: string, msgId: string, msgLang?: AppLanguage) => {
      setOutputNotice(null);

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setOutputNotice(
          "Voice output (Speech Synthesis) is unsupported in this browser."
        );
        return;
      }

      if (isMuted) {
        setOutputNotice("Audio output is muted. Unmute to listen.");
        return;
      }

      const synth = window.speechSynthesis;
      if (speakingMsgId === msgId) {
        synth.cancel();
        setSpeakingMsgId(null);
        return;
      }

      try {
        synth.cancel();
        const activeLang = msgLang ?? language;
        const availableVoices = synth.getVoices();
        const match = selectVoiceForLanguage(availableVoices, activeLang);

        if (availableVoices.length > 0 && !match.exactOrFamilyMatch) {
          setOutputNotice(
            `No dedicated ${SPEECH_LANGUAGE_NAMES[activeLang]} voice is installed on this device; using fallback speech playback where available.`
          );
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = SPEECH_LOCALE_MAP[activeLang];
        if (match.voice) {
          utterance.voice = match.voice;
        }
        utterance.onend = () => setSpeakingMsgId(null);
        utterance.onerror = () => {
          setSpeakingMsgId(null);
          setOutputNotice(
            `Unable to play ${SPEECH_LANGUAGE_NAMES[activeLang]} voice output on this device.`
          );
        };

        setSpeakingMsgId(msgId);
        synth.speak(utterance);
      } catch {
        setSpeakingMsgId(null);
        setOutputNotice("Voice playback failed on this device.");
      }
    },
    [isMuted, language, speakingMsgId]
  );

  return {
    autoSpeakEnabled,
    setAutoSpeakEnabled,
    isMuted,
    toggleMute,
    speakingMsgId,
    missingLanguageVoice,
    outputNotice,
    setOutputNotice,
    speak,
    stopSpeaking,
  };
}
