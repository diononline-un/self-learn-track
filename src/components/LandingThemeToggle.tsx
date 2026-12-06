"use client";

import { useEffect, useState } from "react";
import type { ThemeMode } from "@/lib/types";

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "paper", label: "Paper" },
  { id: "mono", label: "Mono" },
];

export function LandingThemeToggle() {
  const [theme, setTheme] = useState<ThemeMode>("dark");

  useEffect(() => {
    const cur = document.documentElement.getAttribute("data-theme") as ThemeMode | null;
    if (cur) setTheme(cur);
  }, []);

  const select = (next: ThemeMode) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  return (
    <select
      aria-label="Color theme"
      value={theme}
      onChange={(e) => select(e.target.value as ThemeMode)}
      className="min-h-8 rounded-md border bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--fg)] transition-colors hover:bg-[var(--bg-muted)]"
    >
      {THEMES.map((t) => (
        <option key={t.id} value={t.id}>
          {t.label}
        </option>
      ))}
    </select>
  );
}
