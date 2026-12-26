import type { OwnProps } from './TelegrumAiModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const TelegrumAiModalAsync = (props: OwnProps) => {
  const { isOpen } = props;
  const TelegrumAiModal = useModuleLoader(Bundles.Extra, 'TelegrumAiModal', !isOpen);

  return TelegrumAiModal ? <TelegrumAiModal {...props} /> : undefined;
};

export default TelegrumAiModalAsync;
