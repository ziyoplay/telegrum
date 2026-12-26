import { memo, useEffect, useMemo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { ApiPrivacySettings } from '../../../api/types';
import type { GlobalState } from '../../../global/types';
import { SettingsScreens } from '../../../types';

import { ACCOUNT_TTL_OPTIONS } from '../../../config';
import {
  selectAreAdsEnabled,
  selectCanSetPasscode, selectIsCurrentUserFrozen,
  selectIsCurrentUserPremium,
} from '../../../global/selectors';
import { selectSharedSettings } from '../../../global/selectors/sharedState';
import { formatCountdown } from '../../../util/dates/duration';
import { getClosestEntry } from '../../../util/getClosestEntry';

import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import StarIcon from '../../common/icons/StarIcon';
import Island, { IslandDescription, IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import Button from '../../ui/Button';
import SettingsSwitch from './SettingsSwitch';

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

type StateProps = {
  isCurrentUserPremium?: boolean;
  hasPassword?: boolean;
  hasPasscode?: boolean;
  canSetPasscode?: boolean;
  blockedCount: number;
  webAuthCount: number;
  sessionCount: number;
  isSensitiveEnabled?: boolean;
  canChangeSensitive?: boolean;
  canDisplayAutoarchiveSetting: boolean;
  shouldArchiveAndMuteNewNonContact?: boolean;
  shouldNewNonContactPeersRequirePremium?: boolean;
  shouldChargeForMessages: boolean;
  canDisplayChatInTitle?: boolean;
  isCurrentUserFrozen?: boolean;
  needAgeVideoVerification?: boolean;
  privacy: GlobalState['settings']['privacy'];
  accountDaysTtl?: number;
  defaultHistoryTtl?: number;
  passkeyCount?: number;
  currentUserId?: string;
  areAdsEnabled?: boolean;
  arePasskeysAvailable?: boolean;
};

const DAYS_PER_MONTH = 30;

const SettingsPrivacy = ({
  isActive,
  isCurrentUserPremium,
  hasPassword,
  hasPasscode,
  blockedCount,
  webAuthCount,
  sessionCount,
  passkeyCount,
  arePasskeysAvailable,
  isSensitiveEnabled,
  canChangeSensitive,
  canDisplayAutoarchiveSetting,
  shouldArchiveAndMuteNewNonContact,
  shouldNewNonContactPeersRequirePremium,
  shouldChargeForMessages,
  canDisplayChatInTitle,
  canSetPasscode,
  needAgeVideoVerification,
  privacy,
  isCurrentUserFrozen,
  accountDaysTtl,
  defaultHistoryTtl,
  currentUserId,
  areAdsEnabled,
  onReset,
}: OwnProps & StateProps) => {
  const {
    openDeleteAccountModal,
    loadPrivacySettings,
    loadBlockedUsers,
    updateContentSettings,
    loadDefaultHistoryTtl,
    loadGlobalPrivacySettings,
    updateGlobalPrivacySettings,
    loadWebAuthorizations,
    setSharedSettingOption,
    openSettingsScreen,
    loadAccountDaysTtl,
    openAgeVerificationModal,
    loadPasskeys,
    openPasskeyModal,
    loadFullUser,
    toggleSponsored,
  } = getActions();

  useEffect(() => {
    if (!isCurrentUserFrozen) {
      loadBlockedUsers();
      loadPrivacySettings({});
      loadWebAuthorizations();
      loadPasskeys();
    }
  }, [isCurrentUserFrozen]);

  useEffect(() => {
    if (isActive && !isCurrentUserFrozen) {
      loadDefaultHistoryTtl();
      loadGlobalPrivacySettings();
      loadAccountDaysTtl();
      // The ads could be switched in another app
      loadFullUser({ userId: currentUserId! });
    }
  }, [isActive, isCurrentUserFrozen, currentUserId]);

  const lang = useLang();
  const defaultHistoryTtlText = defaultHistoryTtl === undefined
    ? lang('Loading')
    : defaultHistoryTtl === 0
      ? lang('SettingsItemPrivacyOff')
      : formatCountdown(lang, defaultHistoryTtl);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  const handleHideAdsChange = useLastCallback((isHidden: boolean) => {
    toggleSponsored({ isEnabled: !isHidden });
  });

  const handleArchiveAndMuteChange = useLastCallback((isEnabled: boolean) => {
    updateGlobalPrivacySettings({
      shouldArchiveAndMuteNewNonContact: isEnabled,
    });
  });

  const handleChatInTitleChange = useLastCallback((isChecked: boolean) => {
    setSharedSettingOption({
      canDisplayChatInTitle: isChecked,
    });
  });

  const handleUpdateContentSettings = useLastCallback((isChecked: boolean) => {
    updateContentSettings({ isSensitiveEnabled: isChecked });
  });

  const handleAgeVerification = useLastCallback(() => {
    openAgeVerificationModal();
  });

  const handleOpenDeleteAccountModal = useLastCallback(() => {
    if (!accountDaysTtl) return;
    openDeleteAccountModal({ days: accountDaysTtl });
  });

  const handleOpenPasskeys = useLastCallback(() => {
    if (!arePasskeysAvailable || passkeyCount === undefined) return;
    if (passkeyCount === 0) {
      openPasskeyModal();
      return;
    }

    openSettingsScreen({ screen: SettingsScreens.Passkeys });
  });

  const handleOpenAutoDeleteMessages = useLastCallback(() => {
    if (defaultHistoryTtl === undefined) return;

    openSettingsScreen({ screen: SettingsScreens.AutoDeleteMessages });
  });

  const dayOption = useMemo(() => {
    if (!accountDaysTtl) return undefined;
    return getClosestEntry(ACCOUNT_TTL_OPTIONS, accountDaysTtl / DAYS_PER_MONTH).toString();
  }, [accountDaysTtl]);

  function getVisibilityValue(setting?: ApiPrivacySettings) {
    if (!setting) return lang('Loading');

    const { visibility, shouldAllowPremium, botsPrivacy } = setting;

    const isAllowBots = botsPrivacy === 'allow';
    const isVisibilityEverybody = visibility === 'everybody';
    const shouldShowBotsString = isAllowBots && !isVisibilityEverybody;

    const blockCount = setting.blockChatIds.length + setting.blockUserIds.length;
    const allowCount = setting.allowChatIds.length + setting.allowUserIds.length;
    const total = [];
    if (blockCount) total.push(`-${blockCount}`);
    if (allowCount && !isVisibilityEverybody) total.push(`+${allowCount}`);

    const botPrivacyString = shouldShowBotsString ? lang('PrivacyValueBots') : '';
    const totalString = lang.conjunction(total);

    const exceptionString = [botPrivacyString, totalString].filter(Boolean).join(' ');
    if (shouldShowBotsString && !isVisibilityEverybody) return exceptionString;

    if (shouldAllowPremium) {
      return lang(exceptionString ? 'ContactsAndPremium' : 'PrivacyPremium');
    }

    switch (visibility) {
      case 'everybody':
        return `${lang('P2PEverybody')} ${exceptionString}`;

      case 'contacts':
        return `${lang('P2PContacts')} ${exceptionString}`;

      case 'nobody':
        return `${lang('P2PNobody')} ${exceptionString}`;
    }

    return undefined;
  }

  return (
    <div className="settings-content custom-scroll">
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('PrivacySecurityTitle')}</IslandTitle>
      <Island>
        <Row
          before={<RowIcon name="delete-user" />}
          title={lang('BlockedUsers')}
          after={blockedCount || undefined}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyBlockedUsers })}
        />
        {canSetPasscode && (
          <Row
            before={<RowIcon name="lock" />}
            title={lang('Passcode')}
            after={lang(hasPasscode ? 'SettingsItemPrivacyOn' : 'SettingsItemPrivacyOff')}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({
              screen: hasPasscode ? SettingsScreens.PasscodeEnabled : SettingsScreens.PasscodeDisabled,
            })}
          />
        )}
        <Row
          before={<RowIcon name="permissions" />}
          title={lang('TwoStepVerification')}
          after={lang(hasPassword ? 'SettingsItemPrivacyOn' : 'SettingsItemPrivacyOff')}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({
            screen: hasPassword ? SettingsScreens.TwoFaEnabled : SettingsScreens.TwoFaDisabled,
          })}
        />
        {arePasskeysAvailable && (
          <Row
            before={<RowIcon name="key" />}
            title={lang('SettingsItemPrivacyPasskeys')}
            after={lang(passkeyCount === undefined ? 'Loading'
              : passkeyCount > 0 ? 'SettingsItemPrivacyOn' : 'SettingsItemPrivacyOff')}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            onClick={handleOpenPasskeys}
          />
        )}
        {webAuthCount > 0 && (
          <Row
            before={<RowIcon name="web" />}
            title={lang('PrivacySettingsWebSessions')}
            after={webAuthCount}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.ActiveWebsites })}
          />
        )}
        {!isCurrentUserFrozen && (
          <Row
            before={<RowIcon name="timer" />}
            title={lang('AutoDeleteMessages')}
            after={defaultHistoryTtlText}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            disabled={defaultHistoryTtl === undefined}
            onClick={handleOpenAutoDeleteMessages}
          />
        )}
        <Row
          before={<RowIcon name="devices-filled" />}
          title={lang('SessionsTitle')}
          after={sessionCount || undefined}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.ActiveSessions })}
        />
      </Island>
      <IslandDescription>{lang('PrivacySessionsInfo')}</IslandDescription>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('PrivacyTitle')}</IslandTitle>
      <Island>
        <Row
          before={<RowIcon name="phone" />}
          title={lang('PrivacyPhone')}
          after={getVisibilityValue(privacy.phoneNumber)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyPhoneNumber })}
        />
        <Row
          before={<RowIcon name="clock" />}
          title={lang('PrivacyLastSeen')}
          after={getVisibilityValue(privacy.lastSeen)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyLastSeen })}
        />
        <Row
          before={<RowIcon name="camera" />}
          title={lang('PrivacyProfilePhoto')}
          after={getVisibilityValue(privacy.profilePhoto)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyProfilePhoto })}
        />
        <Row
          before={<RowIcon name="info" />}
          title={lang('PrivacyBio')}
          after={getVisibilityValue(privacy.bio)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyBio })}
        />
        <Row
          before={<RowIcon name="calendar" />}
          title={lang('PrivacyBirthday')}
          after={getVisibilityValue(privacy.birthday)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyBirthday })}
        />
        <Row
          before={<RowIcon name="gift" />}
          title={lang('PrivacyGifts')}
          after={getVisibilityValue(privacy.gifts)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyGifts })}
        />
        <Row
          before={<RowIcon name="music-note" />}
          title={lang('PrivacyMusic')}
          after={getVisibilityValue(privacy.savedMusic)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacySavedMusic })}
        />
        <Row
          before={<RowIcon name="forward" />}
          title={lang('PrivacyForwards')}
          after={getVisibilityValue(privacy.forwards)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyForwarding })}
        />
        <Row
          before={<RowIcon name="voice-chat" />}
          title={lang('Calls')}
          after={getVisibilityValue(privacy.phoneCall)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyPhoneCall })}
        />
        <Row
          before={<RowIcon name="microphone-outline" />}
          title={lang('PrivacyVoiceMessages')}
          after={(
            <>
              {getVisibilityValue(privacy.voiceMessages)}
              {isCurrentUserPremium && <StarIcon size="big" type="premium" />}
            </>
          )}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyVoiceMessages })}
        />
        <Row
          before={<RowIcon name="message" />}
          title={lang('PrivacyMessages')}
          after={(
            <>
              {shouldChargeForMessages ? lang('PrivacyPaidMessagesValue')
                : shouldNewNonContactPeersRequirePremium
                  ? lang('PrivacyMessagesContactsAndPremium')
                  : lang('P2PEverybody')}
              {isCurrentUserPremium && <StarIcon size="big" type="premium" />}
            </>
          )}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyMessages })}
        />
        <Row
          before={<RowIcon name="group" />}
          title={lang('AutodownloadGroupChats')}
          after={getVisibilityValue(privacy.chatInvite)}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.PrivacyGroupChats })}
        />
      </Island>

      {canChangeSensitive && (
        <>
          <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>
            {lang('SettingsSensitiveTitle')}
          </IslandTitle>
          <Island>
            <SettingsSwitch
              label={lang('SettingsSensitiveDisableFiltering')}
              description={lang('SettingsSensitiveAbout')}
              checked={Boolean(isSensitiveEnabled)}
              disabled={!canChangeSensitive || (!isSensitiveEnabled && needAgeVideoVerification)}
              onChange={handleUpdateContentSettings}
            />
            {!isSensitiveEnabled && needAgeVideoVerification && (
              <Button
                color="primary"
                noForcedUpperCase
                className="settings-unlock-button"
                onClick={handleAgeVerification}
              >
                <span className="settings-unlock-button-title">
                  {lang('ButtonAgeVerification')}
                </span>
              </Button>
            )}
          </Island>
        </>
      )}

      {canDisplayAutoarchiveSetting && (
        <>
          <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>
            {lang('NewChatsFromNonContacts')}
          </IslandTitle>
          <Island>
            <SettingsSwitch
              label={lang('ArchiveAndMute')}
              description={lang('ArchiveAndMuteInfo')}
              checked={Boolean(shouldArchiveAndMuteNewNonContact)}
              onChange={handleArchiveAndMuteChange}
            />
          </Island>
        </>
      )}

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>
        {lang('AdsInfoNewsTitle')}
      </IslandTitle>
      <Island>
        <SettingsSwitch
          label={lang('SettingsHideAds')}
          description={lang(isCurrentUserPremium ? 'SettingsHideAdsPremiumInfo' : 'SettingsHideAdsInfo')}
          checked={!areAdsEnabled}
          disabled={!isCurrentUserPremium}
          onChange={handleHideAdsChange}
        />
      </Island>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>
        {lang('SettingsWindowSystem')}
      </IslandTitle>
      <Island>
        <SettingsSwitch
          label={lang('SettingsTitleChatName')}
          checked={Boolean(canDisplayChatInTitle)}
          onChange={handleChatInTitleChange}
        />
      </Island>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>
        {lang('DeleteMyAccount')}
      </IslandTitle>
      <Island>
        <Row
          title={lang('DeleteAccountIfAwayFor')}
          after={lang('Months', { count: dayOption }, { pluralValue: 1 })}
          afterClassName="settings-item__current-value"
          dividerInset={RowDividerInset.WideCompact}
          onClick={handleOpenDeleteAccountModal}
        />
      </Island>
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => {
    const {
      settings: {
        byKey: {
          hasPassword, isSensitiveEnabled, canChangeSensitive, shouldArchiveAndMuteNewNonContact,
          shouldNewNonContactPeersRequirePremium, nonContactPeersPaidStars, defaultHistoryTtl,
        },
        privacy,
        accountDaysTtl,
        passkeys,
      },
      blocked,
      passcode: {
        hasPasscode,
      },
      appConfig,
    } = global;

    const { canDisplayChatInTitle } = selectSharedSettings(global);
    const shouldChargeForMessages = Boolean(nonContactPeersPaidStars);
    const isCurrentUserFrozen = selectIsCurrentUserFrozen(global);
    const isCurrentUserPremium = selectIsCurrentUserPremium(global);

    return {
      isCurrentUserPremium,
      hasPassword,
      hasPasscode: Boolean(hasPasscode),
      blockedCount: blocked.totalCount,
      sessionCount: global.activeSessions.orderedHashes.length,
      webAuthCount: global.activeWebSessions.orderedHashes.length,
      isSensitiveEnabled,
      canDisplayAutoarchiveSetting: appConfig.canDisplayAutoarchiveSetting || isCurrentUserPremium,
      shouldArchiveAndMuteNewNonContact,
      canChangeSensitive,
      shouldNewNonContactPeersRequirePremium,
      shouldChargeForMessages,
      needAgeVideoVerification: Boolean(appConfig.needAgeVideoVerification),
      privacy,
      canDisplayChatInTitle,
      canSetPasscode: selectCanSetPasscode(global),
      isCurrentUserFrozen,
      accountDaysTtl,
      defaultHistoryTtl,
      passkeyCount: passkeys?.length,
      currentUserId: global.currentUserId,
      areAdsEnabled: selectAreAdsEnabled(global),
      arePasskeysAvailable: appConfig.arePasskeysAvailable,
    };
  },
)(SettingsPrivacy));
