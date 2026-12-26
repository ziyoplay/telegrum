import { LeftColumnContent, SettingsScreens } from '../types';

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
