"use client";

import { Home, Navigation, Sparkles, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { UiCopy } from "@/lib/i18n";

export interface NavItemConfig {
  id: keyof UiCopy["nav"];
  href: string;
  matchPrefixes: string[];
  icon: LucideIcon;
}

export const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  {
    id: "home",
    href: "/",
    matchPrefixes: ["/"],
    icon: Home,
  },
  {
    id: "journey",
    href: "/journey",
    matchPrefixes: ["/journey", "/plan-journey"],
    icon: Navigation,
  },
  {
    id: "copilot",
    href: "/copilot",
    matchPrefixes: ["/copilot", "/report-hazard"],
    icon: Sparkles,
  },
  {
    id: "profile",
    href: "/profile",
    matchPrefixes: ["/profile", "/settings"],
    icon: User,
  },
];
