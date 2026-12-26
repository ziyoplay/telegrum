import { memo } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { ApiUser } from '../../../api/types';
import type { TabState } from '../../../global/types';

import { getMainUsername, getUserFullName } from '../../../global/helpers';
import buildClassName from '../../../util/buildClassName';

import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Avatar from '../../common/Avatar';
import ManageBot from '../../right/management/ManageBot';
import Button from '../../ui/Button';
import Spinner from '../../ui/Spinner';
import Transition from '../../ui/Transition';
import Island, { IslandDescription } from '@gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '@gili/layout/Row';
import Modal, { ModalCloseButton, ModalHeader, ModalHeaderAction, ModalTitle } from '@gili/modal/Modal';

import styles from './MyBotsModal.module.scss';

export type OwnProps = {
  modal: NonNullable<TabState['myBotsModal']>;
  isOpen: boolean;
};

type StateProps = {
  usersById: Record<string, ApiUser>;
};

const MyBotsModal = ({ modal, isOpen, usersById }: OwnProps & StateProps) => {
  const { closeMyBotsModal, openMyBotsModal, startBotCreation, openChat } = getActions();

  const lang = useLang();

  const { botIds, selectedBotId } = modal;
  const selectedBot = selectedBotId ? usersById[selectedBotId] : undefined;

  const handleClose = useLastCallback(() => {
    closeMyBotsModal();
  });

  const handleBack = useLastCallback(() => {
    openMyBotsModal();
  });

  const handleOpenChat = useLastCallback(() => {
    closeMyBotsModal();
    openChat({ id: selectedBotId });
  });

  const header = (
    <ModalHeader>
      <ModalCloseButton onBack={selectedBot && handleBack} />
      <ModalTitle>{selectedBot ? getUserFullName(lang, selectedBot) : lang('MenuMyBots')}</ModalTitle>
      {selectedBot && (
        <ModalHeaderAction>
          <Button
            round
            color="translucent"
            size="tiny"
            iconName="message"
            ariaLabel={lang('BotOpenChat')}
            onClick={handleOpenChat}
          />
        </ModalHeaderAction>
      )}
    </ModalHeader>
  );

  return (
    <Modal
      isOpen={isOpen}
      header={header}
      width="slim"
      height="regular"
      dialogClassName={styles.modal}
      noScrollable
      noContentInlinePadding
      contentClassName={styles.content}
      onClose={handleClose}
      onEsc={selectedBot && handleBack}
    >
      <Transition
        name="slideFade"
        activeKey={selectedBot ? 1 : 0}
        className={styles.transition}
        shouldCleanup
        cleanupExceptionKey={0}
      >
        {selectedBot ? (
          <ManageBot key={selectedBot.id} userId={selectedBot.id} isActive={isOpen} onClose={handleBack} />
        ) : (
          <div className={buildClassName(styles.list, 'custom-scroll')}>
            <Island>
              <Row
                before={<RowIcon name="add" />}
                title={lang('CreateBotTitle')}
                tone="primary"
                dividerInset={RowDividerInset.IconRegular}
                ripple
                onClick={() => startBotCreation()}
              />
            </Island>
            {!botIds && <div className={styles.loading}><Spinner color="gray" /></div>}
            {botIds?.length === 0 && <IslandDescription>{lang('MyBotsEmpty')}</IslandDescription>}
            {Boolean(botIds?.length) && (
              <Island>
                {botIds.map((id) => {
                  const bot = usersById[id];
                  if (!bot) return undefined;

                  return (
                    <Row
                      key={id}
                      before={<Avatar className={styles.avatar} peer={bot} size="small" />}
                      title={getUserFullName(lang, bot)}
                      subtitle={`@${getMainUsername(bot)}`}
                      dividerInset={RowDividerInset.WideRegular}
                      ripple
                      onClick={() => openMyBotsModal({ botId: id })}
                    />
                  );
                })}
              </Island>
            )}
          </div>
        )}
      </Transition>
    </Modal>
  );
};

export default memo(withGlobal<OwnProps>(
  (global): Complete<StateProps> => ({
    usersById: global.users.byId,
  }),
)(MyBotsModal));
