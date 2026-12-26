import { describe, expect, test } from 'vitest';

import { createJelly, createSpring, getIsSettled, rubberBand, stepSpring } from './phoneGlassMotion';

const FRAME = 1 / 60;

describe('phone glass motion', () => {
  test('a spring reaches its target, also after a dropped frame', () => {
    const spring = createSpring();
    stepSpring(spring, 100, 0.4, 0.8, 0.05);
    for (let i = 0; i < 90; i++) stepSpring(spring, 100, 0.4, 0.8, FRAME);

    expect(getIsSettled(spring, 100, 0.1)).toBe(true);
  });

  test('a shape stretches when it starts, flattens when it stops and gets its form back', () => {
    const jelly = createJelly();
    for (let i = 0; i < 6; i++) jelly.step(i * 200, FRAME);
    expect(jelly.along.value).toBeGreaterThan(1);
    expect(jelly.across.value).toBeLessThan(1);

    let minAlong = 1;
    for (let i = 0; i < 20; i++) {
      jelly.step(Math.max(0, 1000 - i * 200), FRAME);
      minAlong = Math.min(minAlong, jelly.along.value);
    }
    expect(minAlong).toBeLessThan(1);

    for (let i = 0; i < 180; i++) jelly.step(0, FRAME);
    expect(jelly.getIsSettled()).toBe(true);
  });

  test('moves both ways alike', () => {
    const left = createJelly();
    const right = createJelly();
    [100, 400, 900, 300, 0].forEach((velocity) => {
      left.step(-velocity, FRAME);
      right.step(velocity, FRAME);
    });

    expect(left.along.value).toBe(right.along.value);
  });

  test('a rubber band has a limit in both directions', () => {
    expect(rubberBand(10000, 12)).toBeCloseTo(12);
    expect(rubberBand(-10000, 12)).toBeCloseTo(-12);
  });
});
