import { PROJECT_TYPES, REQUEST_STATUSES, SERVICES, type RequestStatus } from './contracting.ts';

export interface QuoteSubmissionInput {
  fullName: string;
  phone: string;
  service: string;
  city: string;
  district: string;
  projectType?: string;
  details?: string;
  privacyAccepted: boolean;
  honeypot?: string;
  idempotencyKey?: string;
}

export interface ValidationErrors {
  fullName?: string;
  phone?: string;
  service?: string;
  city?: string;
  district?: string;
  projectType?: string;
  details?: string;
  privacyAccepted?: string;
}

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  waDigits: string;
  error?: string;
}

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeArabicDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

/**
 * Validates and normalizes Saudi mobile/landline numbers as well as international E.164 numbers.
 * Does not reject international clients while rejecting malformed or non-numeric strings.
 */
export function validatePhone(raw: string): PhoneValidationResult {
  const converted = normalizeArabicDigits(typeof raw === 'string' ? raw : '').trim();
  if (!converted) {
    return { valid: false, normalized: '', waDigits: '', error: 'يرجى إدخال رقم الجوال.' };
  }

  // Allow only digits, spaces, hyphens, parentheses, and a single leading +
  if (/[^\d\s\-()+]/.test(converted) || (converted.indexOf('+') > 0)) {
    return {
      valid: false,
      normalized: '',
      waDigits: '',
      error: 'رقم الجوال يحتوي على أحرف غير صالحة.',
    };
  }

  const hasPlus = converted.startsWith('+');
  const digitsOnly = converted.replace(/\D/g, '');

  // Reject repeated identical digits like 0000000000 or 5555555555
  if (/^(\d)\1{6,}$/.test(digitsOnly)) {
    return {
      valid: false,
      normalized: '',
      waDigits: '',
      error: 'يرجى إدخال رقم جوال صحيح.',
    };
  }

  // Saudi local mobile: 05XXXXXXXX (10 digits) or 5XXXXXXXX (9 digits)
  if (!hasPlus && /^05\d{8}$/.test(digitsOnly)) {
    const waDigits = `966${digitsOnly.slice(1)}`;
    return { valid: true, normalized: `+${waDigits}`, waDigits };
  }
  if (!hasPlus && /^5\d{8}$/.test(digitsOnly)) {
    const waDigits = `966${digitsOnly}`;
    return { valid: true, normalized: `+${waDigits}`, waDigits };
  }

  // Saudi landline: 01XXXXXXXX (10 digits)
  if (!hasPlus && /^01\d{8}$/.test(digitsOnly)) {
    const waDigits = `966${digitsOnly.slice(1)}`;
    return { valid: true, normalized: `+${waDigits}`, waDigits };
  }

  // International with 00 prefix (e.g. 009665XXXXXXXX or 009715XXXXXXXX)
  if (!hasPlus && digitsOnly.startsWith('00')) {
    const intl = digitsOnly.slice(2);
    if (intl.length >= 8 && intl.length <= 15 && !intl.startsWith('0')) {
      if (intl.startsWith('966') && !/^966(5\d{8}|1\d{8})$/.test(intl)) {
        return {
          valid: false,
          normalized: '',
          waDigits: '',
          error: 'صيغة الرقم السعودي غير مكتملة (مثال: 05XXXXXXXX أو +9665XXXXXXXX).',
        };
      }
      return { valid: true, normalized: `+${intl}`, waDigits: intl };
    }
    return {
      valid: false,
      normalized: '',
      waDigits: '',
      error: 'صيغة الرقم الدولي غير صحيحة.',
    };
  }

  // International with + prefix or bare country code (966...)
  if (hasPlus || digitsOnly.length >= 9) {
    if (digitsOnly.length < 8 || digitsOnly.length > 15 || digitsOnly.startsWith('0')) {
      return {
        valid: false,
        normalized: '',
        waDigits: '',
        error: 'يرجى إدخال رقم جوال سعودي (05XXXXXXXX) أو رقم دولي صحيح مع رمز الدولة.',
      };
    }
    if (digitsOnly.startsWith('966') && !/^966(5\d{8}|1\d{8})$/.test(digitsOnly)) {
      return {
        valid: false,
        normalized: '',
        waDigits: '',
        error: 'صيغة الرقم السعودي غير صحيحة (مثال: +9665XXXXXXXX).',
      };
    }
    return { valid: true, normalized: `+${digitsOnly}`, waDigits: digitsOnly };
  }

  return {
    valid: false,
    normalized: '',
    waDigits: '',
    error: 'يرجى إدخال رقم جوال صحيح (مثال: 05XXXXXXXX أو +9665XXXXXXXX).',
  };
}

export function validateQuotePayload(input: Partial<QuoteSubmissionInput>): {
  valid: boolean;
  errors: ValidationErrors;
  botDetected: boolean;
  sanitized: {
    fullName: string;
    phone: string;
    service: string;
    city: string;
    district: string;
    projectType: string | null;
    details: string | null;
  };
} {
  const errors: ValidationErrors = {};

  const honeypot = typeof input.honeypot === 'string' ? input.honeypot.trim() : '';
  const botDetected = honeypot.length > 0;

  const fullName = typeof input.fullName === 'string' ? input.fullName.trim().replace(/\s+/g, ' ') : '';
  if (!fullName) {
    errors.fullName = 'الاسم الكامل أو اسم الجهة مطلوب.';
  } else if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = 'يجب أن يتراوح الاسم بين حرفين و120 حرفاً.';
  }

  const phoneCheck = validatePhone(typeof input.phone === 'string' ? input.phone : '');
  if (!phoneCheck.valid) {
    errors.phone = phoneCheck.error ?? 'رقم الجوال غير صالح.';
  }

  const service = typeof input.service === 'string' ? input.service.trim() : '';
  if (!service) {
    errors.service = 'يرجى اختيار الخدمة المطلوبة.';
  } else if (!(SERVICES as readonly string[]).includes(service)) {
    errors.service = 'الخدمة المختارة غير معتمدة.';
  }

  const city = typeof input.city === 'string' ? input.city.trim().replace(/\s+/g, ' ') : '';
  if (!city) {
    errors.city = 'يرجى إدخال المدينة.';
  } else if (city.length < 2 || city.length > 80) {
    errors.city = 'يجب أن يتراوح اسم المدينة بين حرفين و80 حرفاً.';
  }

  const district = typeof input.district === 'string' ? input.district.trim().replace(/\s+/g, ' ') : '';
  if (!district) {
    errors.district = 'يرجى إدخال الحي أو موقع المشروع.';
  } else if (district.length < 2 || district.length > 100) {
    errors.district = 'يجب أن يتراوح اسم الحي أو الموقع بين حرفين و100 حرف.';
  }

  const rawProjectType = typeof input.projectType === 'string' ? input.projectType.trim() : '';
  let projectType: string | null = null;
  if (rawProjectType) {
    if (!(PROJECT_TYPES as readonly string[]).includes(rawProjectType)) {
      errors.projectType = 'نوع المشروع المختار غير صالح.';
    } else {
      projectType = rawProjectType;
    }
  }

  const rawDetails = typeof input.details === 'string' ? input.details.trim() : '';
  let details: string | null = null;
  if (rawDetails) {
    if (rawDetails.length > 3000) {
      errors.details = 'تفاصيل المشروع يجب ألا تتجاوز 3000 حرف.';
    } else {
      details = rawDetails;
    }
  }

  if (input.privacyAccepted !== true) {
    errors.privacyAccepted = 'يجب الموافقة على سياسة الخصوصية قبل إرسال الطلب.';
  }

  return {
    valid: Object.keys(errors).length === 0 && !botDetected,
    errors,
    botDetected,
    sanitized: {
      fullName,
      phone: phoneCheck.normalized,
      service,
      city,
      district,
      projectType,
      details,
    },
  };
}

export function isValidStatus(status: unknown): status is RequestStatus {
  return typeof status === 'string' && (REQUEST_STATUSES as readonly string[]).includes(status);
}

/**
 * Formats an international phone string into clean WhatsApp digits (no +, no spaces).
 */
export function normalizeWhatsAppDigits(raw: string): string | null {
  const result = validatePhone(raw);
  if (!result.valid || !result.waDigits) {
    return null;
  }
  return result.waDigits;
}

export function buildClientWhatsAppUrl(
  institutionWhatsapp: string,
  options?: { fullName?: string; phone?: string; service?: string; city?: string; district?: string; projectType?: string; details?: string },
): string | null {
  const digits = normalizeWhatsAppDigits(institutionWhatsapp);
  if (!digits) return null;

  const serviceLine = options?.service?.trim() || 'لم يتم التحديد بعد';
  const locationParts = [options?.city?.trim(), options?.district?.trim()].filter(Boolean);
  const locationLine = locationParts.length > 0 ? locationParts.join(' - ') : 'لم يتم التحديد بعد';

  const message = [
    'السلام عليكم،',
    'أرغب بالتواصل مع مؤسسة إم دبليو للمقاولات العامة.',
    '',
    `الاسم: ${options?.fullName?.trim() || 'غير مذكور'}`,
    `رقم التواصل: ${options?.phone?.trim() || 'غير مذكور'}`,
    '',
    'الخدمة المطلوبة:',
    serviceLine,
    '',
    'الموقع:',
    locationLine,
    '',
    `نوع المشروع: ${options?.projectType?.trim() || 'غير محدد'}`,
    `التفاصيل: ${options?.details?.trim() || 'لا توجد تفاصيل إضافية'}`,
    '',
    'أرجو التواصل معي.',
  ].join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildAdminWhatsAppUrl(clientPhone: string, requestNumber: string): string | null {
  const digits = normalizeWhatsAppDigits(clientPhone);
  if (!digits) return null;

  const message = [
    'السلام عليكم،',
    'معك فريق مؤسسة إم دبليو للمقاولات العامة.',
    `نتواصل معك بخصوص طلبك رقم ${requestNumber}.`,
  ].join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(phone: string): string | null {
  const check = validatePhone(phone);
  if (!check.valid) return null;
  return `tel:${check.normalized}`;
}

/**
 * Prevents CSV Formula Injection (DDE / Excel / Google Sheets) and properly quotes CSV cells.
 */
export function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const guarded = needsFormulaGuard ? `'${str}` : str;
  const escaped = guarded.replace(/"/g, '""');
  return `"${escaped}"`;
}
