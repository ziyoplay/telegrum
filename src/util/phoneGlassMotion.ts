import { clamp, lerp } from './math';

export type Spring = { value: number; velocity: number };

// Of the lens in the tab bar of iOS 26: it stretches while it speeds up and flattens while it slows down
const FULL_FLEX_ACCELERATION = 2500; // px per s²
const FLEX_LIMITS = { min: 0.75, max: 1.15 };
const FLEX_RESPONSE = 0.45;
const FLEX_DAMPING = 0.56;
const MAX_STEP = 1 / 240;

export function createSpring(value = 0): Spring {
  return { value, velocity: 0 };
}

/** `response` is the period in seconds, `damping` of 1 stops without a bounce */
export function stepSpring(spring: Spring, target: number, response: number, damping: number, deltaTime: number) {
  const frequency = (2 * Math.PI) / response;
  for (let left = deltaTime; left > 0; left -= MAX_STEP) {
    const step = Math.min(left, MAX_STEP);
    spring.velocity += (frequency ** 2 * (target - spring.value) - 2 * damping * frequency * spring.velocity) * step;
    spring.value += spring.velocity * step;
  }
}

export function getIsSettled(spring: Spring, target: number, tolerance: number) {
  return Math.abs(spring.value - target) < tolerance && Math.abs(spring.velocity) < tolerance * 10;
}

/** Follows the finger less and less, up to `limit` */
export function rubberBand(distance: number, limit: number) {
  return limit * Math.tanh(distance / (limit * 3));
}

/** How a moving shape is stretched along and across the movement */
export type Jelly = { along: Spring; across: Spring; speed: number; acceleration: number };

export function createJelly(): Jelly {
  return {
    along: createSpring(1), across: createSpring(1), speed: 0, acceleration: 0,
  };
}

export function stepJelly(jelly: Jelly, velocity: number, deltaTime: number) {
  const weight = 1 - 0.7 ** (deltaTime * 120);
  const speed = lerp(jelly.speed, Math.abs(velocity), weight);
  jelly.acceleration = lerp(jelly.acceleration, (speed - jelly.speed) / deltaTime, weight);
  jelly.speed = speed;

  const force = clamp(jelly.acceleration / FULL_FLEX_ACCELERATION, -1, 1);
  const { min, max } = FLEX_LIMITS;
  const grow = 1 + Math.abs(force) * (max - 1);
  const shrink = 1 - Math.abs(force) * (1 - min);
  stepSpring(jelly.along, force > 0 ? grow : shrink, FLEX_RESPONSE, FLEX_DAMPING, deltaTime);
  stepSpring(jelly.across, force > 0 ? shrink : grow, FLEX_RESPONSE, FLEX_DAMPING, deltaTime);
}

export function getIsJellySettled({ along, across }: Jelly) {
  return getIsSettled(along, 1, 0.001) && getIsSettled(across, 1, 0.001);
}
