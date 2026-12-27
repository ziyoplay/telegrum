import { memo, useMemo } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { TabState } from '../../../global/types';
import type { TableAboutData } from '../common/TableAboutModal';

import { getReleaseNotesSince, RELEASE_NOTES } from '../../../util/releaseNotes';

import useCurrentOrPrev from '../../../hooks/useCurrentOrPrev';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import TableAboutModal from '../common/TableAboutModal';

export type OwnProps = {
  modal: TabState['releaseNotesModal'];
};

const ReleaseNotesModal = ({ modal }: OwnProps) => {
  const { closeReleaseNotesModal } = getActions();

  const lang = useLang();
  const { sinceVersion } = useCurrentOrPrev(modal) || {};

  const listItemData = useMemo<TableAboutData>(() => (
    (sinceVersion ? getReleaseNotesSince(sinceVersion) : RELEASE_NOTES).map(({ version, icon, textKeys }) => [
      icon,
      lang('TelegrumVersion', { version }),
      textKeys.map((key) => <div>{lang(key)}</div>),
    ])
  ), [lang, sinceVersion]);

  const handleClose = useLastCallback(() => {
    closeReleaseNotesModal();
  });

  return (
    <TableAboutModal
      isOpen={Boolean(modal)}
      header={(
        <>
          <h3>{lang('ReleaseNotesTitle')}</h3>
          <p>{lang('ReleaseNotesText', { version: TELEGRUM_VERSION })}</p>
        </>
      )}
      listItemData={listItemData}
      buttonText={lang('OK')}
      onClose={handleClose}
    />
  );
};

export default memo(ReleaseNotesModal);
