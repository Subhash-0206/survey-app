import { useState } from 'react';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import AuthShell from './AuthShell';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../api/client';

const schema = z.object({
  email: z.string().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || new URLSearchParams(location.search).get('next') || '/';
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  if (user) return <Navigate to={from} replace />;

  const onSubmit = async (values) => {
    setError(null);
    try {
      await login(values);
      navigate(from, { replace: true });
    } catch (e) {
      setError(errorMessage(e, 'Could not sign in'));
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to create and manage your surveys">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Email" type="email" autoComplete="email" autoFocus fullWidth
            {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
          <TextField label="Password" type="password" autoComplete="current-password" fullWidth
            {...register('password')} error={!!errors.password} helperText={errors.password?.message} />
          <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
          <Typography variant="body2" align="center">
            New here?{' '}
            <Link component={RouterLink} to="/register" state={{ from }}>Create an account</Link>
          </Typography>
        </Stack>
      </form>
    </AuthShell>
  );
}
