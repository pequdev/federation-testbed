import { compatible, major, parse, pointerPath, readPointer, sha256 } from './index';

test('parse and major', () => {
  expect(parse('1.2.3')).toEqual([1, 2, 3]);
  expect(parse('1.2.3-rc.1')).toEqual([1, 2, 3]);
  expect(parse('v1.2')).toBeNull();
  expect(major('2.0.0')).toBe(2);
});

test('same major is compatible, older minor warns, other major refuses', () => {
  expect(compatible('1.2.0', '1.3.0')).toEqual({ ok: true });
  expect(compatible('1.2.0', '1.1.9')).toMatchObject({ ok: true, warning: expect.stringContaining('older') });
  expect(compatible('1.2.0', '2.0.0')).toEqual({ ok: false, reason: 'contract major 2, host speaks 1' });
  expect(compatible('1.2.0', 'x')).toMatchObject({ ok: false });
});

test('a pointer is read from its body, never from the status', () => {
  const good = { release: '0.1.0', contract: '1.0.0', manifest: 'v0.1.0/mf-manifest.json', sha256: 'ab' };
  expect(readPointer(JSON.stringify(good))).toEqual(good);
  expect(readPointer('<!doctype html><title>404</title>')).toBeNull();
  expect(readPointer('{"release":"0.1.0"}')).toBeNull();
  expect(readPointer('not json')).toBeNull();
});

test('pointer path per contract major', () => {
  expect(pointerPath('messages', '1.4.0')).toBe('remotes/messages/contract-1.json');
});

test('sha256 of known bytes', async () => {
  expect(await sha256(new TextEncoder().encode('abc'))).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});
