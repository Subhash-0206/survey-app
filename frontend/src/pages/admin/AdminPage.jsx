import { useState } from 'react';
import { Link as RouterLink, Route, Routes, useLocation } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Box, Button, Card, CardContent, IconButton, MenuItem, Stack, Switch, Tab, Table, TableBody, TableCell, TableHead,
  TablePagination, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { getStats, listAllSurveys, listUsers, updateUser } from '../../api/admin';
import { createCategory, deleteCategory, updateCategory } from '../../api/surveys';
import { keys, useApiMutation, useCategories, useDeleteSurvey } from '../../hooks/useSurveys';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useAuth } from '../../context/AuthContext';
import { ConfirmDialog, ErrorState, PageLoader, StatusChip } from '../../components/common/Common';
import { formatDate } from '../../utils/format';

function Overview() {
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['admin-stats'], queryFn: getStats });
  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
      {[['Users', data.users], ['Surveys', data.surveys], ['Responses', data.responses]].map(([label, n]) => (
        <Card key={label}><CardContent>
          <Typography color="text.secondary">{label}</Typography>
          <Typography variant="h3" component="p">{n}</Typography>
        </CardContent></Card>
      ))}
    </Box>
  );
}

function Users() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const q = useDebouncedValue(search);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['admin-users', q, page, size], queryFn: () => listUsers({ q: q || undefined, page, size }), placeholderData: keepPreviousData,
  });
  const update = useApiMutation(({ id, body }) => updateUser(id, body), { invalidate: [['admin-users']], success: 'User updated' });

  return (
    <Stack spacing={2}>
      <TextField label="Search users" size="small" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} sx={{ maxWidth: 360 }} />
      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={refetch} /> : (
        <Card sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Joined</TableCell><TableCell>Role</TableCell><TableCell align="center">Enabled</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {data.content.map((u) => {
                const self = u.id === me.id;
                return (
                  <TableRow key={u.id} hover>
                    <TableCell>{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{formatDate(u.createdAt)}</TableCell>
                    <TableCell>
                      <TextField select size="small" value={u.role} disabled={self} variant="standard"
                        onChange={(e) => update.mutate({ id: u.id, body: { role: e.target.value } })}
                        slotProps={{ htmlInput: { 'aria-label': `Role of ${u.name}` } }}>
                        {['ADMIN', 'CREATOR', 'RESPONDENT'].map((r) => <MenuItem key={r} value={r}>{r.toLowerCase()}</MenuItem>)}
                      </TextField>
                    </TableCell>
                    <TableCell align="center">
                      <Switch checked={u.enabled} disabled={self} onChange={(e) => update.mutate({ id: u.id, body: { enabled: e.target.checked } })}
                        slotProps={{ input: { 'aria-label': `Account of ${u.name} enabled` } }} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <TablePagination component="div" count={data.totalElements} page={page} rowsPerPage={size} rowsPerPageOptions={[20, 50, 100]}
            onPageChange={(_e, p) => setPage(p)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} />
        </Card>
      )}
    </Stack>
  );
}

function Surveys() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [toDelete, setToDelete] = useState(null);
  const q = useDebouncedValue(search);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['admin-surveys', q, page], queryFn: () => listAllSurveys({ q: q || undefined, page, size: 20, sort: 'createdAt,desc' }),
    placeholderData: keepPreviousData,
  });
  const del = useDeleteSurvey({ invalidate: [['admin-surveys']], onSuccess: () => setToDelete(null) });

  return (
    <Stack spacing={2}>
      <TextField label="Search surveys" size="small" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} sx={{ maxWidth: 360 }} />
      {isLoading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={refetch} /> : (
        <Card sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Title</TableCell><TableCell>Status</TableCell><TableCell>Category</TableCell><TableCell align="right">Responses</TableCell><TableCell>Created</TableCell><TableCell align="right">Actions</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {data.content.map((s) => (
                <TableRow key={s.id} hover>
                  <TableCell>{s.title}</TableCell>
                  <TableCell><StatusChip status={s.status} /></TableCell>
                  <TableCell>{s.categoryName ?? '—'}</TableCell>
                  <TableCell align="right">{s.responseCount}</TableCell>
                  <TableCell>{formatDate(s.createdAt)}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="Open"><IconButton component={RouterLink} to={`/surveys/${s.id}/results`} aria-label={`Open ${s.title}`}><EditIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Delete"><IconButton color="error" onClick={() => setToDelete(s)} aria-label={`Delete ${s.title}`}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination component="div" count={data.totalElements} page={page} rowsPerPage={20} rowsPerPageOptions={[20]} onPageChange={(_e, p) => setPage(p)} />
        </Card>
      )}
      <ConfirmDialog open={!!toDelete} title="Delete this survey?" confirmLabel="Delete" destructive loading={del.isPending}
        onClose={() => setToDelete(null)} onConfirm={() => del.mutate(toDelete.id)}>
        “{toDelete?.title}” and its {toDelete?.responseCount} responses will be permanently deleted.
      </ConfirmDialog>
    </Stack>
  );
}

function Categories() {
  const { data = [], isLoading, error, refetch } = useCategories();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null); // { id, name }
  const [toDelete, setToDelete] = useState(null);
  const refresh = [keys.categories];
  const create = useApiMutation(createCategory, { invalidate: refresh, success: 'Category added', onSuccess: () => setName('') });
  const rename = useApiMutation(({ id, body }) => updateCategory(id, body), { invalidate: refresh, success: 'Category renamed', onSuccess: () => setEditing(null) });
  const remove = useApiMutation(deleteCategory, { invalidate: refresh, success: 'Category deleted', onSuccess: () => setToDelete(null) });

  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <Stack spacing={2} sx={{ maxWidth: 620 }}>
      <Stack direction="row" spacing={1} component="form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate({ name: name.trim() }); }}>
        <TextField size="small" fullWidth label="New category" value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
        <Button type="submit" variant="contained" disabled={!name.trim() || create.isPending}>Add</Button>
      </Stack>
      <Card>
        <Table size="small">
          <TableBody>
            {data.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  {editing?.id === c.id ? (
                    <TextField size="small" fullWidth autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && editing.name.trim() && rename.mutate({ id: c.id, body: { name: editing.name.trim(), description: c.description } })}
                      slotProps={{ htmlInput: { 'aria-label': 'Category name' } }} />
                  ) : c.name}
                </TableCell>
                <TableCell align="right">
                  {editing?.id === c.id ? (
                    <>
                      <Button size="small" onClick={() => setEditing(null)}>Cancel</Button>
                      <Button size="small" variant="contained" disabled={!editing.name.trim()}
                        onClick={() => rename.mutate({ id: c.id, body: { name: editing.name.trim(), description: c.description } })}>Save</Button>
                    </>
                  ) : (
                    <>
                      <IconButton aria-label={`Rename ${c.name}`} onClick={() => setEditing({ id: c.id, name: c.name })}><EditIcon fontSize="small" /></IconButton>
                      <IconButton color="error" aria-label={`Delete ${c.name}`} onClick={() => setToDelete(c)}><DeleteIcon fontSize="small" /></IconButton>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ConfirmDialog open={!!toDelete} title="Delete this category?" confirmLabel="Delete" destructive loading={remove.isPending}
        onClose={() => setToDelete(null)} onConfirm={() => remove.mutate(toDelete.id)}>
        “{toDelete?.name}” can only be deleted when no survey uses it.
      </ConfirmDialog>
    </Stack>
  );
}

const TABS = [
  { to: '/admin', label: 'Overview' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/surveys', label: 'Surveys' },
  { to: '/admin/categories', label: 'Categories' },
];

export default function AdminPage() {
  const { pathname } = useLocation();
  const current = TABS.find((t) => t.to !== '/admin' && pathname.startsWith(t.to))?.to ?? '/admin';
  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>Admin</Typography>
      <Tabs value={current} sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }} aria-label="Admin sections">
        {TABS.map((t) => <Tab key={t.to} value={t.to} label={t.label} component={RouterLink} to={t.to} />)}
      </Tabs>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="users" element={<Users />} />
        <Route path="surveys" element={<Surveys />} />
        <Route path="categories" element={<Categories />} />
      </Routes>
    </>
  );
}
