import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertPreviewName,
  canDeploy,
  cleanupAllowed,
  isDocsOnly,
  previewNumbers,
  previewTarget,
} from './preview-policy.mjs';

const repository = 'benny123tw/me';
const pr = {
  state: 'open',
  head: { sha: 'abc', ref: 'feature', repo: { full_name: repository } },
  base: { repo: { full_name: repository } },
};
const run = {
  event: 'pull_request',
  status: 'completed',
  conclusion: 'success',
  path: '.github/workflows/ci.yml',
  head_sha: 'abc',
  head_branch: 'feature',
  head_repository: { full_name: repository },
};

await test('preview targets accept only canonical positive numbers and cannot target production', () => {
  assert.equal(
    previewTarget(12).url,
    'https://benny-personal-website-pr-12.benny123tw.workers.dev',
  );
  for (const value of [
    0,
    -1,
    '01',
    '1.5',
    '1/../../production',
    '',
    NaN,
    Number.MAX_SAFE_INTEGER + 1,
  ])
    assert.throws(() => previewTarget(value));
  assert.doesNotThrow(() => assertPreviewName('benny-personal-website-pr-12', 12));
  for (const name of ['benny-personal-website', 'other-pr-12', 'benny-personal-website-pr-13'])
    assert.throws(() => assertPreviewName(name, 12));
});

await test('the sweep finds only canonical preview Worker names', () => {
  assert.deepEqual(
    previewNumbers([
      'benny-personal-website',
      'benny-personal-website-pr-12',
      'benny-personal-website-pr-3',
      'benny-personal-website-pr-012',
      'benny-personal-website-pr-0',
      'benny-personal-website-pr-12x',
      'benny-personal-website-pr-99999999999999999999',
      'other-site-pr-4',
      'xbenny-personal-website-pr-5',
    ]),
    [3, 12],
  );
});

await test('docs-only classification accounts for renames, mixed changes, and truncated file lists', () => {
  assert.equal(isDocsOnly([{ filename: 'README.md' }, { filename: 'docs/setup.md' }]), true);
  for (const filename of [
    'src/pages/about.md',
    'public/resume.pdf',
    'astro.config.ts',
    'package.json',
    'pnpm-lock.yaml',
    '.github/workflows/ci.yml',
    'docs/../src/file.md',
  ])
    assert.equal(isDocsOnly([{ filename }]), false);
  assert.equal(
    isDocsOnly([{ filename: 'README.md', previous_filename: 'src/pages/about.md' }]),
    false,
  );
  assert.equal(isDocsOnly([{ filename: 'README.md' }], 2), false);
  assert.equal(isDocsOnly([]), false);
});

await test('deploy requires a successful current same-repo PR build', () => {
  assert.equal(canDeploy(pr, run, repository), true);
  for (const change of [
    { state: 'closed' },
    { head: { ...pr.head, sha: 'new' } },
    { head: { ...pr.head, repo: { full_name: 'fork/me' } } },
  ])
    assert.equal(canDeploy({ ...pr, ...change }, run, repository), false);
  for (const change of [
    { conclusion: 'failure' },
    { status: 'in_progress' },
    { event: 'push' },
    { path: '.github/workflows/other.yml' },
    { head_branch: 'other' },
    { head_repository: { full_name: 'fork/me' } },
  ])
    assert.equal(canDeploy(pr, { ...run, ...change }, repository), false);
});

await test('cleanup ignores a stale close event after reopen and rejects forks', () => {
  assert.equal(cleanupAllowed({ ...pr, state: 'closed' }, repository), true);
  assert.equal(cleanupAllowed(pr, repository), false);
  assert.equal(cleanupAllowed(pr, repository, true), true);
  assert.equal(
    cleanupAllowed(
      { ...pr, state: 'closed', head: { ...pr.head, repo: { full_name: 'fork/me' } } },
      repository,
    ),
    false,
  );
});
