import { memo, useState } from '../../../lib/teact/teact';

import buildClassName from '../../../util/buildClassName';

import useLang from '../../../hooks/useLang';

import Island, { IslandTitle } from '../../gili/layout/Island';

import styles from './AppIconPicker.module.scss';

const AppIconPicker = () => {
  const bridge = window.telegrum;
  const lang = useLang();
  const [selected, setSelected] = useState(bridge?.appIcon);

  // Only the desktop shell can change the window icon
  if (!bridge) return undefined;

  return (
    <>
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('SettingsAppIcon')}</IslandTitle>
      <Island>
        <div className={styles.root}>
          {bridge.appIcons.map((icon) => (
            <button
              key={icon}
              type="button"
              className={buildClassName(styles.icon, icon === selected && styles.selected)}
              aria-label={lang('SettingsAppIconItem', { name: icon })}
              aria-pressed={icon === selected}
              onClick={() => {
                bridge.setAppIcon(icon);
                setSelected(icon);
              }}
            >
              <img src={`./app-icons/${icon}.png`} alt="" draggable={false} />
            </button>
          ))}
        </div>
      </Island>
    </>
  );
};

export default memo(AppIconPicker);
