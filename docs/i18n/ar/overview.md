# معمارية Lolly

![أيقونة Lolly - مصاصة كبيرة خضراء وبيضاء](/info/icon.svg)

لـ Lolly محرك واحد وعدة واجهات تشغيل وحزم من الأدوات. يرسم المحرك كل ملف، وتشغل كل واجهة المحرك على منصة واحدة، والأداة مجلد بيانات تستطيع أي واجهة تحميله. لمعرفة ما يفعله Lolly ومن يستخدمه، اقرأ أولا [كيف يعمل Lolly](/info/how-lolly-works.html).

يعرض [`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) خريطة المحرك وحدة بوحدة، وهو مولد من الشيفرة. ويصف [نموذج التهديد وحدود الثقة](/info/threat-model.html) البنية نفسها على شكل حدود ثقة، ويسرد ما يعامله المحرك على أنه غير موثوق.

<!--i:eti-layers-->
## الصورة العامة

الأدوات بيانات في الأعلى. والمحرك في الوسط لا يعتمد على أي منصة. وتنفذ واجهات التشغيل في الأسفل عقدا واحدا، وتوفر الفهارس المحتوى.

![توفر الأدوات ملف تعريف وقالبا وخطافات للمحرك المشترك. وتنفذ أغلفة الويب وTauri والطرفية جسر الإمكانات HostV1 وتقرأ الأدوات والأصول من الفهارس.](/info/diagrams/concepts/platform-layers.svg)

كل ما يمكنك وصفه ببيانات مجردة وHandlebars مكانه **المحرك**. وكل ما يتعامل مع DOM أو نظام الملفات أو الشبكة أو أي واجهة API للمتصفح أو لنظام التشغيل مكانه **المضيف**، وهو جانب واجهة التشغيل من الجسر. المحرك مفتوح المصدر. ولا يدخل فيه شيء خاص بعلامة تجارية بعينها.

<!--i:eti-folder-shared-->
## تنظيم المستودع

Lolly مستودع واحد. كل مجلد أدناه مجلد عادي، باستثناء `brands/suse`: وحدة git فرعية **خاصة** تضم حزمة أدوات SUSE وفهرسها، ولا يجلبها استنساخ المستودع العام. يحدد ملف المحتوى (`profiles.json`) الحزم التي يقرأها البناء. تحدد كل عملية ملف المحتوى الخاص بها، ولا يوجد مفتاح عام. يتضمن [دليل البناء](/info/build-guide.html) أمر الاستنساخ وكيفية تسجيل تغيير داخل الحزمة الخاصة.

| المجلد | المحتويات |
|---|---|
| `engine/` | النواة المستقلة عن المنصة: المحمل وبيئة التشغيل والمدخلات والقوالب ووضع URL والوحدات ووحدات الصيغ |
| `shells/` | تطبيق الويب وتطبيقات Tauri لسطح المكتب والهاتف وCLI وTUI وإضافة المتصفح |
| `packages/` | منها SDK لمؤلفي الأدوات (`@lolly-tools/core`) وأجزاء Node المشتركة وأداة عرض الوثائق |
| `community/` | الأدوات المستقلة عن العلامات التجارية، إضافة إلى حزم الرموز التعبيرية المشتركة |
| `brands/` | حزم العلامات التجارية: `lolly-demo` (Lolly Demo، نظام التصميم الذي يعمل به lolly.tools) و`lolly-start` (نقطة البداية الفارغة) و`suse` الخاصة |
| `services/` | خدمات MCP والشهادات وPenpot الاختيارية، وشيفرة الخادم المشتركة بينها |
| `schemas/` | JSON Schema لبيانات الأدوات وسجلات الأصول ومراجع الأصول |
| `scripts/`, `tests/`, `docs/`, `api/` | نصوص البناء والفهرس، ومجموعة اختبارات المحرك، وهذه الوثائق، والحزم المولدة للتشغيل دون خادم |

::: details ملفات المحرك والأغلفة التي تصادفها أولا
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note لا يوجد مجلد `tools/` أو `catalog/` في جذر المستودع
يستخدم `packages/node-shell/src/content-roots.ts` ملف `profiles.json` للعثور على كل أداة وعلى الفهرس. ولا يكتب مجلدا `tools/` و`catalog/` فعليا إلا في ناتج بناء، مثل `dist/` أو محتويات حزمة RPM أو صورة حاوية، لأن المتصفح يجلب هذين المسارين عبر HTTP.
:::

<!--i:eti-monitor-->
## أين يعمل Lolly

تستخدم كل التطبيقات المحرك نفسه وملفات الأدوات نفسها.

- **تطبيق الويب.** تطبيق ويب تقدمي. يعمل دون اتصال بعد أن يخزن عامل الخدمة الأدوات والأصول مؤقتا. لا يحتاج إلى حساب، وتخزن الحالة في IndexedDB على كل جهاز. يخدم تخطيط متجاوب واحد الكمبيوتر والهاتف. على الهاتف، تصبح عناصر التحكم لوحة سفلية وتفتح عناصر التصدير من زر عائم.
- **تطبيقات سطح المكتب والهاتف.** حزم Tauri لتطبيق الويب نفسه، مع مربعات حوار أصلية للملفات وحالة في نظام الملفات وعمل كامل دون اتصال.
- **CLI.** يحمل `lolly <tool-id> --input=value --output=file.png` المحرك نفسه في DOM بلا واجهة مرئية ويكتب الملف. وهو وضع URL بوسيلة نقل مختلفة. راجع [CLI](/info/cli.html).
- **TUI.** تطبيق طرفية بملء الشاشة يعمل بلوحة المفاتيح أولا. يعيد استخدام جسر CLI ويحتفظ بالجلسات المحفوظة على القرص: في مجلد تطبيق سطح المكتب عندما يكون التطبيق مثبتا، وإلا فتحت `~/.lolly`. ولا يشغل متصفحا محدود النطاق بلا واجهة مرئية إلا عندما تحتاج إليه صيغة. راجع [TUI](/info/tui.html).

![العرض المقسوم على الحاسوب: عناصر تحكم مولدة من ملف التعريف على اليسار، واللوحة الحية على اليمين](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

بعرض الهاتف، تكون لوحة عناصر التحكم في الأعلى وتملأ المعاينة الشاشة.

![مخطط صوتي على شاشة بعرض 430 بكسل: لوحة عناصر التحكم في الأعلى، والعمل الفني المربع المنجز في الأسفل، وحبة التصدير العائمة](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

يضم تطبيق الويب أيضا **Batch** (`#/batch`, `shells/web/src/pro/`)، وهي شبكة تشبه جداول البيانات تنفذ تصيير صفوف كثيرة دفعة واحدة عبر أداة أو عدة أدوات. راجع [Batch وLolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). وتسرد **الإعدادات → القدرات** كل ما يستطيع Lolly فعله.

![شبكة Batch وفيها أربع لافتات للقاعات، واحدة في كل صف](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## الالتزامات المعمارية

هذه القرارات محسومة. يعتمد عليها كل قرار آخر في قاعدة الشيفرة، لذا فإن تغيير أحدها عمل كبير.

### 1. أدوات تصريحية، مع منفذ للشيفرة الأمرية

الأداة ملف تعريف (`tool.json`) وقالب (`template.html`) وملف `hooks.js` اختياري. **يصرح ملف التعريف بالمدخلات**. ولا تستنتج المدخلات أبدا من رموز Handlebars في القالب. معظم الأدوات مجرد ملف تعريف وقالب، لذا يستطيع غير المطورين تأليفها.

![الشريط الجانبي في Street Map: قسم المكان مفتوح على حقل المدينة والعرض المحفوظ، وتحته خمسة أقسام أخرى مطوية، وكلها مرسومة من بيان الأداة](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

تضيف الأدوات التي تحسب قيما، مثل ترميز QR أو تشكيل الرسوم البيانية، خطافات: دوال مسماة لدورة الحياة تستدعيها بيئة التشغيل مع حقن جسر الإمكانات. الخطافات عقد لقابلية النقل، وليست بيئة عزل أمنية. وتعمل ضمن ميزانية زمنية. تضبط الأدوات التي ثبت خلو خطافاتها من المتغيرات العامة للصفحة `isolate: true` وتعمل في Worker. تشرح [خطافات الأداة](/info/tool-hooks.html) دورة الحياة والميزانيات. ويوضح [نموذج التهديد](/info/threat-model.html) ما يعزله المنفذ داخل الصفحة وما لا يعزله.

### 2. الأدوات والأصول بيانات، وليست شيفرة مجمعة مع التطبيق

يجلب تطبيقا الويب وTauri فهارس الأدوات والأصول عند بدء التشغيل، ويخزنانها مؤقتا ويعملان بما هو مخزن. لا تتطلب أداة أو أصل جديد إصدارا جديدا للتطبيق. تتحقق مجاميع SHA-256 من سلامة بايتات الأصول. ويتحكم `id` و`version` للأصل في إبطال صلاحية النسخة المؤقتة.

### 3. جسر الإمكانات هو واجهة API الوحيدة التي تراها الأدوات

لا تتعامل الأدوات أبدا مع DOM خارج قالبها، ولا تستدعي `fetch` مباشرة ولا تقرأ نظام الملفات. تستدعي أساليب `host.*` ذات الإصدارات. يعرف العقد في `packages/core/src/host-v1.ts`، ضمن حزمة SDK لمؤلفي الأدوات `@lolly-tools/core`. يستطيع طرف ثالث البناء باستخدام SDK دون الاعتماد على المحرك. ويعيد `engine/src/bridge/host-v1.ts` تصدير أنواعها.

| واجهة API المطلوبة | ما تفعله |
|---|---|
| `host.profile` | بيانات المستخدم؛ تملأ المدخلات مسبقا عبر `bindToProfile` |
| `host.assets` | استعلامات الفهرس وحل مراجع الأصول ومنتقي المضيف |
| `host.state` | حفظ خانات المدخلات وتحميلها: IndexedDB على الويب ونظام الملفات في Tauri والذاكرة في CLI |
| `host.clipboard` | كتابة نص أو صورة إلى الحافظة، مع بدائل بحسب المنصة |
| `host.export` | تحويل هدف العرض إلى صورة نقطية أو بيانات متسلسلة، ومسار تحويل الملفات على الجهاز |
| `host.log` | تسجيل بمستويات إلى المضيف |

كل واجهة API أخرى اختيارية وإضافية: `tokens` و`text` و`color` و`geom` و`pdf` و`compose` و`media` و`recorder` وغيرها كثير. تسرد `requires` في البيان واجهات API الاختيارية التي تستدعيها الخطافات من دون تحقق مسبق. ولا يحمل المضيف الذي تنقصه إحداها الأداة. وتتحقق الخطافات بنفسها من توفر البقية. تحتاج قلة منها، مثل `recorder`، أيضا إلى قدرة في الجهاز تعلنها الأداة. يسردها `packages/core/src/host-v1/apis.ts` كلها، وتوثق [Host API](/info/host-api.html) كلا منها. إضافة دالة إصدار ثانوي. وإزالة دالة أو تغييرها إصدار رئيسي، ويظل v1 يعمل عند صدور v2.

### 4. معرفات الأصول دائمة

`lolly/logo/primary` عقد. بعد نشر المعرف، لا يتغير أبدا ولا يعاد استخدامه. يؤدي تغيير بايت إلى زيادة `version` في سجل الأصل. ويضبط الاستبدال `deprecated: true`، واختياريا `replacedBy`. تحل المراجع القائمة دائما، لذا تظل الجلسات المحفوظة والروابط المشتركة تعمل لسنوات.

### 5. وضع URL وظيفة أساسية

يمكن التعبير عن كل مدخل بمعامل URL، لذا فإن الرابط ملف منجز:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![بطاقة اقتباس بخط كبير: Six voices, one room, no amplification، منسوبة إلى Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

غير معاملا فتحصل على ملف مختلف. تتكون لوحة الألوان هذه من لون أساس واحد وتناغم وعدد خطوات:

![تسع درجات في أربعة ألوان، كلها مشتقة من لون أساس واحد](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

يبني CLI حالة URL نفسها من معاملاته ويشغل المسار نفسه، لذا لا يمكن أن يختلف عن التطبيق. يحلل `engine/src/url-mode.ts` حالة URL ويكتبها. ولا تمرر الأسماء المحجوزة (`format` و`width` و`dpi` و`c2pa` و`z` وغيرها) إلى أداة أبدا. تسردها [معاملات URL المحجوزة](/info/url-parameters.html) كلها. تمرر مدخلات الأصول بمعرفها `id` وتحل عبر `host.assets.get()` قبل ملء القالب.

### 6. التخزين يمر عبر الجسر

يستخدم تطبيق الويب IndexedDB، ويستخدم Tauri نظام الملفات، ويستخدم CLI الذاكرة. لا ترى الأدوات إلا `host.state.save(slot, data)` و`host.state.load(slot)`، ولا ترى `localStorage` أبدا. ويمكن الاحتفاظ بعدة جلسات مسماة لكل أداة من دون حساب. ولأن كل التخزين يمر عبر الجسر، يمكن نقل هذه الحالة أيضا. يصدر `shells/web/src/data-transfer.ts` الحالة في ملف `lolly-backup` واحد يمكن استيراده في أي تثبيت آخر ([نقل البيانات](/info/data-transfer.html)). وترسل [المزامنة](/info/sync.html) الحزمة نفسها إلى مساحة تخزين يختارها الشخص.

### 7. وسوم النضج تبين حالة الأداة

يضبط كل بيان `status: official | community | experimental`. ويرتب المعرض الأدوات حسب الحالة. تضع الأدوات التجريبية علامة مائية على ما تصدره افتراضيا: تفعل بيئة التشغيل العلامة المائية ما لم يمرر المستدعي `watermark: false`. وتستثنى الأدوات التي تعمل على الجهاز. ويمكن لكل فريق أن يضيف عملية فهرسة خاصة به فوق هذه الوسوم.

### 8. تحدد أنواع المدخلات في ملف التعريف

لكل مدخل نوع يحدده `type`، وهو `text` أو `longtext` أو `number` أو `boolean` أو `color` أو `select` أو `asset` أو `date` أو `time` أو `datetime-local` أو `url` أو `blocks` أو `vector` أو `table` أو `file`. يرسم المضيف عنصر تحكم لكل نوع، فلا تكتب الأدوات شيفرة لعناصر التحكم. ويمكن أن يكون لأي مدخل `bindToProfile`. ثلاثة أنواع هي الأهم:

- **`asset`**، مع `filter` و`allowUpload`، هو الجسر إلى نظام الأصول. يقصر `allowUpload: false` الخانة على أصول المكتبة. وتستخدم ملفات المستخدم المرفوعة نوع `AssetRef` نفسه الذي تستخدمه المكتبة.
- **`blocks`** مجموعة حقول متكررة تحرر في لوحة جانبية، وتستخدمها Agenda وWayfinding وDiagrams وغيرها. ينقل النقر على كتلة مرسومة التركيز إلى صفها.
- **`file`** يبقي ملف المستخدم في الذاكرة للأدوات المساعدة التي تعمل على الجهاز مثل Lolly Clean وLolly Pages، ويجمع **`vector`** عددا ثابتا من الأرقام في عنصر تحكم واحد.

### 9. القوالب خالية من المنطق البرمجي

القوالب مكتوبة بـ Handlebars، لذا يستطيع غير المطورين كتابتها. يهرب `{{x}}` المحارف الخاصة، أما `{{{x}}}` فخيار صريح لإدراجها كما هي. ويوضع المنطق في `hooks.js` حيث يمكن مراجعته. تستخدم قوالب كثيرة `{{{` لترميز حسبه خطاف، لذا على كل خطاف أن يهرب ما يسلمه. الدوال المساعدة هي `default` و`upper` و`lower` و`eq` و`markdown` و`asset` و`framing` و`media`، إضافة إلى `icsStamp` و`rfcText` و`csvCell` و`arrow` لقوالب `.ics` و`.vcf` و`.csv` المرافقة. تشرحها صفحة [القوالب والتصيير](/info/tool-rendering.html).

### 10. الأدوات تركب أدوات أخرى

يمكن لأداة تضمين عرض أداة أخرى دون استيراد بين الأدوات. يتولى المحرك حل التركيب. يستطيع ملف التعريف التصريح بـ `composes: [{ id, tool, inputs }]` ووضع العنصر الفرعي باستخدام `{{asset <id>}}`. يعرض رابط تضمين قابل للنقل (`https://lolly.tools/tool/<id>.svg?…`) العنصر الفرعي محليا؛ وبهذه الطريقة يضع Lolly Design رمز QR حيا أو مخططا. يظل عنصر SVG الفرعي متجها داخل عنصر أب بصيغة SVG أو PDF. العناصر الفرعية وسيطة ولا تضاف إليها علامات مائية أو أختام أبدا. يترك الغلاف الذي لا يستطيع عرض عنصر فرعي خانته فارغة، ويستمر عرض العنصر الأب. التفاصيل في [التركيب وتراكبات العلامة التجارية](/info/tool-composition.html).

<!--i:eti-scissors-->
## ما اخترنا ألا نفعله

- **لا JavaScript اعتباطيا في القوالب.** يوضع المنطق في `hooks.js`.
- **لا خادم أصول إلزاميا.** يضيف الناس ملفاتهم إلى الأصول في التطبيق ويسلمون العمل كجلسة: رابط مشاركة للمدخلات والإعدادات، وملف `.lolly` عندما يضم ملفات مرفوعة. ويمكن أن تصبح الجلسة المشتركة قالبا في منتقي الأداة. والمؤسسة التي تريد فهرسا خاضعا للحوكمة تستطيع استخدام فهرس Lolly Work وموافقاته وسياساته، أو إدارة حزمة العلامة في git ومراجعة التغييرات هناك.
- **لا تحكم مفروضا في الوصول.** التطبيق المفتوح متاح للجميع افتراضيا. وتتولى وسوم النضج والعلامات المائية المخاطر على العلامة التجارية. ويأتي تسجيل الدخول إلى المؤسسة والأدوار والسياسات من Lolly Work عندما يريدها الفريق.
- **لا قاعدة بيانات مركزية.** تبقى حالة المستخدم على كل جهاز، وتنسخها المزامنة الاختيارية إلى مساحة تخزين يختارها الشخص، ولا تصل أبدا إلى قاعدة بيانات لدى Lolly.
- **لا مسار شيفرة مشتركا بين الأدوات والمحرك.** المحرك وأدوات المجتمع مفتوحة المصدر. ولحزمة علامة مثل `brands/suse/` الخاصة أدواتها وفهرسها بشروطها. ولا تستورد أي أداة شيئا من `engine/`.

<!--i:eti-refresh-->
## دورة حياة عرض واحد

يفتح شخص `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **الإقلاع.** يفتح تطبيق الويب IndexedDB ويبني جسر الإمكانات ويزامن فهرسي الأدوات والأصول، أو يحملهما من الذاكرة المؤقتة دون اتصال.
2. **التوجيه.** يحدد المسار عرض أداة `qr-code`، ويكون الاستعلام قيمها الأولية.
3. **التحميل.** يجلب `loadTool` ملف `tool.json` ويتحقق منه وفق المخطط ويجلب القالب والأنماط والخطافات.
4. **تحليل الرابط.** يحول `parseUrlState` المعاملات إلى قيم مدخلات. ويصبح مرجع أصل مثل `?logo=lolly/logo/primary` كائن `{ id }` لم يحل بعد.
5. **بدء بيئة التشغيل.** يبني `createRuntime(tool, host, initialValues)` نموذج المدخلات من بيانات الملف الشخصي والقيم الافتراضية والرابط، ويحل مراجع الأصول، ويحمل الخطافات، ويستدعي `onInit`.
6. **التصيير.** تشترك واجهة التشغيل في تحديثات بيئة التشغيل، وترسم عناصر التحكم من النموذج، وتكتب القالب المملوء في `#tool-canvas`.
7. **التفاعل.** تستدعي الكتابة `runtime.setInput`، فيطبق القيود ويستدعي `onInput` ويملأ القالب مجددا ويعيد الرسم.
8. **التصدير.** يستدعي **تنزيل** الدالة `runtime.export(node, format)`، وتنتج `host.export` في واجهة التشغيل الملف: صورة نقطية، أو رسما متجها من متتبع DOM، أو PDF، أو مستندا، أو إحدى الصيغ الأخرى في `schemas/tool.schema.json`. تحول الوحدات الفيزيائية حسب الصيغة. وتضمن البيانات الوصفية وContent Credentials حيث تدعمها الصيغة. وتحصل الأدوات التجريبية على علامتها المائية من المضيف لا من الأداة. تشرح صفحتا [القوالب والتصيير](/info/tool-rendering.html) و[تصدير ملف](/info/exporting.html) خطوة التصدير.

![لوحة التصدير التي يفتحها ?options: اسم الملف والصيغة والحجم والأزرار التي تكتب الملف](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

تعمل دورة الحياة نفسها في Tauri، وفي CLI مع DOM بلا واجهة مرئية، حيث يذهب الناتج إلى ملف أو stdout.

<!--i:eti-stamp-->
## التراخيص

الشيفرة، ومنها `engine/` و`shells/` و`services/` و`schemas/` ومولد الوثائق، مرخصة بموجب MPL-2.0 في مستودع عام واحد، [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). ونصوص الوثائق مرخصة بموجب CC BY-SA 4.0. ولكل حزمة علامة شروطها في ملف `NOTICE.md` الخاص بها: أدوات المجتمع مرخصة بموجب MPL-2.0، وحزمة SUSE الخاصة ملك لشركة SUSE. تجد بيان الترخيص الكامل في [حول](/info/about.html).
