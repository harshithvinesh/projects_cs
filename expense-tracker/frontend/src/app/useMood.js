import { useCallback, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi, keys } from '../api';
import { celebrate, setCelebratePrefs } from '../lib/celebrate';
import { moodAttr, moodById } from '../lib/moods';
import { useCurrentUser } from './useAuth';
import { clearDemoRoles } from './useRoles';

// Mood themes (F30). The account's mood lives in /auth/me; <html data-mood> and a device cache
// (read by public/theme-init.js before React loads) follow it. The shared demo account can't
// save, so its choice lives in this browser tab (sessionStorage), like its Overview layout.
const KEY = 'kym:mood';
const DEMO_EFFECTS_KEY = 'kym:effects';
const PLAYED_KEY = 'kym:moodPlayed'; // the app-open effect plays once per browser session

function store(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // blocked storage: the mood still applies, it just isn't cached for the next load
  }
}
function load(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function setAttr(id) {
  const attr = moodAttr(id);
  if (attr) document.documentElement.dataset.mood = attr;
  else delete document.documentElement.dataset.mood;
}

/** Forget the device's cached mood (logout, expired session), so the next person sees Classic. */
export function clearMoodCache() {
  store(localStorage, KEY, null);
  store(sessionStorage, KEY, null);
  store(sessionStorage, DEMO_EFFECTS_KEY, null);
  clearDemoRoles();
  store(sessionStorage, PLAYED_KEY, null); // the next login plays the open effect again
  delete document.documentElement.dataset.mood;
  setCelebratePrefs({ mood: 'CLASSIC' });
}

function readDemo() {
  const mood = load(sessionStorage, KEY);
  const effects = load(sessionStorage, DEMO_EFFECTS_KEY);
  return {
    mood: mood && moodById(mood).id === mood ? mood : null,
    effects: effects === null ? null : effects === '1',
  };
}

/** The current account's mood and effects switch, and a save() that persists them. */
export function useMood() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const isDemo = Boolean(user?.isDemo);
  const demo = isDemo ? readDemo() : { mood: null, effects: null };

  const mood = moodById(demo.mood ?? user?.mood).id;
  const effects = demo.effects ?? user?.effects ?? true;
  const chosen = Boolean(demo.mood || user?.moodChosenAt);

  const mutation = useMutation({
    mutationFn: authApi.updatePreferences,
    onSuccess: (body) => queryClient.setQueryData(keys.me, body.data.user),
  });
  const { mutateAsync } = mutation;

  const save = useCallback(
    async (changes) => {
      if (!isDemo) return mutateAsync(changes);
      if (changes.mood) store(sessionStorage, KEY, changes.mood);
      if (typeof changes.effects === 'boolean') store(sessionStorage, DEMO_EFFECTS_KEY, changes.effects ? '1' : '0');
      // Patch the cached user too, so every component re-renders with the tab's choice.
      queryClient.setQueryData(keys.me, (u) =>
        u ? { ...u, ...changes, moodChosenAt: changes.mood ? new Date().toISOString() : u.moodChosenAt } : u,
      );
      return null;
    },
    [isDemo, mutateAsync, queryClient],
  );

  return { mood, effects, chosen, save, isDemo, saving: mutation.isPending, error: mutation.error };
}

/** Mounted once in App: keeps <html data-mood> and the device cache in step with /auth/me. */
export function MoodSync() {
  const { data: user, isPending } = useCurrentUser();
  const { mood, effects, isDemo } = useMood();
  useEffect(() => {
    if (isPending) return;
    if (!user) {
      clearMoodCache();
      return;
    }
    setAttr(mood);
    setCelebratePrefs({ mood, effects });
    if (isDemo) {
      store(sessionStorage, KEY, mood);
    } else {
      store(localStorage, KEY, mood);
      store(sessionStorage, KEY, null); // a demo tab's leftover must not win on the next load
    }
  }, [user, isPending, mood, effects, isDemo]);

  // Once per browser session, when someone logged in opens the app.
  const loggedIn = Boolean(user);
  useEffect(() => {
    if (!loggedIn || load(sessionStorage, PLAYED_KEY)) return;
    store(sessionStorage, PLAYED_KEY, '1');
    celebrate('open');
  }, [loggedIn]);
  return null;
}
