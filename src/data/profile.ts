// Profile details that the terminal homepage and /profile show next to the content collections.
// Each fact lives here once, so both pages change together.

export const name = 'Benny Yen';
export const role = 'Software Engineer';
export const location = 'Taiwan';
export const timezone = 'UTC+8';
/** The language I write most now, shown as "Main" on /profile. */
export const mainLanguage = 'Go';
/** Languages I write, most familiar first. fetch draws them in this order, and /profile shows the
 * first as "Comfort pick". */
export const languages = ['TypeScript', 'Go', 'Rust', 'Python', 'Java'] as const;
/** Games, shown as off hours in fetch and /profile, and under Gaming. */
export const games = ['Overwatch', 'Apex Legends'];
export const email = 'hi@bennyyen.com';
export const github = 'https://github.com/benny123tw';
export const website = 'https://bennyyen.com';

/** The introduction. Where there is room for one line only, it stops at the colon. */
export const lede =
  'I build the AI tools and platform a whole company works on: the CLI that sets up coding agents, the SDKs for its sign-in, and the gateway every AI request goes through. I started in QA, and I still love the builds and releases that keep a project healthy.';
/** What I care about in my work, shown in Lore on /profile. */
export const approach =
  'I build tools that meet real needs, for me, my team, and the people around us. Most of all, I like owning the infrastructure a project stands on: the builds, releases, and workflows that keep it healthy as it grows.';

export interface Link {
  href: string;
  label: string;
}

/** A sentence or more, with links where the text needs them. */
export type Text = (string | Link)[];

/** My manager's talks about my team's work, newest first. */
export const talk = {
  before:
    'How my team runs AI across the company, from sign-in to the model gateway, is covered in my manager’s talks at ',
  links: [
    {
      label: 'WebConf Taiwan 2026',
      href: 'https://blog.wu-boy.com/2026/12/webconf-2026-ai-projects-identity-quality-security-zh-tw/',
    },
    {
      label: 'Hello World Dev Conference 2026',
      href: 'https://appleboy.github.io/slides/2026/1014-hwdc-talk/slides-zh.html',
    },
  ] satisfies Link[],
  after: ' (in Chinese).',
};

/** A short entry with a title, on /profile and in about.md. */
export interface Item {
  title: string;
  text: Text;
}

/** Talks I gave at work. The links open the public slides, which differ a little from the ones I used. */
export const ownTalks: { intro: string; items: Item[] } = {
  intro:
    'Talks I gave to my team and colleagues in 2025, with slides made in Slidev. The links open the public versions.',
  items: [
    {
      title: 'TDD',
      text: [
        {
          href: 'https://benny123tw.github.io/tdd-introduction/',
          label: 'From Gutter to Great: TDD in the Bowling Game Kata',
        },
        '.',
      ],
    },
    {
      title: 'Gitea Actions',
      text: [
        {
          href: 'https://benny123tw.github.io/gitea-action-introduction/',
          label: 'Write your first action',
        },
        ', and how Gitea Actions differs from GitHub Actions.',
      ],
    },
    {
      title: 'Teams alerts',
      text: ['How CI can post cards to Microsoft Teams through Power Automate.'],
    },
    {
      title: 'Security',
      text: [
        'What I learned from attending HITCON 2025, with a demo of an attack run by AI tools.',
      ],
    },
  ],
};

/** The outside-work items; `hasNotes` is whether /notes exists yet (src/lib/content.ts). */
export const outside = (hasNotes: boolean): Item[] => [
  {
    title: 'Gaming',
    text: [`FPS games, mostly ${games.join(' and ')}.`],
  },
  {
    title: 'Community',
    text: [
      'Volunteering at ',
      { href: 'https://v-conf.vue.tw/team', label: 'v-conf Taiwan 2026' },
      ', the Vue conference in Taiwan.',
    ],
  },
  {
    title: 'Writing',
    text: hasNotes
      ? ['I keep ', { href: '/notes', label: 'notes on life and tech' }, '.']
      : ['Notes on life and tech, starting here soon.'],
  },
];
