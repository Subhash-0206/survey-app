import { Link as RouterLink } from 'react-router-dom';
import { Button, Container } from '@mui/material';
import { EmptyState } from '../components/common/Common';

export default function NotFoundPage() {
  return (
    <Container maxWidth="sm" sx={{ pt: 10 }}>
      <EmptyState
        title="Page not found"
        action={<Button component={RouterLink} to="/" variant="contained">Go home</Button>}
      >
        The page you are looking for does not exist.
      </EmptyState>
    </Container>
  );
}
