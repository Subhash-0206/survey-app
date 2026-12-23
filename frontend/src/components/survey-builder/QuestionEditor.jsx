import { useState } from 'react';
import { Box, Button, FormControlLabel, IconButton, MenuItem, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { hasOptions } from '../../utils/questionTypes';

const num = (v) => (v === '' || v == null ? undefined : Number(v));

/** Builds the editable form state from a saved question. */
function toForm(q) {
  const c = q.config || {};
  return {
    text: q.text,
    description: q.description || '',
    required: q.required,
    sectionId: q.sectionId ?? '',
    maxLength: c.maxLength ?? '',
    allowOther: !!c.allowOther,
    minSelections: c.minSelections ?? '',
    maxSelections: c.maxSelections ?? '',
    ratingMax: c.max ?? 5,
    scaleMin: c.min ?? 0,
    scaleMax: c.max ?? 10,
    minLabel: c.minLabel ?? '',
    maxLabel: c.maxLabel ?? '',
    numMin: c.min ?? '',
    numMax: c.max ?? '',
    options: (q.options || []).map((o) => ({ id: o.id, label: o.label })),
  };
}

/** Maps form state to the API payload for the question's type. */
export function toPayload(q, f) {
  let config = {};
  switch (q.type) {
    case 'SHORT_TEXT':
    case 'LONG_TEXT':
      config = { maxLength: num(f.maxLength) };
      break;
    case 'SINGLE_CHOICE':
      config = { allowOther: f.allowOther };
      break;
    case 'MULTIPLE_CHOICE':
      config = { allowOther: f.allowOther, minSelections: num(f.minSelections), maxSelections: num(f.maxSelections) };
      break;
    case 'RATING':
      config = { max: Number(f.ratingMax) };
      break;
    case 'LINEAR_SCALE':
      config = { min: Number(f.scaleMin), max: Number(f.scaleMax), minLabel: f.minLabel, maxLabel: f.maxLabel };
      break;
    case 'NUMBER':
      config = { min: num(f.numMin), max: num(f.numMax) };
      break;
    default:
  }
  return {
    text: f.text.trim(),
    description: f.description.trim() || null,
    type: q.type,
    required: f.required,
    sectionId: f.sectionId === '' ? null : Number(f.sectionId),
    config,
    options: hasOptions(q.type) ? f.options.filter((o) => o.label.trim()).map((o) => ({ id: o.id, label: o.label.trim() })) : undefined,
  };
}

export default function QuestionEditor({ question, sections, hasResponses, readOnly, saving, onSave, onDelete, onClose }) {
  const [f, setF] = useState(() => toForm(question));
  const set = (key) => (e) => setF((prev) => ({ ...prev, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const type = question.type;
  const textError = f.text.trim() === '' ? 'Enter the question text' : null;
  const optionCount = f.options.filter((o) => o.label.trim()).length;
  const optionError = hasOptions(type) && optionCount < 2 ? 'Add at least two options' : null;
  const invalid = !!(textError || optionError);

  const setOption = (i, label) => setF((p) => ({ ...p, options: p.options.map((o, j) => (j === i ? { ...o, label } : o)) }));
  const removeOption = (i) => setF((p) => ({ ...p, options: p.options.filter((_o, j) => j !== i) }));
  const addOption = () => setF((p) => ({ ...p, options: [...p.options, { label: `Option ${p.options.length + 1}` }] }));

  return (
    <Stack spacing={2} sx={{ pt: 1 }} component="form" onSubmit={(e) => { e.preventDefault(); if (!invalid) onSave(toPayload(question, f)); }}>
      <TextField label="Question" value={f.text} onChange={set('text')} required fullWidth disabled={readOnly}
        error={!!textError} helperText={textError} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      <TextField label="Help text (optional)" value={f.description} onChange={set('description')} fullWidth disabled={readOnly}
        slotProps={{ htmlInput: { maxLength: 2000 } }} />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
        <FormControlLabel control={<Switch checked={f.required} onChange={set('required')} disabled={readOnly} />} label="Required" />
        {sections.length > 0 && (
          <TextField select label="Section" size="small" value={f.sectionId} onChange={set('sectionId')} sx={{ minWidth: 220 }} disabled={readOnly}>
            <MenuItem value="">No section</MenuItem>
            {sections.map((s) => <MenuItem key={s.id} value={s.id}>{s.title}</MenuItem>)}
          </TextField>
        )}
      </Stack>

      {hasOptions(type) && (
        <Box>
          <Typography variant="subtitle2" gutterBottom>Options</Typography>
          <Stack spacing={1}>
            {f.options.map((o, i) => (
              <Stack key={o.id ?? `new-${i}`} direction="row" spacing={1} alignItems="center">
                <TextField size="small" fullWidth value={o.label} onChange={(e) => setOption(i, e.target.value)} disabled={readOnly}
                  slotProps={{ htmlInput: { 'aria-label': `Option ${i + 1}`, maxLength: 500 } }} />
                <Tooltip title={o.id && hasResponses ? 'Options cannot be removed once responses exist' : 'Remove option'}>
                  <span>
                    <IconButton onClick={() => removeOption(i)} aria-label={`Remove option ${i + 1}`}
                      disabled={readOnly || (!!o.id && hasResponses) || f.options.length <= 2}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            ))}
          </Stack>
          {optionError && <Typography variant="caption" color="error">{optionError}</Typography>}
          <Box><Button size="small" startIcon={<AddIcon />} onClick={addOption} disabled={readOnly || f.options.length >= 50} sx={{ mt: 1 }}>Add option</Button></Box>
        </Box>
      )}

      {(type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE') && (
        <FormControlLabel control={<Switch checked={f.allowOther} onChange={set('allowOther')} disabled={readOnly} />} label='Allow an "Other" answer' />
      )}
      {type === 'MULTIPLE_CHOICE' && (
        <Stack direction="row" spacing={2}>
          <TextField label="Min selections" type="number" size="small" value={f.minSelections} onChange={set('minSelections')} disabled={readOnly} slotProps={{ htmlInput: { min: 0 } }} />
          <TextField label="Max selections" type="number" size="small" value={f.maxSelections} onChange={set('maxSelections')} disabled={readOnly} slotProps={{ htmlInput: { min: 1 } }} />
        </Stack>
      )}
      {(type === 'SHORT_TEXT' || type === 'LONG_TEXT') && (
        <TextField label="Maximum length" type="number" size="small" value={f.maxLength} onChange={set('maxLength')} sx={{ maxWidth: 220 }} disabled={readOnly}
          slotProps={{ htmlInput: { min: 1, max: type === 'SHORT_TEXT' ? 500 : 5000 } }} />
      )}
      {type === 'RATING' && (
        <TextField select label="Stars" size="small" value={f.ratingMax} onChange={set('ratingMax')} sx={{ maxWidth: 220 }} disabled={readOnly}>
          <MenuItem value={5}>5 stars</MenuItem>
          <MenuItem value={10}>10 stars</MenuItem>
        </TextField>
      )}
      {type === 'LINEAR_SCALE' && (
        <Stack spacing={2}>
          <Stack direction="row" spacing={2}>
            <TextField select label="From" size="small" value={f.scaleMin} onChange={set('scaleMin')} sx={{ minWidth: 100 }} disabled={readOnly}>
              <MenuItem value={0}>0</MenuItem>
              <MenuItem value={1}>1</MenuItem>
            </TextField>
            <TextField select label="To" size="small" value={f.scaleMax} onChange={set('scaleMax')} sx={{ minWidth: 100 }} disabled={readOnly}>
              {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Label for lowest value" size="small" value={f.minLabel} onChange={set('minLabel')} fullWidth disabled={readOnly} slotProps={{ htmlInput: { maxLength: 60 } }} />
            <TextField label="Label for highest value" size="small" value={f.maxLabel} onChange={set('maxLabel')} fullWidth disabled={readOnly} slotProps={{ htmlInput: { maxLength: 60 } }} />
          </Stack>
          {Number(f.scaleMin) === 0 && Number(f.scaleMax) === 10 && (
            <Typography variant="caption" color="text.secondary">A 0–10 scale is reported with a Net Promoter Score in the results.</Typography>
          )}
        </Stack>
      )}
      {type === 'NUMBER' && (
        <Stack direction="row" spacing={2}>
          <TextField label="Minimum" type="number" size="small" value={f.numMin} onChange={set('numMin')} disabled={readOnly} />
          <TextField label="Maximum" type="number" size="small" value={f.numMax} onChange={set('numMax')} disabled={readOnly} />
        </Stack>
      )}

      <Stack direction="row" spacing={1} justifyContent="space-between">
        <Button color="error" onClick={onDelete} disabled={readOnly}>Delete question</Button>
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose}>Close</Button>
          <Button type="submit" variant="contained" disabled={readOnly || invalid || saving}>{saving ? 'Saving…' : 'Save question'}</Button>
        </Stack>
      </Stack>
    </Stack>
  );
}
