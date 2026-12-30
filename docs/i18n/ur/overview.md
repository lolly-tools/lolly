# Lolly کا آرکیٹیکچر

![Lolly آئیکن - بڑی سبز اور سفید لالی پاپ ٹافی](/info/icon.svg)

Lolly میں ایک انجن، کئی شیلز اور ٹولز کے پیکس ہیں۔ انجن ہر فائل بناتا ہے، شیل انجن کو ایک پلیٹ فارم پر چلاتا ہے، اور ٹول ڈیٹا کا ایسا فولڈر ہے جسے کوئی بھی شیل لوڈ کر سکتا ہے۔ یہ جاننے کے لیے کہ Lolly کیا کرتا ہے اور کون اسے استعمال کرتا ہے، پہلے [Lolly کیسے کام کرتا ہے](/info/how-lolly-works.html) پڑھیں۔

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) انجن کا ماڈیول بہ ماڈیول نقشہ دیتا ہے اور کوڈ سے بنتا ہے۔ [خطرات کا ماڈل اور اعتماد کی حدود](/info/threat-model.html) اسی آرکیٹیکچر کو اعتماد کی حدود کے طور پر بیان کرتا ہے اور درج کرتا ہے کہ انجن کن چیزوں کو غیر معتبر سمجھتا ہے۔

<!--i:eti-layers-->
## مجموعی خاکہ

سب سے اوپر ٹولز ہیں، جو صرف ڈیٹا ہیں۔ درمیان کا انجن کسی پلیٹ فارم پر منحصر نہیں۔ نیچے کے شیلز ایک ہی معاہدہ نافذ کرتے ہیں، اور کیٹلاگز مواد فراہم کرتے ہیں۔

![ٹولز مشترک انجن کو مینی فیسٹ، ٹیمپلیٹ اور ہکس فراہم کرتے ہیں۔ ویب، Tauri اور ٹرمینل شیلز HostV1 کیپیبلٹی برج نافذ کرتے ہیں اور کیٹلاگز سے ٹولز اور ایسیٹس پڑھتے ہیں۔](/info/diagrams/concepts/platform-layers.svg)

جو کچھ خالص ڈیٹا اور Handlebars میں بیان ہو سکے اس کی جگہ **انجن** ہے۔ جو چیز DOM، فائل سسٹم، نیٹ ورک یا براؤزر یا آپریٹنگ سسٹم کی کسی API کو چھوئے اس کی جگہ **ہوسٹ** ہے، یعنی برج کا شیل والا حصہ۔ انجن اوپن سورس ہے۔ کسی ایک برانڈ کی مخصوص کوئی چیز انجن میں نہیں جاتی۔

<!--i:eti-folder-shared-->
## ریپوزٹری کی ساخت

Lolly ایک ہی ریپوزٹری ہے۔ نیچے کی ہر ڈائریکٹری عام ڈائریکٹری ہے، سوائے `brands/suse` کے: یہ SUSE ٹول پیک اور کیٹلاگ والا **نجی** git سب ماڈیول ہے، جسے پبلک کلون نہیں لاتا۔ مواد کا پروفائل (`profiles.json`) طے کرتا ہے کہ بلڈ کون سے پیکس پڑھے گا۔ ہر پروسیس اپنا پروفائل خود طے کرتا ہے اور کوئی گلوبل سوئچ نہیں ہے۔ [بلڈ گائیڈ](/info/build-guide.html) میں کلون کمانڈ اور نجی پیک کے اندر تبدیلی کمٹ کرنے کا طریقہ ہے۔

| ڈائریکٹری | اس میں کیا ہے |
|---|---|
| `engine/` | پلیٹ فارم سے آزاد بنیادی حصہ: لوڈر، رن ٹائم، ان پٹس، ٹیمپلیٹس، URL موڈ، اکائیاں اور فارمیٹ ماڈیولز |
| `shells/` | ویب ایپ، Tauri کی ڈیسک ٹاپ اور موبائل ایپس، CLI، TUI اور براؤزر ایکسٹینشن |
| `packages/` | ٹول بنانے والوں کا SDK (`@lolly-tools/core`)، Node شیل کے مشترک حصے اور دستاویزات کا رینڈرر، وغیرہ |
| `community/` | کسی برانڈ سے نہ بندھے ہوئے ٹولز، اور مشترک ایموجی پیکس |
| `brands/` | برانڈ پیکس: `lolly-demo` (Lolly Demo، وہ ڈیزائن سسٹم جس پر lolly.tools چلتا ہے)، `lolly-start` (خالی ابتدائی پیک) اور نجی `suse` |
| `services/` | اختیاری MCP، سرٹیفکیٹ اور Penpot سروسز، اور ان کا مشترک سرور کوڈ |
| `schemas/` | ٹول مینی فیسٹس، اثاثوں کے اندراجات اور اثاثوں کے حوالوں کے لیے JSON Schema |
| `scripts/`, `tests/`, `docs/`, `api/` | بلڈ اور کیٹلاگ کے اسکرپٹس، انجن کا ٹیسٹ سوئٹ، یہ دستاویزات اور تیار کردہ سرورلیس بنڈلز |

::: details انجن اور شیل کی وہ فائلیں جو پہلے سامنے آتی ہیں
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

::: note ریپوزٹری کی روٹ میں `tools/` یا `catalog/` ڈائریکٹری نہیں ہے
`packages/node-shell/src/content-roots.ts` ہر ٹول اور کیٹلاگ کو `profiles.json` سے ڈھونڈتا ہے۔ اصل `tools/` اور `catalog/` صرف بلڈ کے آؤٹ پٹ میں لکھے جاتے ہیں، جیسے `dist/`، RPM پے لوڈ یا کنٹینر امیج، کیونکہ براؤزر یہ دونوں پاتھ HTTP سے لاتا ہے۔
:::

<!--i:eti-monitor-->
## Lolly کہاں چلتا ہے

ہر ایپ وہی انجن اور وہی ٹول فائلیں استعمال کرتی ہے۔

- **ویب ایپ۔** ایک پروگریسو ویب ایپ۔ جب اس کا سروس ورکر ٹولز اور اثاثے کیش کر لے تو یہ آف لائن کام کرتی ہے۔ اسے اکاؤنٹ کی ضرورت نہیں، اور اسٹیٹ ہر ڈیوائس پر IndexedDB میں رہتی ہے۔ ایک ہی ریسپانسیو لے آؤٹ ڈیسک ٹاپ اور فون دونوں پر چلتا ہے۔ فون پر کنٹرولز ایک شیٹ بن جاتے ہیں اور ایکسپورٹ کے کنٹرولز ایک تیرتے ہوئے بٹن سے کھلتے ہیں۔
- **ڈیسک ٹاپ اور موبائل ایپس۔** اسی ویب ایپ کے Tauri پیکجز، جن میں سسٹم کے اپنے فائل ڈائیلاگز، فائل سسٹم پر اسٹیٹ اور مکمل آف لائن استعمال ہے۔
- **CLI۔** `lolly <tool-id> --input=value --output=file.png` اسی انجن کو ہیڈلیس DOM میں لوڈ کر کے فائل لکھتا ہے۔ یہ URL موڈ ہی ہے، بس راستہ مختلف ہے۔ [CLI](/info/cli.html) دیکھیں۔
- **TUI۔** پوری اسکرین کی ٹرمینل ایپ، جو کی بورڈ سے چلتی ہے۔ یہ CLI کا برج دوبارہ استعمال کرتی ہے اور محفوظ سیشنز ڈسک پر رکھتی ہے: ڈیسک ٹاپ ایپ انسٹال ہو تو اس کے فولڈر میں، ورنہ `~/.lolly` میں۔ یہ محدود دائرے والا ہیڈلیس براؤزر صرف تب شروع کرتی ہے جب کسی فارمیٹ کو اس کی ضرورت ہو۔ [TUI](/info/tui.html) دیکھیں۔

![ڈیسک ٹاپ کا اسپلٹ منظر: بائیں طرف مینی فیسٹ سے بنے کنٹرولز، دائیں طرف لائیو کینوس](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

فون کی چوڑائی پر کنٹرولز کی شیٹ اوپر ہوتی ہے اور پری ویو پوری اسکرین بھرتا ہے۔

![430px چوڑی اسکرین پر آڈیوگرام: اوپر کنٹرولز کی شیٹ، نیچے مکمل مربع آرٹ ورک اور تیرتا ہوا ایکسپورٹ پل](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

ویب ایپ میں **Batch** (`#/batch`، `shells/web/src/pro/`) بھی ہے، جو اسپریڈشیٹ جیسا گرڈ ہے اور ایک یا کئی ٹولز کی بہت سی قطاریں ایک ساتھ رینڈر کرتا ہے۔ [Batch اور Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design) دیکھیں۔ **سیٹنگز → صلاحیتیں** میں وہ سب درج ہے جو Lolly کر سکتا ہے۔

![Batch کا گرڈ، چار کمروں کے سائن بورڈ کے ساتھ، ہر قطار میں ایک](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## آرکیٹیکچر کے طے شدہ اصول

یہ فیصلے طے ہو چکے ہیں۔ کوڈ بیس کا ہر دوسرا فیصلہ ان پر منحصر ہے، اس لیے ان میں سے کسی کو بدلنا ایک بڑا کام ہے۔

### 1. وضاحتی ٹولز، ضرورت پر ہدایتی کوڈ کی گنجائش کے ساتھ

ٹول ایک مینی فیسٹ (`tool.json`)، ایک ٹیمپلیٹ (`template.html`) اور اختیاری `hooks.js` پر مشتمل ہوتا ہے۔ **مینی فیسٹ ان پٹس متعین کرتا ہے**۔ ان پٹس کبھی ٹیمپلیٹ کے Handlebars ٹوکنز سے اخذ نہیں کیے جاتے۔ زیادہ تر ٹولز صرف مینی فیسٹ اور ٹیمپلیٹ ہوتے ہیں، اس لیے غیر ڈویلپرز بھی انہیں لکھ سکتے ہیں۔

![Street Map کا سائیڈ بار: جگہ کا سیکشن شہر کے خانے اور محفوظ منظر پر کھلا ہے، اور نیچے پانچ اور سیکشنز بند ہیں، سب مینی فیسٹ سے بنے ہوئے](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

قدروں کا حساب کرنے والے ٹولز، جیسے QR انکوڈنگ یا چارٹ بنانا، ہکس شامل کرتے ہیں: لائف سائیکل کے نام والے فنکشنز جنہیں رن ٹائم کیپیبلٹی برج دے کر کال کرتا ہے۔ ہکس مختلف پلیٹ فارمز پر چلنے کا معاہدہ ہیں، سیکیورٹی سینڈ باکس نہیں۔ وہ وقت کی مقررہ حد کے اندر چلتے ہیں۔ جن ٹولز کے ہکس صفحے کے گلوبلز سے آزاد ثابت ہوں ان میں `isolate: true` ہوتا ہے اور وہ Worker میں چلتے ہیں۔ [ٹول ہکس](/info/tool-hooks.html) میں لائف سائیکل اور وقت کی حدیں ہیں۔ [خطرات کا ماڈل](/info/threat-model.html) بتاتا ہے کہ صفحے کے اندر کا ایگزیکیوٹر کیا روکتا ہے اور کیا نہیں۔

### 2. ٹولز اور ایسیٹس ڈیٹا ہیں، بنڈل کیا ہوا کوڈ نہیں

ویب اور Tauri ایپس شروع ہوتے وقت ٹول اور ایسیٹ کیٹلاگز لاتی ہیں، انہیں کیش کرتی ہیں اور کیش میں موجود چیزوں سے کام کرتی ہیں۔ نئے ٹول یا ایسیٹ کے لیے نئی ایپ ریلیز کی ضرورت نہیں۔ ایسیٹ بائٹس کی SHA-256 چیک سم بنائی جاتی ہے۔ ایسیٹ کا `id` اور `version` طے کرتے ہیں کہ کیش کب غیر معتبر ہوگا۔

### 3. ٹولز کو صرف کیپیبلٹی برج کی API نظر آتی ہے

ٹولز اپنے ٹیمپلیٹ سے باہر DOM کو کبھی نہیں چھوتے، براہ راست `fetch` کال نہیں کرتے اور فائل سسٹم نہیں پڑھتے۔ وہ ورژن والے `host.*` میتھڈز کال کرتے ہیں۔ معاہدہ ٹول مصنف کے SDK `@lolly-tools/core` میں `packages/core/src/host-v1.ts` میں متعین ہے۔ کوئی تیسرا فریق انجن پر انحصار کیے بغیر SDK کے مطابق بنا سکتا ہے۔ `engine/src/bridge/host-v1.ts` اس کی ٹائپس دوبارہ ایکسپورٹ کرتا ہے۔

| لازمی API | یہ کیا کرتی ہے |
|---|---|
| `host.profile` | صارف کی تفصیلات؛ `bindToProfile` کے ذریعے ان پٹس پہلے سے بھرتی ہے |
| `host.assets` | کیٹلاگ کی کوئریز، ایسیٹ تلاش کر کے حاصل کرنا اور ہوسٹ کا پکر |
| `host.state` | ان پٹ سلاٹس محفوظ اور لوڈ کرنا: ویب پر IndexedDB، Tauri میں فائل سسٹم، CLI میں میموری |
| `host.clipboard` | پلیٹ فارم کے فال بیکس کے ساتھ کلپ بورڈ پر متن یا تصویر لکھنا |
| `host.export` | رینڈر ٹارگٹ کو راسٹرائز یا سیریلائز کرنا اور ڈیوائس پر فائل تبدیل کرنے کا راستہ |
| `host.log` | درجوں کے ساتھ ہوسٹ کو لاگ بھیجنا |

باقی ہر API اختیاری ہے: `tokens`، `text`، `color`، `geom`، `pdf`، `compose`، `media`، `recorder` اور بہت سی دوسری۔ مینی فیسٹ کے `requires` میں وہ اختیاری APIs درج ہوتی ہیں جنہیں اس کے ہکس پہلے جانچے بغیر کال کرتے ہیں۔ جس ہوسٹ میں ان میں سے کوئی نہ ہو وہ ٹول ماؤنٹ نہیں کرتا۔ باقی کی دستیابی ہکس خود جانچتے ہیں۔ `recorder` جیسی چند APIs کو ڈیوائس کی ایسی صلاحیت بھی چاہیے جسے ٹول ظاہر کرے۔ `packages/core/src/host-v1/apis.ts` میں سب درج ہیں اور [ہوسٹ API](/info/host-api.html) میں ہر ایک کی تفصیل ہے۔ نیا میتھڈ شامل کرنا مائنر ورژن ہے۔ کسی کو ہٹانا یا بدلنا میجر ورژن ہے، اور v2 آنے پر بھی v1 چلتا رہتا ہے۔

### 4. ایسیٹ ids ہمیشہ کے لیے ہیں

`lolly/logo/primary` ایک معاہدہ ہے۔ شائع ہونے کے بعد id کبھی نہیں بدلتا اور کبھی دوبارہ استعمال نہیں ہوتا۔ بائٹس میں تبدیلی ایسیٹ کے اندراج میں `version` بڑھاتی ہے۔ متبادل آنے پر `deprecated: true` اور اختیاری طور پر `replacedBy` مقرر ہوتا ہے۔ موجودہ حوالوں سے ہمیشہ ایسیٹ ملتا ہے، اس لیے محفوظ سیشنز اور شیئر کیے ہوئے لنکس برسوں کام کرتے رہتے ہیں۔

### 5. URL موڈ بنیادی حیثیت رکھتا ہے

ہر ان پٹ URL پیرامیٹر کے طور پر بیان ہو سکتا ہے، اس لیے لنک ہی مکمل فائل ہے:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![بڑے حروف میں اقتباس کارڈ: Six voices, one room, no amplification، جو Phase سے منسوب ہے](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

پیرامیٹر بدلیں تو آپ کو دوسری فائل ملتی ہے۔ یہ پیلیٹ ایک ابتدائی رنگ، ایک رنگی ہم آہنگی اور قدموں کی تعداد سے بنتا ہے:

![چار رنگوں کے نو نو درجے، سب ایک ہی ابتدائی رنگ سے بنے ہوئے](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI اپنے آرگومنٹس سے وہی URL اسٹیٹ بناتا ہے اور وہی پائپ لائن چلاتا ہے، اس لیے CLI ایپ سے الگ نتیجہ نہیں دے سکتا۔ `engine/src/url-mode.ts` URL اسٹیٹ کو پڑھتا اور لکھتا ہے۔ مخصوص نام (`format`، `width`، `dpi`، `c2pa`، `z` اور دوسرے) کبھی ٹول کو نہیں دیے جاتے۔ [مخصوص URL پیرامیٹرز](/info/url-parameters.html) میں سب درج ہیں۔ اثاثوں والے ان پٹس `id` سے دیے جاتے ہیں اور ٹیمپلیٹ بھرنے سے پہلے `host.assets.get()` سے حاصل ہوتے ہیں۔

### 6. اسٹوریج برج کے ذریعے ہوتا ہے

ویب ایپ IndexedDB استعمال کرتی ہے، Tauri فائل سسٹم اور CLI میموری۔ ٹولز کو صرف `host.state.save(slot, data)` اور `host.state.load(slot)` نظر آتے ہیں، `localStorage` کبھی نہیں۔ لوگ اکاؤنٹ کے بغیر ہر ٹول کے لیے کئی نام والے سیشنز رکھ سکتے ہیں۔ چونکہ ساری اسٹوریج برج سے ہو کر گزرتی ہے، اس لیے یہ اسٹیٹ منتقل بھی کی جا سکتی ہے۔ `shells/web/src/data-transfer.ts` اسٹیٹ کو ایک `lolly-backup` فائل میں ایکسپورٹ کرتا ہے جو کسی بھی دوسری انسٹالیشن پر امپورٹ ہو جاتی ہے ([ڈیٹا کی منتقلی](/info/data-transfer.html))۔ [سنک](/info/sync.html) یہی بنڈل اس اسٹوریج کو بھیجتا ہے جو صارف چنے۔

### 7. پختگی کے ٹیگز ٹول کی حیثیت بتاتے ہیں

ہر مینی فیسٹ میں `status: official | community | experimental` ہوتا ہے۔ گیلری اسی کے مطابق ترتیب دیتی ہے۔ تجرباتی ٹولز ڈیفالٹ طور پر اپنی ایکسپورٹس پر واٹر مارک لگاتے ہیں: رن ٹائم واٹر مارک آن کر دیتا ہے، جب تک کال کرنے والا `watermark: false` نہ دے۔ ڈیوائس پر چلنے والے ٹولز اس سے مستثنیٰ ہیں۔ ٹیم کا اپنا کیٹلاگ والا طریقہ ان ٹیگز کے اوپر چلتا ہے۔

### 8. مینی فیسٹ میں ان پٹس کی ٹائپ متعین ہوتی ہے

ہر ان پٹ کا ایک `type` ہوتا ہے: `text`، `longtext`، `number`، `boolean`، `color`، `select`، `asset`، `date`، `time`، `datetime-local`، `url`، `blocks`، `vector`، `table` یا `file`۔ ہر ٹائپ کا کنٹرول ہوسٹ بناتا ہے، اس لیے ٹولز کنٹرول کا کوڈ نہیں لکھتے۔ کسی بھی ان پٹ میں `bindToProfile` ہو سکتا ہے۔ تین ٹائپس سب سے اہم ہیں:

- **`asset`**، `filter` اور `allowUpload` کے ساتھ، اثاثوں کے سسٹم سے جوڑتا ہے۔ `allowUpload: false` خانے کو لائبریری کے اثاثوں تک محدود کرتا ہے۔ صارف کے اپ لوڈز کی `AssetRef` ٹائپ وہی ہے جو لائبریری کی ہے۔
- **`blocks`** دہرائے جانے والے خانوں کا گروپ ہے جس میں سائیڈ پینل سے ترمیم ہوتی ہے؛ اسے Agenda، Wayfinding، Diagrams اور دوسرے ٹولز استعمال کرتے ہیں۔ رینڈر شدہ بلاک پر کلک کرنے سے اس کی قطار فوکس میں آتی ہے۔
- **`file`** صارف کی اپنی فائل میموری میں رکھتا ہے، Lolly Clean اور Lolly Pages جیسی ڈیوائس پر چلنے والی یوٹیلیٹیز کے لیے، اور **`vector`** اعداد کے ایک مقررہ سیٹ کو ایک کنٹرول میں جمع کرتا ہے۔

### 9. ٹیمپلیٹس منطق سے خالی ہیں

ٹیمپلیٹس Handlebars میں ہوتے ہیں، اس لیے انہیں وہ لوگ بھی لکھ سکتے ہیں جو ڈیولپر نہیں۔ `{{x}}` خاص حروف کو ایسکیپ کرتا ہے، اور `{{{x}}}` جان بوجھ کر چنا جاتا ہے۔ منطق `hooks.js` میں جاتی ہے، جہاں اس کا جائزہ لیا جا سکتا ہے۔ بہت سے ٹیمپلیٹس ہک کے بنائے ہوئے مارک اپ کے لیے `{{{` استعمال کرتے ہیں، اس لیے ہر ہک کو اپنا دیا ہوا مواد خود ایسکیپ کرنا ہوتا ہے۔ ہیلپرز `default`، `upper`، `lower`، `eq`، `markdown`، `asset`، `framing` اور `media` ہیں، اور `.ics`، `.vcf` اور `.csv` ٹیمپلیٹس کے لیے `icsStamp`، `rfcText`، `csvCell` اور `arrow`۔ تفصیل [ٹیمپلیٹس اور رینڈرنگ](/info/tool-rendering.html) میں ہے۔

### 10. ٹولز دوسرے ٹولز کو ملاتے ہیں

ٹول دوسرے ٹول کا رینڈر ایمبیڈ کر سکتا ہے، بغیر کسی ٹول سے دوسرے میں امپورٹ کیے۔ انجن اس امتزاج کو حل کرتا ہے۔ مینی فیسٹ `composes: [{ id, tool, inputs }]` متعین کر سکتا ہے اور `{{asset <id>}}` سے ذیلی ٹول رکھ سکتا ہے۔ قابل منتقلی ایمبیڈ URL (`https://lolly.tools/tool/<id>.svg?…`) ذیلی ٹول کو مقامی طور پر رینڈر کرتا ہے؛ Lolly Design اسی طرح لائیو QR کوڈ یا چارٹ رکھتا ہے۔ SVG ذیلی رینڈر، SVG یا PDF پیرنٹ میں ویکٹر رہتا ہے۔ ذیلی رینڈرز درمیانی نتائج ہیں اور ان پر کبھی واٹر مارک یا اسٹیمپ نہیں لگتا۔ جو شیل ذیلی ٹول رینڈر نہ کر سکے، وہ سلاٹ خالی چھوڑ دیتا ہے اور پیرنٹ پھر بھی رینڈر ہوتا ہے۔ [امتزاج اور برانڈ اوورلیز](/info/tool-composition.html) میں تفصیل ہے۔

<!--i:eti-scissors-->
## ہم نے کیا نہ کرنے کا فیصلہ کیا

- **ٹیمپلیٹس میں من مانی JavaScript نہیں۔** منطق `hooks.js` میں جاتی ہے۔
- **اثاثوں کا سرور لازمی نہیں۔** لوگ ایپ میں اپنی فائلیں اثاثوں میں شامل کرتے ہیں اور کام سیشن کے طور پر آگے دیتے ہیں: ان پٹس اور سیٹنگز کے لیے شیئر لنک، اور اپ لوڈز شامل ہوں تو `.lolly` فائل۔ شیئر کیا ہوا سیشن ٹول کے ٹیمپلیٹس میں شامل ہو سکتا ہے۔ جو تنظیم زیر انتظام کیٹلاگ چاہے وہ Lolly Work کا کیٹلاگ، منظوریاں اور پالیسیاں استعمال کر سکتی ہے، یا برانڈ پیک کو git میں سنبھال کر وہیں تبدیلیوں کا جائزہ لے سکتی ہے۔
- **رسائی کا لازمی کنٹرول نہیں۔** اوپن ایپ ڈیفالٹ طور پر عوامی ہے۔ برانڈ کے خطرے کے لیے پختگی کے ٹیگز اور واٹر مارکس ہیں۔ ٹیم چاہے تو تنظیم کا سائن ان، کردار اور پالیسی Lolly Work سے ملتے ہیں۔
- **کوئی مرکزی ڈیٹا بیس نہیں۔** صارف کی اسٹیٹ ہر ڈیوائس پر رہتی ہے، اور اختیاری سنک اسے صارف کے چنے ہوئے اسٹوریج پر کاپی کرتا ہے، Lolly کے کسی ڈیٹا بیس میں کبھی نہیں۔
- **ٹولز اور انجن کا کوئی مشترک کوڈ نہیں۔** انجن اور کمیونٹی ٹولز اوپن سورس ہیں۔ نجی `brands/suse/` جیسے برانڈ پیک کے اپنے ٹولز اور کیٹلاگ، اپنی شرائط کے تحت ہوتے ہیں۔ کوئی ٹول `engine/` سے امپورٹ نہیں کرتا۔

<!--i:eti-refresh-->
## ایک رینڈر کا لائف سائیکل

کوئی `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H` کھولتا ہے:

1. **آغاز۔** ویب ایپ IndexedDB کھولتی ہے، کیپیبلٹی برج بناتی ہے اور ٹولز اور اثاثوں کے کیٹلاگ سنک کرتی ہے، یا آف لائن ہونے پر انہیں کیش سے لوڈ کرتی ہے۔
2. **روٹ۔** پاتھ `qr-code` کا ٹول ویو چنتا ہے، اور کوئری اس کی ابتدائی قدریں ہوتی ہے۔
3. **لوڈ۔** `loadTool`، `tool.json` لاتا ہے، اسے اسکیما پر جانچتا ہے اور ٹیمپلیٹ، اسٹائلز اور ہکس لاتا ہے۔
4. **لنک پڑھنا۔** `parseUrlState` پیرامیٹرز کو ان پٹ کی قدروں میں بدلتا ہے۔ `?logo=lolly/logo/primary` جیسا اثاثے کا حوالہ پہلے ایک `{ id }` بنتا ہے جو ابھی حل نہیں ہوا۔
5. **رن ٹائم شروع کرنا۔** `createRuntime(tool, host, initialValues)` پروفائل کے ڈیٹا، ڈیفالٹس اور لنک سے ان پٹ ماڈل بناتا ہے، اثاثوں کے حوالے حل کرتا ہے، ہکس لوڈ کرتا ہے اور `onInit` کال کرتا ہے۔
6. **رینڈر۔** شیل رن ٹائم کو سبسکرائب کرتا ہے، ماڈل سے کنٹرولز بناتا ہے اور بھرا ہوا ٹیمپلیٹ `#tool-canvas` میں لکھتا ہے۔
7. **استعمال۔** ٹائپ کرنے سے `runtime.setInput` کال ہوتا ہے، جو پابندیاں لاگو کرتا ہے، `onInput` کال کرتا ہے، ٹیمپلیٹ دوبارہ بھرتا ہے اور اسے پھر سے بناتا ہے۔
8. **ایکسپورٹ۔** **ڈاؤن لوڈ** سے `runtime.export(node, format)` کال ہوتا ہے، اور شیل کا `host.export` فائل بناتا ہے: راسٹر، DOM واکر سے ویکٹر، PDF، دستاویز یا `schemas/tool.schema.json` کا کوئی اور فارمیٹ۔ حقیقی ناپ کی اکائیاں ہر فارمیٹ کے مطابق بدلی جاتی ہیں۔ جہاں فارمیٹ اجازت دے وہاں میٹا ڈیٹا اور Content Credentials ایمبیڈ ہوتے ہیں۔ تجرباتی ٹولز کا واٹر مارک ہوسٹ لگاتا ہے، ٹول نہیں۔ ایکسپورٹ کے مرحلے کی تفصیل [ٹیمپلیٹس اور رینڈرنگ](/info/tool-rendering.html) اور [فائل ایکسپورٹ کریں](/info/exporting.html) میں ہے۔

![ایکسپورٹ پینل جو ?options سے کھلتا ہے: فائل کا نام اور فارمیٹ، سائز، اور فائل لکھنے والے بٹن](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

یہی لائف سائیکل Tauri میں اور ہیڈلیس DOM کے ساتھ CLI میں چلتا ہے، جہاں آؤٹ پٹ فائل یا stdout میں جاتا ہے۔

<!--i:eti-stamp-->
## لائسنس

کوڈ، جس میں `engine/`، `shells/`، `services/`، `schemas/` اور دستاویزات کا جنریٹر شامل ہیں، MPL-2.0 کے تحت ایک ہی عوامی ریپوزٹری [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly) میں ہے۔ دستاویزات کا متن CC BY-SA 4.0 کے تحت ہے۔ ہر برانڈ پیک کی اپنی شرائط اس کی `NOTICE.md` میں ہیں: کمیونٹی ٹولز MPL-2.0 کے تحت ہیں، اور نجی SUSE پیک SUSE کی ملکیت ہے۔ لائسنس کی مکمل تفصیل [تعارف](/info/about.html) میں ہے۔
