import { expect, it } from 'vite-plus/test';
import { History } from './history';

it('walks back to the oldest line and forward to an empty one', () => {
  const history = new History();
  history.add('ls');
  history.add('pwd');
  expect([history.older(), history.older(), history.older()]).toEqual(['pwd', 'ls', 'ls']);
  expect([history.newer(), history.newer(), history.newer()]).toEqual(['pwd', '', '']);
});

it('starts from the newest line again after a command', () => {
  const history = new History();
  history.add('ls');
  history.older();
  history.add('pwd');
  expect(history.older()).toBe('pwd');
});

it('has nothing to show before the first command', () => {
  const history = new History();
  expect([history.older(), history.newer()]).toEqual([undefined, undefined]);
});
