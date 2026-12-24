import { memo, useMemo } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { TabState } from '../../../global/types';
import type { TableAboutData } from '../common/TableAboutModal';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import TelegrumVersions from '../../common/TelegrumVersions';
import TableAboutModal from '../common/TableAboutModal';

export type OwnProps = {
  modal: TabState['isTelegrumFeaturesModalOpen'];
};

const TelegrumFeaturesModal = ({ modal }: OwnProps) => {
  const { closeTelegrumFeaturesModal } = getActions();

  const lang = useLang();

  const listItemData = useMemo<TableAboutData>(() => [
    ['ai', lang('TelegrumFeatureAi'), lang('TelegrumFeatureAiText')],
    ['text', lang('TelegrumFeatureFormatting'), lang('TelegrumFeatureFormattingText')],
    ['task-list', lang('TelegrumFeatureChecklists'), lang('TelegrumFeatureChecklistsText')],
    ['bots', lang('TelegrumFeatureBots'), lang('TelegrumFeatureBotsText')],
    ['palette', lang('TelegrumFeatureLook'), lang('TelegrumFeatureLookText')],
    ['folder', lang('TelegrumFeatureFolders'), lang('TelegrumFeatureFoldersText')],
    ['bolt', lang('TelegrumFeatureSpeed'), lang('TelegrumFeatureSpeedText')],
    ['download', lang('TelegrumFeatureDownloads'), lang('TelegrumFeatureDownloadsText')],
    ['zoom-in', lang('TelegrumFeatureMedia'), lang('TelegrumFeatureMediaText')],
  ], [lang]);

  const handleClose = useLastCallback(() => {
    closeTelegrumFeaturesModal();
  });

  return (
    <TableAboutModal
      isOpen={Boolean(modal)}
      header={(
        <>
          <h3>{lang('MenuTelegrumFeatures')}</h3>
          <p>{lang('TelegrumFeaturesText')}</p>
        </>
      )}
      listItemData={listItemData}
      footer={<TelegrumVersions />}
      buttonText={lang('OK')}
      onClose={handleClose}
    />
  );
};

export default memo(TelegrumFeaturesModal);
