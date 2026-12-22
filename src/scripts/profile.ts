// /profile: turns the stacked work entries into a loadout of tabs with keys, and adds the
// achievements, the copy button and the T spray. Without this script every entry stays visible.

const STORE = 'benny-achievements';
const ACHIEVEMENTS = [
  { id: 'startx', t: 'Graphical session', d: 'Arrived through startx' },
  { id: 'first', t: 'First pick', d: 'Selected your first ability' },
  { id: 'all', t: 'Completionist', d: 'Checked every ability' },
  { id: 'lore', t: 'Lore master', d: 'Read the season path' },
  { id: 'party', t: 'Party up', d: 'Copied the invite address' },
  { id: 'spray', t: 'Tagger', d: 'Left a spray with T' },
];

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function storage(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function startProfile() {
  const root = document.documentElement;
  root.classList.add('live');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* achievements */
  const got = storage();
  const achb = byId<HTMLButtonElement>('achb');
  const panel = byId('panel');
  const toast = byId('toast');
  const queue: (typeof ACHIEVEMENTS)[number][] = [];
  let showing = false;
  achb.hidden = false;

  function renderAchievements() {
    byId('achc').textContent = `${got.size}/${ACHIEVEMENTS.length}`;
    byId('alist').innerHTML = ACHIEVEMENTS.map((a) =>
      got.has(a.id)
        ? `<li class="got"><i aria-hidden="true">✓</i><span><b>${a.t}</b>${a.d}</span></li>`
        : '<li><i aria-hidden="true">?</i><span><b>Locked</b>Keep exploring</span></li>',
    ).join('');
  }
  function showNext() {
    const a = showing ? undefined : queue.shift();
    if (!a) return;
    showing = true;
    byId('tt').textContent = a.t;
    byId('td').textContent = a.d;
    toast.classList.add('on');
    achb.classList.remove('bump');
    void achb.getBoundingClientRect(); // reflow, so the bump restarts
    achb.classList.add('bump');
    setTimeout(() => {
      toast.classList.remove('on');
      setTimeout(() => {
        showing = false;
        showNext();
      }, 500);
    }, 2800);
  }
  function unlock(id: string) {
    if (got.has(id)) return;
    got.add(id);
    try {
      localStorage.setItem(STORE, JSON.stringify([...got]));
    } catch {
      // Private mode or storage turned off: the achievement still shows for this visit.
    }
    renderAchievements();
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a) queue.push(a);
    showNext();
  }
  renderAchievements();

  function closePanel() {
    panel.hidden = true;
    achb.setAttribute('aria-expanded', 'false');
  }
  achb.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
    achb.setAttribute('aria-expanded', String(!panel.hidden));
  });
  addEventListener('click', (e) => {
    if (!panel.hidden && !(e.target as Element).closest('#panel')) closePanel();
  });

  // The terminal's startx sets this flag right before it navigates here.
  try {
    if (sessionStorage.getItem('startx')) {
      sessionStorage.removeItem('startx');
      root.classList.add('from-startx');
      setTimeout(() => unlock('startx'), calm.matches ? 0 : 700);
    }
  } catch {
    // No session storage: arriving through startx just isn't noticed.
  }

  /* the hero key follows the press: down while the pointer or key is held, up on release */
  const key = byId<HTMLButtonElement>('key');
  const hold = (down: boolean) => key.classList.toggle('down', down);
  key.addEventListener('pointerdown', () => hold(true));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) {
    key.addEventListener(type, () => hold(false));
  }
  key.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') hold(true);
  });

  /* loadout */
  const keys = byId('keys');
  const tabs = [...keys.querySelectorAll<HTMLButtonElement>('.ab')];
  const panels = tabs.map((t) => byId(t.getAttribute('aria-controls') ?? ''));
  const seen = new Set<number>();
  let sel = -1;
  keys.hidden = false;
  panels.forEach((p, i) => {
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', tabs[i].id);
  });

  function pick(i: number, user: boolean) {
    // The entry open on load counts as checked too, but only the visitor's own picks unlock anything.
    seen.add(i);
    if (user) {
      unlock('first');
      if (seen.size === tabs.length) unlock('all');
    }
    if (i === sel) return;
    sel = i;
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === i));
      t.tabIndex = j === i ? 0 : -1;
    });
    panels.forEach((p, j) => {
      p.hidden = j !== i;
      // Restart the preview and slide-in animations on the newly shown entry.
      if (j === i) {
        p.classList.remove('swap');
        p.replaceChild(p.firstElementChild!.cloneNode(true), p.firstElementChild!);
        void p.getBoundingClientRect(); // reflow, so the slide-in restarts
        p.classList.add('swap');
      }
    });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i, true));
    t.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = (i + step + tabs.length) % tabs.length;
      pick(next, true);
      tabs[next].focus();
    });
  });
  pick(0, false);

  /* section highlight in the top bar, and the season path */
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.tabs a')];
  const xp = byId('xp');
  xp.style.setProperty('--x', '0%');
  const ids = ['loadout', 'world', 'lore', 'party'];
  const middle = new Set<string>(); // the sections across the middle of the window, two at an edge
  let atEnd = false; // the last section can be too short to ever reach the middle
  const mark = () => {
    const hash = `#${atEnd ? 'party' : ids.findLast((id) => middle.has(id))}`;
    for (const a of links) a.classList.toggle('on', a.hash === hash);
  };
  const sections = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) {
          middle.delete(e.target.id);
          continue;
        }
        middle.add(e.target.id);
        if (e.target.id === 'lore') {
          xp.style.setProperty('--x', '100%');
          unlock('lore');
        }
      }
      mark();
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  for (const id of ids) sections.observe(byId(id));
  new IntersectionObserver(
    (entries) => {
      atEnd = entries[entries.length - 1].intersectionRatio >= 0.99;
      mark();
    },
    { threshold: 0.99 },
  ).observe(byId('party'));

  /* open world: stories fold on a phone, and a preview plays only while it is on screen */
  const stories = document.querySelectorAll<HTMLDetailsElement>('.ow-more');
  const phone = matchMedia('(max-width: 760px)');
  const fold = () => {
    for (const story of stories) story.open = !phone.matches;
  };
  fold();
  phone.addEventListener('change', fold);
  const previews = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('wait', !e.isIntersecting);
  });
  for (const el of document.querySelectorAll('[data-anim]')) {
    el.classList.add('wait');
    previews.observe(el);
  }

  /* copy */
  const copy = byId<HTMLButtonElement>('copy');
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const cs = byId('cs');
    try {
      await navigator.clipboard.writeText(copy.dataset.email ?? '');
      cs.textContent = 'Invite address copied. Talk soon.';
      unlock('party');
    } catch {
      cs.textContent = 'Copy is unavailable here. The address is shown above.';
    }
  });

  /* the T spray: at the mouse for the key, near the middle of the screen for the button */
  let mx = innerWidth / 2;
  let my = innerHeight / 2;
  addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
    },
    { passive: true },
  );
  function spray(x: number, y: number) {
    if (!calm.matches) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 120 120');
      s.setAttribute('class', 'spray');
      s.setAttribute('aria-hidden', 'true');
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.setProperty('--r', `${Math.random() * 30 - 15}deg`);
      s.innerHTML =
        '<path d="M60 8 104 32v56L60 112 16 88V32Z" fill="#e2ff1f" stroke="#0e0e0e" stroke-width="4"/><text x="60" y="72" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-style="italic" font-weight="800" font-size="40" fill="#0e0e0e">GG</text>';
      document.body.append(s);
      setTimeout(() => s.remove(), 8000);
    }
    unlock('spray');
  }
  const near = (size: number) => size * (0.35 + Math.random() * 0.3);
  byId('tkey').addEventListener('click', () => spray(near(innerWidth), near(innerHeight)));

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t instanceof Element && t.closest('input, textarea, [contenteditable]')) return;
    if (e.key === 'Escape' && !panel.hidden) {
      closePanel();
      achb.focus();
      return;
    }
    const key = e.key.toUpperCase();
    const i = tabs.findIndex((b) => b.dataset.key === key);
    if (i > -1) {
      pick(i, true);
      return;
    }
    if (key === 'T') spray(mx, my);
  });
}
