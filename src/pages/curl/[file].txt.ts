// /curl/index.txt, work.txt, fish.txt and rain.txt: what curl gets for /, /work, /fish and /rain.
// A rule in Cloudflare and worker/rain.ts point it here (docs/deployment.md).

import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import * as profile from '../../data/profile';
import fish from '../../dotfiles/fish/config.fish?raw';
import { card, rain, workList } from '../../lib/curl';

export async function getStaticPaths() {
  const work = (await getCollection('work')).sort((a, b) => a.data.order - b.data.order);
  const files = {
    index: card(profile),
    work: workList(
      work.map((w) => w.data),
      profile.website,
    ),
    fish,
    rain: rain(profile.website),
  };
  return Object.entries(files).map(([file, text]) => ({ params: { file }, props: { text } }));
}

export const GET = ({ props }: APIContext<{ text: string }>) => new Response(props.text);
