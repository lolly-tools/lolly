# ابدأ

افتح عملا جاهزا واكتب كلماتك وصدر نسختك. لا تحتاج إلى حساب.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[أمثلة أخرى](/info/examples.html) · [اصنع ملفك الأول خطوة بخطوة](/info/make-something.html) · [ما هو Lolly؟](/info/what-is-lolly.html)

<!--i:eti-palette-->
## أضف علامتك التجارية

يفتح lolly.tools بنظام [Lolly Demo](/info/lolly-demo.html)، وهو نظام تصميم نموذجي. اضبط نظامك، فتستخدم كل أداة ألوانك وخطوطك وشعارك.

![غرفة Colours في Lolly Design System Setup لنظام تصميم جديد: عينة ألوان حية واحدة وحقل واحد وكل ما يتطلبه القرار الأول](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

افتح [Lolly Design System Setup](/#/start) وابدأ بما لديك:

- <!--i:palette--> **لون واحد.** اختر لونك الرئيسي. ينشئ Lolly من ذلك اللون لوحة ألوان بمظهرين فاتح وداكن.
- <!--i:upload--> **ملف رموز.** يقبل **إضافة من…** ملف رموز من Penpot أو Tokens Studio، أو ملف SVG، أو حزمة `LollyBrand`.
- <!--i:pentool--> **تصميم جاهز.** في Lolly Design، اختر **استيراد تصميم** وافتح [ملف Figma أو Penpot أو Illustrator أو InDesign أو PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **إرشادات العلامة التجارية.** يغطي [من إرشادات العلامة التجارية إلى نظام تصميم](/info/onboard-a-brand.html) هوية كاملة.

يمكنك التوقف بعد لون واحد. يشرح [Lolly Design System Setup](/info/brand-studio.html) كل غرفة.

::: details اعرض نظام تصميم وبدله وشاركه
- **اعرض النظام النشط** في **الإعدادات → نظام التصميم**.
- **بدّل** النظام في **الإعدادات → التفضيلات → أنظمة التصميم**. يمكن أن يكون للمؤسسة أكثر من نظام. تقارن [هياكل العلامات التجارية](/info/brand-architectures.html) الترتيبات الممكنة.
- **شارك** نظام تصميم في ملف `LollyBrand`. يستورد زميلك الملف فيحصل على الألوان والخطوط والقواعد نفسها.
- **نظام التصميم المدار** يأتي من مؤسستك وعليه قفل. أنشئ نسخة إذا أردت تحريره.

![تبويب نظام التصميم في الإعدادات: نظام التصميم النشط في هيئة غلاف وصفحات](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details للمطورين: أنشئ حزمة علامة تجارية من سطر الأوامر
يقرأ `ingest:brand` ملف `tokens.json`، أو مجلدا من مجموعات الرموز مع `$metadata.json`، أو أرشيف `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

يسجل `--activate` العلامة التجارية كملف محتوى وينشئ فهرسها. شغل باستخدام `LOLLY_PROFILE=acme` لاستخدام الحزمة الجديدة. راجع [التكوين](/info/configuration.html) و[رموز التصميم](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## استورد ما لديك بالفعل

- <!--i:pentool--> **التصاميم** تفتح في Lolly Design بنصوص وطبقات قابلة للتحرير. يسرد [استيراد تصميم](/info/design-import.html) كل صيغة.
- <!--i:document--> **العروض التقديمية.** أفلت ملف PowerPoint واستخدم شرائحه، أو [انقل العرض كله إلى نظام تصميمك](/info/rebrand.html).
- <!--i:layers--> **البيانات.** الصق جدولا أو أفلت ملف CSV لملء رسم بياني أو جدول أعمال أو مجموعة تذاكر.

تقرأ ملفاتك على جهازك. ويمكن لموقع ويب أيضا أن [يفتح ملفا في Lolly من رابط](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## أنشئ ملفات كثيرة وشاركها وأتمت العمل

ملصق واحد وأربعة صفوف في جدول بيانات:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **اصنع ملفا لكل صف** في [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **شارك رابطا** يفتح العمل نفسه على شاشة أخرى، أو [حدد الأجزاء التي يمكن للآخرين تغييرها](/info/create-a-tool.html).
- <!--i:download--> **التصدير** للطباعة أو الشاشة أو الفيديو. يغطي [تصدير ملف](/info/exporting.html) الأحجام والصيغ.
- <!--i:cpu--> **أتمت العمل** مع [مساعد ذكاء اصطناعي](/info/collaborating-with-agents.html) أو [سطر الأوامر](/info/cli.html) أو [MCP](/info/mcp.html).
