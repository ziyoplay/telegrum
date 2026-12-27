import type { ElementRef } from '../../../lib/teact/teact';
import { useLayoutEffect, useRef } from '../../../lib/teact/teact';

import { forceMeasure, requestForcedReflow, requestMutation } from '../../../lib/fasterdom/fasterdom';
import skipItemsOutOfView from '../../../util/skipItemsOutOfView';

import useSyncEffect from '../../../hooks/useSyncEffect';

const DURATION_MS = 280;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const ACTIVE_LIST_SELECTOR = '.messages-layout > .Transition > .Transition_slide-active > .MessageList';
const CHAT_INFO_SELECTOR = '.MiddleHeader .Transition_slide-active .chat-info-wrapper';

/**
 * Animates chats that replace each other within one slide of the history. The leaving list is the detached element
 * itself, already unmounted, so the shared composer stays in place and no list is rendered twice.
 */
export default function useChatSwitchAnimation(
  middleColumnRef: ElementRef<HTMLDivElement>,
  listKey: string | undefined,
  transitionKey: number,
  isDisabled?: boolean,
) {
  const leavingRef = useRef<{ list: HTMLElement; scrollTop: number; skipItems: NoneToVoidFunction }>();
  const stopRef = useRef<NoneToVoidFunction>();

  // Runs during render, while the previous list is still in the document
  useSyncEffect(([prevListKey, prevTransitionKey]) => {
    leavingRef.current = undefined;
    if (isDisabled || !listKey || !prevListKey) return;
    if (listKey === prevListKey || transitionKey !== prevTransitionKey) return;

    const list = middleColumnRef.current?.querySelector<HTMLElement>(ACTIVE_LIST_SELECTOR);
    if (!list) return;

    leavingRef.current = forceMeasure(() => ({
      list,
      scrollTop: list.scrollTop,
      skipItems: skipItemsOutOfView(list, '.message-list-item'),
    }));
  }, [listKey, transitionKey, isDisabled, middleColumnRef]);

  useLayoutEffect(() => {
    stopRef.current?.();

    const leaving = leavingRef.current;
    leavingRef.current = undefined;
    const enteringList = middleColumnRef.current?.querySelector<HTMLElement>(ACTIVE_LIST_SELECTOR);
    if (!leaving || !enteringList || leaving.list.isConnected) return;

    const { list, scrollTop, skipItems } = leaving;
    skipItems();
    list.classList.add('is-leaving');
    list.inert = true;
    // The unmounted list still has its scroll handler, which would save the offset and restyle the page
    list.addEventListener('scroll', (e) => e.stopImmediatePropagation(), { capture: true });
    // Queries for the current list take the first one
    enteringList.after(list);
    requestForcedReflow(() => () => {
      list.scrollTop = scrollTop;
    });

    // Not marked as a heavy animation, which would hold back the history of the new chat until its end
    const options: KeyframeAnimationOptions = { duration: DURATION_MS, easing: EASING };
    const animations = [
      enteringList.animate({ opacity: [0, 1], translate: ['3rem', '0'] }, options),
      list.animate({ opacity: [1, 0], translate: ['0', '-3rem'] }, { ...options, fill: 'forwards' }),
    ];
    const chatInfo = middleColumnRef.current!.querySelector(CHAT_INFO_SELECTOR);
    if (chatInfo) animations.push(chatInfo.animate({ opacity: [0, 1], translate: ['1rem', '0'] }, options));

    const stop = () => {
      stopRef.current = undefined;
      animations.forEach((animation) => animation.cancel());
      list.remove();
    };
    stopRef.current = stop;
    animations[1].onfinish = () => requestMutation(() => {
      if (stopRef.current === stop) stop();
    });
  }, [listKey, transitionKey, middleColumnRef]);
}
