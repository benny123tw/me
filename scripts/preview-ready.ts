import { setTimeout as sleep } from 'node:timers/promises';

/** Fetches a page that was just deployed, trying again until it answers with 200. The address of a
 *  new Worker can give a 404 for a few seconds after its deployment has finished. */
export async function fetchWhenReady(url: string, tries = 12, pause = 5_000): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let problem: string;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (response.status === 200) return response;
      problem = `HTTP ${response.status}`;
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    if (attempt >= tries) throw new Error(`${url} is not ready after ${tries} tries: ${problem}.`);
    console.log(`${url} is not ready yet (${problem}). Trying again.`);
    await sleep(pause);
  }
}
