import {
  memo, useEffect, useMemo, useRef, useState,
} from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import type { ApiMessage } from '../../../api/types';
import type { ApiMessageActionPhoneCall } from '../../../api/types/messageActions';

import { ARE_CALLS_SUPPORTED } from '../../../util/browser/windowEnvironment';
import buildClassName from '../../../util/buildClassName';
import { formatTimeDuration } from '../../../util/dates/duration';
import { formatCompactTimestamp, secondsToDate } from '../../../util/localization/dateFormat';
import { callApi } from '../../../api/gramjs';
import { getCallMessageKey } from '../../middle/message/helpers/messageActions';

import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Avatar from '../../common/Avatar';
import FullNameTitle from '../../common/FullNameTitle';
import Icon from '../../common/icons/Icon';
import Button from '../../ui/Button';
import InfiniteScroll from '../../ui/InfiniteScroll';
import Loading from '../../ui/Loading';

import styles from './PhoneCalls.module.scss';

const CALLS_SLICE = 50;

type OwnProps = {
  isActive: boolean;
  isMissedOnly: boolean;
  onReset: NoneToVoidFunction;
};

const PhoneCalls = ({ isActive, isMissedOnly, onReset }: OwnProps) => {
  const { requestMasterAndRequestCall, openChat, openChatWithInfo } = getActions();

  const lang = useLang();
  const [messages, setMessages] = useState<ApiMessage[] | undefined>();
  const nextOffsetIdRef = useRef<number | undefined>();
  const requestIdRef = useRef(0);
  const isLoadingRef = useRef(false);

  useHistoryBack({ isActive, onBack: onReset });

  const load = useLastCallback(async (isFirstPage: boolean) => {
    if (!isFirstPage && (isLoadingRef.current || !nextOffsetIdRef.current)) return;

    isLoadingRef.current = true;
    const requestId = ++requestIdRef.current;
    const result = await callApi('fetchRecentCalls', {
      offsetId: isFirstPage ? undefined : nextOffsetIdRef.current, isMissedOnly, limit: CALLS_SLICE,
    });
    // The switch between all and missed calls started a newer request
    if (requestId !== requestIdRef.current) return;

    isLoadingRef.current = false;
    nextOffsetIdRef.current = result?.nextOffsetId;
    setMessages((current) => (isFirstPage ? result?.messages || [] : [...current || [], ...result?.messages || []]));
  });

  useEffect(() => {
    if (!isActive) return;
    void load(true);
  }, [isActive, isMissedOnly]);

  const viewportIds = useMemo(() => messages?.map(({ chatId, id }) => `${chatId}_${id}`), [messages]);

  return (
    <InfiniteScroll
      className="chat-list custom-scroll"
      items={viewportIds}
      onLoadMore={() => load(false)}
    >
      {!messages ? <Loading key="loading" /> : !messages.length ? (
        <div key="empty" className={styles.empty}>
          <Icon name="phone-filled" className={styles.emptyIcon} />
          {lang('PhoneNoCalls')}
        </div>
      ) : messages.map((message) => {
        const user = getGlobal().users.byId[message.chatId];
        const action = message.content.action as ApiMessageActionPhoneCall | undefined;
        if (!user || action?.type !== 'phoneCall') return undefined;

        const isMissed = !message.isOutgoing && (action.reason === 'missed' || action.reason === 'busy');

        return (
          <div
            key={`${message.chatId}_${message.id}`}
            className={styles.row}
            role="button"
            tabIndex={0}
            data-testid="phone-call-row"
            onClick={() => (ARE_CALLS_SUPPORTED
              ? requestMasterAndRequestCall({ userId: user.id, isVideo: action.isVideo })
              : openChat({ id: user.id, shouldReplaceHistory: true }))}
          >
            <Icon
              name={action.isVideo ? 'video' : 'phone-filled'}
              className={buildClassName(styles.direction, !message.isOutgoing && styles.incoming)}
            />
            <Avatar peer={user} size="medium" />
            <div className={buildClassName(styles.info, isMissed && styles.missed)}>
              <FullNameTitle peer={user} />
              <div className={styles.status}>
                {lang(getCallMessageKey(action, message.isOutgoing))}
                {Boolean(action.duration) && ` (${formatTimeDuration(lang, action.duration)})`}
              </div>
            </div>
            <div className={styles.date}>{formatCompactTimestamp(lang, secondsToDate(message.date))}</div>
            <Button
              round
              size="smaller"
              color="translucent"
              className={styles.infoButton}
              ariaLabel={lang('Info')}
              iconName="info"
              onClick={(e) => {
                e.stopPropagation();
                openChatWithInfo({ id: user.id, shouldReplaceHistory: true });
              }}
            />
          </div>
        );
      })}
    </InfiniteScroll>
  );
};

export default memo(PhoneCalls);
