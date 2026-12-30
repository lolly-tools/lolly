# آغاز

کوئی تیار کام کھولیں، الفاظ بدلیں اور اپنی فائل ایکسپورٹ کریں۔ اکاؤنٹ کی ضرورت نہیں۔

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[مزید مثالیں](/info/examples.html) · [اپنی پہلی فائل بنائیں، قدم بہ قدم](/info/make-something.html) · [Lolly کیا ہے؟](/info/what-is-lolly.html)

<!--i:eti-palette-->
## اپنا برانڈ شامل کریں

lolly.tools ایک نمونہ ڈیزائن سسٹم [Lolly Demo](/info/lolly-demo.html) میں کھلتا ہے۔ اپنا سسٹم ترتیب دیں، اور ہر ٹول آپ کے رنگ، فونٹس اور لوگو استعمال کرے گا۔

![نئے ڈیزائن سسٹم پر Lolly Design System Setup کا Colours کمرہ: ایک لائیو چپ، ایک فیلڈ اور پورا پہلا فیصلہ](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start) کھولیں اور جو آپ کے پاس ہے اس سے شروع کریں:

- <!--i:palette--> **ایک رنگ۔** اپنا بنیادی رنگ چنیں۔ Lolly اس رنگ سے پیلیٹ بناتا ہے، روشن اور تاریک دونوں انداز کے ساتھ۔
- <!--i:upload--> **ٹوکنز کی فائل۔** **…سے شامل کریں** میں Penpot یا Tokens Studio کی ٹوکنز فائل، SVG یا `LollyBrand` پیک دیا جا سکتا ہے۔
- <!--i:pentool--> **تیار ڈیزائن۔** Lolly Design میں **ایک ڈیزائن امپورٹ کریں** چنیں اور [Figma، Penpot، Illustrator، InDesign یا PowerPoint فائل](/info/design-import.html#what-comes-in-from-each-app) کھولیں۔
- <!--i:document--> **برانڈ کی ہدایات۔** پوری شناخت کے لیے [برانڈ کی ہدایات سے ڈیزائن سسٹم تک](/info/onboard-a-brand.html) دیکھیں۔

آپ ایک رنگ کے بعد بھی رک سکتے ہیں۔ [Lolly Design System Setup](/info/brand-studio.html) میں ہر حصے کی وضاحت ہے۔

::: details ڈیزائن سسٹم دیکھیں، بدلیں اور شیئر کریں
- **فعال سسٹم دیکھیں:** **سیٹنگز → ڈیزائن سسٹم** میں۔
- **بدلیں:** **سیٹنگز → ترجیحات → ڈیزائن سسٹم** میں۔ ایک تنظیم کے کئی سسٹمز ہو سکتے ہیں۔ [برانڈ آرکیٹیکچرز](/info/brand-architectures.html) میں ان ترتیبوں کا موازنہ ہے۔
- **شیئر کریں:** ڈیزائن سسٹم کو `LollyBrand` فائل کے طور پر۔ ساتھی فائل امپورٹ کر کے وہی رنگ، فونٹس اور اصول حاصل کر لیتا ہے۔
- **زیر انتظام ڈیزائن سسٹم** آپ کی تنظیم سے آتا ہے اور اس پر تالا ہوتا ہے۔ ترمیم کے لیے اس کی کاپی بنائیں۔

![سیٹنگز میں ڈیزائن سسٹم ٹیب: فعال ڈیزائن سسٹم سرورق اور صفحات کی صورت میں](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details ڈیولپرز کے لیے: کمانڈ لائن سے برانڈ پیک بنائیں
`ingest:brand` ایک `tokens.json`، `$metadata.json` والے ٹوکن سیٹس کا فولڈر، یا `project.penpot` آرکائیو پڑھتا ہے۔

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` برانڈ کو پروفائل کے طور پر رجسٹر کرتا اور اس کا کیٹلاگ بناتا ہے۔ نیا پیک استعمال کرنے کے لیے `LOLLY_PROFILE=acme` کے ساتھ چلائیں۔ [کنفیگریشن](/info/configuration.html) اور [ڈیزائن ٹوکنز](/info/design-tokens.html) دیکھیں۔
:::

<!--i:eti-folder-move-->
## اپنا موجودہ کام لائیں

- <!--i:pentool--> **ڈیزائنز** Lolly Design میں کھلتے ہیں، اور ان کے متن اور لیئرز میں ترمیم ہو سکتی ہے۔ ہر فارمیٹ [ڈیزائن امپورٹ کریں](/info/design-import.html) میں درج ہے۔
- <!--i:document--> **ڈیکس۔** PowerPoint فائل چھوڑیں اور اس کی سلائیڈز استعمال کریں، یا [پورا ڈیک اپنے ڈیزائن سسٹم پر لے آئیں](/info/rebrand.html)۔
- <!--i:layers--> **ڈیٹا۔** چارٹ، ایجنڈا یا ٹکٹوں کا سیٹ بھرنے کے لیے ٹیبل پیسٹ کریں یا CSV فائل چھوڑیں۔

آپ کی فائلیں آپ کی ڈیوائس پر پڑھی جاتی ہیں۔ کوئی ویب سائٹ [لنک سے Lolly میں فائل کھول](/info/url-app-links.html#open-a-file-from-a-link) بھی سکتی ہے۔

<!--i:eti-repeat-->
## کئی فائلیں بنائیں، شیئر کریں اور خودکار بنائیں

ایک پوسٹر اور اسپریڈشیٹ کی چار قطاریں:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) میں **ہر قطار کے لیے ایک فائل بنائیں**۔
- <!--i:link--> **لنک شیئر کریں** جو وہی کام دوسری اسکرین پر کھولے، یا [طے کریں کہ لوگ کون سے حصے بدل سکتے ہیں](/info/create-a-tool.html)۔
- <!--i:download--> پرنٹ، اسکرین یا ویڈیو کے لیے **ایکسپورٹ کریں**۔ سائز اور فارمیٹس [فائل ایکسپورٹ کریں](/info/exporting.html) میں ہیں۔
- <!--i:cpu--> [AI اسسٹنٹ](/info/collaborating-with-agents.html)، [کمانڈ لائن](/info/cli.html) یا [MCP](/info/mcp.html) سے **کام خودکار بنائیں**۔
