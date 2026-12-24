// The "Open world" section of /profile and open-source.md in the terminal: what I changed in other
// people's projects, and what I built myself. Only public work goes here.
import { github, type Link, type Text } from './profile';

export interface Story {
  /** Each one needs a preview in src/components/WorldPreview.astro. */
  id: 'cline' | 'codex' | 'javite' | 'kanban' | 'bumpkin';
  name: string;
  /** The line under the name. */
  kind: string;
  /** Always visible; on a phone it has to make sense without the rest. */
  lead: string;
  /** What "Read the story" opens on a phone; wider screens show it straight away. */
  rest: Text[];
  quote?: { text: string; by: string };
  lesson?: Text;
  tools?: string[];
  install?: string;
  /** The first one is the main button. */
  links: Link[];
}

export interface Fix {
  name: string;
  text: string;
  /** The same in a few words, for a phone. */
  short: string;
  when: string;
  href: string;
}

const gh = (path: string) => `https://github.com/${path}`;

export const intro = 'Open source: things I fixed or added in tools I use, and tools I built.';

/** The two contributions with a story, newest last. */
export const assists: Story[] = [
  {
    id: 'cline',
    name: 'Cline',
    kind: 'Buttons in the pop-out view, Mar 2025',
    lead: 'I added the menu buttons its pop-out view was missing. Roo Code, a fork of Cline, then brought them over and thanked me.',
    rest: [['They open a new task, MCP servers, history and more.']],
    quote: {
      text: 'thank you @benny123tw for figuring this out!',
      by: 'mrubens, in the Roo Code pull request',
    },
    links: [
      { label: 'Cline change', href: gh('cline/cline/pull/2511') },
      { label: 'Roo Code change', href: gh('RooCodeInc/Roo-Code/pull/2281') },
    ],
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    kind: 'Update notice, Apr 2025',
    lead: 'The first Codex CLI, written in TypeScript, couldn’t tell you a new version was out, so I added a daily check.',
    rest: [['Then I made it show the right command for npm, pnpm or Bun.']],
    lesson: [
      'I got the error handling wrong, so with the network blocked the check could crash Codex. Another contributor ',
      { label: 'fixed it', href: gh('openai/codex/pull/597') },
      ' days later.',
    ],
    links: [
      { label: 'First change', href: gh('openai/codex/pull/333') },
      { label: 'Follow-up', href: gh('openai/codex/pull/446') },
    ],
  },
];

export const fixes: Fix[] = [
  {
    name: 'Ink',
    text: 'Every Enter was reported as Shift + Enter. I ran into it while using Codex, which was built on Ink.',
    short: 'Enter was reported as Shift + Enter.',
    when: 'Apr 2025',
    href: gh('vadimdemedes/ink/pull/712'),
  },
  {
    name: 'bumpp',
    text: 'Running it with no file names ignored the files in your config. I hit it in daily use and sent the fix.',
    short: 'It could ignore the files in your config.',
    when: 'May 2026',
    href: gh('made-in-common/bumpp/pull/120'),
  },
  {
    name: 'gitea-secret-sync',
    text: 'Secret names over 30 characters were rejected. I hit it myself, reported it and sent the fix.',
    short: 'Long secret names were rejected.',
    when: 'Sep 2026',
    href: gh('appleboy/gitea-secret-sync/pull/19'),
  },
  {
    name: 'And more',
    text: 'Smaller fixes, docs and cleanups in other people’s projects.',
    short: 'Smaller fixes, docs and cleanups.',
    when: 'Since 2022',
    // My merged pull requests, without my own projects. GitHub shows this search signed out too.
    href: gh(
      'search?q=author:benny123tw+is:pr+is:merged+-user:benny123tw+-org:javite-projects&type=pullrequests',
    ),
  },
];

export const builds: Story[] = [
  {
    id: 'javite',
    name: 'JaVite',
    kind: 'Java library and Vite plugin, 2024',
    lead: 'I had to learn Java for a new job, so I built a way for old JSP pages to use Vite.',
    rest: [
      [
        'Front-end changes show up right away, without a reload. I started from a ',
        { label: 'Java library template', href: gh('thriving-dev/java-library-template/pull/38') },
        ' and read how Laravel wrote its Vite plugin.',
      ],
      [
        'In 2025, someone using the plugin asked for an option I had removed, and I ',
        { label: 'brought it back', href: gh('javite-projects/vite-plugin-java/issues/2') },
        ' within days. A developer in Italy wrote to ask about it too.',
      ],
    ],
    tools: ['Java', 'TypeScript', 'Written by hand'],
    links: [
      { label: 'JaVite', href: gh('javite-projects/javite') },
      { label: 'Vite plugin', href: gh('javite-projects/vite-plugin-java') },
    ],
  },
  {
    id: 'kanban',
    name: 'Kanban',
    kind: 'macOS app and command-line tool',
    lead: 'I run four or five coding agents at once, and I kept losing track of what I was doing.',
    rest: [
      [
        'On this board, every task remembers its agent sessions, so I can find my way back. I use it every day.',
      ],
      [
        'I built it for myself, to fit the way I work. Agents write the code, and I focus on how it looks and feels. The app is Swift to feel native on a Mac, with Rust at its core.',
      ],
    ],
    tools: ['Rust', 'Swift', 'Written with agents'],
    install: 'brew install --cask benny123tw/tap/kanban',
    links: [{ label: 'View on GitHub', href: `${github}/kanban` }],
  },
];

/** One row that opens to its preview. */
export const bumpkin: Story = {
  id: 'bumpkin',
  name: 'Bumpkin',
  kind: 'Go, written with agents',
  lead: 'Picks and tags the next version of a project.',
  rest: [
    [
      'bumpp is made for JavaScript, so I built one for my Go tools, and I use it every day. Pick the version yourself, or let it decide from your commit messages.',
    ],
    ['On one project, every new tag runs a hook that has an agent update the wiki.'],
  ],
  tools: ['Go', 'Bubble Tea'],
  install: 'go install github.com/benny123tw/bumpkin/cmd/bumpkin@latest',
  links: [{ label: 'View on GitHub', href: `${github}/bumpkin` }],
};
