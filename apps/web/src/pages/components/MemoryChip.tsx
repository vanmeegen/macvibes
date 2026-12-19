import MemoryIcon from '@mui/icons-material/Memory';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import type { SxProps, Theme } from '@mui/material/styles';
import type { MemoryView } from '../../models/memoryView';
import type { JSX } from 'react';

/** Speicheranzeige der Live-Session: VM-Arbeitsspeicher als Chip mit Ampelfarbe. */
export function MemoryChip({
  view,
  testselector,
  sx,
}: {
  view: MemoryView;
  testselector: string;
  sx?: SxProps<Theme>;
}): JSX.Element {
  return (
    <Tooltip title={view.tooltip}>
      <Chip
        size="small"
        icon={<MemoryIcon />}
        label={view.label}
        color={view.color}
        variant="outlined"
        sx={sx ?? {}}
        data-testselector={testselector}
        data-level={view.level}
        data-percent={view.percent}
      />
    </Tooltip>
  );
}
