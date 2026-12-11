import { cost, month } from './data';

test('a seeded month, weekends lower', () => {
  const days = month(11);
  expect(days).toHaveLength(31);
  expect(month(11)).toEqual(days);
  const jan3 = days[2]; // Saturday
  const jan5 = days[4]; // Monday
  expect((jan3?.egressGb ?? 0) < (jan5?.egressGb ?? 0)).toBe(true);
});

test('the estimate adds its lines', () => {
  const { lines, total } = cost(month(11));
  expect(lines).toHaveLength(3);
  expect(total).toBeCloseTo(
    lines.reduce((s, l) => s + l.amount, 0),
    2,
  );
});
