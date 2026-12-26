import { memo } from '../../lib/teact/teact';

import type { IconName } from '../../types/icons';

import buildClassName from '../../util/buildClassName';

import Icon from './icons/Icon';

import styles from './TelegrumIcon.module.scss';

type OwnProps = {
  name: IconName;
  className?: string;
};

const TelegrumIcon = ({ name, className }: OwnProps) => {
  return (
    <span className={buildClassName(styles.root, className)}>
      <Icon name={name} className={styles.icon} />
    </span>
  );
};

export default memo(TelegrumIcon);
