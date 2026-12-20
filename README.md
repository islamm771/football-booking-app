# ملعبك ⚽ — نظام حجز ملاعب كرة القدم

منصة (Multi-tenant SaaS) لحجز ملاعب كرة القدم. كل منشأة (Tenant) بتدير ملاعبها ومواعيدها وحجوزاتها، والعميل بيحجز أونلاين ويدفع مقدم 25% بتحويل (إنستا باي / فودافون كاش / أورانج كاش)، وصاحب المنشأة بيراجع التحويل ويأكد الحجز.

## المميزات

**للعميل**
- تصفح الملاعب وتفاصيلها (الموقع، الخريطة، مواعيد العمل)
- حجز على 3 خطوات: الموعد ← البيانات (مع السعر الإجمالي) ← دفع المقدم
- منع الحجز المزدوج وحجز مؤقت للميعاد أثناء المراجعة
- رسالة واتساب بتأكيد الحجز (الميعاد، المبلغ، المتبقي)

**لصاحب المنشأة**
- لوحة تحكم: ملخص اليوم، الحجوزات، التحويلات، الملاعب، الإعدادات
- مراجعة التحويلات (تأكيد / رفض) مع بحث وفلتر
- حجز يدوي، تحصيل كاش، إلغاء، تسجيل "لم يحضر"
- إدارة الملاعب: السعر، مدة الحجز، العنوان، رابط الخريطة، مواعيد العمل الأسبوعية
- تسعير حسب اليوم والوقت (`PricingRule`) بالأولوية، ويرجع للسعر الأساسي
- إشعار واتساب بكل حجز جديد محتاج تأكيد تحويل

**للمنصة**
- تسجيل منشآت جديدة بحالة `PENDING` لحد مراجعة الإدارة (`ACTIVE` / `SUSPENDED`)
- عزل كامل للبيانات بين المنشآت (`tenantId` في كل query)

## الأدوات المستخدمة

| الجزء | الأداة |
|---|---|
| Framework | **Next.js 16** (App Router، Server Components، Server Actions) |
| اللغة | **TypeScript** |
| الواجهة | **React 19** + **Tailwind CSS 4** (واجهة RTL عربية) |
| قاعدة البيانات | **PostgreSQL** |
| ORM | **Prisma 7** مع `@prisma/adapter-pg` |
| تسجيل الدخول | **NextAuth v4** (Credentials) + `bcryptjs` لتشفير كلمات المرور |
| التحقق من المدخلات | **Zod** |
| الإشعارات | **WhatsApp Business Cloud API** (Meta) بقوالب معتمدة |
| الخرائط | Google Maps Embed |
| أدوات مساعدة | `clsx` + `tailwind-merge`، `tsx` لتشغيل الـ seed، ESLint |

## هيكل المشروع

```
prisma/
  schema.prisma          # الموديلات: Tenant, User, Field, Booking, Payment...
  seed.ts
src/
  app/
    page.tsx             # الصفحة الرئيسية
    login/ register/     # تسجيل الدخول وتسجيل منشأة
    fields/[id]/         # تفاصيل الملعب
    fields/[id]/book/    # معالج الحجز (actions.ts)
    dashboard/           # لوحة المنشأة: bookings, payments, fields, settings
    api/                 # register + NextAuth
  components/
    booking/             # معالج الحجز
    dashboard/           # nav، فورمات، أزرار الإجراءات
    fields/              # فورم الملعب + مواعيد العمل
    site-header.tsx
  lib/
    prisma.ts            # الاتصال بقاعدة البيانات
    auth.ts              # إعدادات NextAuth
    tenant.ts            # requireTenantUser
    tenant-guards.ts     # requireActivePage
    pricing.ts           # حساب السعر والمقدم (مشترك بين السيرفر والمتصفح)
    notifications.ts     # رسائل الحجز
    whatsapp.ts          # إرسال القوالب
    maps.ts              # تجهيز رابط الخريطة
    time.ts utils.ts     # التوقيت والتواريخ
```

## أهم القرارات التقنية

- **الأوقات:** الحجوزات في الـ DB بتوقيت UTC (`timestamptz`)، ومواعيد العمل والأسعار الأسبوعية بالدقائق من منتصف الليل بتوقيت المنشأة (`Africa/Cairo`). الإغلاق بعد منتصف الليل مدعوم (مثلاً 02:00 = 1560).
- **منع التداخل:** الحماية الحقيقية من الحجز المزدوج في الداتابيز نفسها بـ exclusion constraint (`btree_gist` + `tstzrange`)، ومعاه advisory lock على الملعب أثناء الحجز.
- **حالة الحجز منفصلة عن حالة الدفع:** `BookingStatus` (PENDING / CONFIRMED / CANCELLED / COMPLETED / NO_SHOW) و`PaymentStatus` (UNPAID / PARTIAL / PAID / REFUNDED).
- **الحجز المؤقت:** الحجز بيتعمل `PENDING` مع `holdExpiresAt`، والمنتهي بيتلغى تلقائياً عند أول حجز يتقاطع معاه.
- **التحويلات يدوية:** مفيش payment gateway، فصاحب المنشأة هو اللي يأكد استلام التحويل.
- **الإشعارات:** بتتبعت بـ `after()` بعد رجوع الرد، وفشلها مبيأثرش على الحجز.

## التشغيل محلياً

**المتطلبات:** Node.js 20+ وقاعدة PostgreSQL.

```bash
# 1) تثبيت الحزم
npm install

# 2) إعداد البيئة
cp .env.example .env

# 3) الداتابيز
npm run db:migrate
npm run db:seed          # اختياري

# 4) التشغيل
npm run dev
```

**`.env`:**

```env
DATABASE_URL=postgresql://user:password@localhost:5432/football
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=...        # openssl rand -base64 32

# اختياري: إشعارات واتساب
WHATSAPP_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
CRON_SECRET=<openssl rand -hex 32>
NEXT_PUBLIC_VAPID_PUBLIC_KEY="PUBLIC_KEY"
VAPID_PRIVATE_KEY="PRIVATE_KEY"
VAPID_SUBJECT="mailto:your-email@example.com"
```

## السكريبتات

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل بيئة التطوير |
| `npm run build` / `start` | بناء وتشغيل الإنتاج |
| `npm run db:migrate` | تطبيق الـ migrations |
| `npm run db:seed` | بيانات تجريبية |
| `npm run db:studio` | Prisma Studio |
| `npm run typecheck` | فحص الأنواع |
| `npm run lint` | ESLint |

## ملاحظات قبل الإنتاج

- ضيف **rate limit** على إنشاء الحجز (بالـ IP ورقم الموبايل).
- قوالب واتساب لازم تتعتمد من Meta، والتوكن الدائم يتعمل من System User.
- ضيف cron يلغي الحجوزات المؤقتة المنتهية ويحوّل المؤكدة اللي عدّى وقتها لـ `COMPLETED`.
- غير مكتمل لسه: واجهة قواعد التسعير، الحجوزات الثابتة (`RecurringBooking`)، لوحة إدارة المنصة.
