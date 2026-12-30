# تعیناتی

Lolly کو Kubernetes، ایک سرور، کلاؤڈ اکاؤنٹ، YunoHost یا اسٹیٹک ہوسٹ پر چلائیں۔ [lolly.tools](https://lolly.tools/) کی ایپ کو کسی سیٹ اپ کی ضرورت نہیں، اس لیے اپنی تعیناتی تب کریں جب آپ کو اپنا پتہ، ڈیزائن سسٹم یا مشترکہ ورک اسپیس چاہیے۔

## دو چیزیں جو آپ چلا سکتے ہیں

- ![Lolly گیلری میں Design ٹول](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly ویب ایپ](/info/deployment.html)** کسی بھی ویب سرور پر اسٹیٹک فائلیں۔ کام ہر شخص کے اپنے براؤزر میں رہتا ہے۔
- ![Lolly Work کنسول کا جائزہ صفحہ](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** وہی ایپ سرور کے ساتھ: سائن ان، مشترکہ پروجیکٹس، برانڈ لائبریری، منظوریاں اور سرور پر ایکسپورٹس۔

## جو آپ کے پاس ہے وہ چنیں

::: cards
- <!--i:eti-hexagon--> **[Kubernetes اور Rancher](/info/work-platform-deployment.html)** آپ کو ایک کلسٹر، PostgreSQL اور شناخت فراہم کنندہ چاہیے۔ آپ کو دستخط شدہ Helm چارٹ سے Lolly Work ملتا ہے۔
- <!--i:eti-monitor--> **[ایک سرور](/info/work-ready-made-package.html)** آپ کو Docker والی Linux مشین اور ایک ڈومین چاہیے۔ آپ کو HTTPS اور پاس ورڈ سے سائن ان کے ساتھ Lolly Work ملتا ہے۔
- <!--i:eti-layers--> **[AWS یا MulgaDC Spinifex](/info/work-aws-compatible.html)** آپ کو ایسا اکاؤنٹ چاہیے جو سرور بنا سکے۔ آپ کو کلسٹر پر یا ایک ورچوئل مشین پر Lolly Work ملتا ہے۔
- <!--i:eti-globe--> **[UpCloud یا Evroc](/info/work-cloud-deployment.html)** آپ کو ایک اکاؤنٹ اور OpenTofu یا Terraform چاہیے۔ آپ کو نیا سرور اور فائر وال ملتا ہے، Lolly Work کے لیے تیار۔
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** آپ کو YunoHost سرور اور ایک پورا ڈومین چاہیے۔ آپ کو اپنے YunoHost اکاؤنٹس سے سائن ان کے ساتھ Lolly Work ملتا ہے۔
- <!--i:eti-file--> **[اسٹیٹک ہوسٹ](/info/deployment.html#build-the-files)** آپ کو کوئی بھی ویب سرور یا CDN چاہیے۔ آپ کو صرف ویب ایپ ملتی ہے، آن لائن یا اپنے فائر وال کے پیچھے۔
:::

کلسٹر پر صرف ویب ایپ کے لیے [ویب ایپ کا اپنا چارٹ](/info/build-kubernetes.html) استعمال کریں۔ ڈیسک ٹاپ اور موبائل ایپس تقسیم کرنے کے لیے [آپ کی ڈیوائس پر Lolly](/info/install.html) سے شروع کریں۔

## پہلے Lolly Work آزمائیں

::: cards
- <!--i:eti-eye--> **[عوامی ڈیمو](/info/start/what-lolly-work-does-today.html#try-the-demo)** اپنے براؤزر میں نمونہ مارکیٹر یا منتظم کے طور پر سائن ان کریں۔
- <!--i:eti-hexagon--> **[ایک Helm کمانڈ](/info/work-platform-deployment.html#try-it-with-one-command)** آپ کے کلسٹر پر منتظم کنسول، نمونہ لوگوں کے ساتھ اور ڈیٹا بیس کے بغیر۔
- <!--i:eti-cpu--> **[آپ کا اپنا کمپیوٹر](/info/work-install.html#1-try-it-on-your-computer)** سورس کوڈ سے مقامی کاپی، Node کے ساتھ۔
:::

## انسٹال کے بعد

::: cols
## انسٹینس کی ترتیب

- [پہلی سیٹنگز](/info/work-customer-setup.html)
- [تمام سیٹنگز](/info/work-configuration.html)
- [سنگل سائن آن اور SCIM](/info/work-enterprise-identity.html)
- [دستخط شدہ ایکسپورٹس](/info/work-c2pa.html)
- [بیرونی سروسز جن تک ایپ پہنچ سکتی ہے](/info/connector-origins.html)

## اسے چلتا رکھیں

- [اپ گریڈز، بیک اپس اور بحالی](/info/work-operations.html)
- [میٹرکس اور الرٹس](/info/work-metrics.html)
- [استعمال کے ڈیش بورڈز](/info/work-telemetry.html)
- [سامنے CDN](/info/work-edge-cdn.html)
- [آڈٹ لاگ](/info/work-audit.html)

## جانچ اور تعمیر

- [ہر پیکج کون سی جانچ پاس کر چکا ہے](/info/work-official-installations.html)
- [حصے آپس میں کیسے جڑتے ہیں](/info/work-deployment.html)
- [پروڈکشن سے پہلے جانچ](/info/work-production-readiness.html)
- [ایپس خود بنائیں](/info/build-guide.html)
:::
