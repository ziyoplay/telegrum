import { requestMeasure } from '../lib/fasterdom/fasterdom';
import { clamp } from './math';

const START_THRESHOLD = 10;
const DIRECTION_TOLERANCE = 1.5;
const FINISH_PROGRESS = 0.4;
const FINISH_VELOCITY = 0.4; // px per ms
const FINISH_DURATION = 250;
const MAX_STATE_WAIT_MS = 1000;
// As in `_phone.scss`
const UNDER_OFFSET = '-30%';
const UNDER_CLIP = 'calc(70% + 1px)';
const EXCLUDED_SELECTOR = 'input, textarea, .no-swipe-back, .SeekLine, .waveform, [role="slider"]';

type Options = {
  getCanStart: () => boolean;
  // Whether "back" uncovers the screen under. Otherwise it is a step inside the same screen, which has its own animation
  getIsChatUncovering: () => boolean;
  getIsInfoUncovering: () => boolean;
  onChatBack: NoneToVoidFunction;
  onInfoBack: NoneToVoidFunction;
};

type Pane = {
  element: HTMLElement;
  getIsClosed: () => boolean;
  onBack: NoneToVoidFunction;
  animate: () => Animation[];
};

/** The screen follows the finger to the right and uncovers the previous one, as in Telegram for iPhone */
export function capturePhoneSwipeBack(main: HTMLElement, options: Options) {
  let start: { x: number; y: number; time: number; pane: Pane } | undefined;
  let last: { x: number; time: number; velocity: number } | undefined;
  let animations: Animation[] | undefined;
  let progress = 0;
  let isFinishing = false;

  function findPane(target: HTMLElement): Pane | undefined {
    const left = document.getElementById('LeftColumn');
    const middle = document.getElementById('MiddleColumn');
    const right = document.getElementById('RightColumn');
    if (!left || !middle) return undefined;

    if (main.classList.contains('right-column-open')) {
      if (!right?.contains(target)) return undefined;

      return {
        element: right,
        getIsClosed: () => !main.classList.contains('right-column-open'),
        onBack: options.onInfoBack,
        animate: () => (!options.getIsInfoUncovering() ? [] : [
          slide(right, '0', '100%'),
          slide(middle, '-20vw', '0'),
        ]),
      };
    }

    if (main.classList.contains('left-column-open') || !middle.contains(target)) return undefined;

    return {
      element: middle,
      getIsClosed: () => main.classList.contains('left-column-open'),
      onBack: options.onChatBack,
      animate: () => (!options.getIsChatUncovering() ? [] : [
        slide(middle, '0', '100vw'),
        // The chat has no background of its own, so the list is cut at its edge
        left.animate([
          { transform: `translate3d(${UNDER_OFFSET}, 0, 0)`, clipPath: `inset(0 ${UNDER_CLIP} 0 0)` },
          { transform: 'translate3d(0, 0, 0)', clipPath: 'inset(0 0 0 0)' },
        ], { duration: 1000, fill: 'both' }),
        left.animate([{ opacity: 0.2 }, { opacity: 0 }], {
          duration: 1000, fill: 'both', pseudoElement: '::after',
        }),
        ...Array.from(main.querySelectorAll<HTMLElement>('[data-chat-background]'), (el) => slide(el, '0', '100vw')),
      ]),
    };
  }

  function handleStart(e: TouchEvent) {
    if (isFinishing) return;
    start = undefined;
    if (e.touches.length !== 1) return;

    const target = e.target as HTMLElement;
    const pane = findPane(target);
    if (!pane || target.closest(EXCLUDED_SELECTOR) || getIsScrolledSideways(target, pane.element)) return;

    const { clientX, clientY } = e.touches[0];
    start = {
      x: clientX, y: clientY, time: e.timeStamp, pane,
    };
  }

  function handleMove(e: TouchEvent) {
    if (!start || isFinishing) return;

    const { clientX, clientY } = e.touches[0];
    const dx = clientX - start.x;
    const dy = clientY - start.y;

    if (!animations) {
      if (Math.abs(dy) > START_THRESHOLD || dx < -START_THRESHOLD) {
        start = undefined;
        return;
      }
      if (dx < START_THRESHOLD || dx < Math.abs(dy) * DIRECTION_TOLERANCE) return;
      if (!options.getCanStart()) {
        start = undefined;
        return;
      }

      animations = start.pane.animate();
      animations.forEach((animation) => animation.pause());
      last = { x: clientX, time: e.timeStamp, velocity: 0 };
    }

    if (e.cancelable) e.preventDefault();

    if (e.timeStamp > last!.time) {
      last = { x: clientX, time: e.timeStamp, velocity: (clientX - last!.x) / (e.timeStamp - last!.time) };
    }
    setProgress((dx - START_THRESHOLD) / window.innerWidth);
  }

  function handleEnd(e: TouchEvent) {
    if (!start || !animations || isFinishing) {
      start = undefined;
      return;
    }

    const { pane } = start;
    const isBack = e.type !== 'touchcancel'
      && (last!.velocity > FINISH_VELOCITY || (progress > FINISH_PROGRESS && last!.velocity > -FINISH_VELOCITY));
    start = undefined;
    isFinishing = true;

    if (!animations.length) {
      reset();
      if (isBack) pane.onBack();
      return;
    }

    void settle(progress, isBack ? 1 : 0).then(() => {
      if (!isBack) {
        reset();
        return;
      }

      pane.onBack();
      const startedAt = Date.now();
      // The animations hold the screens in place until the classes of the new state do it
      const check = () => {
        if (pane.getIsClosed() || Date.now() - startedAt > MAX_STATE_WAIT_MS) {
          requestMeasure(reset);
        } else {
          requestMeasure(check);
        }
      };
      check();
    });
  }

  function setProgress(newProgress: number) {
    progress = clamp(newProgress, 0, 1);
    animations?.forEach((animation) => {
      animation.currentTime = progress * 1000;
    });
  }

  function settle(from: number, to: number) {
    return new Promise<void>((resolve) => {
      const startedAt = performance.now();
      const duration = Math.max(80, FINISH_DURATION * Math.abs(to - from));
      const step = () => {
        const t = clamp((performance.now() - startedAt) / duration, 0, 1);
        setProgress(from + (to - from) * (1 - (1 - t) ** 3));
        if (t < 1) {
          requestMeasure(step);
        } else {
          resolve();
        }
      };
      step();
    });
  }

  function reset() {
    animations?.forEach((animation) => animation.cancel());
    animations = undefined;
    progress = 0;
    isFinishing = false;
  }

  main.addEventListener('touchstart', handleStart, { passive: true });
  main.addEventListener('touchmove', handleMove, { passive: false });
  main.addEventListener('touchend', handleEnd);
  main.addEventListener('touchcancel', handleEnd);

  return () => {
    reset();
    main.removeEventListener('touchstart', handleStart);
    main.removeEventListener('touchmove', handleMove);
    main.removeEventListener('touchend', handleEnd);
    main.removeEventListener('touchcancel', handleEnd);
  };
}

function slide(element: HTMLElement, from: string, to: string) {
  return element.animate(
    [{ transform: `translate3d(${from}, 0, 0)` }, { transform: `translate3d(${to}, 0, 0)` }],
    { duration: 1000, fill: 'both' },
  );
}

export function getIsScrolledSideways(target: HTMLElement, root: HTMLElement) {
  for (let element: HTMLElement | null = target; element && element !== root; element = element.parentElement) {
    if (element.scrollLeft > 0 && element.scrollWidth > element.clientWidth) return true;
  }

  return false;
}
