// `curl bennyyen.com/rain`: sends /curl/rain.txt one frame at a time, so that it plays. It is a
// Worker of its own on that one route, so nothing here can slow down or break the rest of the site.
// scripts/deploy-rain.ts uploads it.

const SITE = 'https://bennyyen.com';
const FRAME_MS = 90;

export default {
  async fetch(request: Request): Promise<Response> {
    const curl = /^curl\//i.test(request.headers.get('user-agent') ?? '');
    // Browsers get the site's own /rain, which opens the homepage and makes it rain there.
    if (!curl || request.method !== 'GET') return fetch(request);
    const file = await fetch(`${SITE}/curl/rain.txt`);
    if (!file.ok) return new Response('No rain today. Try again later.\n', { status: 502 });

    // Every frame after the first starts by moving the cursor up.
    // oxlint-disable-next-line no-control-regex
    const frames = (await file.text()).split(/(?=\x1b\[\d+A)/);
    const encoder = new TextEncoder();
    let next = 0;
    const body = new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          if (next) await new Promise((resolve) => setTimeout(resolve, FRAME_MS));
          controller.enqueue(encoder.encode(frames[next++]));
          if (next === frames.length) controller.close();
        },
      },
      // Frames wait for the reader, and stop when curl does.
      { highWaterMark: 0 },
    );
    return new Response(body, {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store, no-transform',
      },
    });
  },
};
