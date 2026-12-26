import { memo } from '../../../lib/teact/teact';

import type { IconName } from '../../../types/icons';

import Control, { ControlDescription, ControlIcon, ControlLabel } from '../../gili/layout/Control';
import Interactive from '../../gili/layout/Interactive';
import Switch from '../../gili/primitives/Switch';

type OwnProps = {
  label: string;
  description?: string;
  icon?: IconName;
  checked: boolean;
  disabled?: boolean;
  onChange: (isChecked: boolean) => void;
};

const SettingsSwitch = ({
  label, description, icon, checked, disabled, onChange,
}: OwnProps) => (
  <Interactive asLabel clickable disabled={disabled} className="settings-switch">
    <Control inputEnd>
      {icon && <ControlIcon iconName={icon} />}
      <ControlLabel>{label}</ControlLabel>
      {description && <ControlDescription>{description}</ControlDescription>}
      <Switch checked={checked} onChange={onChange} />
    </Control>
  </Interactive>
);

export default memo(SettingsSwitch);
