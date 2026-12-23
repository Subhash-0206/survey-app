import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Card, CardContent, Divider, Pagination, Stack, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { keys, useApiMutation, useSurvey } from '../../hooks/useSurveys';
import { deleteResponse, listResponses } from '../../api/responses';
import SurveyHeader from '../../components/common/SurveyHeader';
import { ConfirmDialog, EmptyState, ErrorState, PageLoader } from '../../components/common/Common';
import { formatDateTime, formatDuration } from '../../utils/format';

/** Browse responses one at a time. */
export default function ResponsesPage() {
  const { id } = useParams();
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const { data: survey, isLoading, error, refetch } = useSurvey(id);
  const list = useQuery({
    queryKey: ['responses', id, page], queryFn: () => listResponses(id, { page, size: 1 }), enabled: !!survey,
    placeholderData: (prev) => prev,
  });
  const remove = useApiMutation(() => deleteResponse(id, list.data.content[0].id), {
    invalidate: [['responses', id], ['summary', id], ['result', id], keys.survey(id), keys.surveys], success: 'Response deleted',
    onSuccess: () => { setConfirm(false); setPage((p) => Math.max(0, Math.min(p, list.data.totalElements - 2))); },
  });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const r = list.data?.content?.[0];
  const total = list.data?.totalElements ?? 0;

  return (
    <>
      <SurveyHeader survey={survey} active="responses" />
      {list.isLoading ? <PageLoader /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : total === 0 ? (
        <EmptyState title="No responses yet">Responses will show up here as people submit them.</EmptyState>
      ) : (
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap spacing={1}>
            <Typography color="text.secondary">Response {page + 1} of {total}</Typography>
            <Pagination count={total} page={page + 1} onChange={(_e, p) => setPage(p - 1)} siblingCount={1} boundaryCount={1} shape="rounded" />
          </Stack>
          {r && (
            <Card>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{r.respondent}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Submitted {formatDateTime(r.submittedAt)} · Took {formatDuration(r.durationSeconds)}
                    </Typography>
                  </Box>
                  <Button color="error" startIcon={<DeleteIcon />} onClick={() => setConfirm(true)}>Delete</Button>
                </Stack>
                <Divider sx={{ my: 2 }} />
                <Stack spacing={2} component="dl" sx={{ m: 0 }}>
                  {r.answers.map((a) => (
                    <Box key={a.questionId}>
                      <Typography component="dt" variant="body2" color="text.secondary">{a.questionText}</Typography>
                      <Typography component="dd" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {a.display || <em style={{ color: '#888' }}>No answer</em>}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          )}
        </Stack>
      )}
      <ConfirmDialog open={confirm} title="Delete this response?" confirmLabel="Delete" destructive loading={remove.isPending}
        onClose={() => setConfirm(false)} onConfirm={() => remove.mutate()}>
        This response will be permanently removed from the results.
      </ConfirmDialog>
    </>
  );
}
