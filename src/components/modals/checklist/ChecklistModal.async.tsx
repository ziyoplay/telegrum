import type { OwnProps } from './ChecklistModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const ChecklistModalAsync = (props: OwnProps) => {
  const { isOpen } = props;
  const ChecklistModal = useModuleLoader(Bundles.Extra, 'ChecklistModal', !isOpen);

  return ChecklistModal ? <ChecklistModal {...props} /> : undefined;
};

export default ChecklistModalAsync;
