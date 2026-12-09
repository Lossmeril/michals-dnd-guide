// One 3D dice world per page (Fantastic Dice: Babylon.js and Ammo physics in a
// web worker). It's loaded on the first roll, kept in a hidden holder, and its
// canvas moves into the tray while the tray is open, so opening the tray
// again doesn't build the world again.

import type DiceBox from "@3d-dice/dice-box";
import type { DiceBoxGroup } from "@3d-dice/dice-box";
import type { ThrownDie } from "@/lib/rules/dice";

const HOST_ID = "dice-box-host";
let loading: Promise<DiceBox | null> | null = null;

const host = () => {
  let el = document.getElementById(HOST_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = HOST_ID;
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;left:-10000px;top:0;width:900px;height:600px;pointer-events:none";
    document.body.appendChild(el);
  }
  return el;
};

/**
 * Pixel density the dice are drawn at: half again the screen's (supersampled,
 * so edges and the face numbers come out crisp), capped for speed
 */
const SUPERSAMPLE = 1.5;
const MAX_RATIO = 3;

/**
 * The library sizes its drawing buffer from the canvas's clientWidth and
 * clientHeight, which are CSS pixels, and its worker can't see the screen's
 * pixel density: on a high-density screen the dice come out blurry. Reporting
 * the size in device pixels draws them sharp; the CSS size stays as it is.
 */
const sharpen = (canvas: HTMLCanvasElement) => {
  const ratio = () => Math.min((window.devicePixelRatio || 1) * SUPERSAMPLE, MAX_RATIO);
  for (const prop of ["clientWidth", "clientHeight"] as const) {
    const css = Object.getOwnPropertyDescriptor(Element.prototype, prop)?.get;
    if (!css) continue;
    Object.defineProperty(canvas, prop, {
      configurable: true,
      get() {
        return Math.round((css.call(this) as number) * ratio());
      },
    });
  }
};

/** The dice world, or null where it can't run (no WebGL, a failed load) */
export const loadDiceBox = () =>
  (loading ??= (async () => {
    host();
    const { default: Box } = await import("@3d-dice/dice-box");
    const box = new Box({
      container: `#${HOST_ID}`,
      assetPath: "/dice-box/",
      theme: "default",
      scale: 5.5,
      gravity: 2,
      throwForce: 6,
      spinForce: 5,
      lightIntensity: 1.1,
      enableShadows: true,
      shadowTransparency: 0.7,
    });
    sharpen(box.canvas);
    await box.init();
    box.canvas.style.cssText = "display:block;width:100%;height:100%";
    return box;
  })().catch((e) => {
    console.error("Dice tray: 3D dice unavailable", e);
    return null;
  }));

/** Shows the world in the tray: moves its canvas into the element */
export const mountDiceBox = (box: DiceBox, into: HTMLElement) => {
  into.appendChild(box.canvas);
  // Twice: once now, and once the tray has its final size (the walls follow the canvas)
  box.resizeWorld();
  requestAnimationFrame(() => requestAnimationFrame(() => box.resizeWorld()));
};

/** Puts the canvas back in the hidden holder and clears the dice */
export const unmountDiceBox = (box: DiceBox) => {
  box.clear();
  host().appendChild(box.canvas);
};

/** Throws the groups; resolves with every die in the order of the groups */
export const throwDice = async (
  box: DiceBox,
  groups: (DiceBoxGroup & { base: boolean })[],
): Promise<ThrownDie[]> => {
  const rolls = await box.roll(groups.map(({ qty, sides, themeColor }) => ({ qty, sides, themeColor })));
  // Group ids come from a counter: count from the roll's first group
  const first = Math.min(...rolls.map((r) => r.groupId));
  const thrown = [...rolls]
    .sort((a, b) => a.groupId - b.groupId || a.rollId - b.rollId)
    .map((r) => ({ sides: r.sides, value: r.value, base: groups[r.groupId - first]?.base ?? false }));
  // A die without a value means the throw was cut short (cleared mid-roll)
  if (thrown.some((d) => !Number.isInteger(d.value))) throw new Error("The dice were cleared mid-roll");
  return thrown;
};
