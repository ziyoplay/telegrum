import {
  memo, useEffect, useLayoutEffect, useRef,
} from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { IconName } from '../../../types/icons';
import type { RegularLangKey } from '../../../types/language';
import { LeftColumnContent, SettingsScreens } from '../../../types';

import buildClassName from '../../../util/buildClassName';
import { clamp } from '../../../util/math';
import { Bundles, loadBundle } from '../../../util/moduleLoader';
import {
  attachTabLens, dragTabLens, releaseTabLens, setTabLensTarget,
} from '../../../util/phoneTabLens';
import { onIdle } from '../../../util/schedulers';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Icon from '../../common/icons/Icon';
import UnreadCounter from '../../common/UnreadCounter';

import styles from './PhoneTabBar.module.scss';

type OwnProps = {
  active: LeftColumnContent;
  onScrollToTop?: NoneToVoidFunction;
};

const TABS: { content: LeftColumnContent; icon: IconName; titleKey: RegularLangKey }[] = [
  { content: LeftColumnContent.Contacts, icon: 'account-filled', titleKey: 'Contacts' },
  { content: LeftColumnContent.Calls, icon: 'phone-filled', titleKey: 'Calls' },
  { content: LeftColumnContent.ChatList, icon: 'comments', titleKey: 'Chats' },
  { content: LeftColumnContent.Settings, icon: 'settings-filled', titleKey: 'Settings' },
];

const PhoneTabBar = ({ active, onScrollToTop }: OwnProps) => {
  const { openLeftColumnContent, openSettingsScreen } = getActions();

  const lang = useLang();
  const activeIndex = TABS.findIndex(({ content }) => content === active);
  const barRef = useRef<HTMLDivElement>();
  const markRef = useRef<HTMLDivElement>();
  const dropRef = useRef<HTMLDivElement>();
  const liftedTabsRef = useRef<HTMLDivElement>();

  useLayoutEffect(() => attachTabLens({
    bar: barRef.current!,
    mark: markRef.current!,
    drop: dropRef.current!,
    liftedTabs: liftedTabsRef.current!,
  }, TABS.length), []);

  // Settings open without a loading screen
  useEffect(() => onIdle(() => loadBundle(Bundles.Extra)), []);

  useLayoutEffect(() => {
    setTabLensTarget(activeIndex);
  }, [activeIndex]);

  const getActiveIndex = useLastCallback(() => activeIndex);

  const handleSelect = useLastCallback((content: LeftColumnContent) => {
    if (content === active) {
      onScrollToTop?.();
      return;
    }

    if (content === LeftColumnContent.Settings) {
      openSettingsScreen({ screen: SettingsScreens.Main });
    } else {
      openLeftColumnContent({ contentKey: content });
    }
  });

  useEffect(() => {
    const bar = barRef.current!;
    let drag: { pointerId: number; startX: number; startIndex: number; tabWidth: number } | undefined;

    function getOffset(e: PointerEvent) {
      return drag!.startIndex + (e.clientX - drag!.startX) / drag!.tabWidth;
    }

    function handleDown(e: PointerEvent) {
      if (drag || !e.isPrimary) return;

      const { left, width } = bar.getBoundingClientRect();
      const tabWidth = width / TABS.length;
      const startIndex = clamp(Math.floor((e.clientX - left) / tabWidth), 0, TABS.length - 1);
      drag = {
        pointerId: e.pointerId, startX: e.clientX, startIndex, tabWidth,
      };
      bar.setPointerCapture(e.pointerId);
      dragTabLens(startIndex);
    }

    function handleMove(e: PointerEvent) {
      if (e.pointerId === drag?.pointerId) dragTabLens(getOffset(e));
    }

    function handleEnd(e: PointerEvent) {
      if (e.pointerId !== drag?.pointerId) return;

      const index = clamp(Math.round(getOffset(e)), 0, TABS.length - 1);
      drag = undefined;
      if (e.type === 'pointerup') {
        releaseTabLens(index);
        // Rendering the next screen takes time, so the lens sets off first
        requestAnimationFrame(() => setTimeout(() => handleSelect(TABS[index].content)));
      } else {
        releaseTabLens(getActiveIndex());
      }
    }

    bar.addEventListener('pointerdown', handleDown);
    bar.addEventListener('pointermove', handleMove);
    bar.addEventListener('pointerup', handleEnd);
    bar.addEventListener('pointercancel', handleEnd);

    return () => {
      bar.removeEventListener('pointerdown', handleDown);
      bar.removeEventListener('pointermove', handleMove);
      bar.removeEventListener('pointerup', handleEnd);
      bar.removeEventListener('pointercancel', handleEnd);
    };
  }, []);

  // Fingers are handled above, so only a click of a keyboard or a screen reader is left
  const handleClick = useLastCallback((e: React.MouseEvent, content: LeftColumnContent) => {
    if (!e.detail) handleSelect(content);
  });

  function renderTabs(isLifted?: boolean) {
    return TABS.map(({ content, icon, titleKey }) => (
      <div
        key={content}
        className={buildClassName(styles.tab, content === active && styles.active)}
        role={isLifted ? undefined : 'tab'}
        tabIndex={isLifted ? undefined : 0}
        aria-selected={isLifted ? undefined : content === active}
        data-testid={isLifted ? undefined : `phone-tab-${titleKey}`}
        onClick={isLifted ? undefined : (e) => handleClick(e, content)}
      >
        <Icon name={icon} className={styles.icon} />
        <span className={styles.title}>{lang(titleKey)}</span>
        {content === LeftColumnContent.ChatList && <UnreadCounter />}
      </div>
    ));
  }

  return (
    <div className={styles.root}>
      <div ref={barRef} className={buildClassName(styles.bar, 'no-swipe-back')} role="tablist">
        <div ref={markRef} className={styles.mark} />
        <div className={styles.tabs}>{renderTabs()}</div>
        <div ref={dropRef} className={styles.drop} aria-hidden>
          <div ref={liftedTabsRef} className={buildClassName(styles.tabs, styles.lifted)}>{renderTabs(true)}</div>
        </div>
      </div>
    </div>
  );
};

export default memo(PhoneTabBar);
