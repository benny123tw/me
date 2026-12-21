const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;

/** Minutes to read a Markdown body: 220 words or 400 Chinese characters a minute, at least 1. */
export function readingMinutes(body: string): number {
  const characters = body.match(CJK)?.length ?? 0;
  const words = body.replace(CJK, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}’'_-]*/gu)?.length ?? 0;
  return Math.max(1, Math.round(words / 220 + characters / 400));
}
