// The commands on vim's `:` line, in one table. Like the shell's (src/lib/commands.ts), they need
// no page, so unit tests can import them. The ones that change the page come from
// src/scripts/terminal/vim/commands.ts.

import { mailView } from './commands';
import { base } from './shell';
import type { TerminalData } from './terminal';

/** What a command shows: a split window, or a message on the last line. */
export type Reply = { split: string; html: string } | { echo: string; kind?: 'ok' | 'err' };

/** Keys or a command, and what they do. */
export type HelpRow = [keys: string, what: string];

/** Returns nothing when the command shows its result itself. */
type Run = (arg: string) => Reply | void;

export interface VimCommand {
  names: string[];
  /** Help and Tab leave out a command without this. */
  help?: HelpRow;
  /** Tab offers file names after the command. */
  files?: boolean;
  run: Run;
}

export type VimPageCommands = Record<
  'edit' | 'find' | 'tree' | 'only' | 'copy' | 'marks' | 'quit' | 'quitAll',
  Run
>;

const error = (echo: string): Reply => ({ echo, kind: 'err' });

/** `keyHelp` is what `:help` says about keys. */
export function vimCommands(
  site: TerminalData,
  keyHelp: HelpRow[],
  page: VimPageCommands,
): VimCommand[] {
  const { views } = site;
  const commands: VimCommand[] = [
    {
      names: ['whoami'],
      help: ['whoami', 'Who is this?'],
      run: () => ({ echo: views.who, kind: 'ok' }),
    },
    {
      names: ['fetch'],
      help: ['fetch', 'Everything at a glance'],
      run: () => ({ split: 'fetch', html: views.fetch }),
    },
    { names: ['neofetch'], run: () => ({ split: 'neofetch', html: views.neofetch }) },
    {
      names: ['e', 'edit', 'open'],
      help: ['e', 'Edit a file, e.g. :e about.md'],
      files: true,
      run: page.edit,
    },
    {
      names: ['Ex', 'Explore', 'NvimTreeToggle'],
      help: ['Ex', 'Toggle the file tree'],
      run: page.tree,
    },
    {
      names: ['log'],
      help: ['log', 'Career, as a git log'],
      run: () => ({ split: 'git log', html: views.log }),
    },
    {
      names: ['man'],
      help: ['man benny', 'The manual'],
      run: () => ({ split: 'man benny(1)', html: views.man }),
    },
    {
      names: ['mail', 'contact'],
      help: ['mail', 'Contact'],
      run: () => ({ split: 'mail', html: mailView(site) }),
    },
    {
      names: ['cp', 'yank'],
      help: ['cp email', 'Copy the email address'],
      run: page.copy,
    },
    {
      names: ['find', 'Telescope', 'Files', 'FZF'],
      help: ['find', 'Fuzzy-find files and headings (Space Space)'],
      run: page.find,
    },
    {
      names: ['RenderMarkdown'],
      help: ['RenderMarkdown toggle', 'Show or hide the marks around bold, code and links'],
      run: page.marks,
    },
    {
      names: ['help', 'h'],
      help: ['help', 'Keys and commands'],
      run: () => ({
        split: 'help',
        html: `<h2>help</h2><h3>normal mode</h3>${helpList(keyHelp)}<h3>commands</h3>${helpList(
          commands.flatMap(({ help }) => (help ? [[`:${help[0]}`, help[1]]] : [])),
        )}`,
      }),
    },
    {
      names: ['q', 'quit', 'close'],
      help: ['q', 'Close split, or back to the shell'],
      run: page.quit,
    },
    { names: ['q!', 'qa', 'qa!'], run: page.quitAll },
    { names: ['only'], run: page.only },
    {
      names: ['w', 'write'],
      run: () => error("E45: 'readonly' option is set. Only Benny can write here."),
    },
    {
      names: ['wq', 'x'],
      run: () => error("Can't write, won't quit. Let's talk instead → :mail"),
    },
    {
      names: ['sudo'],
      run: (arg) =>
        arg === 'hire benny'
          ? {
              split: 'mail',
              html: mailView(site, '[sudo] password for recruiter: not needed ✓'),
            }
          : error('benny is not in the sudoers file.'),
    },
  ];
  return commands;
}

const helpList = (rows: HelpRow[]) =>
  `<dl class="kt">${rows.map(([key, what]) => `<dt>${key}</dt><dd>${what}</dd>`).join('')}</dl>`;

export const findVimCommand = (commands: readonly VimCommand[], line: string) => {
  const [name] = line.trim().split(/\s+/);
  return commands.find(({ names }) => names.includes(name));
};

/** Runs the command on the line. */
export function runVimCommand(commands: readonly VimCommand[], line: string): Reply | void {
  const [name, ...args] = line.trim().split(/\s+/);
  const command = findVimCommand(commands, line);
  if (!command) return error(`E492: Not an editor command: ${[name, ...args].join(' ')}`);
  return command.run(args.join(' '));
}

/** What Tab offers on the `:` line: files after `:e` and its aliases, else commands. */
export function completeVim(
  line: string,
  commands: readonly VimCommand[],
  files: readonly string[],
): string[] {
  const [, name, path] = /^(\S+) (.*)$/.exec(line) ?? [];
  if (commands.some((c) => c.files && c.names.includes(name)))
    return files
      .filter((f) => f.startsWith(path) || base(f).startsWith(path))
      .map((f) => `${name} ${f}`);
  return commands.flatMap(({ help }) => (help?.[0].startsWith(line) ? [help[0]] : []));
}
