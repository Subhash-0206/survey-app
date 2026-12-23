import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Card, CardContent, Chip, IconButton, InputAdornment, List, ListItem, ListItemText, Stack, TextField, Typography } from '@mui/material';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import SearchIcon from '@mui/icons-material/Search';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getQuestionResult } from '../../api/responses';
import { typeLabel } from '../../utils/questionTypes';
import { CHART_COLORS } from '../../utils/format';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { ErrorState } from '../common/Common';

const PAGE = 10;
const pct = (n, total) => (total ? `${Math.round((n / total) * 100)}%` : '0%');

function CountsChart({ counts, pie }) {
  const total = counts.reduce((s, c) => s + c.count, 0);
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
      <Box sx={{ height: 260, flex: 1, minWidth: 0 }} role="img" aria-label="Chart of answer counts">
        <ResponsiveContainer width="100%" height="100%">
          {pie ? (
            <PieChart>
              <Pie data={counts} dataKey="count" nameKey="label" outerRadius={95} label={({ percent }) => `${Math.round(percent * 100)}%`} isAnimationActive={false}>
                {counts.map((_c, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          ) : (
            <BarChart data={counts} layout="vertical" margin={{ left: 16, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill={CHART_COLORS[0]} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </Box>
      <Box component="table" sx={{ borderCollapse: 'collapse', fontSize: 14, minWidth: 200 }}>
        <caption style={{ position: 'absolute', left: -9999 }}>Answer counts</caption>
        <tbody>
          {counts.map((c, i) => (
            <tr key={c.label}>
              <td style={{ padding: '2px 8px 2px 0' }}>
                <span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, marginRight: 6, background: CHART_COLORS[(pie ? i : 0) % CHART_COLORS.length] }} />
                {c.label}
              </td>
              <td style={{ padding: '2px 0', textAlign: 'right' }}><strong>{c.count}</strong> <span style={{ color: '#666' }}>({pct(c.count, total)})</span></td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Stack>
  );
}

function DistributionChart({ distribution }) {
  return (
    <Box sx={{ height: 240 }} role="img" aria-label="Distribution of answers">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={distribution.map((d) => ({ ...d, value: String(d.value) }))}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="value" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" name="Responses" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}

function TextAnswers({ surveyId, question, range, title }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const q = useDebouncedValue(search);
  const { data, error, refetch } = useQuery({
    queryKey: ['result', surveyId, question.id, range, q, page, 'texts'],
    queryFn: () => getQuestionResult(surveyId, question.id, { ...range, search: q || undefined, page, size: PAGE }),
    placeholderData: (prev) => prev,
  });
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const total = data?.totalTexts ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <Box sx={{ mt: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
        <Typography variant="subtitle2">{title} ({total})</Typography>
        <TextField size="small" label="Search answers" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
      </Stack>
      <List dense disablePadding>
        {(data?.texts ?? []).map((t, i) => (
          <ListItem key={`${page}-${i}`} divider><ListItemText primary={t} slotProps={{ primary: { sx: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } } }} /></ListItem>
        ))}
        {data && total === 0 && <ListItem><ListItemText secondary={q ? 'No answers match your search.' : 'No written answers yet.'} /></ListItem>}
      </List>
      {pages > 1 && (
        <Stack direction="row" alignItems="center" justifyContent="flex-end">
          <IconButton disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous answers"><NavigateBeforeIcon /></IconButton>
          <Typography variant="body2">{page + 1} / {pages}</Typography>
          <IconButton disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next answers"><NavigateNextIcon /></IconButton>
        </Stack>
      )}
    </Box>
  );
}

export default function QuestionResultCard({ surveyId, question, index, range }) {
  const { data, error, refetch, isLoading } = useQuery({
    queryKey: ['result', surveyId, question.id, range, 'main'],
    queryFn: () => getQuestionResult(surveyId, question.id, { ...range, size: 1 }),
  });
  const type = question.type;
  const isText = ['SHORT_TEXT', 'LONG_TEXT', 'EMAIL', 'DATE'].includes(type);
  const hasChart = data?.counts || data?.distribution;

  return (
    <Card>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 1 }}>
          <Typography variant="h6" component="h3" sx={{ fontSize: 17 }}>{index + 1}. {question.text}</Typography>
          <Chip size="small" label={typeLabel(type)} />
        </Stack>
        {isLoading ? <Typography color="text.secondary">Loading…</Typography> : error ? <ErrorState error={error} onRetry={refetch} /> : (
          <>
            <Stack direction="row" spacing={1} sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
              <Chip size="small" variant="outlined" label={`${data.answered} answered`} />
              {data.average != null && <Chip size="small" color="primary" label={`Average ${data.average.toFixed(2)}`} />}
              {data.nps != null && <Chip size="small" color={data.nps >= 0 ? 'success' : 'error'} label={`NPS ${Math.round(data.nps)}`} />}
            </Stack>
            {data.answered === 0 && <Typography color="text.secondary">No answers yet.</Typography>}
            {data.answered > 0 && data.counts && <CountsChart counts={data.counts} pie={type !== 'MULTIPLE_CHOICE'} />}
            {data.answered > 0 && data.distribution && <DistributionChart distribution={data.distribution} />}
            {data.answered > 0 && (isText || (!hasChart)) && <TextAnswers surveyId={surveyId} question={question} range={range} title="Answers" />}
            {data.answered > 0 && hasChart && data.totalTexts > 0 && <TextAnswers surveyId={surveyId} question={question} range={range} title="“Other” answers" />}
          </>
        )}
      </CardContent>
    </Card>
  );
}
