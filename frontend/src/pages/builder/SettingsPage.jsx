import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Alert, Autocomplete, Button, Card, CardContent, Chip, Divider, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography,
} from '@mui/material';
import {
  useCategories, useDeleteSurvey, useDuplicateSurvey, useSaveAsTemplate, useSurvey, useSurveyAction, useUpdateSurvey,
} from '../../hooks/useSurveys';
import SurveyHeader from '../../components/common/SurveyHeader';
import SharePanel from '../../components/common/SharePanel';
import { ConfirmDialog, ErrorState, PageLoader } from '../../components/common/Common';
import { fromLocalInput, toLocalInput } from '../../utils/format';
import { useNotify } from '../../context/NotifyContext';
import { fieldErrors } from '../../api/client';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(200),
    description: z.string().max(4000),
    categoryId: z.union([z.string(), z.number()]),
    tags: z.array(z.string().max(50)).max(10, 'Use at most 10 tags'),
    coverImageUrl: z.string().max(1000).refine((v) => !v || /^https?:\/\//i.test(v), 'Enter a full http(s) URL'),
    startsAt: z.string(),
    endsAt: z.string(),
    allowAnonymous: z.boolean(),
    oneResponsePerUser: z.boolean(),
    showProgressBar: z.boolean(),
    shuffleQuestions: z.boolean(),
    responseLimit: z.string().refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1), 'Enter a whole number, 1 or more'),
    thankYouMessage: z.string().max(1000),
  })
  .refine((v) => !v.startsAt || !v.endsAt || new Date(v.endsAt) > new Date(v.startsAt), {
    path: ['endsAt'], message: 'End date must be after the start date',
  });

const toValues = (s) => ({
  title: s.title, description: s.description ?? '', categoryId: s.categoryId ?? '', tags: s.tags ?? [],
  coverImageUrl: s.coverImageUrl ?? '', startsAt: toLocalInput(s.startsAt), endsAt: toLocalInput(s.endsAt),
  allowAnonymous: s.allowAnonymous, oneResponsePerUser: s.oneResponsePerUser, showProgressBar: s.showProgressBar,
  shuffleQuestions: s.shuffleQuestions, responseLimit: s.responseLimit != null ? String(s.responseLimit) : '',
  thankYouMessage: s.thankYouMessage ?? '',
});

export default function SettingsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const notify = useNotify();
  const { data: survey, isLoading, error, refetch } = useSurvey(id);
  const { data: categories = [] } = useCategories();
  const [confirm, setConfirm] = useState(null); // 'delete' | 'archive'

  const update = useUpdateSurvey(id, { success: undefined, onSuccess: () => notify('Settings saved') });
  const del = useDeleteSurvey({ onSuccess: () => navigate('/') });
  const dup = useDuplicateSurvey({ onSuccess: (s) => navigate(`/surveys/${s.id}/edit`) });
  const template = useSaveAsTemplate();
  const lifecycle = useSurveyAction(id, { onSuccess: () => { setConfirm(null); notify('Survey archived'); } });

  const { control, register, handleSubmit, setError, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    values: survey ? toValues(survey) : undefined,
  });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const archived = survey.status === 'ARCHIVED';

  const onSubmit = (v) =>
    update.mutate(
      {
        title: v.title, description: v.description, categoryId: v.categoryId === '' ? null : Number(v.categoryId), tags: v.tags,
        coverImageUrl: v.coverImageUrl, startsAt: fromLocalInput(v.startsAt), endsAt: fromLocalInput(v.endsAt),
        allowAnonymous: v.allowAnonymous, oneResponsePerUser: v.oneResponsePerUser, showProgressBar: v.showProgressBar,
        shuffleQuestions: v.shuffleQuestions, responseLimit: v.responseLimit === '' ? null : Number(v.responseLimit),
        thankYouMessage: v.thankYouMessage,
      },
      { onError: (e) => Object.entries(fieldErrors(e)).forEach(([f, message]) => setError(f, { message })) },
    );

  const sw = (name, label, help) => (
    <Controller name={name} control={control} render={({ field }) => (
      <Stack>
        <FormControlLabel control={<Switch checked={field.value} onChange={(e) => field.onChange(e.target.checked)} disabled={archived} />} label={label} />
        {help && <Typography variant="caption" color="text.secondary" sx={{ ml: 6, mt: -0.5 }}>{help}</Typography>}
      </Stack>
    )} />
  );

  return (
    <>
      <SurveyHeader survey={survey} active="settings" />
      <Stack spacing={3}>
        <Card>
          <CardContent>
            <Typography variant="h6" component="h2" gutterBottom>Share</Typography>
            <SharePanel slug={survey.publicSlug}
              disabledNote={survey.status === 'PUBLISHED' ? undefined : 'The link only works while the survey is published.'} />
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Card>
            <CardContent>
              <Stack spacing={3}>
                <Typography variant="h6" component="h2">Details</Typography>
                <TextField label="Title" fullWidth required disabled={archived} {...register('title')} error={!!errors.title} helperText={errors.title?.message} />
                <TextField label="Description" fullWidth multiline minRows={2} disabled={archived} {...register('description')} error={!!errors.description} helperText={errors.description?.message} />
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <Controller name="categoryId" control={control} render={({ field }) => (
                    <TextField select label="Topic / category" fullWidth disabled={archived} {...field}>
                      <MenuItem value="">No category</MenuItem>
                      {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                    </TextField>
                  )} />
                  <Controller name="tags" control={control} render={({ field }) => (
                    <Autocomplete multiple freeSolo fullWidth options={[]} value={field.value} disabled={archived}
                      onChange={(_e, v) => field.onChange([...new Set(v.map((t) => t.trim().toLowerCase()).filter(Boolean))])}
                      renderTags={(value, getTagProps) => value.map((option, index) => {
                        const { key, ...rest } = getTagProps({ index });
                        return <Chip key={key} size="small" label={option} {...rest} />;
                      })}
                      renderInput={(params) => <TextField {...params} label="Tags" helperText={errors.tags?.message || 'Type a tag and press Enter'} error={!!errors.tags} />} />
                  )} />
                </Stack>
                <TextField label="Cover image URL (optional)" fullWidth disabled={archived} {...register('coverImageUrl')} error={!!errors.coverImageUrl} helperText={errors.coverImageUrl?.message} />

                <Divider />
                <Typography variant="h6" component="h2">Schedule & limits</Typography>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField label="Opens at (optional)" type="datetime-local" fullWidth disabled={archived} {...register('startsAt')}
                    slotProps={{ inputLabel: { shrink: true } }} />
                  <TextField label="Closes at (optional)" type="datetime-local" fullWidth disabled={archived} {...register('endsAt')}
                    slotProps={{ inputLabel: { shrink: true } }} error={!!errors.endsAt} helperText={errors.endsAt?.message || 'The survey closes automatically at this time'} />
                  <TextField label="Response limit (optional)" fullWidth disabled={archived} {...register('responseLimit')}
                    slotProps={{ htmlInput: { inputMode: 'numeric' } }} error={!!errors.responseLimit} helperText={errors.responseLimit?.message} />
                </Stack>

                <Divider />
                <Typography variant="h6" component="h2">Respondent experience</Typography>
                {sw('allowAnonymous', 'Allow anonymous responses', 'When off, respondents must sign in to answer.')}
                {sw('oneResponsePerUser', 'Limit to one response per person', 'Based on the signed-in account, or the browser for anonymous respondents.')}
                {sw('showProgressBar', 'Show a progress bar')}
                {sw('shuffleQuestions', 'Shuffle question order', 'Questions are shuffled within each page.')}
                <TextField label="Thank-you message" fullWidth multiline minRows={2} disabled={archived} {...register('thankYouMessage')} error={!!errors.thankYouMessage} helperText={errors.thankYouMessage?.message} />

                <Stack direction="row" justifyContent="flex-end">
                  <Button type="submit" variant="contained" disabled={archived || update.isPending || !isDirty}>
                    {update.isPending ? 'Saving…' : 'Save settings'}
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </form>

        <Card>
          <CardContent>
            <Typography variant="h6" component="h2" gutterBottom>More actions</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" onClick={() => dup.mutate(survey.id)}>Duplicate survey</Button>
              <Button variant="outlined" onClick={() => template.mutate(survey.id)}>Save as template</Button>
              {!archived && <Button variant="outlined" color="warning" onClick={() => setConfirm('archive')}>Archive</Button>}
              <Button variant="outlined" color="error" onClick={() => setConfirm('delete')}>Delete survey</Button>
            </Stack>
            {archived && <Alert severity="info" sx={{ mt: 2 }}>Archived surveys are read-only and no longer accept responses.</Alert>}
          </CardContent>
        </Card>
      </Stack>

      <ConfirmDialog open={confirm === 'delete'} title="Delete this survey?" confirmLabel="Delete" destructive loading={del.isPending}
        onClose={() => setConfirm(null)} onConfirm={() => del.mutate(survey.id)}>
        “{survey.title}” and its {survey.responseCount} responses will be permanently deleted. This cannot be undone.
      </ConfirmDialog>
      <ConfirmDialog open={confirm === 'archive'} title="Archive this survey?" confirmLabel="Archive" loading={lifecycle.isPending}
        onClose={() => setConfirm(null)} onConfirm={() => lifecycle.mutate('archive')}>
        It will stop accepting responses and become read-only. Results stay available.
      </ConfirmDialog>
    </>
  );
}
