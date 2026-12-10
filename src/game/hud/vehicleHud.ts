/**
 * The vehicle switcher: four chunky buttons and a mute, drawn in DOM rather
 * than in the 3D scene.
 *
 * DOM because these are the only controls in the game and every other option
 * costs more for less: buttons keep native touch targeting, the browser's own
 * hit-testing and accessible roles for free, while a three.js overlay would
 * have to reimplement all three. Nothing here carries text — each button is an
 * icon a pre-reader can tell apart at a glance, and the vehicle's own colour.
 *
 * Layout and paint live in `index.html` (the project styles DOM by class, never
 * by id); this module only builds the elements and owns their state.
 */
import { VEHICLE_IDS, type VehicleId } from '../vehicle/vehicleSystem';

/** Chunky single-colour glyphs, readable at a glance and at 48px. */
const ICONS: Readonly<Record<VehicleId, string>> = {
  fire: '<path d="M12 2.5c.4 3.4-3.5 4.6-3.5 8.2a4.6 4.6 0 0 0 9.2 0c0-3.6-3.9-4.8-3.5-8.2-1 1.1-1.8 2.3-2.2 3.6z"/>',
  iceCream:
    '<path d="M7.4 10.4h9.2L12 21.4z"/><circle cx="12" cy="6.6" r="4.2"/><circle cx="8.8" cy="9.6" r="2.6"/><circle cx="15.2" cy="9.6" r="2.6"/>',
  garbage:
    '<path d="M6.2 8.6h11.6l-1.3 12.9H7.5z"/><rect x="4.6" y="4.6" width="14.8" height="2.9" rx="1.45"/><rect x="10" y="2.2" width="4" height="2.4" rx="1.2"/>',
  police:
    '<path d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.1l6.6-.9z"/>',
};

/** What the ability button does for each vehicle, in the same icon language. */
const ABILITY_ICONS: Readonly<Record<VehicleId, string>> = {
  fire: '<path d="M12 2.4c3.6 4.6 5.6 7.4 5.6 10.2a5.6 5.6 0 0 1-11.2 0c0-2.8 2-5.6 5.6-10.2z"/>',
  iceCream:
    '<path d="M7.4 10.4h9.2L12 21.4z"/><circle cx="12" cy="6.6" r="4.2"/><circle cx="8.8" cy="9.6" r="2.6"/><circle cx="15.2" cy="9.6" r="2.6"/>',
  garbage:
    '<path d="M10.6 2.6h2.8v9.2h3.4L12 18.2 7.2 11.8h3.4z"/><rect x="6" y="19.4" width="12" height="2.4" rx="1.2"/>',
  police:
    '<path d="M8.4 4.6h7.2l1.3 2.8H20v2.4h-2.1l-.4 1a6 6 0 0 1 .9 3.2v4.6H5.6v-4.6c0-1.2.4-2.3 1-3.2l-.5-1H4V6.8h3.2z"/><path d="M1.6 7.4a7 7 0 0 0 0 10.4M22.4 7.4a7 7 0 0 1 0 10.4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>',
};

/**
 * The errand bell's glyph: a hand-bell, which is the one shape in this file that
 * is not a vehicle, not a truck's trick, and not a warning. Deliberately not a
 * waving hand — that is the helper hand's meaning and the parent's toggle, and
 * a child who has been helped already knows what a hand means. Deliberately not
 * a star (the completion sparkle) and not a bang (an error, and this game has
 * none). The clapper is drawn as a gap under the bell rather than as a separate
 * part, so the glyph still reads as a bell at 48px rather than as a lump.
 */
const ERRAND_ICON =
  '<path d="M12 2.4a1.5 1.5 0 0 1 1.5 1.5v1.2h.9A4.6 4.6 0 0 1 19 9.7v5.6a1.3 1.3 0 0 1-1.3 1.3H6.3A1.3 1.3 0 0 1 5 15.3V9.7a4.6 4.6 0 0 1 4.6-4.6h.9V3.9A1.5 1.5 0 0 1 12 2.4z"/><path d="M12 18.4a2.2 2.2 0 0 0 2.2-2.2H9.8A2.2 2.2 0 0 0 12 18.4z"/>';

const MUTE_ON =
  '<path d="M3.6 9.2h3.8L12.6 5v14l-5.2-4.2H3.6z"/><path d="M15.4 9.4l6 5.6M21.4 9.4l-6 5.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>';
const MUTE_OFF =
  '<path d="M3.6 9.2h3.8L12.6 5v14l-5.2-4.2H3.6z"/><path d="M16 8.6a5.6 5.6 0 0 1 0 6.8M18.6 6.2a9 9 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>';

export interface VehicleHudOptions {
  /** A kid picked a vehicle. */
  readonly onSelect: (id: VehicleId) => void;
  /** A kid pressed the ability button. */
  readonly onAbility: () => void;
  /**
   * A kid pressed the errand bell: the town should offer something now. The
   * button is gone by the time this returns, so the callback owes the child
   * nothing visible itself — the errand appears on the next frame.
   */
  readonly onErrand: () => void;
  /** The mute was toggled; the engine applies it. */
  readonly onMute: (muted: boolean) => void;
}

export interface VehicleHud {
  readonly element: HTMLElement;
  /**
   * Light up the vehicle the kid is driving. Also the single writer of the
   * committed id, so the ability button has one owner rather than two call
   * sites that could disagree about which truck is driving.
   */
  setActive(id: VehicleId): void;
  /** Dim the ability button while its one-shot is running. */
  setAbilityBusy(busy: boolean): void;
  /** Show or hide the ability button; it doubles as the hose button. */
  setAbilityVisible(visible: boolean): void;
  /** FR6: pulse the police button while the town waits for the siren. */
  setPolicePulse(pulsing: boolean): void;
  /**
   * Answer a switch tap before its model has loaded: ring the tapped button in
   * its own colour and point the ability button at the same vehicle, so the HUD
   * never advertises a trick for a truck nobody is in. `undefined` withdraws the
   * answer and hands the ability button back to the committed vehicle.
   */
  setPending(id: VehicleId | undefined): void;
  /**
   * FR2: whether the town has an errand to hand out right now. Published every
   * frame by the controller, so this is a mirror and never a source.
   */
  setErrandAvailable(available: boolean): void;
  setMuted(muted: boolean): void;
  dispose(): void;
}

function icon(markup: string): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = markup;
  return svg;
}

export function createVehicleHud(options: VehicleHudOptions): VehicleHud {
  const element = document.createElement('div');
  element.className = 'hud';

  /**
   * The errand bell, alone in a group of its own. Its own group is the point:
   * the four vehicles below have learned to read as one row of "the things I
   * can drive", and a fifth circle at the end of that row would make the town
   * look like it had a fifth vehicle. To the left of the row it is plainly
   * something else.
   */
  const errandGroup = document.createElement('div');
  errandGroup.className = 'hud-errand';
  element.append(errandGroup);

  /**
   * Whether the bell is on screen: shown only when the town is idle *and* no
   * press is still waiting to be turned into an errand.
   *
   * Two facts, one answer, in the same spirit as `pendingId ?? committedId`
   * below. `setErrandAvailable` is the town's truth and arrives every frame;
   * `asked` is this button's own truth and lasts from one press to the next busy
   * frame. Keeping them apart is what stops the press from flickering — a local
   * withdrawal alone would be undone by the very next publish, sixteen
   * milliseconds later, and the child would see the bell blink.
   */
  let available = true;
  let asked = false;
  const paintErrand = (): void => {
    errandButton.classList.toggle('is-hidden', !available || asked);
  };

  const errandButton = document.createElement('button');
  errandButton.type = 'button';
  errandButton.className = 'hud-button hud-button--errand';
  // Not visible text: this names the button for assistive tech and nothing else.
  errandButton.setAttribute('aria-label', 'ask the town for something to do');
  errandButton.append(icon(ERRAND_ICON));
  errandGroup.append(errandButton);
  errandButton.addEventListener('click', () => {
    // Asked first, reported second. If `onErrand` throws, the press is still
    // spent and the bell cannot be stranded on screen over a town that will
    // never answer it.
    asked = true;
    paintErrand();
    options.onErrand();
  });

  const row = document.createElement('div');
  row.className = 'hud-vehicles';
  element.append(row);

  const buttons = new Map<VehicleId, HTMLButtonElement>();
  for (const id of VEHICLE_IDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `hud-button hud-button--${id}`;
    // Not visible text: this only names the button for assistive tech, so the
    // game stays textless for the child and reachable for everyone else.
    button.setAttribute('aria-label', `vehicle ${id}`);
    button.append(icon(ICONS[id]));
    button.addEventListener('click', () => options.onSelect(id));
    row.append(button);
    buttons.set(id, button);
  }

  // The ability is the only button that *does* something rather than choosing
  // something, so it is the biggest and it wears the active vehicle's colour.
  const abilityButton = document.createElement('button');
  abilityButton.type = 'button';
  abilityButton.className = 'hud-button hud-button--ability';
  abilityButton.setAttribute('aria-label', 'the vehicle does its thing');
  abilityButton.append(icon(ABILITY_ICONS[VEHICLE_IDS[0]]));
  abilityButton.addEventListener('click', () => options.onAbility());
  element.append(abilityButton);

  const muteButton = document.createElement('button');
  muteButton.type = 'button';
  muteButton.className = 'hud-button hud-button--mute';
  muteButton.setAttribute('aria-label', 'sound on or off');
  muteButton.append(icon(MUTE_OFF));
  element.append(muteButton);

  let muted = false;
  muteButton.addEventListener('click', () => {
    muted = !muted;
    muteButton.replaceChildren(icon(muted ? MUTE_ON : MUTE_OFF));
    muteButton.classList.toggle('is-muted', muted);
    options.onMute(muted);
  });

  /**
   * The vehicle whose trick the ability button is currently offering: the
   * pending one while a switch is answering, and the committed one otherwise.
   *
   * Derived rather than pushed, and that is the whole point. Pushing it left
   * two reachable states where the button named a truck nobody was driving: a
   * failed switch, which never re-publishes the committed vehicle's trick, and
   * a superseding commit, which publishes the older vehicle's trick over a newer
   * tap's ring. Both are now the same question asked in one place.
   */
  let pendingId: VehicleId | undefined;
  let committedId: VehicleId = VEHICLE_IDS[0];
  const paintAbility = (): void => {
    const shown = pendingId ?? committedId;
    for (const vehicle of VEHICLE_IDS) {
      abilityButton.classList.toggle(`hud-button--${vehicle}`, vehicle === shown);
    }
    abilityButton.replaceChildren(icon(ABILITY_ICONS[shown]));
  };

  return {
    element,
    setActive(id): void {
      // Recorded before the paint, so a pending answer still wins on the
      // ability button while the committed state owns the active ring.
      committedId = id;
      for (const [vehicle, button] of buttons) {
        button.classList.toggle('is-active', vehicle === id);
        button.setAttribute('aria-pressed', String(vehicle === id));
      }
      paintAbility();
    },
    setAbilityBusy(busy): void {
      abilityButton.classList.toggle('is-busy', busy);
    },
    setAbilityVisible(visible): void {
      abilityButton.classList.toggle('is-hidden', !visible);
    },
    setPolicePulse(pulsing): void {
      buttons.get('police')?.classList.toggle('is-pulsing', pulsing);
    },
    setPending(id): void {
      pendingId = id;
      for (const [vehicle, button] of buttons) {
        const pending = vehicle === id;
        button.classList.toggle('is-pending', pending);
        // Not visible text, and not the active state: this only tells assistive
        // tech the button is answering a tap that has not committed yet.
        button.setAttribute('aria-busy', String(pending));
      }
      // Repainted on withdrawal as well as on raise, which is what returns the
      // button to the car that is actually driving once a switch settles.
      paintAbility();
    },
    setErrandAvailable(next): void {
      available = next;
      if (!next) {
        // The town going busy is what spends a press, and it is the only event
        // guaranteed to follow one. A press that was dropped by the pacer's
        // busy gate — the one-frame race where the town took an errand as the
        // finger landed — still arrives here, and without this the bell would
        // stay down for the rest of the session, having asked for nothing.
        asked = false;
      }
      paintErrand();
    },
    setMuted(next): void {
      muted = next;
      muteButton.classList.toggle('is-muted', muted);
      muteButton.replaceChildren(icon(muted ? MUTE_ON : MUTE_OFF));
    },
    dispose(): void {
      element.remove();
    },
  };
}
