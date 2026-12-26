import { memo } from '../../lib/teact/teact';
import { getActions } from '../../global';

import {
  checkDesktopUpdate, getUpdateProgress, getUpdateStatus, getUpdateVersion, installDesktopUpdate,
} from '../../util/desktopUpdate';

import useDerivedState from '../../hooks/useDerivedState';
import useLang from '../../hooks/useLang';
import useLastCallback from '../../hooks/useLastCallback';

import Button from '../ui/Button';

import styles from './TelegrumVersions.module.scss';

const TelegrumVersions = () => {
  const { openReleaseNotesModal } = getActions();
  const lang = useLang();
  const updateStatus = useDerivedState(getUpdateStatus);
  const updateVersion = useDerivedState(getUpdateVersion);
  const updateProgress = useDerivedState(getUpdateProgress);

  const handleClick = useLastCallback(async () => {
    if (updateVersion) {
      await installDesktopUpdate();
      return;
    }

    await checkDesktopUpdate();
  });

  return (
    <div className={styles.root}>
      <div>{lang('TelegrumVersion', { version: TELEGRUM_VERSION })}</div>
      <div>{lang('TelegramVersion', { version: APP_VERSION })}</div>
      <Button
        isText
        size="smaller"
        fluid
        className={styles.update}
        onClick={() => openReleaseNotesModal()}
      >
        {lang('ReleaseNotesTitle')}
      </Button>
      {(window.telegrum || window.telegrumMobile) && (
        <Button
          isText
          size="smaller"
          fluid
          className={styles.update}
          disabled={updateProgress !== undefined || (!updateVersion && updateStatus === 'checking')}
          onClick={handleClick}
        >
          {updateProgress !== undefined
            ? lang('DesktopUpdateProgress', { percent: updateProgress })
            : updateVersion
              ? lang('DesktopUpdateRestart', { version: updateVersion })
              : lang(updateStatus === 'checking' ? 'DesktopUpdateChecking' : 'DesktopUpdateCheck')}
        </Button>
      )}
      <div role="status">
        {!updateVersion && updateStatus === 'current' && lang('DesktopUpdateNone')}
        {!updateVersion && updateStatus === 'failed' && lang('DesktopUpdateCheckFailed')}
        {!updateVersion && updateStatus === 'reinstall' && lang('MobileUpdateReinstall')}
      </div>
    </div>
  );
};

export default memo(TelegrumVersions);
