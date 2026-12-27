import type { OwnProps } from './ReleaseNotesModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const ReleaseNotesModalAsync = (props: OwnProps) => {
  const ReleaseNotesModal = useModuleLoader(Bundles.Extra, 'ReleaseNotesModal', !props.modal);

  return ReleaseNotesModal ? <ReleaseNotesModal {...props} /> : undefined;
};

export default ReleaseNotesModalAsync;
