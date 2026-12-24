import type { FC } from '../../../lib/teact/teact';
import { memo, useMemo } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import { type TelegrumAiChatTool, type TelegrumAiTextTool, TEXT_TOOLS } from '../../../util/telegrumAi/prompts';

import useLang from '../../../hooks/useLang';

import Button from '../../ui/Button';
import DropdownMenu from '../../ui/DropdownMenu';
import MenuItem from '../../ui/MenuItem';
import MenuSeparator from '../../ui/MenuSeparator';
import NestedMenuItem from '../../ui/NestedMenuItem';

import styles from './TelegrumAiMenu.module.scss';

type OwnProps = {
  hasText?: boolean;
  onTextToolSelect: (tool: TelegrumAiTextTool) => void;
  onChatToolSelect: (tool: TelegrumAiChatTool) => void;
  onEditorOpen?: NoneToVoidFunction;
};

const STYLE_TOOLS: TelegrumAiTextTool[] = ['business', 'friendly', 'official', 'humorous', 'romantic'];
const MAIN_TOOL_ITEMS = TEXT_TOOLS.filter(({ tool }) => !STYLE_TOOLS.includes(tool));
const STYLE_TOOL_ITEMS = TEXT_TOOLS.filter(({ tool }) => STYLE_TOOLS.includes(tool));

const TelegrumAiMenu = ({
  hasText, onTextToolSelect, onChatToolSelect, onEditorOpen,
}: OwnProps) => {
  const { openTelegrumAiSettingsModal } = getActions();

  const lang = useLang();

  const MenuButton: FC<{ onTrigger: () => void; isOpen?: boolean }> = useMemo(() => {
    return ({ onTrigger, isOpen }) => (
      <Button
        round
        size="smaller"
        color="translucent"
        className={isOpen ? styles.triggerOpen : styles.trigger}
        iconName="ai"
        iconClassName={styles.triggerIcon}
        ariaLabel={lang('TelegrumAiTools')}
        onClick={onTrigger}
      />
    );
  }, [lang]);

  return (
    <DropdownMenu className={styles.root} trigger={MenuButton} positionX="right" positionY="bottom">
      {MAIN_TOOL_ITEMS.map(({ tool, icon, titleKey }) => (
        <MenuItem key={tool} icon={icon} disabled={!hasText} onClick={() => onTextToolSelect(tool)}>
          {lang(titleKey)}
        </MenuItem>
      ))}
      <NestedMenuItem
        icon="tone"
        disabled={!hasText}
        submenu={STYLE_TOOL_ITEMS.map(({ tool, icon, titleKey }) => (
          <MenuItem key={tool} icon={icon} onClick={() => onTextToolSelect(tool)}>{lang(titleKey)}</MenuItem>
        ))}
      >
        {lang('TelegrumAiStyle')}
      </NestedMenuItem>
      {onEditorOpen && (
        <MenuItem icon="ai-edit" onClick={onEditorOpen}>{lang('AiMessageEditor')}</MenuItem>
      )}
      <MenuSeparator />
      <MenuItem icon="reply" onClick={() => onChatToolSelect('replies')}>{lang('TelegrumAiReplies')}</MenuItem>
      <MenuItem icon="my-notes" onClick={() => onChatToolSelect('summary')}>{lang('TelegrumAiSummary')}</MenuItem>
      <MenuItem icon="language" onClick={() => onChatToolSelect('translateChat')}>
        {lang('TelegrumAiTranslateChat')}
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon="settings" onClick={() => openTelegrumAiSettingsModal()}>{lang('TelegrumAiSettings')}</MenuItem>
    </DropdownMenu>
  );
};

export default memo(TelegrumAiMenu);
