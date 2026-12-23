import { memo, useState } from '../../lib/teact/teact';
import { getActions } from '../../global';

import {
  checkDesktopUpdate, getUpdateProgress, getUpdateVersion, installDesktopUpdate,
} from '../../util/desktopUpdate';

import useDerivedState from '../../hooks/useDerivedState';
import useLang from '../../hooks/useLang';
import useLastCallback from '../../hooks/useLastCallback';

import Button from '../ui/Button';

import styles from './TelegrumVersions.module.scss';

const TelegrumVersions = () => {
  const { showNotification } = getActions();
  const lang = useLang();
  const [isChecking, setIsChecking] = useState(false);
  const updateVersion = useDerivedState(getUpdateVersion);
  const updateProgress = useDerivedState(getUpdateProgress);

  const handleClick = useLastCallback(async () => {
    if (updateVersion) {
      await installDesktopUpdate();
      return;
    }

    setIsChecking(true);
    try {
      if (!await checkDesktopUpdate()) showNotification({ message: { key: 'DesktopUpdateNone' } });
    } catch {
      showNotification({ message: { key: 'DesktopUpdateCheckFailed' } });
    } finally {
      setIsChecking(false);
    }
  });

  return (
    <div className={styles.root}>
      <div>{lang('TelegrumVersion', { version: TELEGRUM_VERSION })}</div>
      <div>{lang('TelegramVersion', { version: APP_VERSION })}</div>
      {window.telegrum && (
        <Button
          isText
          size="smaller"
          fluid
          className={styles.update}
          disabled={isChecking || updateProgress !== undefined}
          onClick={handleClick}
        >
          {updateProgress !== undefined
            ? lang('DesktopUpdateProgress', { percent: updateProgress })
            : updateVersion
              ? lang('DesktopUpdateInstall', { version: updateVersion })
              : lang('DesktopUpdateCheck')}
        </Button>
      )}
    </div>
  );
};

export default memo(TelegrumVersions);
