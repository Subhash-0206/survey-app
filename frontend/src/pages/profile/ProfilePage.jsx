import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../context/AuthContext';
import { useApiMutation } from '../../hooks/useSurveys';
import * as authApi from '../../api/auth';

const profileSchema = z.object({ name: z.string().trim().min(1, 'Enter your name').max(120) });
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Use at least 8 characters').max(72),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const profileForm = useForm({ resolver: zodResolver(profileSchema), defaultValues: { name: user.name } });
  const saveProfile = useApiMutation(authApi.updateProfile, { success: 'Profile updated', onSuccess: setUser });

  const pwForm = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const savePassword = useApiMutation(authApi.changePassword, { success: 'Password changed', onSuccess: () => pwForm.reset() });

  return (
    <Stack spacing={3} sx={{ maxWidth: 560 }}>
      <Typography variant="h4" component="h1">Profile</Typography>
      <Card>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>Your details</Typography>
          <form onSubmit={profileForm.handleSubmit((v) => saveProfile.mutate(v))} noValidate>
            <Stack spacing={2}>
              <TextField label="Email" value={user.email} disabled />
              <TextField label="Name" {...profileForm.register('name')}
                error={!!profileForm.formState.errors.name} helperText={profileForm.formState.errors.name?.message} />
              <Button type="submit" variant="contained" disabled={saveProfile.isPending} sx={{ alignSelf: 'flex-start' }}>Save</Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Typography variant="h6" component="h2" gutterBottom>Change password</Typography>
          <form onSubmit={pwForm.handleSubmit(({ currentPassword, newPassword }) => savePassword.mutate({ currentPassword, newPassword }))} noValidate>
            <Stack spacing={2}>
              {['currentPassword', 'newPassword', 'confirm'].map((f) => (
                <TextField key={f} type="password" autoComplete={f === 'currentPassword' ? 'current-password' : 'new-password'}
                  label={{ currentPassword: 'Current password', newPassword: 'New password', confirm: 'Confirm new password' }[f]}
                  {...pwForm.register(f)} error={!!pwForm.formState.errors[f]} helperText={pwForm.formState.errors[f]?.message} />
              ))}
              <Button type="submit" variant="contained" disabled={savePassword.isPending} sx={{ alignSelf: 'flex-start' }}>Change password</Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Stack>
  );
}
