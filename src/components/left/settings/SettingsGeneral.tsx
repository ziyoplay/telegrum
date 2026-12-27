import {
  memo, useCallback,
} from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { SharedSettings } from '../../../global/types';
import type { ThemeKey, TimeFormat } from '../../../types';
import type { IRadioOption } from '../../ui/RadioGroup';
import { SettingsScreens } from '../../../types';

import { selectSharedSettings } from '../../../global/selectors/sharedState';
import { IS_IOS } from '../../../util/browser/windowEnvironment';
import { getSystemTheme } from '../../../util/systemTheme';

import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Island, { IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import RadioGroup from '../../ui/RadioGroup';
import RangeSlider from '../../ui/RangeSlider';
import AppIconPicker from './AppIconPicker';
import ChatThemesPicker from './ChatThemesPicker';
import DesignPicker from './DesignPicker';
import SettingsSwitch from './SettingsSwitch';

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

type StateProps =
  Pick<SharedSettings, (
    'messageTextSize' |
    'shouldReplaceTextShortcuts' |
    'timeFormat' |
    'theme' |
    'shouldUseSystemTheme'
  )> & { customAccentColor?: string };

const DEFAULT_ACCENT_COLOR = '#3390ec';

const SettingsGeneral = ({
  isActive,
  messageTextSize,
  shouldReplaceTextShortcuts,
  timeFormat,
  theme,
  shouldUseSystemTheme,
  customAccentColor,
  onReset,
}: OwnProps & StateProps) => {
  const {
    setSharedSettingOption, setThemeSettings, openSettingsScreen,
  } = getActions();

  const lang = useLang();

  const timeFormatOptions: IRadioOption[] = [{
    label: lang('SettingsTimeFormat12'),
    value: '12h',
  }, {
    label: lang('SettingsTimeFormat24'),
    value: '24h',
  }];

  const appearanceThemeOptions: IRadioOption[] = [{
    label: lang('EmptyChatAppearanceSystem'),
    value: 'auto',
  }, {
    label: lang('EmptyChatAppearanceLight'),
    value: 'light',
  }, {
    label: lang('EmptyChatAppearanceDark'),
    value: 'dark',
  }];

  const handleMessageTextSizeChange = useCallback((newSize: number) => {
    document.documentElement.style.setProperty(
      '--composer-text-size', `${Math.max(newSize, IS_IOS ? 16 : 15)}px`,
    );
    document.documentElement.style.setProperty('--message-meta-height', `${Math.floor(newSize * 1.25)}px`);
    document.documentElement.style.setProperty('--message-text-size', `${newSize}px`);
    document.documentElement.setAttribute('data-message-text-size', newSize.toString());

    setSharedSettingOption({ messageTextSize: newSize });
  }, []);

  const handleAppearanceThemeChange = useCallback((value: string) => {
    const newTheme = value === 'auto' ? getSystemTheme() : value as ThemeKey;

    setSharedSettingOption({ theme: newTheme });
    setSharedSettingOption({ shouldUseSystemTheme: value === 'auto' });
  }, []);

  const handleAccentColorChange = useLastCallback((accentColor?: string) => {
    (['light', 'dark'] as const).forEach((key) => {
      setThemeSettings({
        theme: key,
        chatThemeEmoticon: undefined,
        serverThemeSettings: accentColor ? { baseTheme: key === 'dark' ? 'night' : 'day', accentColor } : undefined,
      });
    });
  });

  const handleTimeFormatChange = useCallback((newTimeFormat: string) => {
    setSharedSettingOption({ timeFormat: newTimeFormat as TimeFormat });
    setSharedSettingOption({ wasTimeFormatSetManually: true });
  }, []);

  const handleTextShortcutReplacementChange = useLastCallback((shouldReplace: boolean) => {
    setSharedSettingOption({ shouldReplaceTextShortcuts: shouldReplace });
  });

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  return (
    <div className="settings-content custom-scroll">
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('Settings')}</IslandTitle>
      <Island>
        <RangeSlider
          label={lang('TextSize')}
          min={12}
          max={20}
          value={messageTextSize}
          testId="text-size-slider"
          onChange={handleMessageTextSizeChange}
        />
        <Row
          before={<RowIcon name="palette" />}
          title={lang('ChatBackground')}
          dividerInset={RowDividerInset.IconCompact}
          onClick={() => openSettingsScreen({ screen: SettingsScreens.GeneralChatBackground })}
        />
      </Island>

      <DesignPicker />

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('ColorTheme')}</IslandTitle>
      <Island>
        <ChatThemesPicker />
        <label className="accent-color-row">
          <span>{lang('SettingsAccentColor')}</span>
          <input
            type="color"
            value={customAccentColor || DEFAULT_ACCENT_COLOR}
            onChange={(e) => handleAccentColorChange(e.currentTarget.value)}
          />
        </label>
        {customAccentColor && (
          <Row
            title={lang('ThemeResetToDefaults')}
            dividerInset={RowDividerInset.Edge}
            onClick={() => handleAccentColorChange()}
          />
        )}
        <RadioGroup
          name="theme"
          options={appearanceThemeOptions}
          selected={shouldUseSystemTheme ? 'auto' : theme}
          onChange={handleAppearanceThemeChange}
        />
      </Island>

      <AppIconPicker />

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('SettingsTimeFormat')}</IslandTitle>
      <Island>
        <RadioGroup
          name="timeformat"
          options={timeFormatOptions}
          selected={timeFormat}
          onChange={handleTimeFormatChange}
        />
      </Island>

      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('SettingsKeyboard')}</IslandTitle>
      <Island>
        <SettingsSwitch
          label={lang('SettingsAutomaticTextReplacements')}
          description={lang('SettingsAutomaticTextReplacementsInfo')}
          checked={shouldReplaceTextShortcuts}
          onChange={handleTextShortcutReplacementChange}
        />
      </Island>
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => {
    const {
      theme,
      shouldUseSystemTheme,
      shouldReplaceTextShortcuts,
      messageTextSize,
      timeFormat,
      themes,
    } = selectSharedSettings(global);
    const themeSettings = themes[theme];

    return {
      shouldReplaceTextShortcuts,
      messageTextSize,
      timeFormat,
      theme,
      shouldUseSystemTheme,
      customAccentColor: themeSettings?.chatThemeEmoticon
        ? undefined : themeSettings?.serverThemeSettings?.accentColor,
    };
  },
)(SettingsGeneral));
