import { afterEach, expect, it, vi } from 'vitest';
import { controlClock, deferred, isolatedStorage } from './helpers';
import { token } from '../app/core/auth/mock-data';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it('isola dados e permite controlar respostas e validade de tokens', () => {
  const first = isolatedStorage();
  const second = isolatedStorage();
  first.setItem('session', 'primeira');
  expect(second.getItem('session')).toBeNull();
  controlClock();
  expect(JSON.parse(atob(token().split('.')[1])).exp).toBe(Date.now() / 1000 + 900);
  const response = deferred<number>();
  const received = vi.fn();
  response.subscribe(received);
  expect(received).not.toHaveBeenCalled();
  response.next(42);
  expect(received).toHaveBeenCalledWith(42);
});
