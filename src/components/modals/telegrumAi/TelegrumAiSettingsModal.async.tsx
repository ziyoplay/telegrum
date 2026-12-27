import type { OwnProps } from './TelegrumAiSettingsModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const TelegrumAiSettingsModalAsync = (props: OwnProps) => {
  const { isOpen } = props;
  const TelegrumAiSettingsModal = useModuleLoader(Bundles.Extra, 'TelegrumAiSettingsModal', !isOpen);

  return TelegrumAiSettingsModal ? <TelegrumAiSettingsModal {...props} /> : undefined;
};

export default TelegrumAiSettingsModalAsync;
