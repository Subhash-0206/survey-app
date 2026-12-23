import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useCategories, useCreateSurvey } from '../../hooks/useSurveys';
import TemplateGallery from './TemplateGallery';

const schema = z.object({
  title: z.string().trim().min(1, 'Give your survey a title').max(200),
  categoryId: z.union([z.string(), z.number()]).optional(),
});

export default function NewSurveyPage() {
  const navigate = useNavigate();
  const { data: categories = [] } = useCategories();
  const create = useCreateSurvey({ onSuccess: (s) => navigate(`/surveys/${s.id}/edit`) });
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', categoryId: '' },
  });

  const onSubmit = ({ title, categoryId }) =>
    create.mutate({ title, categoryId: categoryId ? Number(categoryId) : null, tags: [] });

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>New survey</Typography>
      <Card sx={{ mb: 5 }}>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>Start from scratch</Typography>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
              <TextField label="Survey title" fullWidth autoFocus {...register('title')}
                error={!!errors.title} helperText={errors.title?.message} />
              <TextField select label="Topic / category" sx={{ minWidth: 220 }} defaultValue="" {...register('categoryId')}>
                <MenuItem value="">No category</MenuItem>
                {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
              <Button type="submit" variant="contained" size="large" disabled={create.isPending} sx={{ minWidth: 140, height: 56 }}>
                Create
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>

      <Typography variant="h6" component="h2" gutterBottom>…or start from a template</Typography>
      <TemplateGallery />
    </>
  );
}
