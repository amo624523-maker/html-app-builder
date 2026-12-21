# إعداد HTML App Builder الخاص

## تنبيه
هذا المشروع يحتاج إعداداً أولياً مرة واحدة في Cloudflare وGitHub. لا تضع أي Token داخل ملفات الموقع أو ترسله في المحادثة.

## 1) GitHub
- ارفع الملفات إلى المستودع الخاص `amo624523-maker/html-app-builder`.
- تأكد من وجود `.github/workflows/build-user-apk.yml`.
- أنشئ Fine-grained Personal Access Token للمستودع نفسه بصلاحية Actions: Read and write وContents: Read.
- خزّن الرمز لاحقاً في Cloudflare Worker Secret باسم `GITHUB_TOKEN`.

## 2) Cloudflare
- أنشئ R2 bucket باسم `html-app-builder-builds`.
- انشر المشروع بواسطة Wrangler (أو اربطه ببيئة نشر Workers تدعم wrangler.toml).
- أضف متغيرات Worker:
  - GITHUB_OWNER = amo624523-maker
  - GITHUB_REPO = html-app-builder
  - WORKFLOW_FILE = build-user-apk.yml
  - GITHUB_BRANCH = main
- أضف Secret باسم GITHUB_TOKEN.
- أنشئ قيمة عشوائية طويلة، وخزّنها كـ Secret باسم DOWNLOAD_TOKEN.
- خزّن عنوان الموقع الكامل (مثلاً https://your-worker.workers.dev) كـ GitHub Actions Repository Secret باسم BUILDER_API_URL.
- خزّن نفس DOWNLOAD_TOKEN كـ GitHub Actions Repository Secret بالاسم نفسه.
- اربط R2 bucket بالـ Worker باسم BUILDS.

## 3) حماية الموقع
أضف Cloudflare Access أمام نطاق الموقع، واجعل سياسة السماح لبريدك فقط. لا تعتمد على إخفاء الرابط.

## حدود النسخة
- الحد الأقصى للرفع 20 MB.
- هذه النسخة تبني APK تجريبياً Debug غير موقّع للنشر في Google Play.
- ZIP يجب أن يحتوي index.html. المواقع المعتمدة على خادم خلفي أو PHP أو قواعد بيانات لن تعمل بمجرد تغليف HTML.
- إعداد أيقونة مخصص قد يحتاج ضبطاً إضافياً إذا كانت أداة الأيقونات لا تقبل الصورة.
