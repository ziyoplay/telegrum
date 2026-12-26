import type { ElementRef } from '../lib/teact/teact';
import { beginHeavyAnimation, useLayoutEffect, useRef } from '../lib/teact/teact';
import { getGlobal } from '../global';

import { requestMutation } from '../lib/fasterdom/fasterdom';
import { selectCanAnimateInterface } from '../global/selectors';
import { animate } from '../util/animation';
import { clamp } from '../util/math';
import skipItemsOutOfView from '../util/skipItemsOutOfView';

// How long the edge takes to cover most of its way to the pointer
const FOLLOW_DURATION_MS = 45;
const RESET_DURATION_MS = 300;
const MAX_DRAG_DURATION_MS = 60000;

export function useResize(
  elementRef: ElementRef<HTMLElement>,
  onResize: (width: number) => void,
  onReset: NoneToVoidFunction,
  initialWidth?: number,
  cssPropertyName?: string,
  itemSelector?: string,
) {
  const cancelRef = useRef<NoneToVoidFunction>();

  // Apply directly instead of via `requestMutation` to avoid a one-frame delay
  // (layout effects already run in the mutation phase)
  useLayoutEffect(() => {
    if (!elementRef.current || !initialWidth) {
      return;
    }

    applyWidth(elementRef.current, initialWidth, cssPropertyName);
  }, [cssPropertyName, elementRef, initialWidth]);

  function initResize(e: React.MouseEvent<HTMLElement, MouseEvent>) {
    e.preventDefault();
    cancelRef.current?.();

    const handle = e.currentTarget;
    const element = elementRef.current!;
    const initialMouseX = e.clientX;
    const initialElementWidth = element.offsetWidth;
    const { minWidth, maxWidth } = getComputedStyle(element);
    const shouldAnimate = selectCanAnimateInterface(getGlobal());
    const skipItems = itemSelector ? skipItemsOutOfView(element, itemSelector) : undefined;
    const endHeavyAnimation = beginHeavyAnimation(MAX_DRAG_DURATION_MS);

    let restoreItems: NoneToVoidFunction | undefined;
    let targetWidth = initialElementWidth;
    let width = initialElementWidth;
    let appliedWidth = initialElementWidth;
    let lastFrameAt = performance.now();
    let isDragging = true;
    let isCancelled = false;

    function handleMouseMove(moveEvent: MouseEvent) {
      targetWidth = clamp(
        initialElementWidth + moveEvent.clientX - initialMouseX,
        parseFloat(minWidth) || 0,
        parseFloat(maxWidth) || Infinity,
      );
    }

    function stopDrag() {
      isDragging = false;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', stopDrag);
      window.removeEventListener('blur', stopDrag);
      requestMutation(() => {
        handle.classList.remove('is-dragged');
      });
    }

    function finish() {
      stopDrag();
      endHeavyAnimation();
      requestMutation(() => {
        element.style.cursor = '';
        element.style.removeProperty('--custom-cursor');
        restoreItems?.();
      });
      cancelRef.current = undefined;
    }

    cancelRef.current = () => {
      isCancelled = true;
      finish();
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', stopDrag);
    window.addEventListener('blur', stopDrag);

    requestMutation(() => {
      handle.classList.add('is-dragged');
      // The pointer gets ahead of the edge, over the items
      element.style.cursor = 'ew-resize';
      element.style.setProperty('--custom-cursor', 'ew-resize');
      restoreItems = skipItems?.();
    });

    animate(() => {
      if (isCancelled) return false;

      const now = performance.now();
      width += (targetWidth - width) * (shouldAnimate ? 1 - Math.exp((lastFrameAt - now) / FOLLOW_DURATION_MS) : 1);
      lastFrameAt = now;

      const nextWidth = Math.round(width);
      if (nextWidth !== appliedWidth) {
        appliedWidth = nextWidth;
        // The inherited property restyles the whole column, so it is only updated when the width settles
        applyWidth(element, nextWidth);
      }

      if (isDragging || nextWidth !== Math.round(targetWidth)) return true;

      finish();
      if (nextWidth !== initialElementWidth) {
        applyWidth(element, nextWidth, cssPropertyName);
        onResize(nextWidth);
      }
      return false;
    }, requestMutation);
  }

  function resetResize(e: React.MouseEvent<HTMLElement, MouseEvent>) {
    e.preventDefault();
    cancelRef.current?.();

    const element = elementRef.current!;
    const width = element.offsetWidth;
    requestMutation(() => {
      applyWidth(element, undefined, cssPropertyName);
      if (selectCanAnimateInterface(getGlobal())) {
        element.animate([{ offset: 0, width: `${width}px` }], { duration: RESET_DURATION_MS, easing: 'ease-out' });
      }
    });
    onReset();
  }

  return { initResize, resetResize };
}

function applyWidth(element: HTMLElement, width?: number, cssPropertyName?: string) {
  const widthPx = width ? `${width}px` : '';
  element.style.width = widthPx;
  if (cssPropertyName) {
    element.style.setProperty(cssPropertyName, widthPx);
  }
}
