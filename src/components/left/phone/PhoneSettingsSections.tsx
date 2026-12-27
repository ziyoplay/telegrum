import type { TeactNode } from '../../../lib/teact/teact';
import { memo, useMemo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { GlobalState } from '../../../global/types';
import type { IconName } from '../../../types/icons';
import { LeftColumnContent, SettingsScreens } from '../../../types';

import { ARCHIVED_FOLDER_ID, FAQ_URL, FEEDBACK_URL, PRIVACY_URL, TON_CURRENCY_CODE } from '../../../config';
import { selectIsNewsFeedAvailable, selectOldWalletBotId } from '../../../global/selectors';

import { useFolderManagerForUnreadCounters } from '../../../hooks/useFolderManager';
import useLang from '../../../hooks/useLang';

import Icon from '../../common/icons/Icon';
import TelegrumVersions from '../../common/TelegrumVersions';
import Island from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';

import styles from './PhoneSettingsSections.module.scss';

type OwnProps = {
  currentUserId?: string;
  sessionCount: number;
  canBuyPremium?: boolean;
  isGiveawayAvailable?: boolean;
  isWalletAvailable?: boolean;
  walletBalance?: TeactNode;
  starsBalance?: TeactNode;
  tonBalance?: TeactNode;
};

type StateProps = {
  isArchiveHidden: boolean;
  isNewsFeedAvailable: boolean;
  oldWalletBotId?: string;
  attachBots: GlobalState['attachMenu']['bots'];
};

// System colors of iOS, as the icons of Telegram for iPhone use them
const RED = '#ff453a';
const ORANGE = '#ff9f0a';
const GREEN = '#34c759';
const LIGHT_BLUE = '#32ade6';
const BLUE = '#0a84ff';
const PURPLE = '#af52de';
const PINK = '#ff2d55';
const GRAY = '#8e8e93';

/** The settings list in the order and look of Telegram for iPhone, with the items of the main menu */
const PhoneSettingsSections = ({
  currentUserId,
  sessionCount,
  canBuyPremium,
  isGiveawayAvailable,
  isWalletAvailable,
  walletBalance,
  starsBalance,
  tonBalance,
  isArchiveHidden,
  isNewsFeedAvailable,
  oldWalletBotId,
  attachBots,
}: OwnProps & StateProps) => {
  const {
    callAttachBot,
    openChat,
    openChatWithInfo,
    openGiftMarket,
    openGiftRecipientPicker,
    openLeftColumnContent,
    openMyBotsModal,
    openPremiumModal,
    openSettingsConfirmation,
    openSettingsScreen,
    openStarsBalanceModal,
    openTelegrumAiSettingsModal,
    openTelegrumFeaturesModal,
    openUrl,
    openWalletModal,
  } = getActions();

  const lang = useLang();
  const archivedUnreadCount = useFolderManagerForUnreadCounters()[ARCHIVED_FOLDER_ID]?.chatsCount || 0;
  const bots = useMemo(() => Object.values(attachBots).filter((bot) => (
    bot.isForSideMenu && bot.id !== oldWalletBotId
  )), [attachBots, oldWalletBotId]);

  function renderRow(
    icon: IconName, color: string, title: string, onClick: NoneToVoidFunction, after?: TeactNode, testId?: string,
  ) {
    return (
      <Row
        key={title}
        className={styles.row}
        before={(
          <RowIcon className={styles.iconSlot}>
            <span className={styles.icon} style={`background-color: ${color}`}><Icon name={icon} /></span>
          </RowIcon>
        )}
        title={title}
        after={(
          <>
            {Boolean(after) && <span className={styles.value}>{after}</span>}
            <Icon name="next" />
          </>
        )}
        afterClassName={styles.after}
        dividerInset={RowDividerInset.IconCompact}
        onClick={onClick}
        testId={testId}
      />
    );
  }

  function openScreen(screen: SettingsScreens) {
    return () => openSettingsScreen({ screen });
  }

  return (
    <div className={styles.root}>
      <Island>
        {renderRow('user-filled', RED, lang('MenuMyProfile'), () => openChatWithInfo({
          id: currentUserId!, shouldReplaceHistory: true, isOwnProfile: true,
        }))}
        {renderRow('edit', GRAY, lang('SettingsAccount'),
          openScreen(SettingsScreens.EditProfile), undefined, 'settings-account')}
      </Island>
      {isWalletAvailable && (
        <Island>
          {renderRow('gram-filled', BLUE, lang('WalletMenuItem'), () => openWalletModal(), walletBalance)}
        </Island>
      )}
      <Island>
        {renderRow('saved-messages-filled', BLUE, lang('SavedMessages'), () => openChat({
          id: currentUserId!, shouldReplaceHistory: true,
        }))}
        {renderRow('phone-filled', GREEN, lang('PhoneRecentCalls'),
          () => openLeftColumnContent({ contentKey: LeftColumnContent.Calls }))}
        {renderRow('devices-filled', ORANGE, lang('SessionsTitle'),
          openScreen(SettingsScreens.ActiveSessions), sessionCount || undefined, 'settings-sessions')}
        {renderRow('folder-filled', LIGHT_BLUE, lang('Filters'),
          openScreen(SettingsScreens.Folders), undefined, 'settings-folders')}
        {isArchiveHidden && renderRow('archive-filled', GRAY, lang('MenuArchivedChats'),
          () => openLeftColumnContent({ contentKey: LeftColumnContent.Archived }), archivedUnreadCount || undefined)}
        {isNewsFeedAvailable && renderRow('megaphone-filled', PINK, lang('NewsTitle'),
          () => openLeftColumnContent({ contentKey: LeftColumnContent.News }))}
        {renderRow('bots', PURPLE, lang('MenuMyBots'), () => openMyBotsModal())}
        {bots.map((bot) => renderRow('webapp', LIGHT_BLUE, bot.shortName,
          () => callAttachBot({ bot, isFromSideMenu: true })))}
      </Island>
      <Island>
        {renderRow('notifications-filled', RED, lang('Notifications'),
          openScreen(SettingsScreens.Notifications), undefined, 'settings-notifications')}
        {renderRow('lock-filled', GRAY, lang('PrivacySettings'),
          openScreen(SettingsScreens.Privacy), undefined, 'settings-privacy')}
        {renderRow('data', GREEN, lang('DataSettings'),
          openScreen(SettingsScreens.DataStorage), undefined, 'settings-data')}
        {renderRow('appearance-filled', LIGHT_BLUE, lang('TelegramGeneralSettingsViewController'),
          openScreen(SettingsScreens.General), undefined, 'settings-general')}
        {renderRow('animations-filled', ORANGE, lang('MenuAnimations'),
          openScreen(SettingsScreens.Performance), undefined, 'settings-animations')}
        {renderRow('smile-filled', PINK, lang('MenuStickers'),
          openScreen(SettingsScreens.Stickers), undefined, 'settings-stickers')}
        {renderRow('language', PURPLE, lang('Language'), openScreen(SettingsScreens.Language),
          lang.languageInfo?.nativeName || lang.rawCode, 'settings-language')}
      </Island>
      <Island>
        {canBuyPremium && renderRow('star', PURPLE, lang('TelegramPremium'),
          () => openPremiumModal(), undefined, 'settings-premium')}
        {renderRow('star-regular-filled', ORANGE, lang('MenuStars'),
          () => openStarsBalanceModal({}), starsBalance)}
        {renderRow('earnings', BLUE, lang('GramEarnings'),
          () => openStarsBalanceModal({ currency: TON_CURRENCY_CODE }), tonBalance)}
        {isGiveawayAvailable && renderRow('market', GREEN, lang('GiftMarket'), () => openGiftMarket())}
        {isGiveawayAvailable && renderRow('gift-filled', LIGHT_BLUE, lang('MenuSendGift'),
          () => openGiftRecipientPicker())}
      </Island>
      <Island>
        {renderRow('ai', PURPLE, lang('TelegrumAiSettings'), () => openTelegrumAiSettingsModal())}
        {renderRow('bolt', BLUE, lang('MenuTelegrumFeatures'), () => openTelegrumFeaturesModal())}
      </Island>
      <Island>
        {renderRow('support-filled', ORANGE, lang('AskAQuestion'),
          () => openSettingsConfirmation({ confirmation: 'askQuestion' }))}
        {renderRow('help-filled', LIGHT_BLUE, lang('MenuTelegramFaq'), () => openUrl({ url: FAQ_URL }))}
        {renderRow('privacy-policy-filled', GREEN, lang('MenuPrivacyPolicy'), () => openUrl({ url: PRIVACY_URL }))}
        {renderRow('bug', RED, lang('MenuReportBug'), () => openUrl({ url: FEEDBACK_URL }))}
      </Island>
      <TelegrumVersions />
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => ({
    isArchiveHidden: global.archiveSettings.isHidden,
    isNewsFeedAvailable: selectIsNewsFeedAvailable(global),
    oldWalletBotId: selectOldWalletBotId(global),
    attachBots: global.attachMenu.bots,
  }),
)(PhoneSettingsSections));
