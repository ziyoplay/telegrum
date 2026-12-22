import type { OwnProps } from './TelegrumFeaturesModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const TelegrumFeaturesModalAsync = (props: OwnProps) => {
  const TelegrumFeaturesModal = useModuleLoader(Bundles.Extra, 'TelegrumFeaturesModal', !props.modal);

  return TelegrumFeaturesModal ? <TelegrumFeaturesModal {...props} /> : undefined;
};

export default TelegrumFeaturesModalAsync;
