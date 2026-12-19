// Shared by the terminal homepage (/) and the regular page (/about).

export const name = 'Benny Yen';
export const role = 'Software Engineer';
export const location = 'Taiwan';
export const email = 'benny123tw@gmail.com';
export const github = 'https://github.com/benny123tw';

export const lede =
  'I build tools that meet real needs, for me, my team, and the people around us. Most of all, I like owning the infrastructure a project stands on: the builds, releases, and workflows that keep it healthy as it grows.';

export const talk = {
  before:
    'How my team runs AI across the company, from sign-in to the model gateway, is covered in my manager’s ',
  label: 'talk at Hello World Dev Conference 2026',
  href: 'https://appleboy.github.io/slides/2026/1014-hwdc-talk/slides-zh.html',
  after: ' (in Chinese).',
};

export interface Link {
  href: string;
  label: string;
}

export interface OutsideItem {
  icon: string;
  title: string;
  /** Plain text, with an optional link in the middle. */
  text: [string, Link?, string?];
}

export const outside: OutsideItem[] = [
  {
    icon: 'lucide:gamepad-2',
    title: 'Gaming',
    text: ['FPS games, mostly Overwatch and Apex Legends.'],
  },
  {
    icon: 'lucide:users',
    title: 'Community',
    text: [
      'Volunteering at ',
      { href: 'https://v-conf.vue.tw/team', label: 'v-conf Taiwan 2026' },
      ', the Vue conference in Taiwan.',
    ],
  },
  {
    icon: 'lucide:pen-line',
    title: 'Writing',
    text: ['Notes on life and tech, starting here soon.'],
  },
];
