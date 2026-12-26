// Media queries that a script and a stylesheet both use. breakpoints.test.ts keeps them in step.

/** vim shows one window at a time (src/styles/terminal.css). */
export const ONE_WINDOW = '(max-width: 899px)';
/** The homepage's window can be moved and resized (src/styles/terminal.css). */
export const LOOSE_WINDOW = '(min-width: 701px) and (pointer: fine)';
/** The open-source stories on /profile fold away (src/styles/open-world.css). */
export const FOLDED_STORIES = '(max-width: 760px)';
