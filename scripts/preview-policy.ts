export const previewPrefix = 'benny-personal-website-pr-';
export const accountId = '2a719a7d66c90eb43044dd9cde62b948';
export const workersSubdomain = 'benny123tw';

/** The parts of GitHub's pull request and workflow run that decide what happens to a preview. */
type Repository = { full_name: string } | null;
export interface PullRequest {
  state: string;
  head: { sha: string; ref: string; repo: Repository };
  base: { repo: Repository };
}
export interface WorkflowRun {
  event: string;
  status: string | null;
  conclusion: string | null;
  path: string;
  head_sha: string;
  head_branch: string | null;
  head_repository: Repository;
}
export interface ChangedFile {
  filename: string;
  previous_filename?: string;
}

export function prNumber(value: string | number | undefined): number {
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new Error('PR number must be a positive safe integer.');
  }
  return Number(text);
}

export function previewTarget(value: string | number) {
  const number = prNumber(value);
  const name = `${previewPrefix}${number}`;
  return { number, name, url: `https://${name}.${workersSubdomain}.workers.dev` };
}

export function assertPreviewName(name: string, number: number): void {
  if (name !== previewTarget(number).name) throw new Error('Refusing a non-preview Worker target.');
}

export function isDocsOnly(files: ChangedFile[], expectedCount = files.length): boolean {
  if (!files.length || files.length !== expectedCount) return false;
  const paths = files.flatMap((file) =>
    file.previous_filename ? [file.filename, file.previous_filename] : [file.filename],
  );
  return paths.every(
    (path) =>
      !path.split('/').includes('..') &&
      /^(?:README(?:\.[\w-]+)?\.md|docs\/.+\.(?:md|txt))$/i.test(path),
  );
}

export function isSameRepoPr(pr: PullRequest, repository: string): boolean {
  return pr.base?.repo?.full_name === repository && pr.head?.repo?.full_name === repository;
}

export function canDeploy(pr: PullRequest, run: WorkflowRun, repository: string): boolean {
  return (
    isSameRepoPr(pr, repository) &&
    pr.state === 'open' &&
    run.event === 'pull_request' &&
    run.status === 'completed' &&
    run.conclusion === 'success' &&
    run.path === '.github/workflows/ci.yml' &&
    run.head_repository?.full_name === repository &&
    run.head_sha === pr.head.sha &&
    run.head_branch === pr.head.ref
  );
}

/** PR numbers of the preview Workers among an account's Worker names; anything else is ignored. */
export function previewNumbers(names: string[]): number[] {
  const pattern = new RegExp(`^${previewPrefix}([1-9]\\d*)$`);
  return names
    .flatMap((name) => {
      const match = pattern.exec(name);
      return match && Number.isSafeInteger(Number(match[1])) ? [Number(match[1])] : [];
    })
    .sort((a, b) => a - b);
}

export function cleanupAllowed(pr: PullRequest, repository: string, docsOnly = false): boolean {
  return isSameRepoPr(pr, repository) && (pr.state === 'closed' || docsOnly);
}
