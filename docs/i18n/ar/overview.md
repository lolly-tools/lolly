# معمارية Lolly

![أيقونة Lolly - مصاصة كبيرة خضراء وبيضاء](/info/icon.svg)

هذه الصفحة لمن يعدلون شيفرة Lolly: كيف يتكامل المحرك والأغلفة وحزم الأدوات، وأين يوجد كل منها في المستودع، والالتزامات التي تقيد كل تغيير. لمعرفة ما يفعله Lolly ومن يستخدمه، اقرأ [كيف يعمل Lolly](/info/how-lolly-works.html) أولا.

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) يوضح خريطة المحرك وحدة بوحدة، ويولد من الشيفرة. ويعرض [نموذج التهديدات & حدود الثقة](/info/threat-model.html) المعمارية نفسها من منظور حدود الثقة، ويبين ما يعامله المحرك على أنه غير موثوق.

<!--i:eti-layers-->
## الصورة العامة

الأدوات بيانات في الأعلى. والمحرك في الوسط لا يعرف شيئا عن أي منصة. وتنفذ الأغلفة في الأسفل عقدا واحدا، وتوفر الفهارس المحتوى.

![توفر الأدوات ملف تعريف وقالبا وخطافات للمحرك المشترك. وتنفذ أغلفة الويب وTauri والطرفية جسر الإمكانات HostV1 وتقرأ الأدوات والأصول من الفهارس.](/info/diagrams/concepts/platform-layers.svg)

كل ما يمكنك وصفه ببيانات مجردة وHandlebars مكانه في **المحرك**. وكل ما يتعامل مع DOM أو نظام الملفات أو الشبكة أو أي واجهة API للمتصفح أو نظام التشغيل مكانه في **المضيف**، وهو جانب الغلاف من الجسر. المحرك مفتوح المصدر. ولا يدخل فيه شيء يعرف علامة تجارية بعينها.

<!--i:eti-folder-shared-->
## تنظيم المستودع

Lolly مستودع واحد. كل مجلد أدناه مجلد عادي، باستثناء `brands/suse`: وحدة git فرعية **خاصة** تضم حزمة أدوات SUSE وفهرسها، ولا يجلبها استنساخ المستودع العام. يحدد ملف المحتوى (`profiles.json`) الحزم التي يقرأها البناء. تحدد كل عملية ملف المحتوى الخاص بها، ولا يوجد مفتاح عام. يتضمن [دليل البناء](/info/build-guide.html) أمر الاستنساخ وكيفية تسجيل تغيير داخل الحزمة الخاصة.

| المجلد | ما يحتويه |
|---|---|
| `engine/` | النواة المستقلة عن المنصة: المحمل وبيئة التشغيل والمدخلات والقوالب ووضع URL والوحدات ووحدات الصيغ |
| `shells/` | تطبيق الويب وتطبيقات Tauri للحاسوب والهاتف وCLI وTUI وامتداد المتصفح |
| `packages/` | حزمة SDK لمؤلفي الأدوات (`@lolly-tools/core`) وأجزاء غلاف Node المشتركة وعارض الوثائق، وغيرها |
| `community/` | الأدوات المستقلة عن العلامات التجارية، إضافة إلى حزم الرموز التعبيرية المشتركة |
| `brands/` | حزم العلامات التجارية: `lolly-demo` (نظام التصميم Lolly Demo الذي يعمل به lolly.tools) و`lolly-start` (نقطة البداية الفارغة) وحزمة `suse` الخاصة |
| `services/` | خدمات MCP والشهادات وPenpot الاختيارية، وشيفرة الخادم التي تتشاركها |
| `schemas/` | JSON Schema لملفات تعريف الأدوات وسجلات الأصول ومراجع الأصول |
| `scripts/`, `tests/`, `docs/`, `api/` | نصوص البناء والفهرسة البرمجية ومجموعة اختبارات المحرك وهذه الوثائق والحزم المولدة للبيئات بلا خادم |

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
يجيب `packages/node-shell/src/content-roots.ts` عن "أين توجد الأداة `<id>`" و"أين يوجد الفهرس" بالرجوع إلى `profiles.json`. ولا يكتب زوج فعلي من `tools/` و`catalog/` إلا في ناتج البناء، مثل `dist/` أو محتويات حزمة RPM أو صورة حاوية، لأن المتصفح يجلب هذين المسارين عبر HTTP.
:::

<!--i:eti-monitor-->
## أين يعمل Lolly

تستخدم كل واجهة المحرك نفسه وملفات الأدوات نفسها.

- **تطبيق الويب.** تطبيق ويب تقدمي. يعمل دون اتصال بعد أن يخزن عامل الخدمة أدواته وأصوله مؤقتا. لا يحتاج إلى حساب، وتحفظ الحالة في IndexedDB على كل جهاز. يخدم تخطيط متجاوب واحد الحاسوب والهاتف. على الهاتف، تصبح عناصر التحكم لوحة منسدلة وتفتح عناصر تحكم التصدير من حبة عائمة.
- **تطبيقات الحاسوب والهاتف.** حزم Tauri لتطبيق الويب نفسه، مع مربعات حوار أصلية للملفات وحالة محفوظة في نظام الملفات واستخدام كامل دون اتصال.
- **CLI.** يحمل `lolly <tool-id> --input=value --output=file.png` المحرك نفسه في DOM بلا واجهة مرئية ويكتب الملف. إنه وضع URL عبر وسيلة نقل مختلفة. راجع [CLI](/info/cli.html).
- **TUI.** تطبيق طرفية بملء الشاشة، مصمم أساسا للوحة المفاتيح. يعيد استخدام جسر CLI ويحتفظ بالجلسات المحفوظة على القرص: في مجلد تطبيق الحاسوب إذا كان مثبتا، وإلا فتحت `~/.lolly`. ولا يشغل متصفحا بلا واجهة مرئية ومحدود النطاق إلا عندما تحتاج إليه صيغة. راجع [TUI](/info/tui.html).

![العرض المقسوم على الحاسوب: عناصر تحكم مولدة من ملف التعريف على اليسار، واللوحة الحية على اليمين](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

بعرض الهاتف، تكون لوحة عناصر التحكم في الأعلى وتملأ المعاينة الشاشة.

![مخطط صوتي على شاشة بعرض 430 بكسل: لوحة عناصر التحكم في الأعلى، والعمل الفني المربع المنجز في الأسفل، وحبة التصدير العائمة](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

يضم تطبيق الويب أيضا **Batch** (`#/batch`، `shells/web/src/pro/`)، وهي شبكة على غرار جداول البيانات تعرض صفوفا عديدة دفعة واحدة بأداة أو أكثر. راجع [Batch وLolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). وتسرد **Settings → Capabilities** كل ما تعلن المنصة أنها تستطيع فعله.

![Batch في تثبيت جديد: صف فارغ واحد ينتظر أداة، مع مساحة جدول البيانات وزر Render جاهزين قبل وصول أي بيانات](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## الالتزامات المعمارية

هذه القرارات محسومة. يعتمد عليها كل قرار آخر في قاعدة الشيفرة، لذا فإن تغيير أحدها عمل كبير.

### 1. أدوات تصريحية، مع منفذ للشيفرة الأمرية

الأداة ملف تعريف (`tool.json`) وقالب (`template.html`) وملف `hooks.js` اختياري. **يصرح ملف التعريف بالمدخلات**. ولا تستنتج المدخلات أبدا من رموز Handlebars في القالب. معظم الأدوات مجرد ملف تعريف وقالب، لذا يستطيع غير المطورين تأليفها.

![مجموعة عناصر التحكم في Street Map: قائمة مدن منسدلة، وقائمة اختيار سمة، ومنزلقات سماكة وأزرار ألوان، وكل منها مستمد من سطر في ملف التعريف](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

تضيف الأدوات التي تحسب قيما، مثل ترميز QR أو تشكيل المخططات، خطافات: دوال مسماة لدورة الحياة تستدعيها بيئة التشغيل مع حقن جسر الإمكانات. الخطافات عقد لقابلية النقل، وليست بيئة عزل أمني. وهي تعمل ضمن ميزانية زمنية. تحمل الأدوات التي ثبت خلو خطافاتها من المتغيرات العامة للصفحة `isolate: true` وتعمل في Worker. تشرح [خطافات الأدوات](/info/tool-hooks.html) دورة الحياة والميزانيات. ويبين [نموذج التهديدات](/info/threat-model.html) ما يعزله المنفذ داخل الصفحة وما لا يعزله.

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

كل واجهة API أخرى اختيارية وتكميلية: `tokens` و`text` و`color` و`geom` و`pdf` و`compose` و`media` و`recorder` وغيرها كثير. تسرد `requires` في ملف التعريف واجهات API الاختيارية التي تستدعيها خطافات الأداة دون تحقق مسبق. يرفض المضيف الذي يفتقر إلى إحداها تركيب الأداة. وتتحقق الخطافات من توفر البقية. وتحتاج قلة منها، مثل `recorder`، أيضا إلى إمكانية في الجهاز تصرح بها الأداة. يسردها `packages/core/src/host-v1/apis.ts` جميعا وتوثق [واجهة API للمضيف](/info/host-api.html) كل واحدة منها. إضافة أسلوب تستلزم إصدارا ثانويا. وحذفه أو تغييره يستلزم إصدارا رئيسيا، ويظل v1 يعمل عند إصدار v2.

### 4. معرفات الأصول دائمة

`lolly/logo/primary` عقد. بعد نشر المعرف، لا يتغير أبدا ولا يعاد استخدامه. يؤدي تغيير بايت إلى زيادة `version` في سجل الأصل. ويضبط الاستبدال `deprecated: true`، واختياريا `replacedBy`. تحل المراجع القائمة دائما، لذا تظل الجلسات المحفوظة والروابط المشتركة تعمل لسنوات.

### 5. وضع URL وظيفة أساسية

يمكن التعبير عن كل مدخل بمعامل URL، لذا فإن الرابط ملف منجز:

```
https://lolly.tools/t/qr-code?url=https://example.com&ecl=H
```

![ذلك الرابط وحده، دون أي شيء آخر فيه، هو الملف المنجز](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

غير معاملا فتحصل على ملف مختلف. تتكون لوحة الألوان هذه من لون أساس واحد وتناغم وعدد خطوات:

![تسع خطوات عبر أربع درجات لونية، كلها مشتقة من لون الأساس الواحد الموجود في الرابط](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

يبني CLI حالة URL نفسها من وسائطه ويشغل مسار المعالجة نفسه، لذا لا يمكن أن يختلف عن التطبيق. يحلل `engine/src/url-mode.ts` حالة URL ويحولها إلى بيانات متسلسلة. ولا تمرر الأسماء المحجوزة (`format` و`width` و`dpi` و`c2pa` و`z` وغيرها) إلى الأداة أبدا. تسردها [معاملات URL المحجوزة](/info/url-parameters.html) جميعا. تنتقل مدخلات الأصول بواسطة `id` وتحل مراجعها عبر `host.assets.get()` قبل ملء القالب.

### 6. التخزين يمر عبر الجسر

يستخدم تطبيق الويب IndexedDB، ويستخدم Tauri نظام الملفات وCLI الذاكرة. لا ترى الأدوات سوى `host.state.save(slot, data)` و`host.state.load(slot)`، ولا ترى `localStorage` أبدا. يستطيع المستخدمون الاحتفاظ بعدة جلسات مسماة لكل أداة دون حساب. ولأن الجسر هو نقطة الوصل الوحيدة، فإن تلك الحالة قابلة للنقل أيضا. يصدر `shells/web/src/data-transfer.ts` الحالة في ملف `lolly-backup` واحد يمكن استيراده في أي تثبيت آخر ([نقل البيانات](/info/data-transfer.html)). وترسل [المزامنة](/info/sync.html) الحزمة نفسها إلى مساحة تخزين يختارها المستخدم.

### 7. وسوم النضج تبين حالة الأداة

تصرح كل أداة بـ `status: official | community | experimental`. ويرتب المعرض الأدوات بحسب الحالة. تضع الأدوات التجريبية علامة مائية على تصديراتها افتراضيا: تشغل بيئة التشغيل العلامة المائية ما لم يمرر المستدعي `watermark: false`. وتستثنى الأدوات التي تعمل على الجهاز. وتأتي عملية الفهرسة الخاصة بالفريق فوق هذه الوسوم.

### 8. تحدد أنواع المدخلات في ملف التعريف

يصرح المدخل بقيمة `type`: إما `text` أو `longtext` أو `number` أو `boolean` أو `color` أو `select` أو `asset` أو `date` أو `time` أو `datetime-local` أو `url` أو `blocks` أو `vector` أو `table` أو `file`. يعرض المضيف عنصر تحكم لكل نوع، فلا تكتب الأدوات شيفرة لعناصر التحكم. ويمكن لأي مدخل أن يحمل `bindToProfile`. ثلاثة أنواع هي الأهم:

- **`asset`**، مع `filter` و`allowUpload`، هو الجسر إلى نظام الأصول. تقصر `allowUpload: false` الخانة على أصول المكتبة. وتتبع الملفات التي يرفعها المستخدم بنية `AssetRef` نفسها في المكتبة.
- **`blocks`** مجموعة حقول متكررة تحرر في لوحة جانبية، وتستخدمها Meeting Planner وWayfinding وDiagrams وغيرها. يؤدي النقر على كتلة معروضة إلى تركيز صفها.
- **`file`** يحتفظ بملف المستخدم نفسه في الذاكرة لأدوات مساعدة تعمل على الجهاز مثل Lolly Strip Hidden Data وCompress، ويجمع **`vector`** مجموعة ثابتة من الأرقام في عنصر تحكم واحد.

### 9. القوالب خالية من المنطق البرمجي

القوالب مكتوبة بـ Handlebars، لذا يستطيع غير المطورين كتابتها. يهرب `{{x}}` المحارف، أما `{{{x}}}` فهو اختيار صريح لتجاوز ذلك. يوجد المنطق في `hooks.js`، حيث يمكن مراجعته. تستخدم قوالب كثيرة `{{{` للشيفرة الترميزية التي يحسبها خطاف، لذا يجب على كل خطاف تهريب ما يسلمه. الدوال المساعدة هي `default` و`upper` و`lower` و`eq` و`markdown` و`asset` و`framing` و`media`، إضافة إلى `icsStamp` و`rfcText` و`csvCell` و`arrow` لقوالب `.ics` و`.vcf` و`.csv` المصاحبة. تغطيها [القوالب والعرض](/info/tool-rendering.html).

### 10. الأدوات تركب أدوات أخرى

يمكن لأداة تضمين عرض أداة أخرى دون استيراد بين الأدوات. يتولى المحرك حل التركيب. يستطيع ملف التعريف التصريح بـ `composes: [{ id, tool, inputs }]` ووضع العنصر الفرعي باستخدام `{{asset <id>}}`. يعرض رابط تضمين قابل للنقل (`https://lolly.tools/tool/<id>.svg?…`) العنصر الفرعي محليا؛ وبهذه الطريقة يضع Lolly Design رمز QR حيا أو مخططا. يظل عنصر SVG الفرعي متجها داخل عنصر أب بصيغة SVG أو PDF. العناصر الفرعية وسيطة ولا تضاف إليها علامات مائية أو أختام أبدا. يترك الغلاف الذي لا يستطيع عرض عنصر فرعي خانته فارغة، ويستمر عرض العنصر الأب. التفاصيل في [التركيب وتراكبات العلامة التجارية](/info/tool-composition.html).

<!--i:eti-scissors-->
## ما اخترنا ألا نفعله

- **لا JavaScript عشوائي في القوالب.** يوجد المنطق في `hooks.js`.
- **لا خادم أصول إلزامي.** يضيف المستخدمون ملفاتهم إلى Assets في التطبيق ويسلمون العمل كجلسة: رابط مشاركة للمدخلات والإعدادات، وملف `.lolly` عندما تنتقل الملفات المرفوعة أيضا. ويمكن أن تصبح الجلسة المشتركة قالبا في منتقي الأداة. تستطيع المؤسسة التي تريد فهرسا خاضعا للحوكمة استخدام فهرس Lolly Work وموافقاته وسياساته، أو إدارة حزمة العلامة التجارية في git ومراجعة التغييرات هناك.
- **لا تحكم إلزامي في الوصول.** التطبيق المفتوح متاح للجميع افتراضيا. تتولى وسوم النضج والعلامات المائية بيان مخاطر العلامة التجارية. ويأتي تسجيل الدخول إلى المؤسسة والأدوار والسياسة من Lolly Work عندما يريدها الفريق.
- **لا قاعدة بيانات مركزية.** تحفظ حالة المستخدم على كل جهاز، وتنسخها المزامنة الاختيارية إلى مساحة تخزين يختارها المستخدم، ولا تنسخها أبدا إلى قاعدة بيانات Lolly.
- **لا مسار شيفرة مشترك بين الأدوات والمحرك.** المحرك وأدوات المجتمع مفتوحة المصدر. تحمل حزمة علامة تجارية مثل `brands/suse/` الخاصة أدواتها وفهرسها بشروطها الخاصة. ولا تستورد أي أداة من `engine/`، فيظل الفصل واضحا.

<!--i:eti-refresh-->
## دورة حياة عرض واحد

يفتح شخص `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **بدء التشغيل.** يفتح تطبيق الويب IndexedDB ويبني جسر الإمكانات ويزامن فهارس الأدوات والأصول، أو يحملها من الذاكرة المؤقتة عند انقطاع الاتصال.
2. **التوجيه.** يختار المسار عرض الأداة `qr-code`، مع الاستعلام كقيمها الأولية.
3. **التحميل.** يجلب `loadTool` ملف `tool.json` ويتحقق من مطابقته للمخطط ويجلب القالب والأنماط والخطافات.
4. **تحليل الرابط.** يحول `parseUrlState` المعاملات إلى قيم مدخلات. ويصبح مرجع أصل مثل `?logo=lolly/logo/primary` قيمة `{ id }` لم تحل بعد.
5. **بدء بيئة التشغيل.** يبني `createRuntime(tool, host, initialValues)` نموذج المدخلات من بيانات الملف الشخصي والقيم الافتراضية والرابط، ويحل مراجع الأصول ويحمل الخطافات ويستدعي `onInit`.
6. **العرض.** يشترك الغلاف في تحديثات بيئة التشغيل، ويرسم عناصر التحكم من النموذج ويكتب القالب المملوء في `#tool-canvas`.
7. **التفاعل.** تستدعي الكتابة `runtime.setInput`، الذي يطبق القيود ويستدعي `onInput` ويملأ القالب مجددا ويعيد الرسم.
8. **التصدير.** يستدعي **Download** الأسلوب `runtime.export(node, format)`، وتنتج `host.export` في الغلاف الملف: صورة نقطية أو متجها من متتبع DOM أو PDF أو مستندا أو إحدى الصيغ الأخرى في `schemas/tool.schema.json`. تحول الوحدات الفيزيائية بحسب الصيغة. وتضمن البيانات الوصفية وContent Credentials حيث تستطيع الصيغة احتواءها. تحصل الأدوات التجريبية على علامتها المائية من المضيف، لا من الأداة. تغطي [القوالب والعرض](/info/tool-rendering.html) و[تصدير ملف](/info/exporting.html) خطوة التصدير.

![لوحة التصدير التي يفتحها ?options: زوج اسم الملف والصيغة، وحجم الإخراج وعناصر التحكم التي تكتب الملف](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

تعمل دورة الحياة نفسها في Tauri، وفي CLI مع DOM بلا واجهة مرئية، حيث يذهب الناتج إلى ملف أو stdout.

<!--i:eti-stamp-->
## التراخيص

الشيفرة، بما فيها `engine/` و`shells/` و`services/` و`schemas/` ومولد الوثائق، مرخصة بموجب MPL-2.0، في مستودع عام واحد، [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). ونصوص الوثائق مرخصة بموجب CC BY-SA 4.0. تحمل حزم العلامات التجارية شروطها الخاصة في ملف `NOTICE.md` لكل حزمة: أدوات المجتمع مرخصة بموجب MPL-2.0، وحزمة SUSE الخاصة مملوكة لـ SUSE. تتضمن صفحة [حول](/info/about.html) بيان الترخيص الكامل.
