import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Typography } from '@mui/material';
import { STATUS_COLOR } from '../../utils/format';
import { errorMessage } from '../../api/client';

export function PageLoader({ label = 'Loading…' }) {
  return (
    <Stack alignItems="center" spacing={2} sx={{ py: 8 }} role="status" aria-live="polite">
      <CircularProgress />
      <Typography color="text.secondary">{label}</Typography>
    </Stack>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load this page' }) {
  return (
    <Alert
      severity="error"
      sx={{ my: 3 }}
      action={onRetry && <Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}
    >
      <strong>{title}.</strong> {errorMessage(error)}
    </Alert>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
      <Typography variant="h6" gutterBottom>{title}</Typography>
      {children && <Typography color="text.secondary" sx={{ mb: 2 }}>{children}</Typography>}
      {action}
    </Box>
  );
}

export function StatusChip({ status, size = 'small' }) {
  return <Chip size={size} label={status.charAt(0) + status.slice(1).toLowerCase()} color={STATUS_COLOR[status] ?? 'default'} variant={status === 'DRAFT' ? 'outlined' : 'filled'} />;
}

export function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', destructive, loading, onConfirm, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="confirm-title">
      <DialogTitle id="confirm-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText component="div">{children}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>Cancel</Button>
        <Button onClick={onConfirm} color={destructive ? 'error' : 'primary'} variant="contained" disabled={loading}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
