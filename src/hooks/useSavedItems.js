import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../utils/auth-fetch';

function uniqueIds(list) {
  return Array.from(new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string' && id) : []));
}

function pushSaved(savedBooks) {
  return authFetch('/api/auth/saved', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ savedBooks: uniqueIds(savedBooks) }),
  }).catch(() => {});
}

export function useSaved() {
  const { user, isLoggedIn } = useAuth();
  const [s, setS] = useLocalStorage('eduvault-saved', []);
  const syncedFor = useRef(null);
  const sessionKey = isLoggedIn ? user?.email || 'signed-in' : '';

  // Merge this device's saved items with the account once per signed-in session.
  useEffect(() => {
    if (!sessionKey) {
      syncedFor.current = null;
      return undefined;
    }
    if (syncedFor.current === sessionKey) return undefined;
    syncedFor.current = sessionKey;
    let active = true;

    authFetch('/api/auth/saved')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        let local = [];
        try {
          local = JSON.parse(localStorage.getItem('eduvault-saved') || '[]');
        } catch {}
        const remote = uniqueIds(data.savedBooks);
        const remoteBooks = remote.filter((id) => !id.startsWith('video:'));
        const remoteVideos = remote.filter((id) => id.startsWith('video:')).map((id) => id.slice(6));
        let localVideos = [];
        try {
          localVideos = uniqueIds(JSON.parse(localStorage.getItem('eduvault-video-saved') || '[]'));
        } catch {}
        const mergedBooks = uniqueIds([...remoteBooks, ...uniqueIds(local)]);
        const mergedVideos = uniqueIds([...remoteVideos, ...localVideos]);
        setS(mergedBooks);
        try {
          localStorage.setItem('eduvault-video-saved', JSON.stringify(mergedVideos));
          window.dispatchEvent(new StorageEvent('storage', { key: 'eduvault-video-saved' }));
        } catch {}
        return pushSaved([...mergedBooks, ...mergedVideos.map((id) => `video:${id}`)]);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [sessionKey, setS]);

  const toggleSaved = useCallback((id) => {
    if (!id) return;
    const arr = uniqueIds(Array.isArray(s) ? s : []);
    const next = arr.includes(id) ? arr.filter((y) => y !== id) : [...arr, id];
    setS(next);
    if (sessionKey) {
      let videos = [];
      try {
        videos = uniqueIds(JSON.parse(localStorage.getItem('eduvault-video-saved') || '[]'));
      } catch {}
      pushSaved([...next, ...videos.map((vid) => `video:${vid}`)]);
    }
  }, [s, setS, sessionKey]);

  const res = [s, toggleSaved];
  res.saved = s;
  res.toggle = toggleSaved;
  res.toggleSaved = toggleSaved;
  return res;
}

export function useWelcomeBack() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const showWelcome = () => {
      if (sessionStorage.getItem('eduvault-left') === '1') {
        sessionStorage.removeItem('eduvault-left');
        setMsg('Welcome back! Pick up where you left off.');
        setTimeout(() => setMsg(''), 5000);
      }
    };
    window.addEventListener('focus', showWelcome);
    const onVisible = () => {
      if (document.visibilityState === 'visible') showWelcome();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', showWelcome);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return msg;
}

export function useRecentlyVisited() {
  const [recent, setRecent] = useLocalStorage('eduvault-recent', []);

  const addRecent = useCallback((id) => {
    if (!id) return;
    setRecent((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      return [id, ...list.filter((x) => x !== id)].slice(0, 6);
    });
  }, [setRecent]);

  const res = [recent, addRecent];
  res.recent = recent;
  res.recentIds = recent;
  res.addRecent = addRecent;
  return res;
}
