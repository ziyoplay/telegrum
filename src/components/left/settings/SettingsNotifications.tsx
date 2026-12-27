import { memo, useCallback, useEffect, useMemo } from '../../../lib/teact/teact';
import { getActions, getGlobal, withGlobal } from '../../../global';

import type { ApiNotifyPeerType, ApiPeerNotifySettings } from '../../../api/types';
import type { IconName } from '../../../types/icons';

import { NOTIFICATION_MAX_VOLUME } from '../../../config';
import { isChatChannel } from '../../../global/helpers';
import { selectChat } from '../../../global/selectors';
import { IS_IOS } from '../../../util/browser/windowEnvironment';
import { isUserId } from '../../../util/entities/ids';
import {
  checkIfNotificationsSupported,
  checkIfPushSupported,
  playNotifySound,
} from '../../../util/notifications';

import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';
import useRunDebounced from '../../../hooks/useRunDebounced';

import Island, { IslandDescription, IslandTitle } from '../../gili/layout/Island';
import RangeSlider from '../../ui/RangeSlider';
import NotificationPreview from './NotificationPreview';
import SettingsSwitch from './SettingsSwitch';

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

type StateProps = {
  notifyDefaults?: Record<ApiNotifyPeerType, ApiPeerNotifySettings>;
  hasContactJoinedNotifications: boolean;
  shouldNotifyAboutPinnedMessages: boolean;
  hasWebNotifications: boolean;
  hasPushNotifications: boolean;
  hasPasscode?: boolean;
  shouldShowPushPreviewsWhenLocked: boolean;
  notificationSoundVolume: number;
  isNotificationNameHidden?: boolean;
  isNotificationTextHidden?: boolean;
  notifyExceptionById: Record<string, ApiPeerNotifySettings>;
};

const SettingsNotifications = ({
  isActive,
  onReset,
  notifyDefaults,
  hasContactJoinedNotifications,
  shouldNotifyAboutPinnedMessages,
  hasPushNotifications,
  hasWebNotifications,
  hasPasscode,
  shouldShowPushPreviewsWhenLocked,
  notificationSoundVolume,
  isNotificationNameHidden,
  isNotificationTextHidden,
  notifyExceptionById,
}: OwnProps & StateProps) => {
  const {
    loadNotificationSettings,
    setSettingOption,
    updateContactSignUpNotification,
    updateNotificationSettings,
    updateWebNotificationSettings,
  } = getActions();
  const lang = useLang();

  useEffect(() => {
    loadNotificationSettings();
  }, [loadNotificationSettings]);

  const runDebounced = useRunDebounced(500, true);

  const areNotificationsSupported = checkIfNotificationsSupported();
  const areOfflineNotificationsSupported = areNotificationsSupported
    && checkIfPushSupported();

  const exceptionCounts = useMemo(() => {
    const global = getGlobal();
    const counts: Record<ApiNotifyPeerType, number> = { users: 0, groups: 0, channels: 0 };
    Object.entries(notifyExceptionById).forEach(([id, { mutedUntil }]) => {
      if (mutedUntil === undefined) return;
      const chat = selectChat(global, id);
      if (isUserId(id)) counts.users++;
      else if (chat) counts[isChatChannel(chat) ? 'channels' : 'groups']++;
    });
    return counts;
  }, [notifyExceptionById]);

  const handleWebNotificationsChange = useLastCallback((isEnabled: boolean) => {
    updateWebNotificationSettings({
      hasWebNotifications: isEnabled,
      hasPushNotifications: isEnabled ? undefined : false,
    });
  });

  const handlePushNotificationsChange = useLastCallback((isEnabled: boolean) => {
    updateWebNotificationSettings({ hasPushNotifications: isEnabled });
  });

  const handlePushPreviewsChange = useLastCallback((isEnabled: boolean) => {
    updateWebNotificationSettings({ shouldShowPushPreviewsWhenLocked: isEnabled });
  });

  const handleContactNotificationChange = useLastCallback((isEnabled: boolean) => {
    updateContactSignUpNotification({ isSilent: !isEnabled });
  });

  const handlePinnedMessagesNotificationChange = useLastCallback((isEnabled: boolean) => {
    setSettingOption({ shouldNotifyAboutPinnedMessages: isEnabled });
  });

  const handleVolumeChange = useCallback((volume: number) => {
    updateWebNotificationSettings({
      notificationSoundVolume: volume,
    });
    runDebounced(() => playNotifySound(undefined, volume));
  }, [runDebounced, updateWebNotificationSettings]);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  function renderPeerType(peerType: ApiNotifyPeerType, icon: IconName, label: string) {
    const isMuted = Boolean(notifyDefaults?.[peerType]?.mutedUntil);
    const count = exceptionCounts[peerType];
    const state = lang(isMuted ? 'NotificationsOff' : 'NotificationsOn');

    return (
      <SettingsSwitch
        icon={icon}
        label={label}
        description={count ? lang('NotificationsExceptions', { state, count }, { pluralValue: count }) : state}
        checked={!isMuted}
        onChange={(isEnabled) => updateNotificationSettings({
          peerType, isMuted: !isEnabled, shouldShowPreviews: Boolean(notifyDefaults?.[peerType]?.shouldShowPreviews),
        })}
      />
    );
  }

  function renderPreviews(peerType: ApiNotifyPeerType, icon: IconName, label: string) {
    const isMuted = Boolean(notifyDefaults?.[peerType]?.mutedUntil);

    return (
      <SettingsSwitch
        icon={icon}
        label={label}
        disabled={isMuted}
        checked={Boolean(notifyDefaults?.[peerType]?.shouldShowPreviews)}
        onChange={(shouldShowPreviews) => updateNotificationSettings({ peerType, isMuted, shouldShowPreviews })}
      />
    );
  }

  return (
    <div className="settings-content custom-scroll">
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('NotificationsGeneralTitle')}</IslandTitle>
      <Island>
        <SettingsSwitch
          icon="unmute"
          label={lang('NotificationsDesktop')}
          checked={hasWebNotifications}
          disabled={!areNotificationsSupported}
          onChange={handleWebNotificationsChange}
        />
        {!window.telegrum && !window.telegrumMobile && (
          <SettingsSwitch
            icon="cloud-download"
            label={lang('NotificationsOffline')}
            description={areOfflineNotificationsSupported ? undefined : lang('SettingsOfflineNotificationUnsupported')}
            checked={hasPushNotifications}
            disabled={!hasWebNotifications || !areOfflineNotificationsSupported}
            onChange={handlePushNotificationsChange}
          />
        )}
        {hasPasscode && !window.telegrum && !window.telegrumMobile && (
          <SettingsSwitch
            icon="lock"
            label={lang('PushPreviewsWhenLocked')}
            description={lang('PushPreviewsWhenLockedInfo')}
            checked={shouldShowPushPreviewsWhenLocked}
            disabled={!hasWebNotifications || !hasPushNotifications || !areOfflineNotificationsSupported}
            onChange={handlePushPreviewsChange}
          />
        )}
        {!IS_IOS && (
          <RangeSlider
            label={lang('NotificationsSound')}
            min={0}
            max={NOTIFICATION_MAX_VOLUME}
            disabled={!areNotificationsSupported}
            value={notificationSoundVolume}
            onChange={handleVolumeChange}
          />
        )}
        <NotificationPreview
          isNameHidden={isNotificationNameHidden}
          isTextHidden={isNotificationTextHidden}
          isDisabled={!hasWebNotifications}
        />
      </Island>
      <IslandDescription>{lang('NotificationsPreviewInfo')}</IslandDescription>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('NotificationsFromChats')}</IslandTitle>
      <Island>
        {renderPeerType('users', 'user', lang('AutodownloadPrivateChats'))}
        {renderPeerType('groups', 'group', lang('FilterGroups'))}
        {renderPeerType('channels', 'channel', lang('FilterChannels'))}
      </Island>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('NotificationsPreviewsTitle')}</IslandTitle>
      <Island>
        {renderPreviews('users', 'user', lang('AutodownloadPrivateChats'))}
        {renderPreviews('groups', 'group', lang('FilterGroups'))}
        {renderPreviews('channels', 'channel', lang('FilterChannels'))}
      </Island>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('NotificationsEventsTitle')}</IslandTitle>
      <Island>
        <SettingsSwitch
          icon="add-user"
          label={lang('ContactJoined')}
          checked={hasContactJoinedNotifications}
          onChange={handleContactNotificationChange}
        />
        <SettingsSwitch
          icon="pin"
          label={lang('PinnedMessagesNotifications')}
          checked={shouldNotifyAboutPinnedMessages}
          onChange={handlePinnedMessagesNotificationChange}
        />
      </Island>
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => {
    return {
      hasContactJoinedNotifications: Boolean(global.settings.byKey.hasContactJoinedNotifications),
      shouldNotifyAboutPinnedMessages: global.settings.byKey.shouldNotifyAboutPinnedMessages,
      hasWebNotifications: global.settings.byKey.hasWebNotifications,
      hasPushNotifications: global.settings.byKey.hasPushNotifications,
      hasPasscode: global.passcode.hasPasscode,
      shouldShowPushPreviewsWhenLocked: global.settings.byKey.shouldShowPushPreviewsWhenLocked,
      notificationSoundVolume: global.settings.byKey.notificationSoundVolume,
      isNotificationNameHidden: global.settings.byKey.isNotificationNameHidden,
      isNotificationTextHidden: global.settings.byKey.isNotificationTextHidden,
      notifyExceptionById: global.chats.notifyExceptionById,
      notifyDefaults: global.settings.notifyDefaults,
    };
  },
)(SettingsNotifications));
