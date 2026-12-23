import { useLocation } from 'react-router-dom';
import { Box, Card, CardContent, Container, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

export default function ThankYouPage() {
  const { state } = useLocation();
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', alignItems: 'center' }}>
      <Container maxWidth="sm" component="main">
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 7 }}>
            <CheckCircleIcon color="success" sx={{ fontSize: 64 }} />
            <Typography variant="h4" component="h1" sx={{ mt: 1 }}>Response submitted</Typography>
            {state?.title && <Typography color="text.secondary">{state.title}</Typography>}
            <Typography sx={{ mt: 2, whiteSpace: 'pre-wrap' }}>{state?.message || 'Thank you for your response!'}</Typography>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
