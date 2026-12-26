import { requestMeasure, requestMutation } from '../lib/fasterdom/fasterdom';
import { animate } from './animation';
import { clamp } from './math';
import {
  createSpring, getIsSettled, rubberBand, stepSpring,
} from './phoneGlassMotion';

const SELECTOR = [
  '.phone-glass-press',
  '.MiddleHeader .back-button',
  '.MiddleHeader .chat-info-wrapper',
  '.phone-header-avatar',
  '#LeftColumn-main > .NewChatButton > .Button',
  '.Composer .AttachMenu--button',
  '.Composer > .main-button',
  '[class*="ScrollDownButton-module__root"]',
  '[class*="HeaderActions-module__button"]',
].join(', ');
const GROW_PX = 8;
const MAX_GROW = 0.18;
const PULL_LIMIT = 14;
const STRETCH = 0.01; // Per px of the pull
const PRESS_RESPONSE = 0.25;
const PRESS_DAMPING = 0.8;
const RELEASE_RESPONSE = 0.42;
const RELEASE_DAMPING = 0.4;
const MIN_PRESS_MS = 90;
const MAX_FRAME = 0.05;

type Press = {
  element: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  pullX: number;
  pullY: number;
  isHeld: boolean;
  startedAt: number;
};

/** Glass buttons grow under the finger, stretch after it and swing back like jelly, as in iOS 26 */
export function capturePhoneGlassPress() {
  let current: Press | undefined;

  function handleDown(e: PointerEvent) {
    const element = (e.target as HTMLElement).closest<HTMLElement>(SELECTOR);
    if (!element || !e.isPrimary || document.body.classList.contains('no-page-transitions')) return;

    release();
    current = {
      element,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      pullX: 0,
      pullY: 0,
      isHeld: true,
      startedAt: performance.now(),
    };
    swing(current);
  }

  function handleMove(e: PointerEvent) {
    if (!current || e.pointerId !== current.pointerId) return;

    current.pullX = rubberBand(e.clientX - current.startX, PULL_LIMIT);
    current.pullY = rubberBand(e.clientY - current.startY, PULL_LIMIT);
  }

  function release() {
    if (!current) return;

    current.isHeld = false;
    current = undefined;
  }

  const options = { capture: true, passive: true };
  document.addEventListener('pointerdown', handleDown, options);
  document.addEventListener('pointermove', handleMove, options);
  document.addEventListener('pointerup', release, options);
  document.addEventListener('pointercancel', release, options);

  return () => {
    release();
    document.removeEventListener('pointerdown', handleDown, options);
    document.removeEventListener('pointermove', handleMove, options);
    document.removeEventListener('pointerup', release, options);
    document.removeEventListener('pointercancel', release, options);
  };
}

const activePresses = new WeakMap<HTMLElement, Press>();

function swing(press: Press) {
  const { element } = press;
  activePresses.set(element, press);

  requestMeasure(() => {
    const grow = clamp(GROW_PX / Math.max(element.offsetWidth, element.offsetHeight, 1), 0, MAX_GROW);
    const size = createSpring();
    const x = createSpring();
    const y = createSpring();
    let lastTime = performance.now();

    animate(() => {
      // A new press of the same button has taken over
      if (activePresses.get(element) !== press) return false;

      const now = performance.now();
      const deltaTime = clamp((now - lastTime) / 1000, 0.001, MAX_FRAME);
      lastTime = now;

      // A quick tap shows the growth too
      const isHeld = press.isHeld || now - press.startedAt < MIN_PRESS_MS;
      const response = isHeld ? PRESS_RESPONSE : RELEASE_RESPONSE;
      const damping = isHeld ? PRESS_DAMPING : RELEASE_DAMPING;
      const targets = isHeld ? [1, press.pullX, press.pullY] : [0, 0, 0];
      [size, x, y].forEach((spring, i) => stepSpring(spring, targets[i], response, damping, deltaTime));

      if (!isHeld && getIsSettled(size, 0, 0.01) && getIsSettled(x, 0, 0.05) && getIsSettled(y, 0, 0.05)) {
        element.style.scale = '';
        element.style.translate = '';
        activePresses.delete(element);
        return false;
      }

      const stretch = (Math.abs(x.value) - Math.abs(y.value)) * STRETCH;
      const scale = 1 + size.value * grow;
      element.style.scale = `${scale * (1 + stretch)} ${scale * (1 - stretch)}`;
      element.style.translate = `${x.value}px ${y.value}px`;
      return true;
    }, requestMutation);
  });
}
