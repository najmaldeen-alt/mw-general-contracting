# رفع مشروع MW General Contracting إلى GitHub

المستودع المستهدف:
https://github.com/najmaldeen-alt/mw-general-contracting

## مهم
- فك ضغط هذا الأرشيف أولاً.
- ارفع **محتويات المجلد** إلى جذر المستودع، وليس ملف ZIP نفسه.
- لا ترفع أي ملف `.env` حقيقي أو قاعدة بيانات أو بيانات عملاء.
- احتفظ بنسخة من الأرشيف الأصلي.

## الطريقة الأسهل باستخدام الكمبيوتر
1. نزّل الأرشيف وفك ضغطه.
2. افتح GitHub Desktop وسجّل الدخول إلى حساب GitHub.
3. اختر File ثم Clone Repository، ثم اختر `najmaldeen-alt/mw-general-contracting`.
4. افتح مجلد المستودع المحلي، وانسخ إليه كل الملفات والمجلدات الموجودة داخل مجلد `mw-general-contracting` المستخرج.
5. تأكد أن `README.md` و`package.json` ظاهران مباشرة في جذر المستودع، وليس داخل مجلد إضافي.
6. في GitHub Desktop اكتب رسالة: `Add MW General Contracting project source`.
7. اختر Commit to main ثم Push origin.
8. افتح صفحة المستودع وتأكد من ظهور المجلدات `src` و`public` و`supabase` و`tests`.

## الطريقة باستخدام الطرفية (كمبيوتر أو Termux على Android)
بعد تثبيت Git وفك الضغط، انتقل إلى مجلد المشروع المستخرج ثم نفّذ الأوامر التالية. إذا كان المستودع فارغاً:

```bash
cd mw-general-contracting
git init
git branch -M main
git add .
git status
git commit -m "Add MW General Contracting project source"
git remote add origin https://github.com/najmaldeen-alt/mw-general-contracting.git
git push -u origin main
```

إذا طلب GitHub تسجيل الدخول، استخدم نافذة تسجيل الدخول/المصادقة الرسمية أو مدير بيانات الاعتماد. لا تضع كلمة مرورك أو رمز الوصول داخل ملف أو ترسله لأي شخص.

## حماية الملفات
ملف `.gitignore` يستثني `node_modules` وملفات البناء وملفات البيئة باستثناء `.env.example` ومجلد `.data`. لا تضف ملفات أسرار أو قواعد بيانات يدوياً.

## بعد الرفع
افتح:
https://github.com/najmaldeen-alt/mw-general-contracting

وتحقق أن الملفات موجودة على الفرع `main`. هذا الرفع يحفظ كود المشروع فقط؛ لا ينشر الموقع ولا يشغّل خادم Express تلقائياً.
