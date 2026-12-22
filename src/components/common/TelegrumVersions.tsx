import { memo } from '../../lib/teact/teact';

import useLang from '../../hooks/useLang';

import styles from './TelegrumVersions.module.scss';

const TelegrumVersions = () => {
  const lang = useLang();

  return (
    <div className={styles.root}>
      <div>{lang('TelegrumVersion', { version: TELEGRUM_VERSION })}</div>
      <div>{lang('TelegramVersion', { version: APP_VERSION })}</div>
    </div>
  );
};

export default memo(TelegrumVersions);
