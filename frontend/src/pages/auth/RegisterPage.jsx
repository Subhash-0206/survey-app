import { useState } from 'react';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import AuthShell from './AuthShell';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, fieldErrors } from '../../api/client';

const schema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name').max(120),
    email: z.string().min(1, 'Enter your email').email('Enter a valid email'),
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export default function RegisterPage() {
  const { user, register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', confirm: '' } });

  if (user) return <Navigate to={from} replace />;

  const onSubmit = async ({ name, email, password }) => {
    setError(null);
    try {
      await signUp({ name, email, password });
      navigate(from, { replace: true });
    } catch (e) {
      Object.entries(fieldErrors(e)).forEach(([f, message]) => setFieldError(f, { message }));
      setError(errorMessage(e, 'Could not create the account'));
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Build surveys on any topic in minutes">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Name" autoComplete="name" autoFocus fullWidth {...register('name')}
            error={!!errors.name} helperText={errors.name?.message} />
          <TextField label="Email" type="email" autoComplete="email" fullWidth {...register('email')}
            error={!!errors.email} helperText={errors.email?.message} />
          <TextField label="Password" type="password" autoComplete="new-password" fullWidth {...register('password')}
            error={!!errors.password} helperText={errors.password?.message || 'At least 8 characters'} />
          <TextField label="Confirm password" type="password" autoComplete="new-password" fullWidth {...register('confirm')}
            error={!!errors.confirm} helperText={errors.confirm?.message} />
          <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
          <Typography variant="body2" align="center">
            Already registered? <Link component={RouterLink} to="/login" state={{ from }}>Sign in</Link>
          </Typography>
        </Stack>
      </form>
    </AuthShell>
  );
}
