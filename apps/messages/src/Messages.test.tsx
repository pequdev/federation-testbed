import { render, screen } from '@testing-library/react';

import { Messages } from './Messages';

test('renders a labelled table, paused, with a resume control', async () => {
  render(<Messages paused seed={3} />);
  expect(screen.getByRole('table', { name: 'Messages, newest last' })).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Messages, scrollable' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Resume stream' }).getAttribute('aria-pressed')).toBe('true');
  expect(await screen.findByText(/200 messages in view/)).toBeTruthy();
});
