/** Pure logic of the sign flow: messages, validation and formatting (UX Spec §4.3, §5). */

export const MESSAGES = {
  nameRequired: 'Enter your full name.',
  dateInvalid: 'Enter a valid date.',
  signatureRequired: 'Add your signature: draw it, or choose Type.',
  agreementRequired: 'Tick the box to agree to the sample agreement.',
} as const;

export interface FieldError {
  /** Id of the control the summary link moves focus to. */
  target: string;
  message: string;
}

export interface DetailsInput {
  name: string;
  date: string;
}

export interface SignInput {
  hasSignature: boolean;
  agreed: boolean;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as yyyy-MM-dd (what `<input type="date">` produces). */
export function isValidIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) {
    return false;
  }
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    year >= 1000 &&
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function validateDetails(input: DetailsInput): FieldError[] {
  const errors: FieldError[] = [];
  if (input.name.trim() === '') {
    errors.push({ target: 'full-name', message: MESSAGES.nameRequired });
  }
  if (!isValidIsoDate(input.date)) {
    errors.push({ target: 'sign-date', message: MESSAGES.dateInvalid });
  }
  return errors;
}

export function validateSign(input: SignInput): FieldError[] {
  const errors: FieldError[] = [];
  if (!input.hasSignature) {
    errors.push({ target: 'signature', message: MESSAGES.signatureRequired });
  }
  if (!input.agreed) {
    errors.push({ target: 'agree', message: MESSAGES.agreementRequired });
  }
  return errors;
}

export function summaryHeading(count: number): string {
  return count === 1 ? 'There is a problem' : `There are ${count} problems`;
}

/** Today in the user's time zone as yyyy-MM-dd (value of the prefilled date input). */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Reference SD-yyyyMMdd" suffix. */
export function referenceNumber(iso: string): string {
  return iso.replaceAll('-', '');
}

/** Long date in the user's locale; the ISO date is read as a calendar date, not shifted by time zone. */
export function formatLongDate(iso: string, locale?: string | string[]): string {
  const m = ISO_DATE.exec(iso);
  if (!m) {
    return iso;
  }
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(d);
}

export const PDF_FILE_NAME = 'signed-sample-document.pdf';

export function previewDescription(name: string, date: string): string {
  return `Preview of the signed Sample Service Agreement: one A4 page with six short clauses, your signature on the signature line, your full name ${name} and the date ${date}.`;
}
