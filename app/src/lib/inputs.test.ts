import { describe, expect, it } from 'vitest';
import { parseAmount } from './money';
import { cleanAmount, cleanPhone } from './inputs';

describe('amount field', () => {
  it('drops letters and symbols', () => {
    expect(cleanAmount('abc')).toBe('');
    expect(cleanAmount('25k')).toBe('25');
    expect(cleanAmount('₹ 2,50,000')).toBe('2,50,000');
    expect(cleanAmount('1e5')).toBe('15');
  });
  it('groups the Indian way as you type', () => {
    expect(cleanAmount('250000')).toBe('2,50,000');
    expect(cleanAmount('12345678')).toBe('1,23,45,678');
  });
  it('allows one decimal point and two places', () => {
    expect(cleanAmount('2500.505')).toBe('2,500.50');
    expect(cleanAmount('1.2.3')).toBe('1.23');
    expect(cleanAmount('.5')).toBe('0.5');
    expect(cleanAmount('007')).toBe('7');
  });
  it('round-trips to paise', () => {
    expect(parseAmount(cleanAmount('2,50,000.5'))).toBe(25000050);
  });
});

describe('phone field', () => {
  it('keeps digits, spaces and a leading +', () => {
    expect(cleanPhone('98400 12345')).toBe('98400 12345');
    expect(cleanPhone('+91 98400abc12345')).toBe('+91 9840012345');
    expect(cleanPhone('call me')).toBe('');
    expect(cleanPhone('1234567890123456789')).toBe('123456789012345');
  });
});
