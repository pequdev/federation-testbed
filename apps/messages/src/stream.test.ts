import { append, makeStream } from './stream';

test('the stream is seeded and ordered', () => {
  const a = makeStream(1)(50);
  const b = makeStream(1)(50);
  expect(a).toEqual(b);
  expect(a.map((m) => m.offset)).toEqual([...Array(50).keys()]);
  expect(makeStream(2)(5)).not.toEqual(a.slice(0, 5));
});

test('the buffer keeps the newest rows only', () => {
  const s = makeStream(1);
  const rows = append(s(8), s(5), 10);
  expect(rows).toHaveLength(10);
  expect(rows[0]?.offset).toBe(3);
  expect(rows.at(-1)?.offset).toBe(12);
});
