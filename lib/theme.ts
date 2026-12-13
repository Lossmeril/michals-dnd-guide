// How the app looks: a mode (dark or light) and a colour theme. Kept in
// cookies per device, like the language, so the server draws the page right
// from the start; the attributes on <html> switch the CSS (globals.scss).

export const MODES = ["dark", "light"] as const;
export type Mode = (typeof MODES)[number];

/** Each theme sets the accent ("you can act") and the backdrop's tint */
export const THEMES = ["ember", "arcane", "verdant", "gilded", "dusk"] as const;
export type Theme = (typeof THEMES)[number];

export const MODE_COOKIE = "mode";
export const THEME_COOKIE = "theme";

/** The accent in dark mode, for the picker's swatches */
export const THEME_SWATCH: Record<Theme, string> = {
  ember: "#dc2626",
  arcane: "#6366f1",
  verdant: "#059669",
  gilded: "#d97706",
  dusk: "#9333ea",
};

export const readMode = (v: string | undefined): Mode => (v === "light" ? "light" : "dark");
export const readTheme = (v: string | undefined): Theme =>
  (THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : "ember";

/** In the browser: switch at once and remember it */
export const applyAppearance = (patch: { mode?: Mode; theme?: Theme }) => {
  const root = document.documentElement;
  const year = "path=/; max-age=31536000; samesite=lax";
  if (patch.mode) {
    root.dataset.mode = patch.mode;
    document.cookie = `${MODE_COOKIE}=${patch.mode}; ${year}`;
  }
  if (patch.theme) {
    root.dataset.theme = patch.theme;
    document.cookie = `${THEME_COOKIE}=${patch.theme}; ${year}`;
  }
};
