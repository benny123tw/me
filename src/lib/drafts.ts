/**
 * Whether to show drafts: in `pnpm dev` and in pull request previews (DRAFTS, set in ci.yml), not
 * on the live site.
 */
export const showDrafts = import.meta.env.DEV || process.env.DRAFTS === 'true';
