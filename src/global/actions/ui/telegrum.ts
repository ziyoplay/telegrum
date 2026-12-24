import type { ActionReturnType } from '../../types';

import { getCurrentTabId } from '../../../util/establishMultitabRole';
import { addTabStateResetterAction } from '../../helpers/meta';
import { addActionHandler } from '../../index';
import { updateRequestedChatTranslation } from '../../reducers';
import { updateTabState } from '../../reducers/tabs';
import { selectTabState } from '../../selectors';

addActionHandler('openTelegrumAiModal', (global, actions, payload): ActionReturnType => {
  const { tabId = getCurrentTabId(), ...telegrumAiModal } = payload;

  return updateTabState(global, { telegrumAiModal }, tabId);
});

addTabStateResetterAction('closeTelegrumAiModal', 'telegrumAiModal');

addActionHandler('openTelegrumAiSettingsModal', (global, actions, payload): ActionReturnType => {
  const { tabId = getCurrentTabId() } = payload || {};

  return updateTabState(global, { isTelegrumAiSettingsModalOpen: true }, tabId);
});

addTabStateResetterAction('closeTelegrumAiSettingsModal', 'isTelegrumAiSettingsModalOpen');

addActionHandler('openChecklistModal', (global, actions, payload): ActionReturnType => {
  const { tabId = getCurrentTabId(), ...checklistModal } = payload;

  return updateTabState(global, { checklistModal }, tabId);
});

addTabStateResetterAction('closeChecklistModal', 'checklistModal');

addActionHandler('openMessagePreviewModal', (global, actions, payload): ActionReturnType => {
  const { richMessage, tabId = getCurrentTabId() } = payload;

  return updateTabState(global, { messagePreviewModal: { richMessage } }, tabId);
});

addTabStateResetterAction('closeMessagePreviewModal', 'messagePreviewModal');

addActionHandler('replaceInputContent', (global, actions, payload): ActionReturnType => {
  const { tabId = getCurrentTabId(), ...aiMessageEditorPendingResult } = payload;

  return updateTabState(global, { aiMessageEditorPendingResult }, tabId);
});

addActionHandler('requestAiProviderChatTranslation', (global, actions, payload): ActionReturnType => {
  const { chatId, toLanguageCode, tabId = getCurrentTabId() } = payload;

  global = updateRequestedChatTranslation(global, chatId, toLanguageCode, undefined, tabId);
  const { requestedTranslations } = selectTabState(global, tabId);

  return updateTabState(global, {
    requestedTranslations: {
      ...requestedTranslations,
      byChatId: {
        ...requestedTranslations.byChatId,
        [chatId]: { ...requestedTranslations.byChatId[chatId], isByAiProvider: true },
      },
    },
  }, tabId);
});

addActionHandler('openReleaseNotesModal', (global, actions, payload): ActionReturnType => {
  const { sinceVersion, tabId = getCurrentTabId() } = payload || {};

  return updateTabState(global, { releaseNotesModal: { sinceVersion } }, tabId);
});

addTabStateResetterAction('closeReleaseNotesModal', 'releaseNotesModal');
