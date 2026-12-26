/*
 * Where the homepage's window is on the desk (src/scripts/terminal/window.ts moves it). The slot is
 * its usual place. Boxes are in the coordinates of the viewport.
 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Place {
  /** How far the window has been dragged from its slot. */
  x: number;
  y: number;
  /** It fills the desk below the header. */
  zoomed: boolean;
  /** Only its title bar shows. */
  rolled: boolean;
}

/** px of desk left around a window that fills it. */
export const MARGIN = 12;
/** The least of the title bar that stays in view, in px, so that it can be dragged back. */
export const GRIP = 120;

export const HOME: Readonly<Place> = { x: 0, y: 0, zoomed: false, rolled: false };

/** The four sides of the window. `desk` is as wide as the viewport and as long as the page. */
export function boxOf(place: Place, slot: Box, desk: Box, bar: number): Box {
  const box = place.zoomed
    ? {
        left: desk.left + MARGIN,
        top: slot.top,
        right: desk.right - MARGIN,
        bottom: Math.max(slot.bottom, desk.bottom - MARGIN),
      }
    : {
        left: slot.left + place.x,
        top: slot.top + place.y,
        right: slot.right + place.x,
        bottom: slot.bottom + place.y,
      };
  return place.rolled ? { ...box, bottom: box.top + bar } : box;
}

/** The box as a CSS `inset` inside the slot. */
export const insetOf = (box: Box, slot: Box) =>
  [box.top - slot.top, slot.right - box.right, slot.bottom - box.bottom, box.left - slot.left]
    .map((side) => `${side}px`)
    .join(' ');

const clamp = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(most, value));

/** The nearest place to this one where the title bar can still be reached. */
export function within(place: Place, slot: Box, view: Box, bar: number): Place {
  const left = clamp(
    slot.left + place.x,
    view.left + GRIP - (slot.right - slot.left),
    view.right - GRIP,
  );
  const top = clamp(slot.top + place.y, view.top, view.bottom - bar);
  return { ...place, x: left - slot.left, y: top - slot.top };
}

/**
 * Where a drag starts from: what is on the screen, which can be halfway through a move. A window that
 * fills the desk goes back to its own size, with the pointer over the same part of its title bar.
 */
export function pickUp(place: Place, box: Box, slot: Box, pointerX: number): Place {
  const part = (pointerX - box.left) / (box.right - box.left);
  const left = place.zoomed ? pointerX - part * (slot.right - slot.left) : box.left;
  return { ...place, zoomed: false, x: left - slot.left, y: box.top - slot.top };
}
