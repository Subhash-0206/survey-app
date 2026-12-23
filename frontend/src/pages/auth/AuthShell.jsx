import { Box, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import PollIcon from '@mui/icons-material/Poll';

export default function AuthShell({ title, subtitle, children }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', bgcolor: 'background.default', py: 4 }}>
      <Container maxWidth="xs" component="main">
        <Stack alignItems="center" spacing={1} sx={{ mb: 3 }}>
          <PollIcon color="primary" sx={{ fontSize: 44 }} />
          <Typography variant="h5" component="h1">{title}</Typography>
          {subtitle && <Typography color="text.secondary" align="center">{subtitle}</Typography>}
        </Stack>
        <Card>
          <CardContent sx={{ p: 3 }}>{children}</CardContent>
        </Card>
      </Container>
    </Box>
  );
}
