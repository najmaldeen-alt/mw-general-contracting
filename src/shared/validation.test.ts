import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminWhatsAppUrl,
  buildClientWhatsAppUrl,
  sanitizeCsvCell,
  validatePhone,
  validateQuotePayload,
} from './validation.ts';
import { SERVICES } from './contracting.ts';

test('validatePhone normalizes Saudi local and international formats', () => {
  const local = validatePhone('050 123 4567');
  assert.equal(local.valid, true);
  assert.equal(local.normalized, '+966501234567');
  assert.equal(local.waDigits, '966501234567');

  const arabicDigits = validatePhone('٠٥٥٩٨٧٦٥٤٣');
  assert.equal(arabicDigits.valid, true);
  assert.equal(arabicDigits.normalized, '+966559876543');

  const intl = validatePhone('+971501234567');
  assert.equal(intl.valid, true);
  assert.equal(intl.normalized, '+971501234567');
  assert.equal(intl.waDigits, '971501234567');

  const doubleZero = validatePhone('00966501234567');
  assert.equal(doubleZero.valid, true);
  assert.equal(doubleZero.waDigits, '966501234567');
});

test('validatePhone rejects invalid or repetitive numbers', () => {
  assert.equal(validatePhone('').valid, false);
  assert.equal(validatePhone('0000000000').valid, false);
  assert.equal(validatePhone('abc12345').valid, false);
  assert.equal(validatePhone('123').valid, false);
  assert.equal(validatePhone('+9665012').valid, false);
});

test('validateQuotePayload enforces required fields, allowlists, and lengths', () => {
  const invalid = validateQuotePayload({
    fullName: 'x'.repeat(121),
    phone: '123',
    service: 'خدمة غير موجودة',
    city: 'x'.repeat(81),
    district: 'x'.repeat(101),
    details: 'x'.repeat(3001),
    privacyAccepted: false,
  });

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.service);
  assert.ok(invalid.errors.city);
  assert.ok(invalid.errors.district);
  assert.ok(invalid.errors.details);
  assert.ok(invalid.errors.privacyAccepted);

  const bot = validateQuotePayload({
    fullName: 'شركة اختبار',
    phone: '0501234567',
    service: SERVICES[0],
    city: 'الرياض',
    district: 'الملقا',
    privacyAccepted: true,
    honeypot: 'http://spam.example',
  });
  assert.equal(bot.botDetected, true);
  assert.equal(bot.valid, false);

  const valid = validateQuotePayload({
    fullName: '  شركة   المعمار الحديثة  ',
    phone: '0501234567',
    service: SERVICES[0],
    city: 'الرياض',
    district: 'النرجس',
    projectType: 'تجاري',
    details: 'بناء مبنى إداري من 3 طوابق',
    privacyAccepted: true,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized.fullName, 'شركة المعمار الحديثة');
  assert.equal(valid.sanitized.phone, '+966501234567');

  const partial = validateQuotePayload({ privacyAccepted: true });
  assert.equal(partial.valid, true);
  assert.equal(partial.sanitized.fullName, '');
  assert.equal(partial.sanitized.phone, '');
});

test('WhatsApp URL builders strip + and spaces and require valid phone', () => {
  assert.equal(buildClientWhatsAppUrl(''), null);
  const clientUrl = buildClientWhatsAppUrl('+966 50 123 4567', {
    service: SERVICES[2],
    city: 'جدة',
    district: 'الشاطئ',
  });
  assert.ok(clientUrl?.startsWith('https://wa.me/966501234567?text='));
  assert.ok(decodeURIComponent(clientUrl!).includes(SERVICES[2]));
  assert.ok(decodeURIComponent(clientUrl!).includes('جدة - الشاطئ'));

  const adminUrl = buildAdminWhatsAppUrl('0501234567', 'MW-AB12CD34');
  assert.ok(adminUrl?.startsWith('https://wa.me/966501234567?text='));
  assert.ok(decodeURIComponent(adminUrl!).includes('MW-AB12CD34'));
});

test('sanitizeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.equal(sanitizeCsvCell('+1+1'), `"'+1+1"`);
  assert.equal(sanitizeCsvCell('-2*3'), `"'-2*3"`);
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('\t=1'), `"'\t=1"`);
  assert.equal(sanitizeCsvCell('اسم طبيعي'), `"اسم طبيعي"`);
});
