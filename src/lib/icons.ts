// Small inline icons. The ↗ character falls back to the colour emoji on iOS, so links to other
// sites draw their arrow as SVG instead; it takes the text colour and scales with the font.
// Each stylesheet spaces .ext from its text.

export const external =
  '<svg class="ext" viewBox="0 0 10 10" width="0.7em" height="0.7em" aria-hidden="true"><path d="M2 8 8 2M3 2h5v5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

/** The prompt's ❯, drawn because the site's fonts do not have the character. */
export const chevron =
  '<svg viewBox="0 0 9 16" width="9" height="16" aria-hidden="true"><path d="m1.8 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg>';
