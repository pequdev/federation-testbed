import { fireEvent, render, screen } from '@testing-library/react';

import { Usage } from './Usage';

test('chart has a name, the numbers are also a table', () => {
  render(<Usage />);
  expect(screen.getByRole('img', { name: /per day, January 2026/ })).toBeTruthy();
  expect(screen.getByRole('table', { name: /Estimate for the month/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show daily table' }));
  expect(screen.getByRole('table', { name: /Daily usage/ })).toBeTruthy();
});
