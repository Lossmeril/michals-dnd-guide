"use client";

// Dark or light, and the colour theme: switches at once, kept per device
// (lib/theme.ts). In the play view's options and on the profile page.

import { useSyncExternalStore } from "react";
import { FaCheck, FaMoon, FaSun } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import Segmented from "@/components/ui/segmented";
import { useDict } from "@/lib/i18n/client";
import { applyAppearance, readMode, readTheme, THEME_SWATCH, THEMES, type Mode, type Theme } from "@/lib/theme";

// Follows the attributes on <html>, wherever they're changed from
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode", "data-theme"] });
  return () => observer.disconnect();
};
const snapshot = () => `${document.documentElement.dataset.mode ?? ""}:${document.documentElement.dataset.theme ?? ""}`;

/** The mode and theme in effect; the server's first render assumes the defaults */
export const useAppearance = () => {
  const [m, th] = useSyncExternalStore(subscribe, snapshot, () => "dark:ember").split(":");
  return { mode: readMode(m), theme: readTheme(th) };
};

export const AppearancePicker: React.FC<{ className?: string }> = ({ className }) => {
  const t = useDict().site;
  const { mode, theme } = useAppearance();
  const change = (patch: { mode?: Mode; theme?: Theme }) => applyAppearance(patch);
  return (
    <div className={twMerge("flex flex-col gap-4 font-sans", className)}>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.mode}</span>
        <Segmented
          tone="dark"
          value={mode}
          onChange={(m) => change({ mode: m })}
          options={[
            { value: "dark", label: t.modes.dark },
            { value: "light", label: t.modes.light },
          ]}
          className="self-start"
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.theme}</span>
        <div className="flex flex-wrap gap-2">
          {THEMES.map((th) => (
            <button
              key={th}
              type="button"
              onClick={() => change({ theme: th })}
              aria-pressed={theme === th}
              className={twMerge(
                "h-9 gap-2 border bg-zinc-900 px-3 text-sm text-zinc-100 hover:bg-zinc-800",
                theme === th ? "border-zinc-300" : "border-line",
              )}
            >
              <span className="h-4 w-4 rounded-full" style={{ background: THEME_SWATCH[th] }} aria-hidden />
              {t.themes[th]}
              {theme === th && <FaCheck aria-hidden className="text-xs" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/** A sun or moon button that flips the mode, for the sidebar */
export const ModeToggle: React.FC<{ className?: string }> = ({ className }) => {
  const t = useDict().site;
  const { mode } = useAppearance();
  const next = mode === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      title={t.switchMode}
      aria-label={t.switchMode}
      onClick={() => applyAppearance({ mode: next })}
      className={twMerge("h-8 w-8 bg-transparent p-0 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100", className)}
    >
      {mode === "dark" ? <FaMoon aria-hidden /> : <FaSun aria-hidden />}
    </button>
  );
};
