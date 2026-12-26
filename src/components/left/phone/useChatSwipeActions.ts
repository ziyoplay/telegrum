import type { ElementRef } from '../../../lib/teact/teact';
import { useEffect, useState } from '../../../lib/teact/teact';

import { requestMutation } from '../../../lib/fasterdom/fasterdom';
import { clamp } from '../../../util/math';

import useLastCallback from '../../../hooks/useLastCallback';

export type SwipeSide = 'left' | 'right';

export const SWIPE_ACTION_WIDTH = 74;
const START_THRESHOLD = 10;
const DIRECTION_TOLERANCE = 1.5;
const FULL_SWIPE_SHARE = 0.65;
const OPEN_VELOCITY = 0.3; // px per ms
const EDGE_SHARE = 1 / 6;
const TRANSITION = 'transform 0.3s cubic-bezier(0.33, 1, 0.68, 1)';

let closeOpenRow: NoneToVoidFunction | undefined;
let openRow: HTMLElement | undefined;

// A tap outside of the open row only closes it
document.addEventListener('touchstart', (e) => {
  if (!closeOpenRow || openRow?.contains(e.target as Node)) return;

  closeOpenRow();
  document.addEventListener('touchend', (end) => {
    if (end.cancelable) end.preventDefault();
  }, { once: true, capture: true, passive: false });
}, { capture: true, passive: true });

/** A row of the chat list slides with the finger and shows its actions, as in Telegram for iPhone */
export default function useChatSwipeActions({
  ref, isDisabled, leftCount, rightCount, onFullSwipe,
}: {
  ref: ElementRef<HTMLDivElement>;
  isDisabled?: boolean;
  leftCount: number;
  rightCount: number;
  onFullSwipe: (side: SwipeSide) => void;
}) {
  const [side, setSide] = useState<SwipeSide | undefined>();

  const getCount = useLastCallback((forSide: SwipeSide) => (forSide === 'left' ? leftCount : rightCount));
  const handleFullSwipe = useLastCallback(onFullSwipe);

  useEffect(() => {
    const row = ref.current;
    if (isDisabled || !row) return undefined;

    let start: { x: number; y: number } | undefined;
    let last: { x: number; time: number; velocity: number } | undefined;
    let isDragging = false;
    let openOffset = 0;
    let offset = 0;
    let resetTimeout: number | undefined;

    function move(newOffset: number, isAnimated?: boolean) {
      offset = newOffset;
      const isFull = Math.abs(newOffset) > window.innerWidth * FULL_SWIPE_SHARE;
      requestMutation(() => {
        const button = row!.querySelector<HTMLElement>(':scope > .ListItem-button');
        const actions = row!.querySelector<HTMLElement>(':scope > .chat-swipe-actions');
        if (button) {
          button.style.transition = isAnimated ? TRANSITION : 'none';
          button.style.transform = newOffset ? `translate3d(${newOffset}px, 0, 0)` : '';
        }
        if (actions) {
          actions.classList.toggle('is-animated', Boolean(isAnimated));
          actions.classList.toggle('is-full', isFull);
          actions.style.width = `${Math.abs(newOffset)}px`;
        }
      });
    }

    function close() {
      if (closeOpenRow === close) closeOpenRow = undefined;
      if (!openOffset && !offset) return;

      openOffset = 0;
      move(0, true);
      window.clearTimeout(resetTimeout);
      resetTimeout = window.setTimeout(() => setSide(undefined), 300);
    }

    function handleStart(e: TouchEvent) {
      start = undefined;
      if (e.touches.length !== 1) return;

      const { clientX, clientY } = e.touches[0];
      const edge = window.innerWidth * EDGE_SHARE;
      // Folders are switched from the edges
      if (!openOffset && row!.closest('.with-tabs') && (clientX < edge || clientX > window.innerWidth - edge)) return;

      start = { x: clientX, y: clientY };
    }

    function handleMove(e: TouchEvent) {
      if (!start) return;

      const { clientX, clientY } = e.touches[0];
      const dx = clientX - start.x;
      const dy = clientY - start.y;

      if (!isDragging) {
        if (Math.abs(dy) > START_THRESHOLD) {
          start = undefined;
          close();
          return;
        }
        if (Math.abs(dx) < START_THRESHOLD || Math.abs(dx) < Math.abs(dy) * DIRECTION_TOLERANCE) return;
        if (!openOffset && !getCount(dx > 0 ? 'left' : 'right')) {
          start = undefined;
          return;
        }

        isDragging = true;
        last = { x: clientX, time: e.timeStamp, velocity: 0 };
        window.clearTimeout(resetTimeout);
        closeOpenRow = close;
        openRow = row;
        start.x += Math.sign(dx) * START_THRESHOLD;
        if (!openOffset) setSide(dx > 0 ? 'left' : 'right');
      }

      if (e.cancelable) e.preventDefault();
      if (e.timeStamp > last!.time) {
        last = { x: clientX, time: e.timeStamp, velocity: (clientX - last!.x) / (e.timeStamp - last!.time) };
      }

      const isLeft = openOffset ? openOffset > 0 : dx > 0;
      const width = window.innerWidth;
      const raw = openOffset + clientX - start.x;
      move(isLeft ? clamp(raw, 0, width) : clamp(raw, -width, 0));
    }

    function handleEnd() {
      start = undefined;
      if (!isDragging) return;
      isDragging = false;
      if (!offset) {
        close();
        return;
      }

      const currentSide: SwipeSide = offset > 0 ? 'left' : 'right';
      const direction = offset > 0 ? 1 : -1;
      const openWidth = getCount(currentSide) * SWIPE_ACTION_WIDTH;
      const velocity = last!.velocity * direction;

      if (Math.abs(offset) > window.innerWidth * FULL_SWIPE_SHARE) {
        close();
        handleFullSwipe(currentSide);
      } else if (velocity > OPEN_VELOCITY || (velocity > -OPEN_VELOCITY && Math.abs(offset) > openWidth / 2)) {
        openOffset = openWidth * direction;
        move(openOffset, true);
      } else {
        close();
      }
    }

    // A tap on an open row only closes it
    function handleClick(e: MouseEvent) {
      if (!openOffset) return;
      if (!(e.target as HTMLElement).closest('.chat-swipe-actions')) {
        e.preventDefault();
        e.stopPropagation();
      }
      close();
    }

    row.addEventListener('touchstart', handleStart, { passive: true });
    row.addEventListener('touchmove', handleMove, { passive: false });
    row.addEventListener('touchend', handleEnd);
    row.addEventListener('touchcancel', handleEnd);
    row.addEventListener('click', handleClick, true);

    return () => {
      if (closeOpenRow === close) closeOpenRow = undefined;
      window.clearTimeout(resetTimeout);
      if (offset) move(0);
      setSide(undefined);
      row.removeEventListener('touchstart', handleStart);
      row.removeEventListener('touchmove', handleMove);
      row.removeEventListener('touchend', handleEnd);
      row.removeEventListener('touchcancel', handleEnd);
      row.removeEventListener('click', handleClick, true);
    };
  }, [isDisabled, ref]);

  return side;
}
