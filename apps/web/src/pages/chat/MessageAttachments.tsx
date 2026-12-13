import AttachFileIcon from '@mui/icons-material/AttachFile';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { formatBytes } from '@macvibes/shared/uploads';
import type { ChatAttachment } from '../../api/types';
import type { JSX } from 'react';

/** Anhänge einer gesendeten Nachricht — nur Name und Größe, kein Inhalt vom Server. */
export function MessageAttachments({
  attachments,
}: {
  attachments: readonly ChatAttachment[];
}): JSX.Element {
  return (
    <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
      {attachments.map((attachment) => (
        <Tooltip key={attachment.id} title={attachment.mediaType}>
          <Chip
            size="small"
            variant="outlined"
            icon={<AttachFileIcon />}
            label={`${attachment.name} · ${formatBytes(attachment.sizeBytes)}`}
            sx={{ maxWidth: '100%' }}
            data-testselector="chat-message-attachment"
          />
        </Tooltip>
      ))}
    </Stack>
  );
}
