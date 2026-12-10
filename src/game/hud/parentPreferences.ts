/**
 * The parent preferences store: sound, helper hand and calm motion, kept
 * on-device in one versioned record (spec FR-1).
 *
 * This module is the only writer. The parent panel, the vehicle HUD's speaker
 * and the boot path all read and update through here, so no surface can paint
 * a state the others have forgotten. Storage is injected (and may be absent
 * or refuse), the OS reduced-motion answer is injected, and loading is total:
 * anything missing, corrupt, wrongly-versioned or throwing resolves to
 * first-launch defaults instead of breaking boot.
 *
 * `calm` is `null` until a parent actually chooses it; only then does a saved
 * value exist to outrank the OS (FR-4). Saving sound or helper alone leaves
 * `null` in place, so the OS answer keeps applying until then.
 */

/** One storage key for the whole record; the version lives in the value too. */
export const PARENT_PREFERENCES_KEY = 'tiny-town:parent-preferences';

/** The on-disk shape version. Anything else is treated as first launch. */
export const PARENT_PREFERENCES_VERSION = 1;

/** The slice of `Storage` this module needs; `localStorage` satisfies it. */
export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Preferences as stored. `calm: null` means "no parent choice yet" — the OS
 * reduced-motion setting decides until a choice is saved.
 */
export interface ParentPreferences {
  readonly sfx: boolean;
  readonly helper: boolean;
  readonly calm: boolean | null;
}

/** Preferences with every default settled; this is what consumers apply. */
export interface ResolvedParentPreferences {
  readonly sfx: boolean;
  readonly helper: boolean;
  readonly calm: boolean;
}

const FIRST_LAUNCH: ParentPreferences = { sfx: true, helper: true, calm: null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Reads the raw record, falling back field by field to first-launch values. */
function readStored(storage: PreferenceStorage | null | undefined): ParentPreferences {
  if (storage === null || storage === undefined) {
    return FIRST_LAUNCH;
  }
  let raw: string | null;
  try {
    raw = storage.getItem(PARENT_PREFERENCES_KEY);
  } catch {
    return FIRST_LAUNCH;
  }
  if (raw === null) {
    return FIRST_LAUNCH;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return FIRST_LAUNCH;
  }
  if (!isRecord(parsed) || parsed.version !== PARENT_PREFERENCES_VERSION) {
    return FIRST_LAUNCH;
  }
  return {
    sfx: typeof parsed.sfx === 'boolean' ? parsed.sfx : FIRST_LAUNCH.sfx,
    helper: typeof parsed.helper === 'boolean' ? parsed.helper : FIRST_LAUNCH.helper,
    calm: typeof parsed.calm === 'boolean' ? parsed.calm : null,
  };
}

/** Settles `calm` against the OS answer when no saved choice outranks it. */
export function resolveParentPreferences(
  preferences: ParentPreferences,
  osCalm: boolean,
): ResolvedParentPreferences {
  return {
    sfx: preferences.sfx,
    helper: preferences.helper,
    calm: preferences.calm ?? osCalm,
  };
}

/** Loads and resolves in one call, for boot paths that need no live store. */
export function loadParentPreferences(
  storage: PreferenceStorage | null | undefined,
  osCalm: boolean,
): ResolvedParentPreferences {
  return resolveParentPreferences(readStored(storage), osCalm);
}

/** Writes the record; returns whether it landed. Never throws. */
export function saveParentPreferences(
  storage: PreferenceStorage | null | undefined,
  preferences: ParentPreferences,
): boolean {
  if (storage === null || storage === undefined) {
    return false;
  }
  try {
    storage.setItem(
      PARENT_PREFERENCES_KEY,
      JSON.stringify({ version: PARENT_PREFERENCES_VERSION, ...preferences }),
    );
    return true;
  } catch {
    return false;
  }
}

export interface ParentPreferenceStore {
  /** The settled preferences: what every surface should now paint and apply. */
  preferences(): ResolvedParentPreferences;
  /**
   * The parent's own saved calm choice, or `null` while none exists. While it
   * is `null` the settled calm tracks the OS live; the first save ends that.
   */
  savedCalm(): boolean | null;
  /**
   * Merges a writer's change, persists it, and returns the settled result.
   * A refused write still applies in memory for this session.
   */
  update(patch: Partial<ParentPreferences>): ResolvedParentPreferences;
}

export interface ParentPreferenceStoreDeps {
  readonly storage?: PreferenceStorage | null;
  /** The OS reduced-motion answer, asked fresh each time calm is resolved. */
  readonly prefersReducedMotion?: () => boolean;
}

/** Creates the store over injected storage; the one writer seam for prefs. */
export function createParentPreferenceStore(
  deps: ParentPreferenceStoreDeps,
): ParentPreferenceStore {
  const storage = deps.storage ?? null;
  const osCalm = deps.prefersReducedMotion ?? (() => false);
  let stored = readStored(storage);

  const settled = (): ResolvedParentPreferences =>
    resolveParentPreferences(stored, osCalm());

  return {
    preferences: settled,
    savedCalm: () => stored.calm,
    update: (patch) => {
      stored = { ...stored, ...patch };
      saveParentPreferences(storage, stored);
      return settled();
    },
  };
}
