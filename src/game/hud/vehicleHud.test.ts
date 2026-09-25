// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest';
import { VEHICLE_IDS, type VehicleId } from '../vehicle/vehicleSystem';
import { createVehicleHud } from './vehicleHud';

/**
 * The vehicle switcher's answer to a tap.
 *
 * This file exists because of a review finding. The pending answer's ability
 * button used to be *pushed* — raised on the tap, never rewound — and two
 * reachable states left it naming a truck nobody was driving: a failed switch,
 * and a superseding commit. Both are invisible from `game.test.ts`, because the
 * controller calling `hud.setAbility('fire')` when fire commits is correct; the
 * bug was entirely in how this module interpreted the pair. `vehicleHud.ts` had
 * no test at all, so nothing could have caught it.
 */
describe('the pending answer to a switch tap', () => {
  /** A HUD with no-op wiring; these tests are about painted state, not clicks. */
  function hud() {
    return createVehicleHud({
      onSelect: vi.fn(),
      onAbility: vi.fn(),
      onErrand: vi.fn(),
      onMute: vi.fn(),
    });
  }

  /** The vehicle whose colour and icon the ability button is currently wearing. */
  function abilityShows(view: ReturnType<typeof hud>): VehicleId | undefined {
    return VEHICLE_IDS.find((id) =>
      view.element
        .querySelector('.hud-button--ability')
        ?.classList.contains(`hud-button--${id}`),
    );
  }

  /** The button currently wearing the pending ring, if any. */
  function pendingButton(view: ReturnType<typeof hud>): VehicleId | undefined {
    return VEHICLE_IDS.find((id) =>
      view.element.querySelector(`.hud-button--${id}`)?.classList.contains('is-pending'),
    );
  }

  it('rings the tapped button and points the ability at it', () => {
    const view = hud();
    view.setActive('fire');
    view.setPending('police');

    expect(pendingButton(view)).toBe('police');
    expect(abilityShows(view)).toBe('police');
  });

  it('leaves the active ring where the committed vehicle put it', () => {
    const view = hud();
    view.setActive('fire');
    view.setPending('police');

    // "Asked for" and "driving" stay two readable things, which is the whole
    // reason the ring is drawn outside the active one.
    const fire = view.element.querySelector('.hud-button--fire');
    expect(fire?.classList.contains('is-active')).toBe(true);
    expect(fire?.classList.contains('is-pending')).toBe(false);
  });

  it('returns the ability to the driving truck when a switch fails', () => {
    const view = hud();
    view.setActive('fire');
    view.setPending('police');
    // The commit that would normally follow never happens, so the withdrawal
    // is the only thing that can put the button back.
    view.setPending(undefined);

    expect(pendingButton(view)).toBeUndefined();
    expect(abilityShows(view)).toBe('fire');
  });

  it('keeps the newest tap on the ability button when an older one commits', () => {
    const view = hud();
    view.setPending('police');
    // A superseded request commits and publishes its own trick...
    view.setActive('fire');

    // ...but the newest tap still owns the ring, so it must still own the
    // ability button, or the HUD names two different trucks at once.
    expect(pendingButton(view)).toBe('police');
    expect(abilityShows(view)).toBe('police');
  });

  it('settles on the newest vehicle once the switch lands', () => {
    const view = hud();
    view.setActive('fire');
    view.setPending('police');
    view.setActive('police');
    view.setPending(undefined);

    expect(pendingButton(view)).toBeUndefined();
    expect(abilityShows(view)).toBe('police');
  });

  it('marks the answer for assistive tech without adding visible text', () => {
    const view = hud();
    view.setPending('garbage');

    const garbage = view.element.querySelector('.hud-button--garbage');
    const fire = view.element.querySelector('.hud-button--fire');
    expect(garbage?.getAttribute('aria-busy')).toBe('true');
    expect(fire?.getAttribute('aria-busy')).toBe('false');

    view.setPending(undefined);
    expect(garbage?.getAttribute('aria-busy')).toBe('false');
    // The zero-text pillar: the answer is a class and an attribute, never a
    // string the child could have to read.
    expect(view.element.textContent?.trim()).toBe('');
  });

  it('keeps the committed vehicle owning the ability when nothing is pending', () => {
    const view = hud();
    view.setActive('garbage');

    expect(abilityShows(view)).toBe('garbage');
    expect(pendingButton(view)).toBeUndefined();
  });
});

/**
 * The errand bell: the one control a child can use to make the town offer
 * something, instead of waiting to be offered one.
 *
 * It is the only button here that does not survive its own press, so most of
 * this is about the order of two things — the answer, and the disappearance —
 * and about not letting the disappearance become a second writer of a state the
 * controller publishes every frame.
 */
describe('the errand bell', () => {
  function hud(onErrand = vi.fn()) {
    return {
      onErrand,
      view: createVehicleHud({
        onSelect: vi.fn(),
        onAbility: vi.fn(),
        onMute: vi.fn(),
        onErrand,
      }),
    };
  }

  /** The bell itself, which is the only control in its own group. */
  function bell(view: ReturnType<typeof createVehicleHud>): HTMLButtonElement {
    const button = view.element.querySelector<HTMLButtonElement>('.hud-button--errand');
    if (button === null) {
      throw new Error('the errand bell is not in the DOM');
    }
    return button;
  }

  it('is a button with an icon, an aria-label, and nothing a child must read', () => {
    const { view } = hud();
    const button = bell(view);

    expect(button.type).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('ask the town for something to do');
    expect(button.querySelector('svg')).not.toBeNull();
    // The zero-text pillar, and the single most important assertion in this
    // describe: a bell that says "HELP" would teach the child that the game
    // expects reading.
    expect(view.element.textContent?.trim()).toBe('');
  });

  it('sits in a group of its own, ahead of the four vehicle buttons', () => {
    const { view } = hud();
    const group = bell(view).parentElement;
    const row = view.element.querySelector('.hud-vehicles');

    // Its own group, so the four vehicles keep reading as one row rather than
    // becoming five things in a line.
    expect(group).not.toBeNull();
    expect(group).not.toBe(row);
    expect(group?.querySelectorAll('.hud-button')).toHaveLength(1);
    // Ahead of the row, which is what puts it on the left without touching the
    // row's own markup.
    const order = [...view.element.children];
    expect(order.indexOf(group as Element)).toBeLessThan(order.indexOf(row as Element));
  });

  it('shows while the town is idle and withdraws when the town is busy', () => {
    const { view } = hud();

    // Available on creation: the town is idle at boot, and a bell that appeared
    // a frame later would be a small unasked-for surprise.
    expect(bell(view).classList.contains('is-hidden')).toBe(false);

    view.setErrandAvailable(false);
    expect(bell(view).classList.contains('is-hidden')).toBe(true);
    view.setErrandAvailable(true);
    expect(bell(view).classList.contains('is-hidden')).toBe(false);
  });

  it('paints the two states as classes, never as inline styles', () => {
    const { view } = hud();
    view.setErrandAvailable(false);

    // The house styles by class, per `index.html`. An inline style here would
    // be the only such style in the file and would beat every later rule.
    expect(bell(view).getAttribute('style')).toBeNull();
    expect(bell(view).className).toContain('is-hidden');
  });

  it('answers the tap in the same turn, and is gone before anything can await', () => {
    const { onErrand, view } = hud();

    bell(view).dispatchEvent(new Event('click'));

    // Both assertions are synchronous on purpose. There is no `await` in the
    // handler, so by the time `dispatchEvent` returns the town has been asked
    // and the button has already left. A handler that awaited anything would
    // leave this first line failing instead of passing late.
    expect(onErrand).toHaveBeenCalledOnce();
    expect(bell(view).classList.contains('is-hidden')).toBe(true);
  });

  it('takes every one of four mashed taps, and does not guard the second', () => {
    const { onErrand, view } = hud();

    for (let press = 0; press < 4; press += 1) {
      bell(view).dispatchEvent(new Event('click'));
    }

    // Four reports and one errand. The button deliberately does not count taps
    // or swallow the third: one-ask-one-errand is the pacer's rule, already
    // tested there, and a second guard here would be a second writer of it.
    expect(onErrand).toHaveBeenCalledTimes(4);
  });

  it('comes back once the errand its tap asked for has finished', () => {
    const { view } = hud();

    bell(view).dispatchEvent(new Event('click'));
    expect(bell(view).classList.contains('is-hidden')).toBe(true);

    // The errand the ask produced. The bell is already down and stays down —
    // this publish is the town catching up with the button, not a second
    // withdrawal of the bell's own.
    view.setErrandAvailable(false);
    expect(bell(view).classList.contains('is-hidden')).toBe(true);

    // The errand is over. This is also where the ask is spent: a press that
    // asked for something now demonstrably has its errand, so the bell is
    // allowed to be offered again.
    view.setErrandAvailable(true);
    expect(bell(view).classList.contains('is-hidden')).toBe(false);
  });

  it('cannot be stranded down by a press that never became an errand', () => {
    const { view } = hud();

    // The one race there is: the town takes an errand in the same frame the
    // press lands, so the ask is dropped by the pacer's busy gate and no errand
    // is ever drawn from it. The town going busy is what spends the press.
    bell(view).dispatchEvent(new Event('click'));
    view.setErrandAvailable(false);
    view.setErrandAvailable(true);

    expect(bell(view).classList.contains('is-hidden')).toBe(false);
  });

  it('leaves the other six controls exactly as they were', () => {
    const { view } = hud();
    const row = view.element.querySelector('.hud-vehicles');

    // Six controls and a new group, not seven in one row: the row still holds
    // the four vehicles, and the ability and mute buttons are still their own
    // elements rather than having been absorbed.
    expect(row?.querySelectorAll('.hud-button')).toHaveLength(4);
    expect(view.element.querySelector('.hud-button--ability')).not.toBeNull();
    expect(view.element.querySelector('.hud-button--mute')).not.toBeNull();
    expect(view.element.querySelectorAll('.hud-button')).toHaveLength(7);

    // And asking for an errand has not dimmed, hidden, or otherwise touched any
    // of them.
    bell(view).dispatchEvent(new Event('click'));
    expect(view.element.querySelector('.hud-button--ability')?.className).not.toContain(
      'is-hidden',
    );
    expect(
      view.element.querySelector('.hud-button--fire')?.classList.contains('is-active'),
    ).toBe(false);
  });
});

/**
 * The rest of the switcher's job, pinned for the same reason: lifting this file
 * out of the coverage exclusion means its behaviour is now measured, and a mute
 * button that silently stopped working is precisely the regression that
 * measurement is for.
 */
describe('the vehicle switcher controls', () => {
  function hud() {
    return createVehicleHud({
      onSelect: vi.fn(),
      onAbility: vi.fn(),
      onErrand: vi.fn(),
      onMute: vi.fn(),
    });
  }

  /** Clicks through the DOM, the way a child's finger does. */
  function click(view: ReturnType<typeof hud>, selector: string): void {
    const button = view.element.querySelector(selector);
    if (button === null) {
      throw new Error(`no control matched ${selector}`);
    }
    button.dispatchEvent(new Event('click'));
  }

  it('reports the vehicle a tap chose', () => {
    const onSelect = vi.fn();
    const view = createVehicleHud({
      onSelect,
      onAbility: vi.fn(),
      onMute: vi.fn(),
      onErrand: vi.fn(),
    });

    click(view, '.hud-button--iceCream');
    click(view, '.hud-button--police');

    expect(onSelect).toHaveBeenNthCalledWith(1, 'iceCream');
    expect(onSelect).toHaveBeenNthCalledWith(2, 'police');
  });

  it('reports the ability press and the mute press', () => {
    const onAbility = vi.fn();
    const onMute = vi.fn();
    const view = createVehicleHud({
      onSelect: vi.fn(),
      onAbility,
      onMute,
      onErrand: vi.fn(),
    });

    click(view, '.hud-button--ability');
    expect(onAbility).toHaveBeenCalledOnce();

    const mute = view.element.querySelector('.hud-button--mute');
    click(view, '.hud-button--mute');
    expect(onMute).toHaveBeenNthCalledWith(1, true);
    expect(mute?.classList.contains('is-muted')).toBe(true);
    click(view, '.hud-button--mute');
    expect(onMute).toHaveBeenNthCalledWith(2, false);
    expect(mute?.classList.contains('is-muted')).toBe(false);
  });

  it('dims the ability button while a burst is playing', () => {
    const view = hud();
    const ability = view.element.querySelector('.hud-button--ability');

    view.setAbilityBusy(true);
    expect(ability?.classList.contains('is-busy')).toBe(true);
    view.setAbilityBusy(false);
    expect(ability?.classList.contains('is-busy')).toBe(false);
  });

  it('hides the ability button out of range, and brings it back', () => {
    const view = hud();
    const ability = view.element.querySelector('.hud-button--ability');

    view.setAbilityVisible(false);
    expect(ability?.classList.contains('is-hidden')).toBe(true);
    view.setAbilityVisible(true);
    expect(ability?.classList.contains('is-hidden')).toBe(false);
  });

  it('pulses the police button while the town waits for the siren', () => {
    const view = hud();
    const police = view.element.querySelector('.hud-button--police');

    view.setPolicePulse(true);
    expect(police?.classList.contains('is-pulsing')).toBe(true);
    view.setPolicePulse(false);
    expect(police?.classList.contains('is-pulsing')).toBe(false);
  });

  it('mutes from the edge as well as from its own button', () => {
    const view = hud();
    const mute = view.element.querySelector('.hud-button--mute');

    // The parent panel's toggle arrives here, and it must reach the same state
    // the button's own click would have produced.
    view.setMuted(true);
    expect(mute?.classList.contains('is-muted')).toBe(true);
    view.setMuted(false);
    expect(mute?.classList.contains('is-muted')).toBe(false);
  });

  it('takes its controls out of the page when disposed', () => {
    const view = hud();
    view.element.remove();
    expect(view.element.parentNode).toBeNull();

    view.dispose();
    expect(view.element.parentNode).toBeNull();
  });
});
