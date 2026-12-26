import { memo } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import { APP_NAME } from '../../../config';
import buildClassName from '../../../util/buildClassName';

import useLang from '../../../hooks/useLang';

import Icon from '../../common/icons/Icon';

import styles from './NotificationPreview.module.scss';

type OwnProps = {
  isNameHidden?: boolean;
  isTextHidden?: boolean;
  isDisabled?: boolean;
};

const NotificationPreview = ({ isNameHidden, isTextHidden, isDisabled }: OwnProps) => {
  const { setSettingOption } = getActions();
  const lang = useLang();

  function renderChip(label: string, isHidden: boolean | undefined, onClick: NoneToVoidFunction) {
    return (
      <button
        type="button"
        className={buildClassName(styles.chip, !isHidden && styles.chipActive)}
        aria-pressed={!isHidden}
        disabled={isDisabled}
        onClick={onClick}
      >
        <Icon name={isHidden ? 'eye-crossed-outline' : 'check'} />
        {label}
      </button>
    );
  }

  return (
    <div className={buildClassName(styles.root, isDisabled && styles.disabled)}>
      <div className={styles.card}>
        {isNameHidden
          ? <img className={styles.avatar} src="./app-icons/violet.png" alt="" draggable={false} />
          : <div className={buildClassName(styles.avatar, styles.letter)}>D</div>}
        <div className={styles.content}>
          <div className={styles.name}>{isNameHidden ? APP_NAME : 'Dino'}</div>
          <div className={styles.text}>
            {isTextHidden ? lang('NotificationMessageTextHidden') : lang('NotificationsPreviewSample')}
          </div>
        </div>
      </div>
      <div className={styles.chips}>
        {renderChip(lang('NotificationsPreviewName'), isNameHidden, () => {
          setSettingOption({ isNotificationNameHidden: !isNameHidden });
        })}
        {renderChip(lang('NotificationsPreviewText'), isTextHidden, () => {
          setSettingOption({ isNotificationTextHidden: !isTextHidden });
        })}
      </div>
    </div>
  );
};

export default memo(NotificationPreview);
