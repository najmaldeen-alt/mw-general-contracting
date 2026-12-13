# MW General Contracting — مؤسسة إم دبليو للمقاولات العامة

موقع تعريفي للمؤسسة مع لوحة مشرف لإدارة بيانات المؤسسة والصور والأعمال والإعلانات.

## تشغيل المشروع محلياً

```bash
npm install --include=dev
npm run dev
```

انسخ `.env.example` إلى `.env` وأدخل بريد المشرف وكلمة مروره محلياً. يفتح الموقع على المنفذ 3000. في التطوير يمكن قراءة ملف `content/company.json` محلياً عند عدم ضبط رمز GitHub، لكن الحفظ والرفع يتطلبان متغير `GH_CONTENT_TOKEN`.

## أقسام الموقع

- `/`: الصفحة العامة والخدمات وآخر الأعمال والإعلانات ونموذج التواصل.
- `/privacy`: سياسة الخصوصية.
- `/admin`: لوحة المشرف، إدارة بيانات المؤسسة وصورها، المشاريع والإعلانات.

## تخزين المحتوى والتواصل

- بيانات المؤسسة في `content/company.json`.
- الأعمال في `content/projects.json`.
- الإعلانات في `content/advertisements.json`.
- الصور في `public/uploads/company` و`public/uploads/projects` و`public/uploads/advertisements`.
- عند حفظ المحتوى أو رفع صورة، يكتب الخادم مباشرة إلى GitHub Contents API باستخدام رمز محفوظ في متغير بيئة الخادم فقط.
- أنواع الصور المقبولة JPEG وPNG وWEBP، والحد الأعلى 5 ميجابايت للصورة.
- نموذج العملاء لا يرسل البيانات إلى خادم الموقع ولا يخزنها؛ يجهز رسالة واتساب، ثم يرسلها العميل بنفسه بعد فتح واتساب والضغط على إرسال.
- نماذج التسعير المنبثقة تخصص الحقول حسب الخدمة، وجميع التفاصيل الإضافية اختيارية.
- يمكن تحديد إحداثيات مقر المؤسسة من لوحة الإدارة، ولا تظهر خريطة المقر إلا بعد حفظ إحداثيات صحيحة.
- صور GitHub المرفوعة تُقرأ عبر مسار الخادم `/uploads/:kind/:filename` دون الحاجة إلى إعادة بناء Render.
- مسار API القديم `/api/submit-request` معطل ويعيد HTTP 410.

## متغيرات البيئة

### التطوير المحلي
- `GH_CONTENT_TOKEN`: رمز GitHub بصلاحية Contents قراءة وكتابة للمستودع فقط عند الحاجة إلى حفظ الملفات أو رفع الصور.
- `GITHUB_CONTENT_REPOSITORY`: افتراضياً `najmaldeen-alt/mw-general-contracting`.
- `GITHUB_CONTENT_BRANCH`: افتراضياً `main`.
- `VITE_GOOGLE_MAPS_API_KEY`: مفتاح Maps JavaScript API مع تفعيل Places API وتقييده بنطاق الموقع.
- `APP_URL`: عنوان الموقع النهائي على Render لتوليد `robots.txt` و`sitemap.xml`.
- `ADMIN_EMAIL` و`ADMIN_PASSCODE`: بيانات المشرف.

### الإنتاج على Render
يجب ضبط المتغيرات التالية في صفحة Environment الخاصة بالخدمة، ولا تضعها داخل ملفات GitHub:
- `GH_CONTENT_TOKEN`: Fine-grained token محدود للمستودع مع Contents: Read and write.
- `ADMIN_EMAIL`: بريد المشرف.
- `ADMIN_PASSCODE`: كلمة مرور قوية لا تقل عن 16 حرفاً.
- `SESSION_SECRET`: يولده Render تلقائياً عبر `generateValue`.
- `GITHUB_CONTENT_REPOSITORY` و`GITHUB_CONTENT_BRANCH`: مستودع GitHub وفرع المحتوى.
- `VITE_GOOGLE_MAPS_API_KEY`: مطلوب للخريطة والبحث عن عنوان المقر.
- `APP_URL`: عنوان الخدمة العام، ويُستخدم في خريطة الموقع وملف robots.

## إنشاء مفتاح GitHub لحفظ الصور والمحتوى
1. افتح GitHub Settings ← Developer settings ← Personal access tokens ← Fine-grained tokens.
2. أنشئ رمزاً جديداً، واجعل Resource owner هو `najmaldeen-alt`.
3. اختر المستودع `mw-general-contracting` فقط.
4. في Repository permissions اجعل **Contents = Read and write** فقط.
5. أنشئ الرمز وانسخه مباشرة إلى المتغير السري `GH_CONTENT_TOKEN` في Render. لا ترسله في المحادثة ولا تحفظه في ملفات المشروع.

## النشر المجاني عبر Render

ملف `render.yaml` جاهز كـ Blueprint:
1. افتح https://dashboard.render.com/blueprints
2. اختر المستودع `najmaldeen-alt/mw-general-contracting`.
3. راجع الخدمة `mw-general-contracting-preview`.
4. أدخل القيم السرية للمتغيرات الثلاثة `GH_CONTENT_TOKEN` و`ADMIN_EMAIL` و`ADMIN_PASSCODE` عند مطالبة Render بها.
5. أنشئ الخدمة وانتظر حالة Live.
6. اختبر الرابط العام، ثم سجّل الدخول إلى `/admin` واختبر حفظ البيانات ورفع صورة ومشروع وإعلان.

خطة Render Free قد توقف الخدمة بعد فترة من عدم الاستخدام، وقد يتأخر أول طلب بعد النوم. ملفات الموقع ومحتواه وصوره محفوظة في GitHub، ولا يعتمد المشروع على قرص Render المؤقت لحفظ المحتوى.

## الفحص قبل النشر

```bash
npm run lint
npm test
npm run build
```

GitHub Actions يشغّل الفحوصات نفسها على كل تحديث للفرع `main`.
