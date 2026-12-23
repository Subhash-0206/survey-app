import { useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Button, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteIcon from '@mui/icons-material/Delete';
import SaveIcon from '@mui/icons-material/Save';

function SectionRow({ section, readOnly, onSave, onDelete }) {
  const [title, setTitle] = useState(section.title);
  const dirty = title.trim() !== section.title && title.trim() !== '';
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <TextField size="small" fullWidth value={title} onChange={(e) => setTitle(e.target.value)} disabled={readOnly}
        slotProps={{ htmlInput: { 'aria-label': 'Section title', maxLength: 200 } }} />
      <Tooltip title="Save title"><span><IconButton disabled={!dirty || readOnly} onClick={() => onSave(section.id, title.trim())} aria-label="Save section title"><SaveIcon /></IconButton></span></Tooltip>
      <Tooltip title="Delete section (questions are kept)"><span><IconButton color="error" disabled={readOnly} onClick={() => onDelete(section)} aria-label={`Delete section ${section.title}`}><DeleteIcon /></IconButton></span></Tooltip>
    </Stack>
  );
}

/** Optional sections split a long survey into pages. Questions are assigned to a section in their editor. */
export default function SectionsPanel({ sections, readOnly, onAdd, onSave, onDelete }) {
  const [title, setTitle] = useState('');
  const add = () => {
    if (!title.trim()) return;
    onAdd(title.trim());
    setTitle('');
  };
  return (
    <Accordion variant="outlined" disableGutters sx={{ mb: 2, '&:before': { display: 'none' }, borderRadius: 2 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>Sections / pages ({sections.length})</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <Typography variant="body2" color="text.secondary">
            Sections turn the survey into multiple pages. Assign each question to a section from its editor.
          </Typography>
          {sections.map((s) => <SectionRow key={`${s.id}-${s.title}`} section={s} readOnly={readOnly} onSave={onSave} onDelete={onDelete} />)}
          <Stack direction="row" spacing={1}>
            <TextField size="small" fullWidth label="New section title" value={title} disabled={readOnly}
              onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
              slotProps={{ htmlInput: { maxLength: 200 } }} />
            <Button variant="outlined" onClick={add} disabled={readOnly || !title.trim()}>Add</Button>
          </Stack>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
