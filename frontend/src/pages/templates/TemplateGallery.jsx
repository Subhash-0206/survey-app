import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActions, CardContent, Chip, Stack, Typography } from '@mui/material';
import { useDeleteTemplate, useTemplates, useUseTemplate } from '../../hooks/useSurveys';
import { ConfirmDialog, EmptyState, ErrorState, PageLoader } from '../../components/common/Common';

/** Grid of system and personal templates. Choosing one creates a draft survey and opens the builder. */
export default function TemplateGallery() {
  const navigate = useNavigate();
  const { data = [], isLoading, error, refetch } = useTemplates();
  const use = useUseTemplate({ onSuccess: (s) => navigate(`/surveys/${s.id}/edit`) });
  const del = useDeleteTemplate({ onSuccess: () => setToDelete(null) });
  const [toDelete, setToDelete] = useState(null);

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.length) return <EmptyState title="No templates yet">Save any survey as a template from its settings page.</EmptyState>;

  return (
    <>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
        {data.map((t) => (
          <Card key={t.id} sx={{ display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ flex: 1 }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                <Chip size="small" color={t.system ? 'primary' : 'secondary'} label={t.system ? 'Built-in' : 'Mine'} />
                {t.categoryName && <Chip size="small" variant="outlined" label={t.categoryName} />}
              </Stack>
              <Typography variant="h6" component="h3">{t.title}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t.description}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                {t.questionCount} questions
              </Typography>
            </CardContent>
            <CardActions sx={{ px: 2, pb: 2 }}>
              <Button variant="contained" size="small" disabled={use.isPending} onClick={() => use.mutate(t.id)}>Use template</Button>
              {!t.system && <Button size="small" color="error" onClick={() => setToDelete(t)}>Delete</Button>}
            </CardActions>
          </Card>
        ))}
      </Box>
      <ConfirmDialog
        open={!!toDelete} title="Delete this template?" confirmLabel="Delete" destructive loading={del.isPending}
        onClose={() => setToDelete(null)} onConfirm={() => del.mutate(toDelete.id)}
      >
        Surveys already created from “{toDelete?.title}” are not affected.
      </ConfirmDialog>
    </>
  );
}
