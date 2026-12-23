import {
  Box, Checkbox, FormControl, FormControlLabel, FormGroup, FormHelperText, FormLabel, MenuItem, Radio, RadioGroup, Rating, Stack,
  TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';

// Each answer is { textValue, numberValue, booleanValue, optionIds, otherOn } (otherOn is UI-only).
const EMPTY = { textValue: '', numberValue: '', booleanValue: undefined, optionIds: [], otherOn: false };
const get = (v) => ({ ...EMPTY, ...v });

function TextQ({ question: q, value, onChange, error, describedBy }) {
  const v = get(value);
  const isLong = q.type === 'LONG_TEXT';
  const max = q.config?.maxLength ?? (isLong ? 5000 : 500);
  const type = q.type === 'EMAIL' ? 'email' : q.type === 'DATE' ? 'date' : 'text';
  return (
    <TextField
      type={type} value={v.textValue} onChange={(e) => onChange({ ...v, textValue: e.target.value })}
      multiline={isLong} minRows={isLong ? 3 : undefined} fullWidth error={!!error}
      autoComplete={q.type === 'EMAIL' ? 'email' : 'off'}
      helperText={q.type === 'SHORT_TEXT' || isLong ? `${v.textValue.length}/${max}` : undefined}
      slotProps={{ htmlInput: { 'aria-label': q.text, 'aria-describedby': describedBy, maxLength: type === 'text' ? max : undefined } }}
    />
  );
}

function NumberQ({ question: q, value, onChange, error, describedBy }) {
  const v = get(value);
  return (
    <TextField
      type="number" value={v.numberValue} onChange={(e) => onChange({ ...v, numberValue: e.target.value })}
      error={!!error} sx={{ maxWidth: 240 }}
      slotProps={{ htmlInput: { 'aria-label': q.text, 'aria-describedby': describedBy, min: q.config?.min, max: q.config?.max, step: 'any' } }}
    />
  );
}

function RatingQ({ question: q, value, onChange }) {
  const v = get(value);
  return (
    <Rating
      name={`rating-${q.id}`} max={q.config?.max ?? 5} size="large" value={v.numberValue === '' ? null : Number(v.numberValue)}
      onChange={(_e, n) => onChange({ ...v, numberValue: n ?? '' })}
    />
  );
}

function ScaleQ({ question: q, value, onChange }) {
  const v = get(value);
  const min = q.config?.min ?? 0;
  const max = q.config?.max ?? 10;
  const values = Array.from({ length: max - min + 1 }, (_x, i) => min + i);
  return (
    <Box>
      <ToggleButtonGroup
        exclusive value={v.numberValue === '' ? null : Number(v.numberValue)} aria-label={q.text}
        onChange={(_e, n) => onChange({ ...v, numberValue: n ?? '' })} sx={{ flexWrap: 'wrap' }}
      >
        {values.map((n) => <ToggleButton key={n} value={n} aria-label={String(n)} sx={{ minWidth: 44 }}>{n}</ToggleButton>)}
      </ToggleButtonGroup>
      {(q.config?.minLabel || q.config?.maxLabel) && (
        <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5, maxWidth: 'fit-content', minWidth: 260 }}>
          <Typography variant="caption" color="text.secondary">{q.config?.minLabel}</Typography>
          <Typography variant="caption" color="text.secondary">{q.config?.maxLabel}</Typography>
        </Stack>
      )}
    </Box>
  );
}

function YesNoQ({ question: q, value, onChange }) {
  const v = get(value);
  return (
    <ToggleButtonGroup
      exclusive aria-label={q.text} value={typeof v.booleanValue === 'boolean' ? String(v.booleanValue) : null}
      onChange={(_e, n) => onChange({ ...v, booleanValue: n == null ? undefined : n === 'true' })}
    >
      <ToggleButton value="true" sx={{ px: 4 }}>Yes</ToggleButton>
      <ToggleButton value="false" sx={{ px: 4 }}>No</ToggleButton>
    </ToggleButtonGroup>
  );
}

function OtherField({ question: q, v, onChange, error }) {
  return (
    <TextField
      size="small" placeholder="Please specify" value={v.textValue} error={!!error} sx={{ ml: 4, maxWidth: 360 }}
      onChange={(e) => onChange({ ...v, textValue: e.target.value })}
      slotProps={{ htmlInput: { 'aria-label': `Other answer for: ${q.text}`, maxLength: 500 } }}
    />
  );
}

function SingleChoiceQ({ question: q, value, onChange, error }) {
  const v = get(value);
  const allowOther = !!q.config?.allowOther;
  const selected = v.otherOn ? 'other' : v.optionIds[0] != null ? String(v.optionIds[0]) : '';
  const pick = (e) => {
    const val = e.target.value;
    if (val === 'other') onChange({ ...v, optionIds: [], otherOn: true });
    else onChange({ ...v, optionIds: [Number(val)], otherOn: false, textValue: '' });
  };
  return (
    <RadioGroup value={selected} onChange={pick} aria-label={q.text}>
      {q.options.map((o) => <FormControlLabel key={o.id} value={String(o.id)} control={<Radio />} label={o.label} />)}
      {allowOther && <FormControlLabel value="other" control={<Radio />} label="Other" />}
      {allowOther && v.otherOn && <OtherField question={q} v={v} onChange={onChange} error={error} />}
    </RadioGroup>
  );
}

function DropdownQ({ question: q, value, onChange, error }) {
  const v = get(value);
  return (
    <TextField
      select fullWidth value={v.optionIds[0] ?? ''} error={!!error} sx={{ maxWidth: 420 }}
      onChange={(e) => onChange({ ...v, optionIds: e.target.value === '' ? [] : [Number(e.target.value)] })}
      slotProps={{ htmlInput: { 'aria-label': q.text }, select: { displayEmpty: true } }}
    >
      <MenuItem value=""><em>Select…</em></MenuItem>
      {q.options.map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
    </TextField>
  );
}

function MultiChoiceQ({ question: q, value, onChange, error }) {
  const v = get(value);
  const allowOther = !!q.config?.allowOther;
  const toggle = (id) =>
    onChange({ ...v, optionIds: v.optionIds.includes(id) ? v.optionIds.filter((x) => x !== id) : [...v.optionIds, id] });
  return (
    <FormGroup aria-label={q.text}>
      {q.options.map((o) => (
        <FormControlLabel key={o.id} label={o.label} control={<Checkbox checked={v.optionIds.includes(o.id)} onChange={() => toggle(o.id)} />} />
      ))}
      {allowOther && (
        <FormControlLabel label="Other"
          control={<Checkbox checked={v.otherOn} onChange={(e) => onChange({ ...v, otherOn: e.target.checked, textValue: e.target.checked ? v.textValue : '' })} />} />
      )}
      {allowOther && v.otherOn && <OtherField question={q} v={v} onChange={onChange} error={error} />}
    </FormGroup>
  );
}

/** One renderer per question type; the builder uses the same keys for its editors. */
export const RENDERERS = {
  SHORT_TEXT: TextQ, LONG_TEXT: TextQ, EMAIL: TextQ, DATE: TextQ, NUMBER: NumberQ, RATING: RatingQ,
  LINEAR_SCALE: ScaleQ, YES_NO: YesNoQ, SINGLE_CHOICE: SingleChoiceQ, DROPDOWN: DropdownQ, MULTIPLE_CHOICE: MultiChoiceQ,
};

export default function QuestionRenderer({ question, index, value, onChange, error }) {
  const Input = RENDERERS[question.type];
  const errId = `q-${question.id}-error`;
  const hint = question.type === 'MULTIPLE_CHOICE' && (question.config?.minSelections || question.config?.maxSelections)
    ? `Choose ${[question.config.minSelections && `at least ${question.config.minSelections}`, question.config.maxSelections && `at most ${question.config.maxSelections}`].filter(Boolean).join(' and ')}.`
    : null;
  return (
    <FormControl component="fieldset" error={!!error} fullWidth id={`question-${question.id}`} tabIndex={-1}
      sx={{ p: 2.5, border: 1, borderColor: error ? 'error.main' : 'divider', borderRadius: 2, bgcolor: 'background.paper', alignItems: 'stretch' }}>
      <FormLabel component="legend" sx={{ color: 'text.primary', fontWeight: 600, mb: 0.5, '&.Mui-error': { color: 'text.primary' } }}>
        {index + 1}. {question.text}
        {question.required && <Box component="span" sx={{ color: 'error.main' }} aria-hidden="true"> *</Box>}
        {question.required && <Box component="span" sx={{ position: 'absolute', left: -9999 }}> (required)</Box>}
      </FormLabel>
      {question.description && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{question.description}</Typography>}
      {hint && <Typography variant="caption" color="text.secondary" sx={{ mb: 1 }}>{hint}</Typography>}
      <Box sx={{ mt: 0.5 }}>
        <Input question={question} value={value} onChange={onChange} error={error} describedBy={error ? errId : undefined} />
      </Box>
      {error && <FormHelperText id={errId} role="alert">{error}</FormHelperText>}
    </FormControl>
  );
}
