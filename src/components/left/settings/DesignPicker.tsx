import { memo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { AppDesign, PerformanceType } from '../../../types';
import type { RegularLangKey } from '../../../types/language';

import { selectSharedSettings } from '../../../global/selectors/sharedState';
import buildClassName from '../../../util/buildClassName';
import { DEFAULT_DESIGN, DESIGNS } from '../../../util/designs';

import useLang from '../../../hooks/useLang';

import Island, { IslandDescription, IslandTitle } from '../../gili/layout/Island';

import styles from './DesignPicker.module.scss';

type StateProps = {
  design: AppDesign;
  performance: PerformanceType;
};

const TITLE_KEYS: Record<AppDesign, RegularLangKey> = {
  desktop: 'SettingsDesignDesktop',
  classic: 'SettingsDesignClassic',
  cards: 'SettingsDesignCards',
  minimal: 'SettingsDesignMinimal',
};

const DesignPicker = ({ design, performance }: StateProps) => {
  const { setSharedSettingOption } = getActions();
  const lang = useLang();

  function handleSelect(newDesign: AppDesign) {
    if (newDesign === design) return;
    setSharedSettingOption({
      design: newDesign,
      // The glass belongs to the look of the first version, the others are drawn for opaque surfaces
      performance: { ...performance, glassEffect: newDesign === 'classic' },
      wasAnimationLevelSetManually: true,
    });
  }

  return (
    <>
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('SettingsDesign')}</IslandTitle>
      <Island>
        <div className={styles.root}>
          {DESIGNS.map((name) => (
            <button
              key={name}
              type="button"
              className={buildClassName(styles.item, name === design && styles.selected)}
              aria-pressed={name === design}
              onClick={() => handleSelect(name)}
            >
              <span className={buildClassName(styles.preview, styles[name])} aria-hidden>
                <span className={styles.sidebar} />
                <span className={styles.list}>
                  <span className={styles.chat} />
                  <span className={styles.chat} />
                  <span className={styles.chat} />
                </span>
                <span className={styles.middle}>
                  <span className={styles.message} />
                  <span className={buildClassName(styles.message, styles.own)} />
                </span>
              </span>
              {lang(TITLE_KEYS[name])}
            </button>
          ))}
        </div>
      </Island>
      <IslandDescription>{lang('SettingsDesignInfo')}</IslandDescription>
    </>
  );
};

export default memo(withGlobal((global): Complete<StateProps> => {
  const { design = DEFAULT_DESIGN, performance } = selectSharedSettings(global);
  return { design, performance };
})(DesignPicker));
