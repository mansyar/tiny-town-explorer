import { describe, expect, it } from 'vitest';
import {
  cappedGain,
  DING_STEPS,
  dingSchedule,
  hornSchedule,
  JINGLE_STEPS,
  jingleSchedule,
  MASTER_GAIN_CAP,
  sampledSoundFor,
  sirenSchedule,
  splooshSchedule,
} from './audioEngine';

describe('the kid-safe ceiling', () => {
  it('leaves a quiet request alone and clips a loud one', () => {
    expect(cappedGain(0.1)).toBe(0.1);
    expect(cappedGain(1)).toBe(MASTER_GAIN_CAP);
    expect(cappedGain(100)).toBe(MASTER_GAIN_CAP);
  });

  it('never lets anything through at full scale', () => {
    expect(MASTER_GAIN_CAP).toBeLessThan(1);
  });

  it('treats a negative request as silence', () => {
    expect(cappedGain(-3)).toBe(0);
  });
});

describe('the jingle', () => {
  it('lays its notes out one after another from the start time', () => {
    const notes = jingleSchedule(10);
    expect(notes).toHaveLength(JINGLE_STEPS.length);
    expect(notes[0]?.at).toBe(10);
    for (let index = 1; index < notes.length; index += 1) {
      const previous = notes[index - 1];
      const note = notes[index];
      expect(note?.at).toBeCloseTo((previous?.at ?? 0) + (previous?.seconds ?? 0));
    }
  });

  it('keeps the melody it declares', () => {
    const notes = jingleSchedule(0);
    expect(notes.map((note) => note.frequency)).toEqual(
      JINGLE_STEPS.map((step) => step.frequency),
    );
    // Rising overall, so the jingle reads as a happy little fanfare.
    expect(notes[0]?.frequency).toBeLessThan(notes[notes.length - 1]?.frequency ?? 0);
  });

  it('runs its own length, so a caller knows when it is over', () => {
    const notes = jingleSchedule(0);
    const total = JINGLE_STEPS.reduce((sum, step) => sum + step.seconds, 0);
    const last = notes[notes.length - 1];
    expect((last?.at ?? 0) + (last?.seconds ?? 0)).toBeCloseTo(total);
  });
});

describe('the siren', () => {
  it('alternates two tones', () => {
    const tones = sirenSchedule(0, 4);
    expect(tones).toHaveLength(4);
    const [first, second] = tones;
    expect(first?.frequency).not.toBe(second?.frequency);
    expect(tones[0]?.frequency).toBe(tones[2]?.frequency);
    expect(tones[1]?.frequency).toBe(tones[3]?.frequency);
  });

  it('steps along in time from the start it was given', () => {
    const tones = sirenSchedule(5, 3);
    expect(tones[0]?.at).toBe(5);
    expect(tones[1]?.at).toBeCloseTo(5 + (tones[0]?.seconds ?? 0));
    expect(tones[2]?.at).toBeCloseTo(5 + 2 * (tones[0]?.seconds ?? 0));
  });

  it('schedules nothing for no cycles', () => {
    expect(sirenSchedule(0, 0)).toEqual([]);
  });
});

describe('the horn', () => {
  it('sounds two blares a beat apart', () => {
    const tones = hornSchedule(0);
    expect(tones).toHaveLength(4);
    const firstBlare = tones[0]?.at ?? -1;
    const secondBlare = tones[2]?.at ?? -1;
    expect(firstBlare).toBe(0);
    expect(secondBlare).toBeGreaterThan(firstBlare);
  });

  it('stacks two notes into each blare', () => {
    const tones = hornSchedule(0);
    expect(tones[0]?.frequency).not.toBe(tones[1]?.frequency);
    expect(tones[0]?.frequency).toBe(tones[2]?.frequency);
    expect(tones[1]?.frequency).toBe(tones[3]?.frequency);
    expect(tones[0]?.seconds).toBe(tones[1]?.seconds);
  });
});

describe('the sploosh', () => {
  it('drops a round little splash from the start time it was given', () => {
    const tones = splooshSchedule(3);
    expect(tones.length).toBeGreaterThan(1);
    expect(tones[0]?.at).toBe(3);
    // Falling away rather than rising like the jingle: the splash lands soft.
    for (let index = 1; index < tones.length; index += 1) {
      const previous = tones[index - 1];
      const tone = tones[index];
      expect(tone?.frequency).toBeLessThan(previous?.frequency ?? 0);
    }
  });

  it('steps its notes along in time and is over inside one soft beat', () => {
    const tones = splooshSchedule(0);
    for (let index = 1; index < tones.length; index += 1) {
      const previous = tones[index - 1];
      const tone = tones[index];
      expect(tone?.at).toBeCloseTo((previous?.at ?? 0) + (previous?.seconds ?? 0));
    }
    for (const tone of tones) {
      expect(tone.seconds).toBeGreaterThan(0);
    }
    const last = tones[tones.length - 1];
    expect((last?.at ?? 0) + (last?.seconds ?? 0)).toBeLessThan(0.6);
  });
});

describe('the errand bell', () => {
  it('rings two notes, rising, from the start time it was given', () => {
    const tones = dingSchedule(3);
    // Two notes and no more: this is the sound of an answer, and an answer that
    // takes a second to finish has stopped being an answer.
    expect(tones.length).toBe(2);
    expect(tones[0]?.at).toBe(3);
    // Rising, like the jingle and unlike the splash: a bell is struck upward.
    expect(tones[1]?.frequency ?? 0).toBeGreaterThan(tones[0]?.frequency ?? 0);
  });

  it('is over inside one beat, so it answers and gets out of the way', () => {
    const tones = dingSchedule(0);
    for (let index = 1; index < tones.length; index += 1) {
      const previous = tones[index - 1];
      const tone = tones[index];
      expect(tone?.at).toBeCloseTo((previous?.at ?? 0) + (previous?.seconds ?? 0));
    }
    for (const tone of tones) {
      expect(tone.seconds).toBeGreaterThan(0);
    }
    const last = tones[tones.length - 1];
    expect((last?.at ?? 0) + (last?.seconds ?? 0)).toBeLessThan(0.5);
  });

  it('sits above the jingle, so the bell is not mistaken for the truck', () => {
    // The town has to be able to tell "I asked and got one" from "the ice-cream
    // truck sang". Both are musical and both rise, so the separation is
    // deliberate rather than incidental: the bell is the highest voice in the
    // game and the shortest.
    const jingleTop = Math.max(...JINGLE_STEPS.map((step) => step.frequency));
    expect(Math.min(...DING_STEPS.map((step) => step.frequency))).toBeGreaterThan(
      jingleTop,
    );
    const jingleSeconds = JINGLE_STEPS.reduce((total, step) => total + step.seconds, 0);
    const dingSeconds = DING_STEPS.reduce((total, step) => total + step.seconds, 0);
    expect(dingSeconds).toBeLessThan(jingleSeconds / 2);
  });

  it('rings through the same voice path as every other synthesized sound', () => {
    // Not a test of the ding, exactly, but of the claim that it cannot be
    // quieter or louder than the horn by accident. `Tone[]` is the only thing
    // `scheduleTones` accepts, and `scheduleTones` is the only thing that
    // touches the graph, so a ding of this shape inherits the master cap, the
    // mute ramp and the suspended-before-unlock silence for free. Testing those
    // three per voice would be testing the graph nine times over — and a voice
    // that checked `muted` itself would be a second writer of mute state.
    const horn = hornSchedule(0);
    expect(Object.keys(dingSchedule(0)[0] ?? {}).sort()).toEqual(
      Object.keys(horn[0] ?? {}).sort(),
    );
  });
});

describe('matching ability events to sound', () => {
  it('reaches for a sample for the gulp and the cones', () => {
    expect(sampledSoundFor({ kind: 'gulp' })).toBe('gulp');
    expect(sampledSoundFor({ kind: 'cones' })).toBe('drop');
  });

  it('leaves the synthesized voices to the oscillator', () => {
    expect(sampledSoundFor({ kind: 'spray', seconds: 1.5 })).toBeUndefined();
    expect(sampledSoundFor({ kind: 'jingle' })).toBeUndefined();
    expect(sampledSoundFor({ kind: 'siren' })).toBeUndefined();
  });
});
