import { requestMutation } from '../lib/fasterdom/fasterdom';
import { animate } from './animation';
import { clamp, lerp } from './math';
import {
  createJelly, createSpring, getIsSettled, rubberBand, stepSpring,
} from './phoneGlassMotion';

export type TabLensElements = {
  bar: HTMLElement;
  tabs: HTMLElement;
  liftedTabs: HTMLElement;
  lens: HTMLElement;
};

const BAR_PADDING = 4;
// How far the lifted lens reaches past the tab, which is more than the padding, so it stands out of the bar
const LIFTED_INSET = 8;
const LIFTED_TAB_SCALE = 0.15;
const LIFTED_BAR_SCALE = 0.02;
const MIN_LIFT_MS = 220;
const MOVE_RESPONSE = 0.4;
const DRAG_RESPONSE = 0.18;
const LIFT_RESPONSE = 0.25;
const MAX_FRAME = 0.05;

// Every tab screen has a bar of its own. They share one lens, so it goes on moving when the screen changes
const bars = new Map<TabLensElements, { width: number; height: number }>();
// In tabs, so that it does not depend on the width of the screen
let position = createSpring();
let target: number | undefined;
let lift = createSpring();
let jelly = createJelly();
let tabCount = 1;
let isHeld = false;
let liftedAt = 0;
let isRunning = false;
let lastTime = 0;

export function attachTabLens(elements: TabLensElements, count: number) {
  tabCount = count;
  bars.set(elements, { width: 0, height: 0 });

  const observer = new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = elements.bar;
    bars.set(elements, { width, height });
    requestMutation(() => render(elements));
  });
  observer.observe(elements.bar);

  return () => {
    observer.disconnect();
    bars.delete(elements);
  };
}

/** Moves the lens to a tab. The first one is shown at once */
export function setTabLensTarget(index: number) {
  const isFirst = target === undefined;
  target = index;
  if (isFirst || !getIsAnimated()) {
    reset(index);
    requestMutation(renderAll);
  } else {
    run();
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
  }
  run();
}

export function releaseTabLens(index: number) {
  isHeld = false;
  setTabLensTarget(index);
}

function getIsAnimated() {
  return !document.body.classList.contains('no-page-transitions');
}

function reset(index: number) {
  position = createSpring(index);
  lift = createSpring();
  jelly = createJelly();
}

function run() {
  if (isRunning) return;

  isRunning = true;
  lastTime = performance.now();
  animate(tick, requestMutation);
}

function tick() {
  const now = performance.now();
  const deltaTime = clamp((now - lastTime) / 1000, 0.001, MAX_FRAME);
  lastTime = now;

  const isLifted = isHeld || now - liftedAt < MIN_LIFT_MS;
  const tabWidth = Math.max(0, ...Array.from(bars.values(), getTabWidth));
  stepSpring(position, target!, isHeld ? DRAG_RESPONSE : MOVE_RESPONSE, isHeld ? 1 : 0.8, deltaTime);
  stepSpring(lift, Number(isLifted), LIFT_RESPONSE, 1, deltaTime);
  jelly.step(position.velocity * tabWidth, deltaTime);

  isRunning = isLifted || !getIsSettled(position, target!, 0.001) || !getIsSettled(lift, 0, 0.001)
    || !jelly.getIsSettled();
  if (!isRunning) reset(target!);
  renderAll();

  return isRunning;
}

function getTabWidth({ width }: { width: number }) {
  return (width - 2 * BAR_PADDING) / tabCount;
}

function renderAll() {
  bars.forEach((size, elements) => render(elements));
}

function render(elements: TabLensElements) {
  const size = bars.get(elements);
  if (!size?.width) return;

  const {
    bar, tabs, liftedTabs, lens,
  } = elements;
  const tabWidth = getTabWidth(size);
  const tabHeight = size.height - 2 * BAR_PADDING;
  const fullWidth = tabWidth + 2 * LIFTED_INSET;
  const fullHeight = tabHeight + 2 * LIFTED_INSET;

  const width = lerp(tabWidth, fullWidth, lift.value) * jelly.along.value;
  const height = lerp(tabHeight, fullHeight, lift.value) * jelly.across.value;
  const centerX = BAR_PADDING + tabWidth * (position.value + 0.5);
  // The front edge keeps its place, the back one lags behind
  const lag = (1 - jelly.along.value) * 0.5 * fullWidth * clamp(position.velocity / 2, -1, 1);
  const left = centerX + lag - width / 2;
  const top = (size.height - height) / 2;

  lens.style.width = `${fullWidth}px`;
  lens.style.height = `${fullHeight}px`;
  lens.style.transform = `translate3d(${left}px, ${top}px, 0) scale(${width / fullWidth}, ${height / fullHeight})`;
  bar.style.setProperty('--lift', lift.value.toFixed(3));
  bar.style.scale = String(1 + LIFTED_BAR_SCALE * lift.value);

  // The tabs are drawn twice: the lifted ones only inside the lens, and the others only outside of it
  const shape = buildLensPath(left + width / 2, size.height / 2, width, height);
  tabs.style.clipPath = `path(evenodd, "M-20 -20H${size.width + 20}V${size.height + 20}H-20Z${shape}")`;

  // It magnifies from its center, so the neighbour tabs move away from it. The cut is made before the scale
  const zoom = 1 + LIFTED_TAB_SCALE * lift.value;
  liftedTabs.style.transformOrigin = `${left + width / 2}px 50%`;
  liftedTabs.style.scale = String(zoom);
  liftedTabs.style.clipPath = `path("${
    buildLensPath(left + width / 2, size.height / 2, width / zoom, height / zoom)
  }")`;
}

function buildLensPath(centerX: number, centerY: number, width: number, height: number) {
  const radius = Math.min(width, height) / 2;
  const [left, right] = [centerX - width / 2, centerX + width / 2];
  const [top, bottom] = [centerY - height / 2, centerY + height / 2];
  const arc = `A${radius} ${radius} 0 0 1`;

  return `M${left + radius} ${top}H${right - radius}${arc} ${right} ${top + radius}V${bottom - radius}`
    + `${arc} ${right - radius} ${bottom}H${left + radius}${arc} ${left} ${bottom - radius}V${top + radius}`
    + `${arc} ${left + radius} ${top}Z`;
}
