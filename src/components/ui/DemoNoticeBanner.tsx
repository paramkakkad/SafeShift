"use client";

import { Info } from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { UI_COPY } from "@/lib/i18n";

export function DemoNoticeBanner({
  customMessage,
}: {
  customMessage?: string;
}) {
  const { language } = useAppState();
  const message = customMessage ?? UI_COPY[language].demoNotice;

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-secondary)]"
    >
      <Info
        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
        aria-hidden="true"
      />
      <span>{message}</span>
    </div>
  );
}
