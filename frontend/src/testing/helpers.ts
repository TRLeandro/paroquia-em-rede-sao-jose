import { Subject } from 'rxjs';
import { vi } from 'vitest';

export function controlClock(date = '2026-10-20T12:00:00Z'): void {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(date));
}

export function isolatedStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    key: (index) => [...data.keys()][index] ?? null,
  };
}

export function deferred<T>(): Subject<T> {
  return new Subject<T>();
}
