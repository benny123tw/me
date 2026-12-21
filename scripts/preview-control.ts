import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { prepareAssets } from './preview-assets.ts';
import {
  accountId,
  assertPreviewName,
  canDeploy,
  cleanupAllowed,
  isDocsOnly,
  isSameRepoPr,
  prNumber,
  previewNumbers,
  previewTarget,
  workersSubdomain,
  type ChangedFile,
  type PullRequest,
  type WorkflowRun,
} from './preview-policy.ts';

interface GitHubPullRequest extends PullRequest {
  number: number;
  changed_files: number;
}
interface GitHubRun extends WorkflowRun {
  id: number;
  html_url: string;
}
interface GitHubComment {
  id: number;
  body?: string;
  user: { login: string } | null;
}
/** The event that started the workflow: workflow_run has the first, workflow_dispatch the second. */
interface WorkflowEvent {
  workflow_run?: { id: number };
  inputs?: { action?: string; pr?: string };
}
interface CloudflareBody<T> {
  success: boolean;
  errors?: { code: number }[];
  result: T;
}

function env(name: string): string {
  const value = process.env[name];
  assert.ok(value, `${name} is missing.`);
  return value;
}

const repository = env('GITHUB_REPOSITORY');
assert.match(repository, /^[\w.-]+\/[\w.-]+$/);
const apiRoot = `https://api.github.com/repos/${repository}`;
const marker = '<!-- personal-site-preview -->';

/** Calls the GitHub API. The caller names the type of the answer, which is not checked. */
async function github<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const payload = body === undefined ? {} : { body: JSON.stringify(body) };
  const response = await fetch(`${apiRoot}${path}`, {
    ...payload,
    method,
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${path}: HTTP ${response.status}`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function list<T>(path: string): Promise<T[]> {
  const result: T[] = [];
  for (let page = 1; page <= 30; page++) {
    const batch = await github<T[]>(
      `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`,
    );
    result.push(...batch);
    if (batch.length < 100) break;
  }
  return result;
}

async function docsOnly(pr: GitHubPullRequest): Promise<boolean> {
  return isDocsOnly(await list<ChangedFile>(`/pulls/${pr.number}/files`), pr.changed_files);
}

async function comment(pr: GitHubPullRequest, message: string): Promise<void> {
  const comments = await list<GitHubComment>(`/issues/${pr.number}/comments`);
  const existing = comments.find(
    (item) => item.user?.login === 'github-actions[bot]' && item.body?.startsWith(marker),
  );
  const body = `${marker}\n${message}`;
  if (existing) await github(`/issues/comments/${existing.id}`, 'PATCH', { body });
  else await github(`/issues/${pr.number}/comments`, 'POST', { body });
}

async function removePreview(pr: GitHubPullRequest, reason: string): Promise<void> {
  const target = previewTarget(pr.number);
  assertPreviewName(target.name, pr.number);
  const { response, body } = await cloudflare(`/workers/scripts/${target.name}`, 'DELETE');
  if (
    !(response.ok && body.success) &&
    !(response.status === 404 && body.errors?.some((error) => error.code === 10007))
  ) {
    throw new Error(
      `Preview cleanup failed: HTTP ${response.status}; Cloudflare codes ${body.errors?.map((error) => error.code).join(',') ?? 'unknown'}.`,
    );
  }
  await comment(
    pr,
    `Preview removed: ${reason}. Worker: \`${target.name}\`.\n\nTo retry a failed cleanup, run **PR previews** → **Run workflow** on main with this PR number and action **cleanup**.`,
  );
}

async function cloudflare<T>(path: string, method = 'GET') {
  assert.ok(process.env.CLOUDFLARE_API_TOKEN, 'Cloudflare token is missing.');
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`,
    {
      method,
      headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
      signal: AbortSignal.timeout(30_000),
    },
  );
  return { response, body: (await response.json()) as CloudflareBody<T> };
}

const sweepOutput = () => appendFileSync(env('GITHUB_OUTPUT'), 'number=\nmode=sweep\nrun_id=\n');

async function plan(): Promise<void> {
  const event = JSON.parse(readFileSync(env('GITHUB_EVENT_PATH'), 'utf8')) as WorkflowEvent;
  let number: string | number | undefined;
  let run: GitHubRun | undefined;
  if (process.env.GITHUB_EVENT_NAME === 'schedule' || event.inputs?.action === 'sweep') {
    sweepOutput();
    return;
  }
  if (process.env.GITHUB_EVENT_NAME === 'workflow_run') {
    const build = await github<GitHubRun>(`/actions/runs/${prNumber(event.workflow_run?.id)}`);
    // A successful build of main follows every merge: sweep previews of closed PRs.
    if (build.event === 'push') {
      if (
        build.head_branch === 'main' &&
        build.conclusion === 'success' &&
        build.head_repository?.full_name === repository
      )
        sweepOutput();
      return;
    }
    if (
      build.event !== 'pull_request' ||
      build.conclusion !== 'success' ||
      build.head_repository?.full_name !== repository
    )
      return;
    // workflow_run.pull_requests can be empty, including for same-repo runs.
    const associated = await list<GitHubPullRequest>(`/commits/${build.head_sha}/pulls`);
    const candidates = associated.filter(
      (pr) =>
        isSameRepoPr(pr, repository) &&
        pr.head.sha === build.head_sha &&
        pr.head.ref === build.head_branch,
    );
    if (candidates.length !== 1) {
      console.log('No unambiguous same-repository PR for this build.');
      return;
    }
    run = build;
    number = candidates[0].number;
  } else if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    number = event.inputs?.pr;
  } else throw new Error('Unsupported preview event.');
  number = prNumber(number);
  const pr = await github<GitHubPullRequest>(`/pulls/${number}`);
  if (!isSameRepoPr(pr, repository)) return;
  let mode = 'deploy';
  if (event.inputs?.action === 'cleanup') {
    if (!cleanupAllowed(pr, repository)) {
      console.log('PR is open; ignoring stale or premature cleanup.');
      return;
    }
    mode = 'cleanup';
  } else if (pr.state === 'closed') mode = 'cleanup';
  else if (await docsOnly(pr)) mode = 'docs';
  else {
    if (!run) {
      const result = await github<{ workflow_runs: GitHubRun[] }>(
        `/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${pr.head.sha}&per_page=100`,
      );
      run = result.workflow_runs.find((candidate) => canDeploy(pr, candidate, repository));
    }
    if (!run || !canDeploy(pr, run, repository)) {
      console.log('No successful CI build for the current PR head. Rerun CI first.');
      return;
    }
  }
  appendFileSync(env('GITHUB_OUTPUT'), `number=${number}\nmode=${mode}\nrun_id=${run?.id ?? ''}\n`);
}

async function manage(): Promise<void> {
  const number = prNumber(process.env.PREVIEW_PR);
  const mode = process.env.PREVIEW_MODE;
  let pr = await github<GitHubPullRequest>(`/pulls/${number}`);
  if (!isSameRepoPr(pr, repository)) return;
  if (mode === 'cleanup' || mode === 'docs') {
    const onlyDocs = mode === 'docs' && (await docsOnly(pr));
    if (cleanupAllowed(pr, repository, onlyDocs))
      await removePreview(
        pr,
        pr.state === 'closed' ? 'PR closed or merged' : 'documentation-only changes',
      );
    return;
  }
  assert.equal(mode, 'deploy');
  const run = await github<GitHubRun>(`/actions/runs/${prNumber(process.env.PREVIEW_RUN)}`);
  if (pr.state === 'closed') {
    await removePreview(pr, 'PR closed before deployment');
    return;
  }
  if (!canDeploy(pr, run, repository)) {
    console.log('Build is stale; leaving the current preview unchanged.');
    return;
  }
  if (await docsOnly(pr)) {
    await removePreview(pr, 'documentation-only changes');
    return;
  }
  const target = previewTarget(number);
  assertPreviewName(target.name, number);
  const root = process.cwd();
  const sandbox = join(env('RUNNER_TEMP'), `site-preview-${number}`);
  mkdirSync(sandbox, { recursive: true });
  const assets = join(sandbox, 'assets');
  execFileSync(
    'gh',
    [
      'run',
      'download',
      String(run.id),
      '--repo',
      repository,
      '--name',
      `preview-dist-${run.id}`,
      '--dir',
      assets,
    ],
    { stdio: 'inherit' },
  );
  prepareAssets(assets);
  copyFileSync(join(root, 'package.json'), join(sandbox, 'package.json'));
  symlinkSync(join(root, 'node_modules'), join(sandbox, 'node_modules'), 'dir');
  const config = {
    target: 'cloudflare',
    inference: {
      appType: 'static',
      outputDir: assets,
      bindings: { db: false, kv: false, storage: false, ai: false, email: false },
    },
    routing: {
      isr: false,
      notFound: '404-page',
      headers: { '/*': ['X-Robots-Tag: noindex, nofollow, noarchive'] },
    },
    worker: { compatibility_date: '2026-10-18', compatibility_flags: ['nodejs_compat'] },
    cloudflare: { account_id: accountId, name: target.name, workers_dev: true, preview_urls: true },
  };
  writeFileSync(
    join(sandbox, 'void.config.ts'),
    `export default ${JSON.stringify(config, null, 2)};\n`,
  );
  pr = await github<GitHubPullRequest>(`/pulls/${number}`);
  if (pr.state === 'closed') {
    await removePreview(pr, 'PR closed while preparing deployment');
    return;
  }
  if (!canDeploy(pr, run, repository)) return;
  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/void/dist/cli/cli.mjs'),
      'deploy',
      '--platform',
      'cloudflare',
      '--dir',
      assets,
    ],
    {
      cwd: sandbox,
      stdio: 'inherit',
      env: {
        ...process.env,
        CLOUDFLARE_ACCOUNT_ID: accountId,
        CLOUDFLARE_WORKERS_SUBDOMAIN: workersSubdomain,
      },
    },
  );
  pr = await github<GitHubPullRequest>(`/pulls/${number}`);
  if (pr.state === 'closed') {
    await removePreview(pr, 'PR closed during deployment');
    return;
  }
  if (!canDeploy(pr, run, repository)) {
    console.log('PR changed during deployment; the next successful build will update its preview.');
    return;
  }
  const response = await fetch(target.url, { signal: AbortSignal.timeout(20_000) });
  assert.equal(response.status, 200, 'Preview homepage failed.');
  assert.ok(
    response.headers.get('x-robots-tag')?.includes('noindex'),
    'Preview noindex header missing.',
  );
  await comment(
    pr,
    `Preview ready: **[Open preview](${target.url})**\n\nCommit: \`${pr.head.sha}\` · [CI build](${run.html_url})\n\nThis preview is public, excluded from indexing, and removed when the PR closes. A push updates the same URL after CI succeeds.`,
  );
}

/* Remove the preview Worker of every closed same-repository PR. This replaces cleanup on
   the close event, which GitHub restricts for public repositories, and also catches any
   cleanup that failed. Only existing preview Workers are touched. */
async function sweep(): Promise<void> {
  const { response, body } = await cloudflare<{ id: string }[]>('/workers/scripts');
  if (!(response.ok && body.success))
    throw new Error(
      `Listing Workers failed: HTTP ${response.status}; Cloudflare codes ${body.errors?.map((error) => error.code).join(',') ?? 'unknown'}.`,
    );
  const numbers = previewNumbers(body.result.map((script) => script.id));
  console.log(`Preview Workers: ${numbers.length ? numbers.join(', ') : 'none'}.`);
  let failed = 0;
  for (const number of numbers) {
    try {
      const pr = await github<GitHubPullRequest>(`/pulls/${number}`);
      if (cleanupAllowed(pr, repository)) await removePreview(pr, 'PR closed or merged');
      else console.log(`PR ${number} is open; keeping its preview.`);
    } catch (error) {
      failed++;
      console.error(`PR ${number}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failed) throw new Error(`${failed} preview cleanup(s) failed.`);
}

const commands: Record<string, (() => Promise<void>) | undefined> = { plan, manage, sweep };
const command = commands[process.argv[2]];
if (!command) throw new Error('Use plan, manage or sweep.');
await command();
