import ShortTextIcon from '@mui/icons-material/ShortText';
import NotesIcon from '@mui/icons-material/Notes';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import ArrowDropDownCircleIcon from '@mui/icons-material/ArrowDropDownCircle';
import StarIcon from '@mui/icons-material/Star';
import LinearScaleIcon from '@mui/icons-material/LinearScale';
import ToggleOnIcon from '@mui/icons-material/ToggleOn';
import EventIcon from '@mui/icons-material/Event';
import NumbersIcon from '@mui/icons-material/Numbers';
import AlternateEmailIcon from '@mui/icons-material/AlternateEmail';

/** Single source of truth for question types in the builder. `defaults` seed new questions. */
export const QUESTION_TYPES = {
  SHORT_TEXT: { label: 'Short text', icon: ShortTextIcon, config: { maxLength: 500 } },
  LONG_TEXT: { label: 'Paragraph', icon: NotesIcon, config: { maxLength: 5000 } },
  SINGLE_CHOICE: { label: 'Single choice', icon: RadioButtonCheckedIcon, config: { allowOther: false }, options: true },
  MULTIPLE_CHOICE: { label: 'Multiple choice', icon: CheckBoxIcon, config: { allowOther: false }, options: true },
  DROPDOWN: { label: 'Dropdown', icon: ArrowDropDownCircleIcon, config: {}, options: true },
  RATING: { label: 'Rating', icon: StarIcon, config: { max: 5 } },
  LINEAR_SCALE: { label: 'Linear scale', icon: LinearScaleIcon, config: { min: 0, max: 10 } },
  YES_NO: { label: 'Yes / No', icon: ToggleOnIcon, config: {} },
  DATE: { label: 'Date', icon: EventIcon, config: {} },
  NUMBER: { label: 'Number', icon: NumbersIcon, config: {} },
  EMAIL: { label: 'Email', icon: AlternateEmailIcon, config: {} },
};

export const TYPE_ORDER = Object.keys(QUESTION_TYPES);

export const typeLabel = (type) => QUESTION_TYPES[type]?.label ?? type;

export const hasOptions = (type) => !!QUESTION_TYPES[type]?.options;

/** Starting payload for a freshly added question of the given type. */
export function newQuestionPayload(type) {
  const meta = QUESTION_TYPES[type];
  return {
    text: `Untitled ${meta.label.toLowerCase()} question`,
    type,
    required: false,
    config: { ...meta.config },
    options: meta.options ? [{ label: 'Option 1' }, { label: 'Option 2' }] : undefined,
  };
}
