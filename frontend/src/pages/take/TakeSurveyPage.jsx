import { useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, CardMedia, Container, LinearProgress, Stack, Typography } from '@mui/material';
import { getPublicSurvey, submitResponse } from '../../api/responses';
import { errorMessage, fieldErrors } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import QuestionRenderer from '../../components/survey-taker/QuestionRenderer';
import { PageLoader } from '../../components/common/Common';
import { buildPages, isAnswerEmpty, toAnswerInputs, validateAll } from '../../utils/validation';

const TOKEN_KEY = 'respondent-token';

/** Random id that lets the server spot repeat submissions from the same browser. Not a credential. */
function respondentToken() {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = crypto.randomUUID();
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function Shell({ children }) {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 2, sm: 5 } }}>
      <Container maxWidth="sm" component="main">{children}</Container>
    </Box>
  );
}

function Notice({ title, message, children }) {
  return (
    <Shell>
      <Card><CardContent sx={{ textAlign: 'center', py: 6 }}>
        <Typography variant="h5" component="h1" gutterBottom>{title}</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>{message}</Typography>
        {children}
      </CardContent></Card>
    </Shell>
  );
}

export default function TakeSurveyPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const startedAt = useRef(new Date().toISOString());
  const topRef = useRef(null);

  const { data: survey, error, isLoading } = useQuery({
    queryKey: ['public-survey', slug], queryFn: () => getPublicSurvey(slug), retry: false, staleTime: Infinity, refetchOnMount: false,
  });

  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [pageIndex, setPageIndex] = useState(0);
  const [formError, setFormError] = useState(null);

  const pages = useMemo(() => {
    if (!survey) return [];
    const p = buildPages(survey);
    return survey.shuffleQuestions ? p.map((pg) => ({ ...pg, questions: shuffled(pg.questions) })) : p;
  }, [survey]);

  const submit = useMutation({
    mutationFn: (body) => submitResponse(slug, body),
    onSuccess: (res) => navigate(`/s/${slug}/thank-you`, { replace: true, state: { message: res.thankYouMessage, title: survey.title } }),
    onError: (e) => {
      const fe = fieldErrors(e);
      const byQuestion = {};
      Object.entries(fe).forEach(([k, msg]) => k.startsWith('question-') && (byQuestion[Number(k.slice(9))] = msg));
      if (Object.keys(byQuestion).length) {
        setErrors(byQuestion);
        const idx = pages.findIndex((pg) => pg.questions.some((q) => byQuestion[q.id]));
        if (idx >= 0) setPageIndex(idx);
        setFormError('Please fix the highlighted questions.');
      } else {
        setFormError(errorMessage(e, 'Could not submit your response'));
      }
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });

  if (isLoading || authLoading) return <Shell><PageLoader /></Shell>;
  if (error) {
    const status = error.response?.status;
    return (
      <Notice
        title={status === 404 ? 'Survey not found' : 'This survey is unavailable'}
        message={status === 404 ? 'The link may be wrong, or the survey has not been published.' : errorMessage(error)}
      />
    );
  }
  if (!survey.allowAnonymous && !user) {
    return (
      <Notice title={survey.title} message="You need to sign in to answer this survey.">
        <Button variant="contained" component={RouterLink} to="/login" state={{ from: `/s/${slug}` }}>Sign in</Button>
      </Notice>
    );
  }
  if (pages.length === 0) return <Notice title={survey.title} message="This survey has no questions yet." />;

  const page = pages[pageIndex];
  const allQuestions = pages.flatMap((p) => p.questions);
  const answered = allQuestions.filter((q) => !isAnswerEmpty(answers[q.id])).length;
  const last = pageIndex === pages.length - 1;

  const setAnswer = (q) => (value) => {
    setAnswers((a) => ({ ...a, [q.id]: value }));
    if (errors[q.id]) setErrors((e) => ({ ...e, [q.id]: undefined }));
  };

  const focusFirstError = (errs, questions) => {
    const first = questions.find((q) => errs[q.id]);
    if (first) document.getElementById(`question-${first.id}`)?.focus();
  };

  const next = () => {
    const errs = validateAll(page.questions, answers);
    setErrors((e) => ({ ...e, ...errs }));
    if (Object.keys(errs).length) return setTimeout(() => focusFirstError(errs, page.questions), 0);
    setFormError(null);
    setPageIndex((i) => i + 1);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!last) return next();
    const errs = validateAll(allQuestions, answers);
    setErrors(errs);
    const bad = pages.findIndex((pg) => pg.questions.some((q) => errs[q.id]));
    if (bad >= 0) {
      setFormError('Please fix the highlighted questions.');
      setPageIndex(bad);
      return setTimeout(() => focusFirstError(errs, pages[bad].questions), 50);
    }
    setFormError(null);
    submit.mutate({ respondentToken: respondentToken(), startedAt: startedAt.current, answers: toAnswerInputs(allQuestions, answers) });
  };

  let counter = pages.slice(0, pageIndex).reduce((n, p) => n + p.questions.length, 0);

  return (
    <Shell>
      <div ref={topRef} />
      <Card sx={{ mb: 2 }}>
        {survey.coverImageUrl && <CardMedia component="img" height="160" image={survey.coverImageUrl} alt="" />}
        <CardContent>
          <Typography variant="h4" component="h1">{survey.title}</Typography>
          {survey.description && <Typography color="text.secondary" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>{survey.description}</Typography>}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            Questions marked <span style={{ color: '#d32f2f' }}>*</span> are required.
          </Typography>
        </CardContent>
        {survey.showProgressBar && (
          <LinearProgress variant="determinate" value={(answered / allQuestions.length) * 100}
            aria-label="Survey progress" aria-valuetext={`${answered} of ${allQuestions.length} questions answered`} />
        )}
      </Card>

      <form onSubmit={onSubmit} noValidate>
        <Stack spacing={2}>
          {formError && <Alert severity="error" role="alert">{formError}</Alert>}
          {(page.title || pages.length > 1) && (
            <Box>
              {page.title && <Typography variant="h6" component="h2">{page.title}</Typography>}
              {page.description && <Typography color="text.secondary">{page.description}</Typography>}
              {pages.length > 1 && <Typography variant="caption" color="text.secondary">Page {pageIndex + 1} of {pages.length}</Typography>}
            </Box>
          )}
          {page.questions.map((q) => (
            <QuestionRenderer key={q.id} question={q} index={counter++} value={answers[q.id]} onChange={setAnswer(q)} error={errors[q.id]} />
          ))}
          <Stack direction="row" justifyContent="space-between">
            <Button disabled={pageIndex === 0 || submit.isPending} onClick={() => { setPageIndex((i) => i - 1); setFormError(null); }}>Back</Button>
            <Button type="submit" variant="contained" size="large" disabled={submit.isPending}>
              {last ? (submit.isPending ? 'Submitting…' : 'Submit') : 'Next'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Shell>
  );
}
