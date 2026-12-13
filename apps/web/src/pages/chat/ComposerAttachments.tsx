import AttachFileIcon from '@mui/icons-material/AttachFile';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { formatBytes } from '@macvibes/shared/uploads';
import { observer } from 'mobx-react-lite';
import type { AttachmentsModel } from '../../models/AttachmentsModel';
import type { JSX } from 'react';

/**
 * Anhänge im Eingabefeld: ein Chip je Datei — lädt, bereit oder abgelehnt
 * (dann steht der Grund daneben, nicht nur im Tooltip: auf dem Handy gibt es
 * keinen).
 */
export const ComposerAttachments = observer(function ComposerAttachments({
  attachments,
}: {
  attachments: AttachmentsModel;
}): JSX.Element | null {
  if (attachments.items.length === 0 && attachments.notice === null) return null;
  return (
    <Stack spacing={0.5} sx={{ mb: 1 }} data-testselector="chat-attachments">
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {attachments.items.map((item) => (
          <Chip
            key={item.key}
            size="small"
            variant="outlined"
            color={item.status === 'error' ? 'error' : 'default'}
            icon={
              item.status === 'uploading' ? (
                <CircularProgress size={14} />
              ) : item.status === 'error' ? (
                <ErrorOutlineIcon />
              ) : (
                <AttachFileIcon />
              )
            }
            label={`${item.name} · ${formatBytes(item.sizeBytes)}`}
            onDelete={() => void attachments.remove(item.key)}
            sx={{ maxWidth: '100%' }}
            data-testselector="chat-attachment"
            data-status={item.status}
          />
        ))}
      </Stack>
      {attachments.items
        .filter((item) => item.error !== null)
        .map((item) => (
          <Typography
            key={item.key}
            variant="caption"
            color="error"
            data-testselector="chat-attachment-error"
          >
            {item.name}: {item.error}
          </Typography>
        ))}
      {attachments.notice !== null && (
        <Typography variant="caption" color="error" data-testselector="chat-attachment-notice">
          {attachments.notice}
        </Typography>
      )}
    </Stack>
  );
});
