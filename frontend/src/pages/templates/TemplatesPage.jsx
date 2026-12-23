import { Typography } from '@mui/material';
import TemplateGallery from './TemplateGallery';

export default function TemplatesPage() {
  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>Templates</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Start from a ready-made survey. You can change everything afterwards.
      </Typography>
      <TemplateGallery />
    </>
  );
}
