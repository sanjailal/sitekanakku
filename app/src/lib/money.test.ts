import { describe, expect, it } from 'vitest';
import { full, gstPaise, money, parseAmount } from './money';

describe('money', () => {
  it('formats in Indian units', () => {
    expect(money(78_00_000_00)).toBe('₹78 L');
    expect(money(1_25_00_000_00)).toBe('₹1.25 Cr');
    expect(money(38_000_00)).toBe('₹38,000');
    expect(money(-5_50_000_00)).toBe('−₹5.5 L');
    expect(full(12_34_567_00)).toBe('₹12,34,567');
  });
  it('parses user input to paise', () => {
    expect(parseAmount('2,50,000')).toBe(2_50_000_00);
    expect(parseAmount('₹ 2500.50')).toBe(2500_50);
    expect(parseAmount('abc')).toBe(0);
  });
  it('backs GST out of an inclusive amount', () => {
    expect(gstPaise(118_00, 18)).toBe(18_00);
    expect(gstPaise(100_00, 0)).toBe(0);
  });
});
