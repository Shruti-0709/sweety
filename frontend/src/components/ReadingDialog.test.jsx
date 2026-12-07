// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ReadingDialog } from './ReadingDialog.jsx';

const today = '2026-10-15';

beforeEach(() => {
  // jsdom has no native modal UI.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(cleanup);

function setup(props = {}) {
  const handlers = { onClose: vi.fn(), onSave: vi.fn(), onDelete: vi.fn() };
  render(<ReadingDialog today={today} reading={{ date: today, slot: 3 }} {...handlers} {...props} />);
  return { user: userEvent.setup(), ...handlers };
}

test('sends a numeric reading and the chosen slot', async () => {
  const { user, onSave } = setup();
  await user.selectOptions(screen.getByLabelText('Time slot'), '4');
  await user.type(screen.getByLabelText('Glucose value (mg/dl)'), '132');
  await user.click(screen.getByRole('button', { name: 'Save reading' }));
  expect(onSave).toHaveBeenCalledWith({ date: today, slot: 4, value: 132 });
});

test('shows validation feedback and keeps the entered value available for correction', async () => {
  const onSave = vi.fn().mockRejectedValue(new Error('Value must be a whole number from 40 to 600.'));
  const { user } = setup({ onSave });
  await user.type(screen.getByLabelText('Glucose value (mg/dl)'), '120.5');
  await user.click(screen.getByRole('button', { name: 'Save reading' }));
  expect(onSave).toHaveBeenCalledWith({ date: today, slot: 3, value: '120.5' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Value must be a whole number from 40 to 600.');
  expect(screen.getByLabelText('Glucose value (mg/dl)')).toHaveValue('120.5');
});

test('requires confirmation before deleting an existing reading', async () => {
  const { user, onDelete } = setup({ reading: { id: 1, date: today, slot: 3, value: 120 } });
  await user.click(screen.getByRole('button', { name: 'Delete', exact: true }));
  expect(onDelete).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Keep reading' }));
  expect(onDelete).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Delete', exact: true }));
  await user.click(screen.getByRole('button', { name: 'Delete reading' }));
  expect(onDelete).toHaveBeenCalledOnce();
});
