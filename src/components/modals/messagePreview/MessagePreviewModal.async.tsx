import type { OwnProps } from './MessagePreviewModal';

import { Bundles } from '../../../util/moduleLoader';

import useModuleLoader from '../../../hooks/useModuleLoader';

const MessagePreviewModalAsync = (props: OwnProps) => {
  const { isOpen } = props;
  const MessagePreviewModal = useModuleLoader(Bundles.Extra, 'MessagePreviewModal', !isOpen);

  return MessagePreviewModal ? <MessagePreviewModal {...props} /> : undefined;
};

export default MessagePreviewModalAsync;
