import { describe, it, expect } from 'vitest';
import { parseFlags } from '../src/capture.js';

describe('parseFlags edge cases', () => {
  it('handles --flag= (empty value)', () => {
    expect(parseFlags(['--flag='])).toEqual([{ name: 'flag', value: '' }]);
  });
  it('treats next arg starting with - as boolean', () => {
    expect(parseFlags(['--verbose', '--other'])).toEqual([
      { name: 'verbose', value: 'true' },
      { name: 'other', value: 'true' },
    ]);
  });
  it('stops at -- terminator', () => {
    expect(parseFlags(['--a', '--', '--b', 'x'])).toEqual([{ name: 'a', value: 'true' }]);
  });
  it('handles short flags -f value', () => {
    expect(parseFlags(['-f', 'x'])).toEqual([{ name: 'f', value: 'x' }]);
  });
  it('handles double-dash long flags with =', () => {
    expect(parseFlags(['--port=8080'])).toEqual([{ name: 'port', value: '8080' }]);
  });
  it('ignores bare dash and positional args', () => {
    expect(parseFlags(['-', 'positional', '--flag'])).toEqual([{ name: 'flag', value: 'true' }]);
  });
  it('keeps duplicate flags', () => {
    expect(parseFlags(['--a', '1', '--a', '2'])).toEqual([
      { name: 'a', value: '1' },
      { name: 'a', value: '2' },
    ]);
  });
  it('handles empty argv', () => {
    expect(parseFlags([])).toEqual([]);
  });
});
