import { describe, expect, it } from 'vitest';
import { buildPages, isAnswerEmpty, toAnswerInputs, validateAll, validateAnswer } from './validation';

const q = (over) => ({ id: 1, type: 'SHORT_TEXT', required: false, config: {}, options: [], orderIndex: 0, ...over });

describe('validateAnswer', () => {
  it('requires an answer only when the question is required', () => {
    expect(validateAnswer(q({ required: true }), undefined)).toBe('This question is required');
    expect(validateAnswer(q({ required: false }), undefined)).toBeNull();
  });

  it('checks text length, email and rating range', () => {
    expect(validateAnswer(q({ config: { maxLength: 3 } }), { textValue: 'abcd' })).toMatch(/at most 3/);
    expect(validateAnswer(q({ type: 'EMAIL' }), { textValue: 'nope' })).toMatch(/valid email/);
    expect(validateAnswer(q({ type: 'EMAIL' }), { textValue: 'a@b.co' })).toBeNull();
    expect(validateAnswer(q({ type: 'RATING', config: { max: 5 } }), { numberValue: 6 })).toMatch(/1 to 5/);
    expect(validateAnswer(q({ type: 'RATING', config: { max: 5 } }), { numberValue: 4 })).toBeNull();
  });

  it('checks scales and number bounds', () => {
    expect(validateAnswer(q({ type: 'LINEAR_SCALE', config: { min: 0, max: 10 } }), { numberValue: 11 })).toMatch(/0 to 10/);
    expect(validateAnswer(q({ type: 'NUMBER', config: { min: 1, max: 5 } }), { numberValue: 0 })).toMatch(/at least 1/);
  });

  it('enforces min/max selections for multiple choice, counting "other"', () => {
    const mc = q({ type: 'MULTIPLE_CHOICE', config: { minSelections: 2, maxSelections: 3, allowOther: true } });
    expect(validateAnswer(mc, { optionIds: [1] })).toMatch(/at least 2/);
    expect(validateAnswer(mc, { optionIds: [1], textValue: 'x' })).toBeNull();
    expect(validateAnswer(mc, { optionIds: [1, 2, 3, 4] })).toMatch(/at most 3/);
  });
});

describe('helpers', () => {
  it('detects empty answers', () => {
    expect(isAnswerEmpty(undefined)).toBe(true);
    expect(isAnswerEmpty({ textValue: '  ', optionIds: [] })).toBe(true);
    expect(isAnswerEmpty({ booleanValue: false })).toBe(false);
    expect(isAnswerEmpty({ numberValue: 0 })).toBe(false);
  });

  it('validateAll collects errors by question id', () => {
    const qs = [q({ id: 1, required: true }), q({ id: 2 })];
    expect(validateAll(qs, {})).toEqual({ 1: 'This question is required' });
  });

  it('toAnswerInputs drops empty answers and ui-only fields', () => {
    const qs = [q({ id: 1 }), q({ id: 2, type: 'SINGLE_CHOICE' })];
    const out = toAnswerInputs(qs, { 1: { textValue: ' hi ' }, 2: { optionIds: [], otherOn: true, textValue: '' } });
    expect(out).toEqual([{ questionId: 1, textValue: 'hi', numberValue: undefined, booleanValue: undefined, optionIds: undefined }]);
  });

  it('buildPages puts loose questions first, then sections in order', () => {
    const survey = {
      sections: [{ id: 20, title: 'B', orderIndex: 1 }, { id: 10, title: 'A', orderIndex: 0 }],
      questions: [q({ id: 1, sectionId: 20, orderIndex: 2 }), q({ id: 2, sectionId: null, orderIndex: 0 }), q({ id: 3, sectionId: 10, orderIndex: 1 })],
    };
    expect(buildPages(survey).map((p) => [p.title, p.questions.map((x) => x.id)])).toEqual([[null, [2]], ['A', [3]], ['B', [1]]]);
  });
});
