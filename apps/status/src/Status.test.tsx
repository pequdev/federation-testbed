import { render, screen } from '@testing-library/react';

import { pick, Status } from './Status';

test('three services, each state in words', () => {
  render(<Status seed={5} />);
  const list = screen.getByRole('list', { name: /Service status/ });
  expect(list.querySelectorAll('li')).toHaveLength(3);
  for (const r of pick(5)) expect(screen.getByText(r.name).parentElement?.textContent).toContain(r.state.text);
});
