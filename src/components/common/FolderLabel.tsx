import type { FolderLabel as FolderLabelType } from '../../types';

import buildClassName from '../../util/buildClassName';

import { getPeerColorClass } from '../../hooks/usePeerColor';

import styles from './FolderLabel.module.scss';

type OwnProps = {
  label: FolderLabelType;
  className?: string;
};

const FolderLabel = ({ label, className }: OwnProps) => (
  <span className={buildClassName(styles.root, getPeerColorClass(label.color), className)} dir="auto">
    {label.text}
  </span>
);

export default FolderLabel;
