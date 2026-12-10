import { describe, expect, it } from 'vitest';
import {
  createParentPreferenceStore,
  loadParentPreferences,
  PARENT_PREFERENCES_KEY,
  type PreferenceStorage,
} from './parentPreferences';

/** An in-memory stand-in for `localStorage`, with the same string contract. */
function fakeStorage(initial?: Record<string, string>): PreferenceStorage & {
  readonly data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial ?? {}));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function store(
  storage: PreferenceStorage | null,
  osCalm: boolean,
): ReturnType<typeof createParentPreferenceStore> {
  return createParentPreferenceStore({ storage, prefersReducedMotion: () => osCalm });
}

describe('parent preferences: defaults', () => {
  it('defaults sound and helper on, and calm follows the OS when nothing is saved', () => {
    expect(loadParentPreferences(null, false)).toEqual({
      sfx: true,
      helper: true,
      calm: false,
    });
    expect(loadParentPreferences(null, true)).toEqual({
      sfx: true,
      helper: true,
      calm: true,
    });
    expect(loadParentPreferences(fakeStorage(), true).calm).toBe(true);
  });

  it('treats corrupt, wrong-version and wrongly-typed values as first launch', () => {
    const corrupt = fakeStorage({ [PARENT_PREFERENCES_KEY]: '{not json' });
    expect(loadParentPreferences(corrupt, true)).toEqual({
      sfx: true,
      helper: true,
      calm: true,
    });

    const wrongVersion = fakeStorage({
      [PARENT_PREFERENCES_KEY]: JSON.stringify({
        version: 99,
        sfx: false,
        helper: false,
        calm: false,
      }),
    });
    expect(loadParentPreferences(wrongVersion, false)).toEqual({
      sfx: true,
      helper: true,
      calm: false,
    });

    const wrongTypes = fakeStorage({
      [PARENT_PREFERENCES_KEY]: JSON.stringify({
        version: 1,
        sfx: 'off',
        helper: 0,
        calm: 'yes',
      }),
    });
    expect(loadParentPreferences(wrongTypes, true)).toEqual({
      sfx: true,
      helper: true,
      calm: true,
    });
  });

  it('never throws when storage itself throws', () => {
    const hostile: PreferenceStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(loadParentPreferences(hostile, false)).toEqual({
      sfx: true,
      helper: true,
      calm: false,
    });
    const prefs = store(hostile, false);
    expect(() => prefs.update({ sfx: false })).not.toThrow();
    expect(prefs.preferences().sfx).toBe(false);
  });
});

describe('parent preferences: saved values win', () => {
  it('loads a saved set and lets a saved calm decision outrank the OS', () => {
    const storage = fakeStorage({
      [PARENT_PREFERENCES_KEY]: JSON.stringify({
        version: 1,
        sfx: false,
        helper: false,
        calm: false,
      }),
    });
    // OS asks for calm, the parent already answered: the parent wins.
    expect(loadParentPreferences(storage, true)).toEqual({
      sfx: false,
      helper: false,
      calm: false,
    });
  });

  it('round-trips through storage across store instances', () => {
    const storage = fakeStorage();
    store(storage, false).update({ sfx: false, helper: false, calm: true });

    expect(store(storage, false).preferences()).toEqual({
      sfx: false,
      helper: false,
      calm: true,
    });
    // And the saved calm still wins when the OS later disagrees.
    expect(store(storage, false).preferences().calm).toBe(true);
    expect(store(storage, true).preferences().calm).toBe(true);
  });

  it('does not pin calm when only another preference is saved', () => {
    const storage = fakeStorage();
    store(storage, false).update({ sfx: false });

    // No calm choice was ever made, so the OS still decides on the next load.
    expect(store(storage, true).preferences()).toEqual({
      sfx: false,
      helper: true,
      calm: true,
    });
    expect(store(storage, false).preferences().calm).toBe(false);
  });

  it('reports no saved calm choice until a parent makes one', () => {
    const prefs = store(fakeStorage(), true);
    expect(prefs.savedCalm()).toBeNull();
    prefs.update({ sfx: false });
    expect(prefs.savedCalm()).toBeNull();
    prefs.update({ calm: false });
    expect(prefs.savedCalm()).toBe(false);
  });

  it('keeps working in memory with no storage at all', () => {
    const prefs = store(null, true);
    expect(prefs.preferences()).toEqual({ sfx: true, helper: true, calm: true });
    expect(prefs.update({ helper: false })).toEqual({
      sfx: true,
      helper: false,
      calm: true,
    });
  });
});
