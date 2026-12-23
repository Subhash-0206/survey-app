import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, IconButton, InputAdornment, MenuItem, Stack,
  TablePagination, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import EditIcon from '@mui/icons-material/Edit';
import BarChartIcon from '@mui/icons-material/BarChart';
import LinkIcon from '@mui/icons-material/Link';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import { useCategories, useDeleteSurvey, useDuplicateSurvey, useSurveys } from '../../hooks/useSurveys';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { ConfirmDialog, EmptyState, ErrorState, PageLoader, StatusChip } from '../../components/common/Common';
import { formatDate, publicUrl } from '../../utils/format';
import { useNotify } from '../../context/NotifyContext';

const SORTS = [
  { value: 'createdAt,desc', label: 'Newest first' },
  { value: 'createdAt,asc', label: 'Oldest first' },
  { value: 'responseCount,desc', label: 'Most responses' },
  { value: 'title,asc', label: 'Title A–Z' },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const notify = useNotify();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState(SORTS[0].value);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [toDelete, setToDelete] = useState(null);
  const q = useDebouncedValue(search);

  const { data, isLoading, error, refetch, isFetching } = useSurveys({
    q: q || undefined, status: status || undefined, category: category || undefined, sort, page, size,
  });
  const { data: categories = [] } = useCategories();
  const del = useDeleteSurvey({ onSuccess: () => setToDelete(null) });
  const dup = useDuplicateSurvey({ onSuccess: (s) => navigate(`/surveys/${s.id}/edit`) });

  const reset = (setter) => (e) => { setter(e.target.value); setPage(0); };
  const filtered = !!(q || status || category);

  const copyLink = async (slug) => {
    try {
      await navigator.clipboard.writeText(publicUrl(slug));
      notify('Survey link copied');
    } catch {
      notify(publicUrl(slug), 'info');
    }
  };

  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1">My surveys</Typography>
        <Button component={RouterLink} to="/surveys/new" variant="contained" startIcon={<AddIcon />}>New survey</Button>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <TextField
          label="Search surveys" value={search} onChange={reset(setSearch)} size="small" sx={{ flex: 1 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
        <TextField select label="Status" value={status} onChange={reset(setStatus)} size="small" sx={{ minWidth: 150 }}>
          <MenuItem value="">All</MenuItem>
          {['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'].map((s) => (
            <MenuItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</MenuItem>
          ))}
        </TextField>
        <TextField select label="Category" value={category} onChange={reset(setCategory)} size="small" sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>
          {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        </TextField>
        <TextField select label="Sort by" value={sort} onChange={reset(setSort)} size="small" sx={{ minWidth: 170 }}>
          {SORTS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
        </TextField>
      </Stack>

      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={refetch} /> : data.content.length === 0 ? (
        <EmptyState
          title={filtered ? 'No surveys match your filters' : 'No surveys yet'}
          action={!filtered && <Button component={RouterLink} to="/surveys/new" variant="contained">Create your first survey</Button>}
        >
          {filtered ? 'Try a different search or clear the filters.' : 'Start from scratch or pick a ready-made template.'}
        </EmptyState>
      ) : (
        <Stack spacing={1.5} sx={{ opacity: isFetching ? 0.7 : 1 }}>
          {data.content.map((s) => (
            <Card key={s.id}>
              <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }}>
                <CardActionArea component={RouterLink} to={`/surveys/${s.id}/edit`} sx={{ flex: 1 }}>
                  <CardContent>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography variant="h6" component="h2" sx={{ mr: 1 }}>{s.title}</Typography>
                      <StatusChip status={s.status} />
                      {s.categoryName && <Chip size="small" variant="outlined" label={s.categoryName} />}
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {s.responseCount} {s.responseCount === 1 ? 'response' : 'responses'} · Created {formatDate(s.createdAt)}
                      {s.endsAt && ` · Ends ${formatDate(s.endsAt)}`}
                    </Typography>
                    {s.tags?.length > 0 && (
                      <Stack direction="row" spacing={0.5} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                        {s.tags.map((t) => <Chip key={t} size="small" label={`#${t}`} />)}
                      </Stack>
                    )}
                  </CardContent>
                </CardActionArea>
                <Box sx={{ px: 1, pb: { xs: 1, sm: 0 } }}>
                  <Tooltip title="Edit"><IconButton component={RouterLink} to={`/surveys/${s.id}/edit`} aria-label={`Edit ${s.title}`}><EditIcon /></IconButton></Tooltip>
                  <Tooltip title="Results"><IconButton component={RouterLink} to={`/surveys/${s.id}/results`} aria-label={`Results of ${s.title}`}><BarChartIcon /></IconButton></Tooltip>
                  <Tooltip title="Copy link"><IconButton onClick={() => copyLink(s.publicSlug)} aria-label={`Copy link of ${s.title}`}><LinkIcon /></IconButton></Tooltip>
                  <Tooltip title="Duplicate"><IconButton onClick={() => dup.mutate(s.id)} aria-label={`Duplicate ${s.title}`}><ContentCopyIcon /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton color="error" onClick={() => setToDelete(s)} aria-label={`Delete ${s.title}`}><DeleteIcon /></IconButton></Tooltip>
                </Box>
              </Stack>
            </Card>
          ))}
          <TablePagination
            component="div" count={data.totalElements} page={page} rowsPerPage={size}
            rowsPerPageOptions={[10, 20, 50]}
            onPageChange={(_e, p) => setPage(p)}
            onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}
          />
        </Stack>
      )}

      <ConfirmDialog
        open={!!toDelete} title="Delete this survey?" confirmLabel="Delete" destructive loading={del.isPending}
        onClose={() => setToDelete(null)} onConfirm={() => del.mutate(toDelete.id)}
      >
        “{toDelete?.title}” and all of its {toDelete?.responseCount} responses will be permanently deleted.
      </ConfirmDialog>
    </>
  );
}
