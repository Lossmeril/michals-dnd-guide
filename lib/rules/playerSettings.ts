// A player's options in one campaign (campaign_players.settings): things that
// would only clutter the book. More come later: the book's leather, its leaf
// and cover text.

export type PlayerSettings = {
  /** Count money in round silvers (10 sp) as well */
  roundSilver: boolean;
  /** Throw 3D dice in the dice tray; off shows plain numbers (for slow devices) */
  diceAnimation: boolean;
};

export const DEFAULT_SETTINGS: PlayerSettings = { roundSilver: false, diceAnimation: true };

/** Whatever is stored, read safely; unknown keys are kept for later */
export const readSettings = (json: unknown): PlayerSettings => {
  const s = json && typeof json === "object" && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  return { roundSilver: s.roundSilver === true, diceAnimation: s.diceAnimation !== false };
};
