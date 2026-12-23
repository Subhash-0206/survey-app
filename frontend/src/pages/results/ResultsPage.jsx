import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { keys, useApiMutation, useSurvey } from '../../hooks/useSurveys';
import { deleteAllResponses, downloadCsv, getSummary } from '../../api/responses';
import SurveyHeader from '../../components/common/SurveyHeader';
import QuestionResultCard from '../../components/results/QuestionResultCard';
import { ConfirmDialog, EmptyState, ErrorState, PageLoader } from '../../components/common/Common';
import { CHART_COLORS, formatDate, formatDuration } from '../../utils/format';
import { errorMessage } from '../../api/client';
import { useNotify } from '../../context/NotifyContext';

function Stat({ label, value, hint }) {
  return (
    <Card><CardContent>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h4" component="p" sx={{ my: 0.5 }}>{value}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </CardContent></Card>
  );
}

export default function ResultsPage() {
  const { id } = useParams();
  const notify = useNotify();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exporting, setExporting] = useState(false);
  const range = { from: from || undefined, to: to || undefined };

  const { data: survey, isLoading, error, refetch } = useSurvey(id);
  const summary = useQuery({ queryKey: ['summary', id, range], queryFn: () => getSummary(id, range), enabled: !!survey });
  const clear = useApiMutation(() => deleteAllResponses(id), {
    invalidate: [keys.survey(id), keys.surveys, ['summary', id], ['result', id]], success: 'All responses deleted',
    onSuccess: () => setConfirmDelete(false),
  });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadCsv(id, range);
    } catch (e) {
      notify(errorMessage(e, 'Export failed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const s = summary.data;
  return (
    <>
      <SurveyHeader survey={survey} active="results" />

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between" sx={{ mb: 3 }}>
        <Stack direction="row" spacing={2}>
          <TextField type="date" label="From" size="small" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to || undefined } }} />
          <TextField type="date" label="To" size="small" value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }} />
          {(from || to) && <Button onClick={() => { setFrom(''); setTo(''); }}>Clear</Button>}
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv} disabled={exporting || survey.responseCount === 0}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          <Button variant="outlined" color="error" startIcon={<DeleteSweepIcon />} onClick={() => setConfirmDelete(true)} disabled={survey.responseCount === 0}>
            Delete all responses
          </Button>
        </Stack>
      </Stack>

      {summary.isLoading ? <PageLoader /> : summary.error ? <ErrorState error={summary.error} onRetry={summary.refetch} /> : (
        <>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, mb: 3 }}>
            <Stat label="Responses" value={s.totalResponses} hint={from || to ? 'In the selected period' : 'All time'} />
            <Stat label="Views" value={s.viewCount} />
            <Stat label="Completion rate" value={s.completionRate != null ? `${Math.round(s.completionRate)}%` : '—'} hint="Responses ÷ views" />
            <Stat label="Avg. time to complete" value={formatDuration(s.avgDurationSeconds)} />
          </Box>

          {s.totalResponses === 0 ? (
            <EmptyState title="No responses yet">
              {from || to ? 'Nothing in this period. Try a wider date range.' : 'Share your survey link to start collecting responses.'}
            </EmptyState>
          ) : (
            <Stack spacing={3}>
              <Card><CardContent>
                <Typography variant="h6" component="h2" gutterBottom>Responses over time</Typography>
                <Box sx={{ height: 240 }} role="img" aria-label="Line chart of responses per day">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={s.responsesOverTime.map((d) => ({ ...d, label: formatDate(d.date) }))}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Line type="monotone" dataKey="count" name="Responses" stroke={CHART_COLORS[0]} strokeWidth={2} dot isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent></Card>

              {survey.questions.map((q, i) => (
                <QuestionResultCard key={q.id} surveyId={id} question={q} index={i} range={range} />
              ))}
            </Stack>
          )}
        </>
      )}

      <ConfirmDialog open={confirmDelete} title="Delete all responses?" confirmLabel="Delete all" destructive loading={clear.isPending}
        onClose={() => setConfirmDelete(false)} onConfirm={() => clear.mutate()}>
        All {survey.responseCount} responses will be permanently deleted. Export them first if you need a copy.
      </ConfirmDialog>
    </>
  );
}
