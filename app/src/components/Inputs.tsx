// Inputs that only accept what the field means: amounts (digits, one decimal point) and phone numbers.
import type { InputHTMLAttributes } from 'react';
import { cleanAmount, cleanPhone } from '../lib/inputs';
import { money, parseAmount } from '../lib/money';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'>;

export function AmountInput({ value, onValue, ...rest }: Base & { value: string; onValue: (v: string) => void }) {
  const paise = parseAmount(value);
  return (
    <>
      <input {...rest} type="text" inputMode="decimal" autoComplete="off" value={value}
        onChange={e => onValue(cleanAmount(e.target.value))} />
      {paise >= 1e7 && <small className="amt-hint num">{money(paise)}</small>}
    </>
  );
}

export function PhoneInput({ value, onValue, ...rest }: Base & { value: string; onValue: (v: string) => void }) {
  return <input {...rest} type="tel" inputMode="tel" autoComplete="tel" value={value} onChange={e => onValue(cleanPhone(e.target.value))} />;
}
