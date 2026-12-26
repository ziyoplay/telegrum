import { memo, useMemo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { AiEditorContent, TabState } from '../../../global/types';

import { selectIsCurrentUserPremium } from '../../../global/selectors';
import { getRichInputAsFormatted } from '../../ui/textInput/richText';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import { AiEditorPreview } from '../../middle/composer/AiMessageEditorModal/AiEditorShared';
import { IslandDescription } from '@gili/layout/Island';
import Modal, { ModalCloseButton, ModalHeader, ModalTitle } from '@gili/modal/Modal';

import styles from './MessagePreviewModal.module.scss';

export type OwnProps = {
  modal: NonNullable<TabState['messagePreviewModal']>;
  isOpen: boolean;
};

type StateProps = {
  isPremium?: boolean;
};

const MessagePreviewModal = ({ modal, isOpen, isPremium }: OwnProps & StateProps) => {
  const { closeMessagePreviewModal } = getActions();
  const { richMessage } = modal;

  const lang = useLang();

  const isRegular = useMemo(() => Boolean(getRichInputAsFormatted(richMessage)), [richMessage]);
  const content = useMemo<AiEditorContent>(() => {
    const text = getRichInputAsFormatted(richMessage, { isApproximate: !isPremium });
    return text ? { type: 'text', text } : { type: 'rich', richMessage };
  }, [richMessage, isPremium]);

  const handleClose = useLastCallback(() => {
    closeMessagePreviewModal();
  });

  return (
    <Modal
      isOpen={isOpen}
      header={(
        <ModalHeader>
          <ModalCloseButton />
          <ModalTitle>{lang('MessagePreviewTitle')}</ModalTitle>
        </ModalHeader>
      )}
      width="slim"
      onClose={handleClose}
    >
      <div className={styles.background}>
        <div className={styles.bubble}>
          <AiEditorPreview content={content} />
        </div>
      </div>
      <IslandDescription>
        {lang(isRegular ? 'MessagePreviewRegular' : isPremium ? 'MessagePreviewRich' : 'MessagePreviewSimplified')}
      </IslandDescription>
    </Modal>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => ({
    isPremium: selectIsCurrentUserPremium(global),
  }),
)(MessagePreviewModal));
