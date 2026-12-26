import { memo, useEffect, useState } from '../../../lib/teact/teact';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Island, { IslandDescription, IslandTitle } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import SettingsSwitch from './SettingsSwitch';

const DownloadSettings = () => {
  const bridge = window.telegrum;
  const lang = useLang();
  const [settings, setSettings] = useState<TelegrumDownloadSettings | undefined>();

  useEffect(() => {
    void bridge?.getDownloadSettings().then(setSettings);
  }, [bridge]);

  const handleChooseFolder = useLastCallback(() => {
    void bridge!.chooseDownloadFolder().then(setSettings);
  });

  const handleAskChange = useLastCallback((shouldAsk: boolean) => {
    void bridge!.setShouldAskDownloadFolder(shouldAsk).then(setSettings);
  });

  // Only the desktop shell chooses where files go
  if (!bridge) return undefined;

  return (
    <>
      <IslandTitle dir={lang.isRtl ? 'rtl' : undefined}>{lang('DesktopDownloadsTitle')}</IslandTitle>
      <Island>
        <Row
          before={<RowIcon name="folder" />}
          title={lang('DesktopDownloadFolder')}
          subtitle={settings?.folder || lang('Loading')}
          subtitleDir="ltr"
          dividerInset={RowDividerInset.IconRegular}
          onClick={handleChooseFolder}
        />
        <SettingsSwitch
          icon="download"
          label={lang('DesktopDownloadAsk')}
          checked={Boolean(settings?.shouldAsk)}
          onChange={handleAskChange}
        />
      </Island>
      <IslandDescription>{lang('DesktopDownloadAskInfo')}</IslandDescription>
    </>
  );
};

export default memo(DownloadSettings);
