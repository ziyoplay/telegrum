import type { OwnProps } from './MyBotsModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const MyBotsModalAsync = (props: OwnProps) => {
  const { isOpen } = props;
  const MyBotsModal = useModuleLoader(Bundles.Extra, 'MyBotsModal', !isOpen);

  return MyBotsModal ? <MyBotsModal {...props} /> : undefined;
};

export default MyBotsModalAsync;
