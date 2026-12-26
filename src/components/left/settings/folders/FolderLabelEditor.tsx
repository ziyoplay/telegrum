import { memo } from '../../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../../global';

import type { FolderLabel as FolderLabelType } from '../../../../types';

import buildClassName from '../../../../util/buildClassName';
import { omit } from '../../../../util/iteratees';

import useLang from '../../../../hooks/useLang';
import useLastCallback from '../../../../hooks/useLastCallback';
import { getPeerColorClass } from '../../../../hooks/usePeerColor';

import FolderLabel from '../../../common/FolderLabel';
import Island, { IslandDescription, IslandTitle } from '../../../gili/layout/Island';
import InputText from '../../../ui/InputText';

type OwnProps = {
  folderId: number;
  colors: number[];
};

type StateProps = {
  folderLabels?: Record<number, FolderLabelType>;
};

const MAX_LENGTH = 12;

const FolderLabelEditor = ({ folderId, colors, folderLabels }: OwnProps & StateProps) => {
  const { setSettingOption } = getActions();
  const lang = useLang();

  const label = folderLabels?.[folderId];
  const color = label?.color ?? colors[0];

  const update = useLastCallback((text: string, newColor: number) => {
    setSettingOption({
      folderLabels: text.trim()
        ? { ...folderLabels, [folderId]: { text, color: newColor } }
        : omit(folderLabels || {}, [folderId]),
    });
  });

  return (
    <>
      <IslandTitle className="color-picker-header" dir={lang.isRtl ? 'rtl' : undefined}>
        {lang('FolderLabelTitle')}
        {label && <FolderLabel label={label} />}
      </IslandTitle>
      <Island>
        <InputText
          label={lang('FolderLabelPlaceholder')}
          value={label?.text || ''}
          maxLength={MAX_LENGTH}
          onChange={(e) => update(e.currentTarget.value, color)}
        />
        <div className="color-picker custom-scroll-x">
          {colors.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={lang('FolderLabelColor', { number: item + 1 })}
              aria-pressed={item === color}
              disabled={!label}
              className={buildClassName(
                'color-picker-item', getPeerColorClass(item),
                !label && 'color-picker-item-hover-disabled',
                label && item === color && 'color-picker-item-active',
              )}
              onClick={() => update(label!.text, item)}
            />
          ))}
        </div>
      </Island>
      <IslandDescription>{lang('FolderLabelInfo')}</IslandDescription>
    </>
  );
};

export default memo(withGlobal<OwnProps>((global): Complete<StateProps> => ({
  folderLabels: global.settings.byKey.folderLabels,
}))(FolderLabelEditor));
