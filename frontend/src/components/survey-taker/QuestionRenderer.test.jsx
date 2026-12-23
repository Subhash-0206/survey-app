import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuestionRenderer from './QuestionRenderer';

function Harness({ question, error }) {
  const [value, setValue] = useState(undefined);
  return (
    <>
      <QuestionRenderer question={question} index={0} value={value} onChange={setValue} error={error} />
      <output data-testid="value">{JSON.stringify(value)}</output>
    </>
  );
}

const base = { id: 7, text: 'Pick one', description: null, required: true, orderIndex: 0, config: {} };

describe('QuestionRenderer', () => {
  it('marks required questions and shows the error message accessibly', () => {
    render(<Harness question={{ ...base, type: 'SHORT_TEXT' }} error="This question is required" />);
    expect(screen.getByRole('group', { name: /Pick one/ })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This question is required');
  });

  it('records a single-choice selection and reveals the "Other" field', async () => {
    const question = {
      ...base, type: 'SINGLE_CHOICE', config: { allowOther: true },
      options: [{ id: 1, label: 'Red' }, { id: 2, label: 'Blue' }],
    };
    render(<Harness question={question} />);
    await userEvent.click(screen.getByLabelText('Blue'));
    expect(JSON.parse(screen.getByTestId('value').textContent).optionIds).toEqual([2]);

    await userEvent.click(screen.getByLabelText('Other'));
    await userEvent.type(screen.getByPlaceholderText('Please specify'), 'Green');
    const v = JSON.parse(screen.getByTestId('value').textContent);
    expect(v.optionIds).toEqual([]);
    expect(v.textValue).toBe('Green');
  });

  it('toggles multiple-choice options', async () => {
    const question = { ...base, type: 'MULTIPLE_CHOICE', options: [{ id: 1, label: 'A' }, { id: 2, label: 'B' }] };
    render(<Harness question={question} />);
    await userEvent.click(screen.getByLabelText('A'));
    await userEvent.click(screen.getByLabelText('B'));
    await userEvent.click(screen.getByLabelText('A'));
    expect(JSON.parse(screen.getByTestId('value').textContent).optionIds).toEqual([2]);
  });

  it('captures yes/no as a boolean', async () => {
    render(<Harness question={{ ...base, type: 'YES_NO' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(JSON.parse(screen.getByTestId('value').textContent).booleanValue).toBe(false);
  });
});
