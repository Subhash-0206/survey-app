import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Breadcrumbs, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Tab, Tabs, Typography } from '@mui/material';
import PublishIcon from '@mui/icons-material/Publish';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import { useSurveyAction } from '../../hooks/useSurveys';
import { StatusChip } from './Common';
import SharePanel from './SharePanel';
import { useNotify } from '../../context/NotifyContext';

const TABS = [
  { value: 'edit', label: 'Questions' },
  { value: 'settings', label: 'Settings & sharing' },
  { value: 'results', label: 'Results' },
  { value: 'responses', label: 'Responses' },
];

/** Title, status, publish/close actions and tab navigation shared by all single-survey pages. */
export default function SurveyHeader({ survey, active }) {
  const navigate = useNavigate();
  const notify = useNotify();
  const [published, setPublished] = useState(false);
  const action = useSurveyAction(survey.id, {
    onSuccess: (s, act) => {
      if (act === 'publish') setPublished(true);
      else notify('Survey closed. It no longer accepts responses.');
    },
  });

  return (
    <Box sx={{ mb: 3 }}>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/" underline="hover" color="inherit">My surveys</Link>
        <Typography color="text.primary" noWrap sx={{ maxWidth: 320 }}>{survey.title}</Typography>
      </Breadcrumbs>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography variant="h4" component="h1" noWrap>{survey.title}</Typography>
          <StatusChip status={survey.status} />
        </Stack>
        <Stack direction="row" spacing={1}>
          {(survey.status === 'DRAFT' || survey.status === 'CLOSED') && (
            <Button variant="contained" startIcon={<PublishIcon />} disabled={action.isPending || survey.questions.length === 0}
              onClick={() => action.mutate('publish')}>
              {survey.status === 'CLOSED' ? 'Reopen' : 'Publish'}
            </Button>
          )}
          {survey.status === 'PUBLISHED' && (
            <Button variant="outlined" color="warning" startIcon={<StopCircleIcon />} disabled={action.isPending}
              onClick={() => action.mutate('close')}>
              Close survey
            </Button>
          )}
        </Stack>
      </Stack>
      <Tabs value={active} onChange={(_e, v) => navigate(`/surveys/${survey.id}/${v}`)} sx={{ mt: 2, borderBottom: 1, borderColor: 'divider' }}
        variant="scrollable" scrollButtons="auto" aria-label="Survey sections">
        {TABS.map((t) => <Tab key={t.value} value={t.value} label={t.label} />)}
      </Tabs>

      <Dialog open={published} onClose={() => setPublished(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Your survey is live 🎉</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>Share this link or QR code with the people you want to hear from.</Typography>
          <SharePanel slug={survey.publicSlug} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPublished(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
