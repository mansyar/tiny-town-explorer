// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createParentPanel } from './parentPanel';
import type { PanelToggleId } from './parentPanelTypes';

function panel(): ReturnType<typeof createParentPanel> & {
  readonly onToggle: ReturnType<typeof vi.fn>;
} {
  const onToggle = vi.fn<(id: PanelToggleId, on: boolean) => void>();
  return Object.assign(createParentPanel({ onToggle }), { onToggle });
}

function toggle(view: ReturnType<typeof panel>, id: PanelToggleId): HTMLElement {
  const button = view.element.querySelector(`.panel-toggle--${id}`);
  if (button === null) {
    throw new Error(`missing panel toggle ${id}`);
  }
  return button as HTMLElement;
}

describe('parent panel toggles', () => {
  it('paints three icon-only toggles and no visible words', () => {
    const view = panel();
    for (const id of ['sfx', 'helper', 'calm'] as const) {
      const button = toggle(view, id);
      expect(button.querySelector('svg')).not.toBeNull();
      expect(button.textContent?.trim()).toBe('');
    }
    // Nothing in the whole panel carries a painted word.
    expect(view.element.textContent?.trim()).toBe('');
  });

  it('names each control for assistive tech only', () => {
    const view = panel();
    expect(toggle(view, 'sfx').getAttribute('aria-label')).toBe('sound on or off');
    expect(toggle(view, 'helper').getAttribute('aria-label')).toBe(
      'helper hand on or off',
    );
    expect(toggle(view, 'calm').getAttribute('aria-label')).toBe('calm motion on or off');
  });

  it('reports a flip on click and paints the new state', () => {
    const view = panel();
    view.setToggle('calm', false);
    toggle(view, 'calm').click();

    expect(view.onToggle).toHaveBeenCalledWith('calm', true);
    expect(toggle(view, 'calm').classList.contains('is-off')).toBe(false);
    expect(toggle(view, 'calm').getAttribute('aria-pressed')).toBe('true');

    toggle(view, 'calm').click();
    expect(view.onToggle).toHaveBeenLastCalledWith('calm', false);
    expect(toggle(view, 'calm').classList.contains('is-off')).toBe(true);
  });

  it('syncs an outside writer through setToggle', () => {
    const view = panel();
    view.setToggle('sfx', false);
    expect(toggle(view, 'sfx').classList.contains('is-off')).toBe(true);
    expect(toggle(view, 'sfx').getAttribute('aria-pressed')).toBe('false');

    // The next click therefore reports sound back on: the HUD speaker and the
    // panel toggle are one state, whichever surface flipped it (FR-3).
    toggle(view, 'sfx').click();
    expect(view.onToggle).toHaveBeenCalledWith('sfx', true);
  });
});
