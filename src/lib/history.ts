/** The lines typed before, for ↑ and ↓ in the shell and on vim's `:` line. */
export class History {
  lines: string[] = [];
  #at = 0;

  add(line: string) {
    this.lines.push(line);
    this.toEnd();
  }

  /** Starts again from the newest line. */
  toEnd() {
    this.#at = this.lines.length;
  }

  clear() {
    this.lines = [];
    this.#at = 0;
  }

  older(): string | undefined {
    this.#at = Math.max(0, this.#at - 1);
    return this.lines[this.#at];
  }

  /** Empty below the newest line, and undefined without any lines. */
  newer(): string | undefined {
    if (!this.lines.length) return undefined;
    this.#at = Math.min(this.lines.length, this.#at + 1);
    return this.lines[this.#at] ?? '';
  }
}
