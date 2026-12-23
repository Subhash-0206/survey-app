import { Box, Button, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { QRCodeSVG } from 'qrcode.react';
import { publicUrl } from '../../utils/format';
import { useNotify } from '../../context/NotifyContext';

/** Public link with copy button and QR code. */
export default function SharePanel({ slug, disabledNote }) {
  const notify = useNotify();
  const url = publicUrl(slug);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied to clipboard');
    } catch {
      notify('Select the link and copy it manually', 'info');
    }
  };
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems={{ sm: 'center' }}>
      <Box sx={{ p: 1.5, bgcolor: '#fff', border: 1, borderColor: 'divider', borderRadius: 2, lineHeight: 0 }}>
        <QRCodeSVG value={url} size={132} role="img" aria-label="QR code for the survey link" />
      </Box>
      <Stack spacing={1.5} sx={{ flex: 1 }}>
        <TextField
          label="Survey link" value={url} fullWidth size="small"
          slotProps={{
            input: {
              readOnly: true,
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title="Copy link"><IconButton onClick={copy} aria-label="Copy link"><ContentCopyIcon /></IconButton></Tooltip>
                </InputAdornment>
              ),
            },
          }}
        />
        <Stack direction="row" spacing={1}>
          <Button size="small" startIcon={<ContentCopyIcon />} onClick={copy}>Copy link</Button>
          <Button size="small" startIcon={<OpenInNewIcon />} href={url} target="_blank" rel="noopener noreferrer">Open</Button>
        </Stack>
        {disabledNote && <Typography variant="caption" color="text.secondary">{disabledNote}</Typography>}
      </Stack>
    </Stack>
  );
}
