import { css, tokens, tokensV1 } from './index';

test('css writes every defined token on :root', () => {
  const out = css();
  expect(out.startsWith(':root {')).toBe(true);
  for (const k of Object.keys(tokens)) expect(out).toContain(`${k}:`);
});

test('v1 differs in accent and lacks the focus token', () => {
  expect(tokensV1['--tb-accent']).not.toBe(tokens['--tb-accent']);
  expect(css(tokensV1)).not.toContain('--tb-focus');
});
