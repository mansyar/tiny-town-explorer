import { NeutralToneMapping, PCFSoftShadowMap, WebGLRenderer } from 'three';
import { createAudioEngine, type SampledSound } from './game/audio/audioEngine';
import { SOUND_MODELS } from './game/audio/audioRegistry';
import { loadSamples } from './game/audio/sampleLoader';
import { createCameraRig } from './game/camera';
import { createGame, type GameHud } from './game/game';
import { createBootOverlay } from './game/hud/bootOverlay';
import { createBootStatus } from './game/hud/bootStatus';
import { createHoldGate } from './game/hud/holdGate';
import {
  createInstallHint,
  HINT_SESSION_KEY,
  platformFrom,
  shouldShowHint,
} from './game/hud/installHint';
import { createParentPanel } from './game/hud/parentPanel';
import {
  createParentPreferenceStore,
  type PreferenceStorage,
} from './game/hud/parentPreferences';
import { createVehicleHud, type VehicleHud } from './game/hud/vehicleHud';
import { createInputRouter, ndcFromPoint } from './game/input/inputRouter';
import { calmGapOverride } from './game/mission/devCalmGap';
import { startRenderLoop } from './game/renderLoop';
import { installRenderProbe } from './game/renderProbe';
import { createScene } from './game/scene';
import { createTownGrid } from './game/town/townGrid';

/**
 * Creates the single WebGL renderer. Antialiasing, soft shadows, neutral
 * tone mapping at a gentle exposure (rolls off sunlit highlights without
 * desaturating the pastel palette the way filmic curves do), and a pixel
 * ratio capped at 2 keep the iPad-9th-gen frame budget safe on Retina
 * displays.
 */
function createRenderer(container: HTMLElement): WebGLRenderer {
  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight, false);
  container.append(renderer.domElement);
  return renderer;
}

async function main(): Promise<void> {
  const container = document.querySelector<HTMLElement>('#app');
  if (container === null) {
    throw new Error('Bootstrap failed: #app container missing from index.html');
  }

  const renderer = createRenderer(container);
  const { scene, followSun } = createScene();
  const grid = createTownGrid();

  // The car starts on the street and the camera opens on it, so the sky is on
  // screen while the models stream in.
  const spawn = grid.spawnPoints[0] ?? { x: 0, z: 0 };
  const rig = createCameraRig(container.clientWidth / container.clientHeight);
  rig.snapTo(spawn);

  // A dev-only probe makes the real post-render counters addressable from a
  // browser session. It has no production branch, no UI, and no per-frame work
  // when `import.meta.env.DEV` is false.
  const renderProbe = import.meta.env.DEV
    ? installRenderProbe({
        renderer,
        scene,
        camera: rig.camera,
        focus: rig.focus,
        target: window,
      })
    : undefined;

  // ResizeObserver covers window resizes and orientation changes alike,
  // including the initial layout pass.
  const observer = new ResizeObserver(() => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    rig.resize(width / height);
  });
  observer.observe(container);

  // The child-visible boot overlay goes up before any async work starts, so the
  // first thing on screen is a calm, icon-only promise that something is
  // happening. It owns the loading and failed presentations; the state that
  // decides between them is the tested `bootStatus` contract.
  const boot = createBootStatus(() => {
    // Exactly one full-page reload: `retry()` only lets a tap through from the
    // failed phase, and it moves straight to `retrying` before calling us.
    window.location.reload();
  });
  const overlay = createBootOverlay({
    onRetry: () => void boot.retry(),
    // A tap during loading squashes the toy; the lifecycle decides whether the
    // child is still owed an answer.
    onTouch: () => boot.acknowledgeTouch(),
  });
  document.body.append(overlay.element);

  // Sound waits for a gesture. The context and its samples are prepared up
  // front so the very first tap has something to play; only `unlock` below
  // makes any of it audible.
  const audio = createAudioEngine();

  // The parent preferences, loaded once at boot: sound, helper hand and calm
  // motion live in one versioned on-device record, and this store is the only
  // writer (FR-1). Reaching `localStorage` itself can throw in locked-down
  // webviews, so the store is built over whatever this page can offer — an
  // absent or refusing storage simply means the session runs on defaults in
  // memory, exactly like the install hint's session storage below.
  let preferenceStorage: PreferenceStorage | null = null;
  try {
    preferenceStorage = window.localStorage;
  } catch {
    preferenceStorage = null;
  }
  const preferences = createParentPreferenceStore({
    storage: preferenceStorage,
    prefersReducedMotion: () =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const savedPreferences = preferences.preferences();
  // Saved sound applies before the first gesture unlocks anything: the engine
  // remembers the mute and births silent when it is locked.
  audio.setMuted(!savedPreferences.sfx);

  // The overlay sits on top of the canvas while loading, so the first gesture
  // a child makes belongs to the overlay rather than the world. Unlock from the
  // first pointerdown anywhere in the page, and only the first one, so that tap
  // still starts the audio context.
  const onFirstGesture = (): void => {
    void audio.unlock();
  };
  window.addEventListener('pointerdown', onFirstGesture, { once: true });

  void loadSamples(
    audio,
    // Object.entries widens every key to `string`; SOUND_MODELS keys are the
    // closed SampledSound union, so the assertion restores what the record knows.
    Object.entries(SOUND_MODELS) as [SampledSound, string][],
  );

  // The vehicle HUD only exists once the models are in, but the controller's
  // port has to be there from the first frame. These closures are that seam:
  // until the real buttons arrive they are no-ops, exactly as the `hud?.`
  // guards were.
  let hud: VehicleHud | undefined;
  const hudPort: GameHud = {
    setActive: (id) => hud?.setActive(id),
    setAbilityBusy: (busy) => hud?.setAbilityBusy(busy),
    setAbilityVisible: (visible) => hud?.setAbilityVisible(visible),
    setPolicePulse: (pulsing) => hud?.setPolicePulse(pulsing),
    setPending: (id) => hud?.setPending(id),
    setErrandAvailable: (available) => hud?.setErrandAvailable(available),
  };

  // Dev-only, and dropped from production builds: `?calmGap=2` shortens the
  // gap so a manual walkthrough can see all four missions back to back
  // instead of waiting the shipped 60-90s between each. The controller reads
  // it as data, so `window` and `import.meta` never reach its tests.
  const calmGap = import.meta.env.DEV
    ? calmGapOverride(window.location.search)
    : undefined;

  // The controller owns the world; everything below is the edge that wires it
  // to the page.
  const game = createGame({
    audio,
    hud: hudPort,
    scene,
    camera: {
      facing: rig.camera,
      setTarget: (point) => rig.setTarget(point),
      followSun: (focus) => followSun(focus),
    },
    grid,
    calmGap,
  });
  // The saved helper choice is boot state like any other: the input router
  // starts enabled, so a returning family starts with the hand they chose.
  game.setHelperEnabled(savedPreferences.helper);

  // The parent settings, and the only way in: a three-second hold on the gear.
  const gate = createHoldGate();
  // The calm fan-out, filled in once the panel exists: one call pushes the
  // effective calm state to the game, the camera rig and the panel painting.
  let applyCalm: (calm: boolean) => void = () => {};
  const panel = createParentPanel({
    // Every writer goes through the one store (FR-3): the panel has already
    // painted its own flip, so each branch persists the choice and pushes the
    // settled state to the surfaces that did not flip.
    onToggle: (id, on) => {
      if (id === 'sfx') {
        const settled = preferences.update({ sfx: on });
        audio.setMuted(!settled.sfx);
        hud?.setMuted(!settled.sfx);
        return;
      }
      if (id === 'helper') {
        preferences.update({ helper: on });
        game.setHelperEnabled(on);
        return;
      }
      // A calm flip is the first saved calm choice: from here on the saved
      // answer outranks the OS setting (FR-4).
      const settled = preferences.update({ calm: on });
      applyCalm(settled.calm);
    },
  });
  // The panel is created at its default painting (everything on), so a saved
  // choice has to be painted in before a parent ever opens it.
  panel.setToggle('sfx', savedPreferences.sfx);
  panel.setToggle('helper', savedPreferences.helper);
  panel.setToggle('calm', savedPreferences.calm);
  document.body.append(panel.element);
  applyCalm = (calm) => {
    game.setCalmEnabled(calm);
    rig.setCalm(calm);
    panel.setToggle('calm', calm);
  };
  applyCalm(savedPreferences.calm);
  panel.element.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
    gate.press();
  });
  // While no calm choice is saved, the OS reduced-motion setting governs —
  // including changing under us — so follow it live until a parent chooses
  // otherwise; after the first save the stored answer stands (FR-4).
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.addEventListener('change', () => {
    if (preferences.savedCalm() !== null) {
      return;
    }
    applyCalm(preferences.preferences().calm);
  });

  // Any way the press can end counts as letting go: lifting, the system
  // cancelling it, or the finger sliding off the gear.
  for (const ending of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
    panel.element.addEventListener(ending, () => {
      gate.release();
      panel.setHoldProgress(0);
    });
  }

  // The one-time nudge to put the game on the home screen: session-scoped, and
  // never shown to someone already playing from the home screen.
  const installHint = createInstallHint(platformFrom(navigator.userAgent));
  let hinted = false;
  try {
    hinted = window.sessionStorage.getItem(HINT_SESSION_KEY) !== null;
  } catch {
    // Safari in private mode refuses sessionStorage. A hint is not worth a throw.
    hinted = false;
  }
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari exposes `navigator.standalone`; lib.dom does not type it, so
    // the assertion is the only way to read the flag the platform sets.
    (navigator as { readonly standalone?: boolean }).standalone === true;
  if (shouldShowHint({ installed, hintedThisSession: hinted })) {
    try {
      window.sessionStorage.setItem(HINT_SESSION_KEY, 'yes');
    } catch {
      // As above: the hint has still been shown.
    }
    document.body.append(installHint.element);
    installHint.show();
  }

  // The loop starts as soon as the controller returns, so the sky is on screen
  // while the models stream in. Its stop handle is kept for the failure path.
  const stopRenderLoop = startRenderLoop(
    renderer,
    scene,
    rig.camera,
    ({ delta }) => advance(delta),
    renderProbe?.afterRender,
  );

  // One boundary catches both boot gates: a failure anywhere in the town,
  // traffic, or hero-model mount lands the child on the retry icon instead of a
  // blank screen or a console-only stack.
  try {
    // The car and its motor arrive only once the town has been measured, because
    // the hitboxes *are* the mounted art. Until then the loop just holds the sky.
    await game.driven;
    rig.snapTo(spawn);

    // The hero model is the last thing to arrive, and until it does the world
    // is not ready to be played, so wait for it before handing the child any of
    // the controls.
    await game.ready;

    // Only now does play start. The overlay is still on top, so every tap that
    // arrived while loading was answered by the loading icon and none of them
    // became a queued route, honk, mission claim, or vehicle selection.
    //
    // A ready boot is the only thing that clears the overlay. An optional sample
    // that fails later cannot pull a ready game back into failure, and a settled
    // failure keeps its retry icon up rather than blanking the screen.
    if (boot.markReady()) {
      overlay.dispose();
    }

    // Every tap is answered: a destination becomes a route the car drives, and a
    // tap under the car is a honk (its squish and sound joins the feedback pass).
    // Taps that arrive while a route is running simply replace it.
    const router = createInputRouter({
      camera: rig.camera,
      grid,
      getCarPosition: () => game.carPosition(),
    });
    renderer.domElement.addEventListener('pointerdown', (event) => {
      // Any touch at all is a kid playing, so the hand restarts its patience.
      game.noteActivity();
      const rect = renderer.domElement.getBoundingClientRect();
      const command = router.tapAt(ndcFromPoint(event.clientX, event.clientY, rect));
      if (command.kind === 'honk') {
        game.honk(command.at);
        return;
      }
      if (!router.isCurrent(command)) {
        return;
      }
      void game.tapAt(command.target, command.landed);
    });

    const hudControls = createVehicleHud({
      onSelect: (id) => {
        void game.selectVehicle(id);
      },
      onAbility: () => game.pressAbility(),
      // The HUD speaker is a writer too (FR-3): it has painted its own flip,
      // so persist through the store, drive the audio engine and repaint the
      // panel's sound toggle to match.
      onMute: (muted) => {
        const settled = preferences.update({ sfx: !muted });
        audio.setMuted(!settled.sfx);
        panel.setToggle('sfx', settled.sfx);
      },
      onErrand: () => game.callErrandNow(),
    });
    hud = hudControls;
    document.body.append(hudControls.element);
    // One call: `setActive` records the committed vehicle, which is what the
    // ability button is derived from.
    hudControls.setActive(game.activeVehicle());
    // The bell, likewise, is synced at creation rather than left to the first
    // publish: it is painted visible by default, and a slow boot can have an
    // errand running before the HUD exists — the town would show a bell over
    // a busy town for the frame before `tickPacers` corrects it.
    hudControls.setErrandAvailable(!game.world.missions.isBusy());
    // The speaker, likewise: the HUD is born unmuted and created after the
    // panel and the audio engine, so its painted speaker is synced here too —
    // the one creation-order hazard (FR-2) a saved mute would otherwise show
    // as sound-on for the first frame a child could tap.
    hudControls.setMuted(!savedPreferences.sfx);
  } catch (error) {
    // A failed initial load is a dead end by design, so clean up the things that
    // keep the page alive behind the retry icon: no ticking loop, no resize
    // work, no open audio graph, and no live listeners or frozen cards. The
    // overlay itself stays up and owns the single reload. There is no
    // child-facing text anywhere in this path.
    //
    // The child never sees a console, but the grown-up troubleshooting route in
    // docs/cloudflare-pages.md does, and a 404 is not the only way this can fail:
    // a GLB that downloads cleanly and then fails to parse logs nothing on its
    // own. Record it here so that route is not a dead end.
    console.error('Tiny Town Explorers failed to start', error);
    stopRenderLoop();
    observer.disconnect();
    // The first-gesture unlock is `once`, so on the usual failure — a bad model
    // before the child has touched anything — it is still registered. Leaving it
    // would run `unlock()` on the retry tap and rebuild a fresh AudioContext on
    // an engine that was just disposed.
    window.removeEventListener('pointerdown', onFirstGesture);
    audio.dispose();
    // The loop has stopped, so anything the frame used to animate would freeze
    // on screen. Put the parent controls and the one-time install nudge away and
    // let the retry icon be the only thing left to look at.
    panel.dispose();
    installHint.dismiss();
    if (boot.markFailed()) {
      overlay.setPhase('failed');
    }
  }

  /**
   * One frame of the whole game, in the order the pieces depend on it. Named
   * rather than inlined so the loop and any verification drive the same code.
   */
  function advance(delta: number): void {
    // The game frame: the world, the car, and the town's own story.
    game.advance(delta);
    // The gear fills its ring while it is held, and the settings open on the
    // frame the hold completes - once, however long the finger stays down.
    if (gate.isHolding()) {
      panel.setHoldProgress(gate.progress());
    }
    if (gate.update(delta)) {
      gate.release();
      panel.setHoldProgress(0);
      panel.show();
    }
    installHint.update(delta);
    // The rig eases last, after the game frame, so the camera never lags.
    rig.update(delta);
  }
}

await main();
