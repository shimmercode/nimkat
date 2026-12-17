# ۰۲ — موجودی صفحات (Page Inventory) — ممیزی M40

**کامیت:** `5a56204` · استخراج: `find frontend/src/app -name page.tsx` · **۵۶ صفحه** (+۲ route handler + فایل‌های خاص).

## شمارش به‌تفکیک گروه مسیر
| گروه | تعداد | توضیح |
|---|---|---|
| `(admin)` | **۱۳** | ۱۱ صفحهٔ `/admin/*` + ۲ صفحهٔ `/editor` |
| `(auth)` | **۱** | `/login` |
| `(parent)` | **۲** | ولیّ امر |
| `(public)` | **۱۶** | عمومی + `p/[slug]` |
| `(student)` | **۱۵** | پنل شاگرد |
| `(teacher)` | **۹** | پنل مدرس |
| **مجموع** | **۵۶** | |

> نکته: `/admin` بدون صفحهٔ index نیست (مسیر `/admin` → 404) و هیچ لینکی در UI هم به آن اشاره نمی‌کند؛ ورود ادمین از منوی پیامرسان به زیرصفحه‌هاست. `/teachers` (لیست) مسیر ندارد — لیست استادها در `/classes` است (`/teachers/[id]` = پروفایل).

## فهرست کامل ۵۶ مسیر

### (public) — ۱۶
```
/                                  (public)            ← صفحهٔ اصلی
/blog                              (public)/blog
/blog/[slug]                       مقاله
/cancellation-policy
/classes                           جستجو/فهرست کلاس‌ها
/classes/[id]                      جزئیات کلاس + رزرو
/club                              عمومی کلاب
/contact
/faq
/p/[slug]                          صفحات CMS با انتشار
/parent-guide
/payment/result                    نتیجهٔ پرداخت
/privacy
/sitemap                           مسیر سایت‌مپ
/teachers/[id]                     پروفایل استاد
/terms
```

### (auth) — ۱
```
/login
```

### (student) — ۱۵
```
/panel            /panel/calendar    /panel/chat        /panel/club
/panel/earnings   /panel/exams       /panel/family      /panel/files
/panel/finance    /panel/friendly    /panel/notifications
/panel/profile    /panel/reports     /panel/reviews     /panel/shop
```

### (teacher) — ۹
```
/teacher              /teacher/application   /teacher/calendar
/teacher/chat         /teacher/club          /teacher/earnings
/teacher/files        /teacher/finance       /teacher/profile
```

### (parent) — ۲
```
/parent        /parent/files
```

### (admin) — ۱۳
```
/admin/analytics    /admin/blog        /admin/chat      /admin/club
/admin/earnings     /admin/finance     /admin/integrations
/admin/reviews      /admin/shop        /admin/support   /admin/teaching
/editor             /editor/[slug]
```

## route handlerها (۲)
| مسیر | نقش |
|---|---|
| `/api/[...path]` | پراکسی catch-all به بک‌اند `:8000` با allowlist هدر (کوکی، CSRF، ETag، …) — `src/app/api/[...path]/route.ts` |
| `/rss.xml` | خوراک RSS |

## فایل‌های خاص App Router
`layout.tsx` (ریشه)، `providers.tsx`، `manifest.ts` (PWA)، `robots.ts`، `not-found.tsx`، `rss.xml/route.ts`، `api/[...path]/route.ts`.

## کامپوننت‌های view (مشترک/قدیمی) — `frontend/src/views/` = **۲۹ فایل**
- سطح بالا (۱۵): `Analytics · BlogAdmin · ChatAdmin · ClassDetail · ClassesSearch · ClubAdmin · Home · Integrations · Login · PaymentResult · ReviewPublications · SupportAdmin · TeacherApplication · TeacherProfile · TeachingAdmin` (همه `.jsx`)
- زیرپوشهٔ `panel/` (۱۴): `AcademicReport · Calendar · Chat · Club · Commerce · Dashboard · Exams · Family · Finance · Materials · Notifications · ProfileSettings · StudentHome · TeacherHome`

## پوشش تست صفحات
- E2E مرورگر واقعی: `/`، `/classes`، `/login`، `/blog`، `/panel` (کامل)، زیرصفحه‌های پنل، `/admin/*` (چندین مورد)، `/editor/*`، `/parent`، `/teacher`، `/p/[slug]`، `/payment/result` — عمدتاً پاس (جز `final-qa-gate` = B-40-01).
- چک واکنش‌گرایی: `/`،`/classes`،`/login` در ۶ عرض → ۱۸/۱۸ پاس.
- **بدون پوشش E2E اختصاصی (در این مأموریت دیده‌نشده):** `/faq` (جز probe دستی)، `/contact` (جز probe API)، `/privacy`، `/terms`، `/cancellation-policy`، `/parent-guide`، `/sitemap` (جز assertion داخلی E2E سایت‌مپ) → ثبت در `09-COVERAGE-GAPS.md`.
