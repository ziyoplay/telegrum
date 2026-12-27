import { memo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { AppDesign, PerformanceType } from '../../../types';
import type { RegularLangKey } from '../../../types/language';

import { selectSharedSettings } from '../../../global/selectors/sharedState';
import { VTT_DESIGN } from '../../../util/animations/viewTransitionTypes';
import { IS_MOBILE } from '../../../util/browser/windowEnvironment';
import buildClassName from '../../../util/buildClassName';
import { DEFAULT_DESIGN, DESIGNS, waitForDesign } from '../../../util/designs';

import { useViewTransition } from '../../../hooks/animations/useViewTransition';
import useAppLayout from '../../../hooks/useAppLayout';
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
  aurora: 'SettingsDesignAurora',
  neon: 'SettingsDesignNeon',
  cards: 'SettingsDesignCards',
  minimal: 'SettingsDesignMinimal',
};

const REVEAL_DURATION = 500;

const DesignPicker = ({ design, performance }: StateProps) => {
  const { setSharedSettingOption } = getActions();
  const lang = useLang();
  const { isMobile } = useAppLayout();
  const { startViewTransition } = useViewTransition();

  function handleSelect(newDesign: AppDesign, element: HTMLElement) {
    if (newDesign === design) return;

    const { left, top, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    startViewTransition(VTT_DESIGN, () => {
      setSharedSettingOption({
        design: newDesign,
        // On computers only the glass design is drawn for it, on phones the system looks so
        performance: { ...performance, glassEffect: newDesign === 'classic' || IS_MOBILE },
        wasAnimationLevelSetManually: true,
      }, { forceOnHeavyAnimation: true });
      return waitForDesign(newDesign);
    }, undefined, () => {
      // The new look grows out of the chosen preview
      document.documentElement.animate({
        clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      }, {
        duration: REVEAL_DURATION,
        easing: 'ease-in-out',
        pseudoElement: '::view-transition-new(root)',
      });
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
              onClick={(e) => handleSelect(name, e.currentTarget)}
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
              {lang(isMobile && name === 'desktop' ? 'SettingsDesignStandard' : TITLE_KEYS[name])}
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
