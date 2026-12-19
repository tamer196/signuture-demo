import {
  MESSAGES,
  formatLongDate,
  isValidIsoDate,
  referenceNumber,
  summaryHeading,
  todayIso,
  validateDetails,
  validateSign,
} from './sign-document.logic';

describe('sign-document logic', () => {
  describe('validateDetails', () => {
    it('accepts a name and a date', () => {
      expect(validateDetails({ name: 'Ada Lovelace', date: '2026-12-08' })).toEqual([]);
    });

    it('asks for the name when it is empty or only spaces', () => {
      for (const name of ['', '   ']) {
        expect(validateDetails({ name, date: '2026-12-08' })).toEqual([
          { target: 'full-name', message: 'Enter your full name.' },
        ]);
      }
    });

    it('asks for a valid date when it is empty or not a calendar date', () => {
      for (const date of ['', '2026-02-30', '12/08/2026', '0001-01-01']) {
        expect(validateDetails({ name: 'Ada', date })).toEqual([
          { target: 'sign-date', message: 'Enter a valid date.' },
        ]);
      }
    });

    it('reports both problems in field order', () => {
      expect(validateDetails({ name: '', date: '' }).map((e) => e.target)).toEqual([
        'full-name',
        'sign-date',
      ]);
    });
  });

  describe('validateSign', () => {
    it('passes with a signature and the agreement ticked', () => {
      expect(validateSign({ hasSignature: true, agreed: true })).toEqual([]);
    });

    it('uses the exact spec messages', () => {
      expect(validateSign({ hasSignature: false, agreed: false })).toEqual([
        { target: 'signature', message: MESSAGES.signatureRequired },
        { target: 'agree', message: MESSAGES.agreementRequired },
      ]);
      expect(MESSAGES.signatureRequired).toBe('Add your signature: draw it, or choose Type.');
      expect(MESSAGES.agreementRequired).toBe('Tick the box to agree to the sample agreement.');
    });

    it('reports only the missing item', () => {
      expect(validateSign({ hasSignature: true, agreed: false })).toHaveLength(1);
      expect(validateSign({ hasSignature: false, agreed: true })).toHaveLength(1);
    });
  });

  it('words the summary heading for one and several problems', () => {
    expect(summaryHeading(1)).toBe('There is a problem');
    expect(summaryHeading(2)).toBe('There are 2 problems');
  });

  describe('dates', () => {
    // The first Intl.DateTimeFormat call per locale loads ICU data lazily. In a busy Docker VM that
    // alone can exceed the 5 s default test timeout (PORT-71), so pay for it here with a roomy hook
    // timeout and keep the assertions themselves fast and deterministic.
    beforeAll(() => {
      for (const locale of ['en-US', 'en-GB']) {
        formatLongDate('2026-12-08', locale);
      }
    }, 30_000);

    it('prefills today in local time as yyyy-MM-dd', () => {
      expect(todayIso(new Date(2026, 11, 8, 23, 59))).toBe('2026-12-08');
      expect(todayIso(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
    });

    it('validates real calendar dates only', () => {
      expect(isValidIsoDate('2028-02-29')).toBe(true);
      expect(isValidIsoDate('2027-02-29')).toBe(false);
      expect(isValidIsoDate('2026-13-01')).toBe(false);
    });

    it('builds the reference and a long date that does not shift with the time zone', () => {
      expect(referenceNumber('2026-12-08')).toBe('20261208');
      expect(formatLongDate('2026-12-08', 'en-US')).toBe('December 8, 2026');
      expect(formatLongDate('2026-12-08', 'en-GB')).toBe('8 December 2026');
    });
  });
});
