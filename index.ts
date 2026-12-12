// Reference Supabase Edge Function: submit-request
// Handles public quote request validation, idempotency, honeypot checks, and server-side insert.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_SERVICES = new Set([
  'المقاولات العامة والبناء المتكامل',
  'الأعمال الإنشائية والخرسانة',
  'التشطيبات الداخلية والخارجية',
  'أعمال الترميم والتدعيم',
  'الأعمال الكهروميكانيكية والتكييف (MEP)',
  'أعمال البنية التحتية والشبكات',
  'الهياكل المعدنية والمستودعات',
  'إدارة المشاريع والإشراف الهندسي',
]);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const body = await req.json();
  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    return new Response(JSON.stringify({ error: 'Rejected' }), { status: 400 });
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const service = typeof body.service === 'string' ? body.service.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const district = typeof body.district === 'string' ? body.district.trim() : '';
  const details = typeof body.details === 'string' ? body.details.trim() : null;

  if (!fullName || !phone || !ALLOWED_SERVICES.has(service) || !city || !district || body.privacyAccepted !== true) {
    return new Response(JSON.stringify({ error: 'Invalid input' }), { status: 400 });
  }

  const idempotencyKey = req.headers.get('Idempotency-Key') ?? body.idempotencyKey;
  if (idempotencyKey) {
    const { data: existing } = await supabase
      .from('idempotency_keys')
      .select('request_number')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    if (existing?.request_number) {
      return new Response(JSON.stringify({ ok: true, requestNumber: existing.request_number, deduplicated: true }), {
        status: 200,
      });
    }
  }

  const randomHex = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  const requestNumber = `MW-${randomHex}`;

  const { error } = await supabase.from('quote_requests').insert({
    request_number: requestNumber,
    full_name: fullName,
    phone,
    service,
    city,
    district,
    project_type: typeof body.projectType === 'string' ? body.projectType.trim() : null,
    details,
    status: 'new',
    source: 'website',
  });

  if (error) {
    return new Response(JSON.stringify({ error: 'Failed to save request' }), { status: 500 });
  }

  if (idempotencyKey) {
    await supabase.from('idempotency_keys').insert({
      idempotency_key: idempotencyKey,
      request_number: requestNumber,
    });
  }

  return new Response(JSON.stringify({ ok: true, requestNumber, deduplicated: false }), { status: 201 });
});
