import { memo, useEffect, useRef } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { ApiStarsAmount, ApiTonAmount } from '../../../api/types';
import { LeftColumnContent, SettingsScreens } from '../../../types';

import {
  FAQ_URL, MIN_SHOWN_WALLET_NANOS, PRIVACY_URL, TON_CURRENCY_CODE,
} from '../../../config';
import { formatStarsAmount } from '../../../global/helpers/payments';
import {
  selectIsCurrentUserFrozen,
  selectIsGiveawayGiftsPurchaseAvailable,
  selectIsPremiumPurchaseBlocked,
  selectIsWalletAvailable,
} from '../../../global/selectors';
import { IS_ANDROID, IS_IOS } from '../../../util/browser/windowEnvironment';
import buildClassName from '../../../util/buildClassName';
import { formatStarsAsIcon, formatTonAsIcon, formatTonNumber } from '../../../util/localization/format';

import useAppLayout from '../../../hooks/useAppLayout';
import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';

import NewBadge from '../../common/NewBadge';
import ChatExtra from '../../common/profile/ChatExtra';
import ProfileInfo from '../../common/profile/ProfileInfo';
import TelegrumVersions from '../../common/TelegrumVersions';
import Island from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import PhoneSettingsSections from '../phone/PhoneSettingsSections';
import PhoneTabBar from '../phone/PhoneTabBar';

import styles from './SettingsMain.module.scss';

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

type StateProps = {
  sessionCount: number;
  currentUserId?: string;
  canBuyPremium?: boolean;
  isGiveawayAvailable?: boolean;
  isWalletAvailable?: boolean;
  isCurrentUserFrozen?: boolean;
  walletBalance?: bigint;
  starsBalance?: ApiStarsAmount;
  tonBalance?: ApiTonAmount;
};

const SettingsMain = ({
  isActive,
  currentUserId,
  sessionCount,
  canBuyPremium,
  isGiveawayAvailable,
  isWalletAvailable,
  isCurrentUserFrozen,
  walletBalance,
  starsBalance,
  tonBalance,
  onReset,
}: OwnProps & StateProps) => {
  const {
    loadMoreProfilePhotos,
    loadWalletState,
    openPremiumModal,
    openUrl,
    openGiftRecipientPicker,
    openGiftMarket,
    openStarsBalanceModal,
    openWalletModal,
    openSettingsScreen,
    openTelegrumFeaturesModal,
    openTelegrumAiSettingsModal,
    openSettingsConfirmation,
  } = getActions();

  const lang = useLang();

  const { isMobile, isPhoneUi } = useAppLayout();
  const scrollRef = useRef<HTMLDivElement>();
  const isMobileDevice = isMobile && (IS_IOS || IS_ANDROID);

  useEffect(() => {
    if (currentUserId) {
      loadMoreProfilePhotos({ peerId: currentUserId, isPreload: true });
    }
  }, [currentUserId]);

  useEffect(() => {
    if (isActive && isWalletAvailable && !isCurrentUserFrozen) {
      loadWalletState();
    }
  }, [isActive, isWalletAvailable, isCurrentUserFrozen]);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  const walletValue = walletBalance !== undefined && walletBalance >= MIN_SHOWN_WALLET_NANOS && (
    <span className="settings-item__current-value">
      {formatTonAsIcon(lang, formatTonNumber(lang, walletBalance, true), {
        withIconLast: true,
        className: styles.balanceGem,
      })}
    </span>
  );
  const starsValue = Boolean(starsBalance) && (
    <span className="settings-item__current-value">
      {formatStarsAsIcon(lang, formatStarsAmount(lang, starsBalance), {
        asFont: true,
        withIconLast: true,
        className: styles.balanceStar,
      })}
    </span>
  );
  const tonValue = Boolean(tonBalance) && (
    <span className="settings-item__current-value">
      {formatTonAsIcon(lang, tonBalance.amount, {
        withIconLast: true,
        className: styles.balanceGem,
      })}
    </span>
  );

  const profile = (
    <div className={styles.selfProfile}>
      {currentUserId && (
        <ProfileInfo
          peerId={currentUserId}
          isActive={Boolean(isActive)}
          canPlayVideo={Boolean(isActive)}
          isForSettings
        />
      )}
      {currentUserId && (
        <ChatExtra
          chatOrUserId={currentUserId}
          isInSettings
        />
      )}
    </div>
  );

  if (isPhoneUi) {
    return (
      <>
        <div className={buildClassName(styles.root, 'settings-main-scroll', 'custom-scroll')} ref={scrollRef}>
          {profile}
          <PhoneSettingsSections
            currentUserId={currentUserId}
            sessionCount={sessionCount}
            canBuyPremium={canBuyPremium}
            isGiveawayAvailable={isGiveawayAvailable}
            isWalletAvailable={isWalletAvailable}
            walletBalance={walletValue}
            starsBalance={starsValue}
            tonBalance={tonValue}
          />
        </div>
        <PhoneTabBar
          active={LeftColumnContent.Settings}
          onScrollToTop={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
        />
      </>
    );
  }

  return (
    <div className={buildClassName(styles.root, 'settings-main-scroll', 'custom-scroll')}>
      {profile}
      <div className={styles.menuSection}>
        {isWalletAvailable && (
          <Island>
            <Row
              before={<RowIcon name="gram-outline" />}
              title={lang('WalletMenuItem')}
              after={walletValue}
              dividerInset={RowDividerInset.IconCompact}
              onClick={() => openWalletModal()}
            />
          </Island>
        )}

        <Island>
          <Row
            before={<RowIcon name="user" />}
            title={lang('SettingsAccount')}
            subtitle={lang('SettingsAccountDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.EditProfile })}
            testId="settings-account"
          />

          <Row
            before={<RowIcon name="settings" />}
            title={lang('TelegramGeneralSettingsViewController')}
            subtitle={lang('SettingsGeneralDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.General })}
            testId="settings-general"
          />

          <Row
            before={<RowIcon name="unmute" />}
            title={lang('Notifications')}
            subtitle={lang('SettingsNotificationsDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Notifications })}
            testId="settings-notifications"
          />

          <Row
            before={<RowIcon name="lock" />}
            title={lang('PrivacySettings')}
            subtitle={lang('SettingsPrivacyDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Privacy })}
            testId="settings-privacy"
          />

          <Row
            before={<RowIcon name="data" />}
            title={lang('DataSettings')}
            subtitle={lang('SettingsDataDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.DataStorage })}
            testId="settings-data"
          />

          <Row
            before={<RowIcon name="folder" />}
            title={lang('Filters')}
            subtitle={lang('SettingsFoldersDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Folders })}
            testId="settings-folders"
          />

          <Row
            before={<RowIcon name="animations" />}
            title={lang('MenuAnimations')}
            subtitle={lang('SettingsPerformanceDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Performance })}
            testId="settings-animations"
          />

          <Row
            before={<RowIcon name="smile" />}
            title={lang('MenuStickers')}
            subtitle={lang('SettingsStickersDesc')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Stickers })}
            testId="settings-stickers"
          />

          <Row
            before={<RowIcon name="language" />}
            title={lang('Language')}
            after={lang.languageInfo?.nativeName || lang.rawCode}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.Language })}
            testId="settings-language"
          />

          {!isMobileDevice && (
            <Row
              before={<RowIcon name="keyboard" />}
              title={lang('KeyboardShortcuts')}
              subtitle={lang('KeyboardShortcutsDesc')}
              dividerInset={RowDividerInset.IconCompact}
              onClick={() => openSettingsScreen({ screen: SettingsScreens.KeyboardShortcuts })}
            />
          )}

          <Row
            before={<RowIcon name="devices-filled" />}
            title={lang('SessionsTitle')}
            subtitle={lang('SettingsSessionsDesc')}
            after={sessionCount > 0 ? sessionCount : undefined}
            afterClassName="settings-item__current-value"
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsScreen({ screen: SettingsScreens.ActiveSessions })}
            testId="settings-sessions"
          />
        </Island>

        <Island>
          {canBuyPremium && (
            <Row
              before={<RowIcon name="star-outline" />}
              title={lang('TelegramPremium')}
              dividerInset={RowDividerInset.IconCompact}
              onClick={() => openPremiumModal()}
              testId="settings-premium"
            />
          )}

          <Row
            before={<RowIcon name="star-regular" />}
            title={lang('MenuStars')}
            after={starsValue}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openStarsBalanceModal({})}
          />

          <Row
            before={<RowIcon name="earnings" />}
            title={lang('GramEarnings')}
            after={tonValue}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openStarsBalanceModal({ currency: TON_CURRENCY_CODE })}
          />

          {isGiveawayAvailable && (
            <Row
              before={<RowIcon name="market" />}
              title={(
                <span className={styles.titleWithBadge}>
                  {lang('GiftMarket')}
                  <NewBadge className={styles.newBadge} />
                </span>
              )}
              dividerInset={RowDividerInset.IconCompact}
              onClick={() => openGiftMarket()}
            />
          )}

          {isGiveawayAvailable && (
            <Row
              before={<RowIcon name="gift" />}
              title={lang('MenuSendGift')}
              dividerInset={RowDividerInset.IconCompact}
              onClick={() => openGiftRecipientPicker()}
            />
          )}
        </Island>

        <Island>
          <Row
            before={<RowIcon name="ai" />}
            title={lang('TelegrumAiSettings')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openTelegrumAiSettingsModal()}
          />
          <Row
            before={<RowIcon name="bolt" />}
            title={lang('MenuTelegrumFeatures')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openTelegrumFeaturesModal()}
          />
          <Row
            before={<RowIcon name="comments" />}
            title={lang('AskAQuestion')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openSettingsConfirmation({ confirmation: 'askQuestion' })}
          />
          <Row
            before={<RowIcon name="help" />}
            title={lang('MenuTelegramFaq')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openUrl({ url: FAQ_URL })}
          />
          <Row
            before={<RowIcon name="privacy-policy" />}
            title={lang('MenuPrivacyPolicy')}
            dividerInset={RowDividerInset.IconCompact}
            onClick={() => openUrl({ url: PRIVACY_URL })}
          />
        </Island>
        <TelegrumVersions />
      </div>
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => {
    const { currentUserId } = global;
    const isGiveawayAvailable = selectIsGiveawayGiftsPurchaseAvailable(global);
    const starsBalance = global.stars?.balance;
    const tonBalance = global.ton?.balance;

    return {
      sessionCount: global.activeSessions.orderedHashes.length,
      currentUserId,
      canBuyPremium: !selectIsPremiumPurchaseBlocked(global),
      isGiveawayAvailable,
      isWalletAvailable: selectIsWalletAvailable(global),
      isCurrentUserFrozen: selectIsCurrentUserFrozen(global),
      walletBalance: global.wallet?.state?.balance,
      starsBalance,
      tonBalance,
    };
  },
)(SettingsMain));
