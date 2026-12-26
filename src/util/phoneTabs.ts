import { LeftColumnContent, SettingsScreens } from '../types';

import { requestMutation } from '../lib/fasterdom/fasterdom';

const TABS = new Set<LeftColumnContent | undefined>([
  undefined, LeftColumnContent.ChatList, LeftColumnContent.Contacts, LeftColumnContent.Calls,
]);

/** Whether the screen is one of those that the tab bar of the phone layout opens */
export function getIsPhoneTab(content?: LeftColumnContent, settingsScreen?: SettingsScreens) {
  if (content === LeftColumnContent.Settings) {
    return settingsScreen === undefined || settingsScreen === SettingsScreens.Main;
  }

  return TABS.has(content);
}

const ORDER = [
  LeftColumnContent.Contacts, LeftColumnContent.Calls, LeftColumnContent.ChatList, LeftColumnContent.Settings,
];
const APPEAR_SHIFT = 28; // px
const APPEAR_DURATION = 320;

/** The new tab comes from its side of the tab bar, and the bar itself stays in place */
export function animatePhoneTab(column: HTMLElement, from: LeftColumnContent, to: LeftColumnContent) {
  if (document.body.classList.contains('no-page-transitions')) return;

  const shift = ORDER.indexOf(to) > ORDER.indexOf(from) ? APPEAR_SHIFT : -APPEAR_SHIFT;
  requestMutation(() => {
    const bar = Array.from(column.querySelectorAll('[class*="PhoneTabBar-module__root"]'))
      .find((element) => !element.closest('.Transition_slide-from, .Transition_slide-inactive'));
    Array.from(bar?.parentElement!.children || []).forEach((element) => {
      if (element === bar || element.classList.contains('NewChatButton')) return;

      // The old tab is still in the same `Transition`, and it stays in place
      (element.querySelector(':scope > .Transition_slide-to') || element).animate([
        { transform: `translate3d(${shift}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration: APPEAR_DURATION, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
    });
  });
}
