import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import type { TabState } from '../../../global/types';
import type { RegularLangKey } from '../../../types/language';

import {
  getAiFailureKey, getAiLocalSettings, getAiProvider, MAX_INSTRUCTIONS_LENGTH, revokeAiChats, setAiInstructions,
  setAiProvider, type TelegrumAiFailure,
} from '../../../util/telegrumAi';

import useDerivedState from '../../../hooks/useDerivedState';
import useFlag from '../../../hooks/useFlag';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Button from '../../ui/Button';
import InputText from '../../ui/InputText';
import Select from '../../ui/Select';
import TextArea from '../../ui/TextArea';
import { IslandDescription, IslandTitle } from '@gili/layout/Island';
import Modal, {
  ModalCloseButton, ModalFooterActions, ModalHeader, ModalTitle,
} from '@gili/modal/Modal';

import styles from './TelegrumAi.module.scss';

export type OwnProps = {
  modal: NonNullable<TabState['isTelegrumAiSettingsModalOpen']>;
  isOpen: boolean;
};

const PROVIDERS: { id: TelegrumAiProvider; title?: string; titleKey?: RegularLangKey }[] = [
  { id: 'openai', title: 'OpenAI' },
  { id: 'anthropic', title: 'Anthropic Claude' },
  { id: 'gemini', title: 'Google Gemini' },
  { id: 'groq', title: 'Groq' },
  { id: 'openrouter', title: 'OpenRouter' },
  { id: 'ollama', titleKey: 'TelegrumAiProviderOllama' },
  { id: 'custom', titleKey: 'TelegrumAiProviderCustom' },
];

const TelegrumAiSettingsModal = ({ isOpen }: OwnProps) => {
  const { closeTelegrumAiSettingsModal, showNotification } = getActions();

  const lang = useLang();
  const settings = useDerivedState(getAiProvider);
  const localSettings = useDerivedState(getAiLocalSettings);

  const [provider, setProvider] = useState<TelegrumAiProvider>(settings?.provider || 'openai');
  const [baseUrl, setBaseUrl] = useState(settings?.provider === 'custom' ? settings.baseUrl : '');
  const [key, setKey] = useState('');
  const [models, setModels] = useState<string[]>();
  const [instructions, setInstructions] = useState(localSettings.instructions);
  const [failure, setFailure] = useState<TelegrumAiFailure>();
  const [isLoading, startLoading, stopLoading] = useFlag();

  const isConnected = settings?.provider === provider && (settings.hasKey || provider === 'ollama');
  const canConnect = provider === 'ollama' || provider === 'custom' ? provider === 'ollama' || Boolean(baseUrl.trim())
    : Boolean(key.trim()) || isConnected;
  const allowedChatsCount = Object.values(localSettings.allowedChatIds).flat().length;

  useEffect(() => {
    if (settings) void loadModels();
    // The list is needed once, when the window opens
    // eslint-disable-next-line react-hooks-static-deps/exhaustive-deps
  }, []);

  const loadModels = useLastCallback(async () => {
    startLoading();
    setFailure(undefined);
    const response = await window.telegrum!.fetchAiModels();
    stopLoading();
    if (response.error || !response.models) {
      setFailure({ error: response.error || 'provider', message: response.message });
      return;
    }
    setModels(response.models);
  });

  const handleConnect = useLastCallback(async () => {
    const response = await window.telegrum!.saveAiSettings({
      provider, baseUrl: provider === 'custom' ? baseUrl : undefined, key: key.trim() || undefined,
    });
    if (response.error) {
      setFailure({ error: response.error });
      return;
    }
    setAiProvider(response.settings);
    setKey('');
    await loadModels();
  });

  const handleModelChange = useLastCallback(async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const response = await window.telegrum!.saveAiSettings({
      provider, baseUrl: provider === 'custom' ? baseUrl : undefined, model: e.currentTarget.value,
    });
    if (response.error) setFailure({ error: response.error });
    else setAiProvider(response.settings);
  });

  const handleProviderChange = useLastCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setProvider(e.currentTarget.value as TelegrumAiProvider);
    setKey('');
    setModels(undefined);
    setFailure(undefined);
  });

  const handleDisconnect = useLastCallback(async () => {
    await window.telegrum!.resetAi();
    setAiProvider(undefined);
    setModels(undefined);
    setKey('');
    setFailure(undefined);
    showNotification({ message: { key: 'TelegrumAiDisconnected' } });
  });

  const handleClose = useLastCallback(() => {
    closeTelegrumAiSettingsModal();
  });

  const handleSave = useLastCallback(() => {
    setAiInstructions(instructions.trim());
    closeTelegrumAiSettingsModal();
  });

  const header = (
    <ModalHeader>
      <ModalCloseButton />
      <ModalTitle>{lang('TelegrumAiSettings')}</ModalTitle>
    </ModalHeader>
  );

  const footer = (
    <ModalFooterActions className={styles.footer}>
      <Button isText size="smaller" color="primary" fluid onClick={handleClose}>{lang('Cancel')}</Button>
      <Button isText size="smaller" color="primary" fluid onClick={handleSave}>{lang('Save')}</Button>
    </ModalFooterActions>
  );

  return (
    <Modal isOpen={isOpen} header={header} stickyFooter={footer} width="slim" onClose={handleClose}>
      {window.telegrum ? (
        <>
          <div className={styles.options}>
            <Select
              id="telegrum-ai-provider"
              label={lang('TelegrumAiProvider')}
              value={provider}
              hasArrow
              onChange={handleProviderChange}
            >
              {PROVIDERS.map(({ id, title, titleKey }) => (
                <option key={id} value={id} selected={id === provider}>{titleKey ? lang(titleKey) : title}</option>
              ))}
            </Select>
            {provider === 'custom' && (
              <InputText
                label={lang('TelegrumAiAddress')}
                placeholder="https://"
                inputMode="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.currentTarget.value)}
              />
            )}
            {provider !== 'ollama' && (
              <div className={styles.key}>
                <InputText
                  label={lang(isConnected ? 'TelegrumAiKeySaved' : 'TelegrumAiKey')}
                  autoComplete="off"
                  value={key}
                  onChange={(e) => setKey(e.currentTarget.value)}
                />
              </div>
            )}
            <Button
              className={styles.wideButton}
              color="green"
              disabled={!canConnect || isLoading}
              isLoading={isLoading}
              onClick={handleConnect}
            >
              {lang(isConnected ? 'TelegrumAiCheck' : 'TelegrumAiConnect')}
            </Button>
            {failure && (
              <p className={styles.failureDetails}>
                {lang(getAiFailureKey(failure.error))}
                {' '}
                {failure.message}
              </p>
            )}
            {settings?.provider === provider && Boolean(models?.length || settings.model) && (
              <Select
                id="telegrum-ai-model"
                label={settings.model ? lang('TelegrumAiModel') : undefined}
                value={settings.model || ''}
                hasArrow
                onChange={handleModelChange}
              >
                {!settings.model && <option value="" selected>{lang('TelegrumAiModelChoose')}</option>}
                {settings.model && !models?.includes(settings.model) && (
                  <option value={settings.model} selected>{settings.model}</option>
                )}
                {models?.map((model) => (
                  <option key={model} value={model} selected={model === settings.model}>{model}</option>
                ))}
              </Select>
            )}
          </div>
          <IslandDescription>{lang('TelegrumAiProviderInfo')}</IslandDescription>
          {settings && (
            <Button isText size="smaller" color="danger" onClick={handleDisconnect}>
              {lang('TelegrumAiDisconnect')}
            </Button>
          )}
        </>
      ) : <IslandDescription>{lang('TelegrumAiDesktopOnly')}</IslandDescription>}

      <IslandTitle>{lang('TelegrumAiInstructions')}</IslandTitle>
      <TextArea
        label={lang('TelegrumAiInstructionsPlaceholder')}
        value={instructions}
        maxLength={MAX_INSTRUCTIONS_LENGTH}
        onChange={(e) => setInstructions(e.currentTarget.value)}
      />
      <IslandDescription>{lang('TelegrumAiInstructionsInfo')}</IslandDescription>

      {Boolean(allowedChatsCount) && (
        <Button isText size="smaller" color="danger" onClick={revokeAiChats}>
          {lang('TelegrumAiRevoke', { count: allowedChatsCount }, { pluralValue: allowedChatsCount })}
        </Button>
      )}
    </Modal>
  );
};

export default memo(TelegrumAiSettingsModal);
