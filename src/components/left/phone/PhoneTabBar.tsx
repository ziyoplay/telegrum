import {
  memo, useEffect, useState,
} from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { IconName } from '../../../types/icons';
import type { RegularLangKey } from '../../../types/language';
import { LeftColumnContent, SettingsScreens } from '../../../types';

import buildClassName from '../../../util/buildClassName';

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

// Every tab screen has a bar of its own, so the highlight starts from where the last bar left it
let lastIndex = 2;

const PhoneTabBar = ({ active, onScrollToTop }: OwnProps) => {
  const { openLeftColumnContent, openSettingsScreen } = getActions();

  const lang = useLang();
  const activeIndex = TABS.findIndex(({ content }) => content === active);
  const [highlightedIndex, setHighlightedIndex] = useState(lastIndex);

  useEffect(() => {
    lastIndex = activeIndex;
    setHighlightedIndex(activeIndex);
  }, [activeIndex]);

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

  return (
    <div className={styles.root}>
      <div
        className={styles.bar}
        role="tablist"
        style={`--tab-index: ${highlightedIndex}; --tab-count: ${TABS.length}`}
      >
        <div className={styles.highlight} />
        {TABS.map(({ content, icon, titleKey }) => (
          <div
            key={content}
            className={buildClassName(styles.tab, content === active && styles.active)}
            role="tab"
            tabIndex={0}
            aria-selected={content === active}
            data-testid={`phone-tab-${titleKey}`}
            onClick={() => handleSelect(content)}
          >
            <Icon name={icon} className={styles.icon} />
            <span className={styles.title}>{lang(titleKey)}</span>
            {content === LeftColumnContent.ChatList && <UnreadCounter />}
          </div>
        ))}
      </div>
    </div>
  );
};

export default memo(PhoneTabBar);
