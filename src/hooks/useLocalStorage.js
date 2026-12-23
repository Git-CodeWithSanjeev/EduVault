import { useCallback, useSyncExternalStore } from 'react';

/**
 * Shared, hydration-safe localStorage state.
 * The server snapshot is always the initial value, so hydration matches.
 */
const listeners = new Map();
const snapshots = new Map();
const defaults = new Map();

function readRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getSnapshot(key) {
  const raw = readRaw(key);
  const cached = snapshots.get(key);
  if (cached && cached.raw === raw) return cached.value;
  let value = defaults.get(key);
  if (raw !== null) {
    try {
      value = JSON.parse(raw);
    } catch {
      value = defaults.get(key);
    }
  }
  snapshots.set(key, { raw, value });
  return value;
}

function subscribe(key, callback) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(callback);
  const onStorage = (event) => {
    if (event.key === key || event.key === null) callback();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.get(key)?.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function notify(key) {
  listeners.get(key)?.forEach((cb) => cb());
}

export function writeLocalStorage(key, value) {
  try {
    const raw = JSON.stringify(value);
    localStorage.setItem(key, raw);
    snapshots.set(key, { raw, value });
  } catch (err) {
    console.error(`Error saving localStorage key "${key}":`, err);
    snapshots.set(key, { raw: readRaw(key), value });
  }
  notify(key);
}

export function useLocalStorage(key, initialValue) {
  if (!defaults.has(key)) {
    defaults.set(key, typeof initialValue === 'function' ? initialValue() : initialValue);
  }

  const subscribeKey = useCallback((cb) => subscribe(key, cb), [key]);
  const getClientSnapshot = useCallback(() => getSnapshot(key), [key]);
  const getServerSnapshot = useCallback(() => defaults.get(key), [key]);

  const value = useSyncExternalStore(subscribeKey, getClientSnapshot, getServerSnapshot);

  const setValue = useCallback((next) => {
    const current = getSnapshot(key);
    const resolved = typeof next === 'function' ? next(current) : next;
    writeLocalStorage(key, resolved);
  }, [key]);

  return [value, setValue];
}
