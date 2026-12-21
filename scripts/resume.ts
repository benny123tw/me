// `pnpm resume`: prints the résumé with the details in resume.private.yaml, for sending with an
// application. It builds into a temporary folder, so nothing private ends up in dist/.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const secret = `${root}src/content/resume/resume.private.yaml`;
const build = `${root}.resume`;
const out = `${root}Benny-Yen-Resume.pdf`;

if (!existsSync(secret)) console.log('No resume.private.yaml, so this is the public résumé.');
try {
  const { status } = spawnSync('pnpm', ['exec', 'astro', 'build', '--outDir', build], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, RESUME_PRIVATE: secret },
  });
  if (status !== 0) process.exitCode = 1;
  else {
    const left = readFileSync(`${build}/resume.html`, 'utf8').match(/<mark[^>]*>[^<]*/g) ?? [];
    for (const mark of left) console.warn(`Still missing: ${mark.replace(/<[^>]*>/, '')}`);
    copyFileSync(`${build}/resume.pdf`, out);
    console.log(`Wrote ${out}`);
  }
} finally {
  rmSync(build, { recursive: true, force: true });
}
