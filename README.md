# Nova Stream — نسخة الإنتاج 🌌

موقع أوفرلايات TikTok LIVE جاهز للبث الحقيقي: ربط بالبث باسم المستخدم فقط (بدون كلمة مرور)،
لوحات صدارة بتصاميمنا، آخر التفاعلات، هدف أحبني يمتلئ، تعليقات، وتنبيهات هدايا — كلها بروابط شفافة جاهزة للـ OBS.

## التشغيل محلياً (للتجربة)
```bash
npm install
npm start
# افتح http://localhost:3000
```

## النشر على Render (الأسهل — مجاني للبداية)
1. ارفع هذا المجلد إلى GitHub (مستودع جديد).
2. ادخل [render.com](https://render.com) وسجّل بحساب GitHub.
3. **New + ← Blueprint** واختر المستودع — ملف `render.yaml` بيجهّز كل شي تلقائياً.
4. من **Environment** عيّن:
   - `ADMIN_TOKEN`: كلمة سر من عندك (احفظها، رح تحتاجها بلوحة التحكم).
   - `TIKTOK_USERNAME`: اسم مستخدمك (اختياري، للاتصال التلقائي).
5. اضغط **Deploy** واستنى حتى يصير الرابط جاهز: `https://nova-stream-xxxx.onrender.com`
6. افتح الرابط، اكتب اسم مستخدم TikTok ورمز الإدارة، واضغط **اتصال** (لازم يكون بثك مباشر).
7. انسخ روابط الأوفرلاي من لوحة التحكم وحطّها في OBS كمصدر متصفح.

> ملاحظة: الخطة المجانية في Render بتنام بعد ~15 دقيقة خمول، وأول فتح بعدها بياخد ~50 ثانية.
> للبث الجدي رقِّ لخطة مدفوعة صغيرة حتى يضل شغال دائماً.

## النشر على Railway
1. ارفع المجلد إلى GitHub.
2. ادخل [railway.com](https://railway.com) ← **New Project ← Deploy from GitHub repo**.
3. Railway بيقرأ `railway.json` و`Dockerfile` تلقائياً.
4. من **Variables** ضيف `ADMIN_TOKEN` و(اختياري) `TIKTOK_USERNAME`.
5. من **Settings ← Networking** فعّل **Generate Domain** ليطلع لك رابط عام.

## أي استضافة ثانية
أي خدمة بتشغّل Node أو Docker بتشتغل: `docker build -t nova . && docker run -p 3000:3000 -e ADMIN_TOKEN=سرّك nova`

## روابط الأوفرلاي
| الرابط | الوصف |
|---|---|
| `/overlay/boards?type=likes&design=royalgold` | لوحة أقوى المعجبين |
| `/overlay/boards?type=gifts&design=fill-red` | لوحة الداعمين بشريط تعبئة |
| `/overlay/boards?type=shares` | لوحة المشاركين |
| `/overlay/latest?design=girl` | آخر لايك/متابعة/هدية/مشاركة بالتناوب |
| `/overlay/goal?kind=heartme&target=100` | قلب أحبني يمتلئ |
| `/overlay/comments` | شاشة التعليقات |
| `/overlay/alerts?design=crown` | تنبيهات الهدايا والمتابعة |
| `/overlay/scene` | الكل معاً بشاشة وحدة |

التصاميم: `royalgold, green, lavender, red, bubble, goldleaf, fairy, purplemoon, fill-red, fill-blue, fill-yellow, crown, ruby, girl, boy`

## متغيرات البيئة
- `PORT` — منصة الاستضافة بتعيّنه تلقائياً.
- `ADMIN_TOKEN` — حماية أزرار الاتصال/التصفير/التجربة (مُنصح به بشدة عند النشر العام).
- `TIKTOK_USERNAME` — اتصال تلقائي عند الإقلاع.
- `TIKTOK_SIGN_API_KEY` — مفتاح توقيع Euler Stream إذا طلبته مكتبة الربط بمنطقتك.

## حدود صريحة
- ربط TikTok **غير رسمي** (مكتبة tiktok-live-connector)؛ TikTok ممكن تغيّر نظامها فيتوقف الربط مؤقتاً حتى تحديث المكتبة، وممكن يصير تحديد معدّل (rate-limit) عند كثرة إعادة الاتصال.
- الاتصال بينجح بس والبث **مباشر فعلاً**.
- البيانات بالذاكرة: إعادة تشغيل الخادم بتصفّر عدّادات الجلسة.
- وضع التجربة (🧪) بيولّد أحداث وهمية لاختبار الأوفرلايات بدون بث.
