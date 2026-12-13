# Feature 2 — الملاعب + مواعيد العمل + سعر الساعة (نسخة مبسّطة)

السعر ثابت لكل ملعب (مثلًا 180 للساعة في أي وقت). مفيش قواعد أسعار ولا أولوية.

## 1) تعديل الـ schema (سطر واحد)

في `prisma/schema.prisma` جوه `model Field` ضيف:

```prisma
pricePerHour Decimal? @db.Decimal(10, 2) // سعر الساعة الثابت
```

وبعدها:

```bash
npx prisma migrate dev --name add_field_price
npx prisma generate
```

(الجدول `PricingRule` هيفضل موجود في القاعدة من غير استخدام. تقدر تمسحه بعدين لو حبيت.)

## 2) انسخ `src/` فوق مشروعك

لو كنت نسخت النسخة الأولى، **امسح** الملف ده:
`src/components/fields/pricing-rule-form.tsx`

## 3) سطر واحد في `src/app/dashboard/layout.tsx`

```tsx
import DashboardNav from "@/components/dashboard/dashboard-nav";
// تحت الـ <header>
<DashboardNav />
```

## الشاشات
- `/dashboard/fields` قائمة الملاعب (السعر وحالة "جاهز للحجز")
- `/dashboard/fields/new` ملعب جديد (الاسم، النوع، سعر الساعة، خطوة الحجز، أقل مدة)
- `/dashboard/fields/[id]` تعديل البيانات + مواعيد العمل الأسبوعية

ملاعب اتعملت قبل التعديل هتظهر "سعر الساعة غير محدد" لحد ما تحط لها سعر.
