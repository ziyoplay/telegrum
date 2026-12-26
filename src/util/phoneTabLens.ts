import type { Jelly, Spring } from './phoneGlassMotion';

import { requestMutation } from '../lib/fasterdom/fasterdom';
import { animate } from './animation';
import { clamp, lerp } from './math';
import {
  createJelly, createSpring, getIsJellySettled, getIsSettled, rubberBand, stepJelly, stepSpring,
} from './phoneGlassMotion';

export type TabLensElements = {
  bar: HTMLElement;
  // The mark under the open tab
  mark: HTMLElement;
  // The drop of glass over the tabs, with a larger copy of them inside
  drop: HTMLElement;
  liftedTabs: HTMLElement;
};
type Size = { width: number; height: number };
// The position is counted in tabs, so it does not depend on the width of the screen
type State = { position: Spring; lift: Spring; jelly: Jelly };
type Bar = { size: Size; animations: Animation[] };

const BAR_PADDING = 4;
// How far the lifted lens reaches past the tab, which is more than the padding, so it stands out of the bar
const LIFTED_INSET = 8;
const LIFTED_TAB_SCALE = 0.15;
const LIFTED_BAR_SCALE = 0.02;
const MIN_LIFT_MS = 220;
const MOVE_RESPONSE = 0.4;
const DRAG_RESPONSE = 0.12;
const LIFT_RESPONSE = 0.25;
const MAX_FRAME = 0.05;
const PLAN_STEP = 1 / 60;
const PLAN_LIMIT = 2; // s

// Every tab screen has a bar of its own. They share one lens, so it goes on moving when the screen changes
const bars = new Map<TabLensElements, Bar>();
let state = createState(0);
let target: number | undefined;
let tabCount = 1;
let isHeld = false;
let liftedAt = 0;
let isFollowing = false;
let lastTime = 0;
// Where the lens will be, step by step. It is known ahead, so the browser moves the lens on its own,
// and it does not stop while the next screen is being rendered
let plan: { states: State[]; startedAt: number } | undefined;

export function attachTabLens(elements: TabLensElements, count: number) {
  tabCount = count;
  const bar: Bar = { size: { width: 0, height: 0 }, animations: [] };
  bars.set(elements, bar);

  const observer = new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = elements.bar;
    if (!width) return;

    bar.size = { width, height };
    requestMutation(() => {
      if (getIsPlanRunning()) {
        play(elements, bar);
      } else {
        render(elements, bar, state);
      }
    });
  });
  observer.observe(elements.bar);

  return () => {
    observer.disconnect();
    bars.delete(elements);
  };
}

/** Moves the lens to a tab. The first one is shown at once */
export function setTabLensTarget(index: number) {
  if (isHeld || index === target) return;

  const isFirst = target === undefined;
  target = index;

  if (isFirst || !getIsAnimated()) {
    plan = undefined;
    state = createState(index);
    requestMutation(renderAll);
  } else {
    startPlan();
  }
}

/** The lens is lifted and follows the finger, `offset` is counted in tabs */
export function dragTabLens(offset: number) {
  const max = tabCount - 1;
  const inside = clamp(offset, 0, max);
  target = inside + rubberBand(offset - inside, 0.12);
  if (!getIsAnimated()) return;

  if (!isHeld) {
    isHeld = true;
    liftedAt = performance.now();
    takeStateFromPlan();
  }

  if (isFollowing) return;
  isFollowing = true;
  lastTime = performance.now();
  animate(follow, requestMutation);
}

export function releaseTabLens(index: number) {
  isHeld = false;
  target = undefined;
  if (!getIsAnimated()) {
    setTabLensTarget(index);
    return;
  }

  target = index;
  startPlan();
}

function getIsAnimated() {
  return !document.body.classList.contains('no-page-transitions');
}

function createState(index: number): State {
  return { position: createSpring(index), lift: createSpring(), jelly: createJelly() };
}

function step(current: State, isLifted: boolean, deltaTime: number) {
  const tabWidth = Math.max(0, ...Array.from(bars.values(), ({ size }) => getTabWidth(size)));
  stepSpring(
    current.position, target!, isHeld ? DRAG_RESPONSE : MOVE_RESPONSE, isHeld ? 1 : 0.8, deltaTime,
  );
  stepSpring(current.lift, Number(isLifted), LIFT_RESPONSE, 1, deltaTime);
  stepJelly(current.jelly, current.position.velocity * tabWidth, deltaTime);
}

function getIsStateSettled({ position, lift, jelly }: State, isLifted: boolean) {
  return getIsSettled(position, target!, 0.001) && getIsSettled(lift, Number(isLifted), 0.001)
    && getIsJellySettled(jelly);
}

function follow() {
  isFollowing = isHeld;
  if (!isHeld) return false;

  const now = performance.now();
  const deltaTime = clamp((now - lastTime) / 1000, 0.001, MAX_FRAME);
  lastTime = now;

  step(state, true, deltaTime);
  renderAll();

  // A finger that rests needs no frames, `dragTabLens` starts them again
  isFollowing = !getIsStateSettled(state, true);
  return isFollowing;
}

function startPlan() {
  takeStateFromPlan();

  const startedAt = performance.now();
  const states = [structuredClone(state)];
  for (let time = PLAN_STEP; time < PLAN_LIMIT; time += PLAN_STEP) {
    const isLifted = startedAt + time * 1000 - liftedAt < MIN_LIFT_MS;
    step(state, isLifted, PLAN_STEP);
    if (!isLifted && getIsStateSettled(state, false)) break;
    states.push(structuredClone(state));
  }
  state = createState(target!);
  states.push(state);

  plan = { states, startedAt };
  requestMutation(() => bars.forEach((bar, elements) => play(elements, bar)));
}

function getIsPlanRunning() {
  return Boolean(plan) && performance.now() - plan.startedAt < (plan.states.length - 1) * PLAN_STEP * 1000;
}

/** The lens is caught on its way */
function takeStateFromPlan() {
  if (getIsPlanRunning()) {
    const passed = Math.floor((performance.now() - plan!.startedAt) / 1000 / PLAN_STEP);
    state = structuredClone(plan!.states[passed]);
  }
  plan = undefined;
}

function play(elements: TabLensElements, bar: Bar) {
  if (!plan || !bar.size.width) return;

  // The last frame stays after the animations
  render(elements, bar, plan.states[plan.states.length - 1]);

  const frames = plan.states.map((current) => getStyles(bar.size, current));
  const options = { duration: (frames.length - 1) * PLAN_STEP * 1000 };
  bar.animations = [
    elements.bar.animate(frames.map(({ barTransform: transform }) => ({ transform })), options),
    elements.mark.animate(frames.map(({ lensTransform: transform }) => ({ transform })), options),
    elements.drop.animate(frames.map(({ lensTransform: transform, opacity }) => ({ transform, opacity })), options),
    elements.liftedTabs.animate(frames.map(({ tabsTransform: transform }) => ({ transform })), options),
  ];
  const passed = performance.now() - plan.startedAt;
  bar.animations.forEach((animation) => {
    animation.currentTime = passed;
  });
}

function getTabWidth({ width }: Size) {
  return (width - 2 * BAR_PADDING) / tabCount;
}

function renderAll() {
  bars.forEach((bar, elements) => render(elements, bar, state));
}

function render(elements: TabLensElements, bar: Bar, current: State) {
  if (!bar.size.width) return;

  bar.animations.forEach((animation) => animation.cancel());
  bar.animations = [];

  const {
    fullWidth, fullHeight, barTransform, lensTransform, tabsTransform, opacity,
  } = getStyles(bar.size, current);
  [elements.mark, elements.drop].forEach((element) => {
    element.style.width = `${fullWidth}px`;
    element.style.height = `${fullHeight}px`;
    element.style.transform = lensTransform;
  });
  elements.drop.style.opacity = String(opacity);
  elements.liftedTabs.style.width = `${bar.size.width}px`;
  elements.liftedTabs.style.height = `${bar.size.height}px`;
  elements.liftedTabs.style.transform = tabsTransform;
  elements.bar.style.transform = barTransform;
}

// Only transforms and opacity: they need no painting, so the lens keeps the frame rate of the screen
function getStyles(size: Size, { position, lift, jelly }: State) {
  const tabWidth = getTabWidth(size);
  const tabHeight = size.height - 2 * BAR_PADDING;
  const fullWidth = tabWidth + 2 * LIFTED_INSET;
  const fullHeight = tabHeight + 2 * LIFTED_INSET;

  const width = lerp(tabWidth, fullWidth, lift.value) * jelly.along.value;
  const height = lerp(tabHeight, fullHeight, lift.value) * jelly.across.value;
  // The front edge keeps its place, the back one lags behind
  const lag = (1 - jelly.along.value) * 0.5 * fullWidth * clamp(position.velocity / 2, -1, 1);
  const centerX = BAR_PADDING + tabWidth * (position.value + 0.5) + lag;
  const centerY = size.height / 2;
  const left = centerX - width / 2;
  const top = centerY - height / 2;
  const [scaleX, scaleY] = [width / fullWidth, height / fullHeight];

  // The copy of the tabs is inside the drop, but it must not move and stretch with it. It is only magnified from
  // the center of the drop, so the neighbour tabs move away from it
  const zoom = 1 + LIFTED_TAB_SCALE * lift.value;
  const tabsX = (centerX * (1 - zoom) - left) / scaleX;
  const tabsY = (centerY * (1 - zoom) - top) / scaleY;

  return {
    fullWidth,
    fullHeight,
    barTransform: `scale(${1 + LIFTED_BAR_SCALE * lift.value})`,
    lensTransform: `translate3d(${left}px, ${top}px, 0) scale(${scaleX}, ${scaleY})`,
    tabsTransform: `translate3d(${tabsX}px, ${tabsY}px, 0) scale(${zoom / scaleX}, ${zoom / scaleY})`,
    opacity: clamp(lift.value * 3, 0, 1),
  };
}
