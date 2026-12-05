"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { LANGUAGE_OPTIONS } from "@/lib/i18n";

interface LanguageSelectProps {
  showFullLabel?: boolean;
  align?: "left" | "right";
}

export function LanguageSelect({
  showFullLabel = false,
  align = "right",
}: LanguageSelectProps) {
  const { language, setLanguage } = useAppState();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ??
    LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select display language"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] sm:text-sm"
      >
        <Globe
          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
        <span>
          {showFullLabel
            ? `${current.label} (${current.nativeLabel})`
            : current.nativeLabel}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Language options"
          className={`absolute z-50 mt-1.5 w-48 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1 shadow-lg ${
            align === "left" ? "left-0 sm:left-auto sm:right-0" : "right-0"
          }`}
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const selected = opt.code === language;
            return (
              <li key={opt.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between px-3.5 py-2 text-left text-xs transition-colors ${
                    selected
                      ? "bg-[var(--accent-soft-purple)] font-semibold text-[var(--accent-primary)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span>
                    {opt.nativeLabel}{" "}
                    <span className="text-[var(--text-secondary)]">
                      ({opt.label})
                    </span>
                  </span>
                  {selected && (
                    <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
