// Spell templates on a map: a circle (radius), a cone (length; as wide as it
// is long at its end, as in 5E), a line (length and width) and a square
// (side). Sizes are in squares (1 m each), positions in the map picture's
// pixels, like everything else on a map.

export type TemplateShape = "circle" | "cone" | "line" | "square";
export const TEMPLATE_SHAPES: TemplateShape[] = ["circle", "cone", "line", "square"];

export type Template = {
  shape: TemplateShape;
  x: number;
  y: number;
  /** Radians, for cones and lines */
  angle: number;
  size: number;
  /** A line's width */
  width: number;
};

/** Half a 5E cone's angle: its end is as wide as it is long */
export const CONE_HALF = Math.atan(0.5);

export const TEMPLATE_COLOURS = ["#f97316", "#ef4444", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#a855f7", "#ec4899", "#e4e4e7"];

/** The outline as an SVG path, in pixels; `g` is one square */
export const templatePath = (t: Template, g: number): string => {
  const L = t.size * g;
  const cos = Math.cos(t.angle);
  const sin = Math.sin(t.angle);
  // A point `a` along and `b` across the template's direction
  const at = (a: number, b: number) => `${t.x + a * cos - b * sin},${t.y + a * sin + b * cos}`;
  switch (t.shape) {
    case "circle":
      return `M${t.x - L},${t.y}a${L},${L} 0 1,0 ${2 * L},0a${L},${L} 0 1,0 ${-2 * L},0Z`;
    case "cone":
      return `M${at(0, 0)}L${at(L, L / 2)}L${at(L, -L / 2)}Z`;
    case "line": {
      const w = (t.width * g) / 2;
      return `M${at(0, -w)}L${at(L, -w)}L${at(L, w)}L${at(0, w)}Z`;
    }
    case "square": {
      const h = L / 2;
      return `M${at(-h, -h)}L${at(h, -h)}L${at(h, h)}L${at(-h, h)}Z`;
    }
  }
};

/** Whether a point (a token's centre) lies inside */
export const inTemplate = (t: Template, px: number, py: number, g: number): boolean => {
  const L = t.size * g;
  const dx = px - t.x;
  const dy = py - t.y;
  // Along and across the template's direction
  const a = dx * Math.cos(t.angle) + dy * Math.sin(t.angle);
  const b = -dx * Math.sin(t.angle) + dy * Math.cos(t.angle);
  const eps = 0.5;
  switch (t.shape) {
    case "circle":
      return Math.hypot(dx, dy) <= L + eps;
    case "cone":
      return a >= 0 && a <= L + eps && Math.abs(b) <= a / 2 + eps;
    case "line":
      return a >= 0 && a <= L + eps && Math.abs(b) <= (t.width * g) / 2 + eps;
    case "square":
      return Math.abs(a) <= L / 2 + eps && Math.abs(b) <= L / 2 + eps;
  }
};

/** Where a template's handle sits: the end it points to (a circle's edge, a square's corner) */
export const templateTip = (t: Template, g: number) => {
  const L = t.shape === "square" ? (t.size * g) / Math.SQRT2 : t.size * g;
  const angle = t.shape === "square" ? t.angle + Math.PI / 4 : t.angle;
  return { x: t.x + L * Math.cos(angle), y: t.y + L * Math.sin(angle) };
};

/**
 * A template from its origin and where the pointer is: the direction, and the
 * size in whole squares (a square's side counts from its middle)
 */
export const shapeFromDrag = (
  shape: TemplateShape,
  ox: number,
  oy: number,
  px: number,
  py: number,
  g: number,
): Pick<Template, "angle" | "size"> => {
  const dx = px - ox;
  const dy = py - oy;
  const dist = Math.hypot(dx, dy);
  if (shape === "square") {
    const half = Math.max(Math.abs(dx), Math.abs(dy));
    return { angle: 0, size: Math.max(1, Math.round((2 * half) / g)) };
  }
  // A circle's handle shows its radius; it doesn't turn
  return { angle: shape === "circle" ? 0 : Math.atan2(dy, dx), size: Math.max(1, Math.round(dist / g)) };
};

export const readShape = (v: string): TemplateShape => (TEMPLATE_SHAPES.includes(v as TemplateShape) ? (v as TemplateShape) : "circle");
