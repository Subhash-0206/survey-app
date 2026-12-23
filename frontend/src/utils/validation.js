// Client-side mirror of the server's answer rules, so respondents get instant feedback.
// The server remains the source of truth and re-validates everything.

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const isAnswerEmpty = (a) =>
  !a ||
  ((a.textValue ?? '').trim() === '' &&
    (a.numberValue === undefined || a.numberValue === null || a.numberValue === '') &&
    (a.booleanValue === undefined || a.booleanValue === null) &&
    (!a.optionIds || a.optionIds.length === 0));

/** Returns an error message, or null when the answer is acceptable. */
export function validateAnswer(question, answer) {
  const cfg = question.config || {};
  if (isAnswerEmpty(answer)) return question.required ? 'This question is required' : null;

  const text = (answer.textValue ?? '').trim();
  switch (question.type) {
    case 'SHORT_TEXT':
    case 'LONG_TEXT': {
      const max = cfg.maxLength ?? (question.type === 'SHORT_TEXT' ? 500 : 5000);
      return text.length > max ? `Must be at most ${max} characters` : null;
    }
    case 'EMAIL':
      return EMAIL.test(text) ? null : 'Enter a valid email address';
    case 'DATE':
      return /^\d{4}-\d{2}-\d{2}$/.test(text) ? null : 'Enter a valid date';
    case 'NUMBER': {
      const v = Number(answer.numberValue);
      if (!Number.isFinite(v)) return 'Enter a number';
      if (cfg.min != null && v < cfg.min) return `Must be at least ${cfg.min}`;
      if (cfg.max != null && v > cfg.max) return `Must be at most ${cfg.max}`;
      return null;
    }
    case 'RATING': {
      const max = cfg.max ?? 5;
      const v = Number(answer.numberValue);
      return Number.isInteger(v) && v >= 1 && v <= max ? null : `Choose a rating from 1 to ${max}`;
    }
    case 'LINEAR_SCALE': {
      const min = cfg.min ?? 0;
      const max = cfg.max ?? 10;
      const v = Number(answer.numberValue);
      return Number.isInteger(v) && v >= min && v <= max ? null : `Choose a value from ${min} to ${max}`;
    }
    case 'YES_NO':
      return typeof answer.booleanValue === 'boolean' ? null : 'Choose yes or no';
    case 'SINGLE_CHOICE':
    case 'DROPDOWN':
    case 'MULTIPLE_CHOICE': {
      const picked = (answer.optionIds?.length ?? 0) + (cfg.allowOther && text ? 1 : 0);
      if (question.type !== 'MULTIPLE_CHOICE') return picked > 1 ? 'Choose only one option' : null;
      if (cfg.minSelections && picked < cfg.minSelections) return `Choose at least ${cfg.minSelections} options`;
      if (cfg.maxSelections && picked > cfg.maxSelections) return `Choose at most ${cfg.maxSelections} options`;
      return null;
    }
    default:
      return null;
  }
}

/** Validates a list of questions; returns { [questionId]: message }. */
export function validateAll(questions, answers) {
  const errors = {};
  for (const q of questions) {
    const msg = validateAnswer(q, answers[q.id]);
    if (msg) errors[q.id] = msg;
  }
  return errors;
}

/** Shapes the answer state into the request body expected by the API. */
export function toAnswerInputs(questions, answers) {
  return questions
    .filter((q) => !isAnswerEmpty(answers[q.id]))
    .map((q) => {
      const a = answers[q.id];
      return {
        questionId: q.id,
        textValue: a.textValue?.trim() || undefined,
        numberValue: a.numberValue === '' || a.numberValue == null ? undefined : Number(a.numberValue),
        booleanValue: typeof a.booleanValue === 'boolean' ? a.booleanValue : undefined,
        optionIds: a.optionIds?.length ? a.optionIds : undefined,
      };
    });
}

/** Groups questions into pages: questions without a section first, then one page per section. */
export function buildPages(survey) {
  const sections = [...(survey.sections || [])].sort((a, b) => a.orderIndex - b.orderIndex);
  const questions = [...survey.questions].sort((a, b) => a.orderIndex - b.orderIndex);
  const pages = [];
  const loose = questions.filter((q) => !q.sectionId);
  if (loose.length) pages.push({ id: 'default', title: null, description: null, questions: loose });
  for (const s of sections) {
    const qs = questions.filter((q) => q.sectionId === s.id);
    if (qs.length) pages.push({ id: s.id, title: s.title, description: s.description, questions: qs });
  }
  return pages;
}
