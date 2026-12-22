// Profile details that the terminal homepage and /profile show next to the content collections.
// Each fact lives here once, so both pages change together.

export const name = 'Benny Yen';
export const role = 'Software Engineer';
export const location = 'Taiwan';
export const timezone = 'UTC+8';
/** The language shown as "Main" on /profile. */
export const mainLanguage = 'Go';
/** Games, shown as off hours in fetch and /profile, and under Gaming. */
export const games = ['Overwatch', 'Apex Legends'];
export const email = 'benny123tw@gmail.com';
export const github = 'https://github.com/benny123tw';
export const website = 'https://bennyyen.com';

export const lede =
  'I build tools that meet real needs, for me, my team, and the people around us. Most of all, I like owning the infrastructure a project stands on: the builds, releases, and workflows that keep it healthy as it grows.';

export interface Link {
  href: string;
  label: string;
}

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

/** Talks I gave inside the company, so there is nothing public to link to. */
export const ownTalks = {
  intro: 'Talks I gave at work, with slides made in Slidev.',
  items: [
    { title: 'TDD', text: 'An introduction to test-driven development.' },
    { title: 'Gitea Actions', text: 'An introduction to Gitea’s built-in CI.' },
    { title: 'HITCON 2025', text: 'What I saw and heard at the security conference.' },
  ],
};

export interface OutsideItem {
  title: string;
  /** Plain text, with an optional link in the middle. */
  text: [string, Link?, string?];
}

/** The outside-work items; `hasNotes` is whether /notes exists yet (src/lib/notes.ts). */
export const outside = (hasNotes: boolean): OutsideItem[] => [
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
