import type { TeactNode } from '../../../lib/teact/teact';
import { memo } from '../../../lib/teact/teact';

import useFrozenProps from '../../../hooks/useFrozenProps';
import useLang from '../../../hooks/useLang';
import useShowTransition from '../../../hooks/useShowTransition';

import Portal from '../../ui/Portal';

import styles from './SettingsWindow.module.scss';

const CLOSE_DURATION = 200;

type OwnProps = {
  isOpen: boolean;
  children: TeactNode;
  onClose: NoneToVoidFunction;
};

const SettingsWindow = ({ isOpen, children, onClose }: OwnProps) => {
  const lang = useLang();
  const { ref, shouldRender } = useShowTransition({ isOpen, closeDuration: CLOSE_DURATION, withShouldRender: true });
  // The reset of the settings must not flash while the window fades out
  const frozenProps = useFrozenProps({ children }, !isOpen);

  if (!shouldRender) return undefined;

  return (
    <Portal>
      <div ref={ref} className={styles.root}>
        <div className={styles.backdrop} onClick={onClose} />
        <div id="SettingsWindow" className={styles.panel} role="dialog" aria-label={lang('Settings')}>
          {frozenProps.children}
        </div>
      </div>
    </Portal>
  );
};

export default memo(SettingsWindow);
