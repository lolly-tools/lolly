# النشر

شغل Lolly على Kubernetes أو خادم واحد أو حساب سحابي أو YunoHost أو مضيف ثابت. لا يحتاج التطبيق على [lolly.tools](https://lolly.tools/) إلى إعداد، فلا تنشر نسختك إلا عندما تريد عنوانا أو نظام تصميم أو مساحة عمل مشتركة خاصة بك.

## شيئان يمكنك تشغيلهما

- ![أداة Design في معرض Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[تطبيق Lolly للويب](/info/deployment.html)** ملفات ثابتة على أي خادم ويب. يبقى العمل في متصفح كل شخص.
- ![صفحة النظرة العامة في وحدة تحكم Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** التطبيق نفسه مع خادم: تسجيل الدخول ومشاريع مشتركة ومكتبة للعلامة التجارية وموافقات وتصدير على الخادم.

## اختر ما لديك

::: cards
- <!--i:eti-hexagon--> **[Kubernetes وRancher](/info/work-platform-deployment.html)** تحتاج إلى عنقود وPostgreSQL وموفر هوية. تحصل على Lolly Work من مخطط Helm موقع.
- <!--i:eti-monitor--> **[خادم واحد](/info/work-ready-made-package.html)** تحتاج إلى جهاز Linux عليه Docker وإلى نطاق. تحصل على Lolly Work مع HTTPS وتسجيل دخول بكلمة مرور.
- <!--i:eti-layers--> **[AWS أو MulgaDC Spinifex](/info/work-aws-compatible.html)** تحتاج إلى حساب يستطيع إنشاء خوادم. تحصل على Lolly Work على عنقود أو على جهاز افتراضي واحد.
- <!--i:eti-globe--> **[UpCloud أو Evroc](/info/work-cloud-deployment.html)** تحتاج إلى حساب وOpenTofu أو Terraform. تحصل على خادم جديد وجدار حماية جاهزين لـ Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** تحتاج إلى خادم YunoHost ونطاق كامل. تحصل على Lolly Work مع تسجيل الدخول من حسابات YunoHost لديك.
- <!--i:eti-file--> **[مضيف ثابت](/info/deployment.html#build-the-files)** تحتاج إلى أي خادم ويب أو CDN. تحصل على تطبيق الويب وحده، على الإنترنت أو خلف جدار الحماية لديك.
:::

لتشغيل تطبيق الويب وحده على عنقود، استخدم [مخطط تطبيق الويب](/info/build-kubernetes.html). ولتوزيع تطبيقات سطح المكتب والهاتف، ابدأ بـ [Lolly على جهازك](/info/install.html).

## جرب Lolly Work أولا

::: cards
- <!--i:eti-eye--> **[النسخة التجريبية العامة](/info/start/what-lolly-work-does-today.html#try-the-demo)** سجل الدخول في متصفحك بحساب نموذجي لأحد المسوقين أو المسؤولين.
- <!--i:eti-hexagon--> **[أمر Helm واحد](/info/work-platform-deployment.html#try-it-with-one-command)** وحدة تحكم المسؤول على عنقودك، بأشخاص نموذجيين ومن دون قاعدة بيانات.
- <!--i:eti-cpu--> **[كمبيوترك](/info/work-install.html#1-try-it-on-your-computer)** نسخة محلية من الشيفرة المصدرية باستخدام Node.
:::

## بعد التثبيت

::: cols
## اضبط نسختك

- [الإعدادات الأولى](/info/work-customer-setup.html)
- [كل الإعدادات](/info/work-configuration.html)
- [تسجيل الدخول الموحد وSCIM](/info/work-enterprise-identity.html)
- [توقيع الملفات عند التصدير](/info/work-c2pa.html)
- [الخدمات الخارجية التي يمكن للتطبيق الوصول إليها](/info/connector-origins.html)

## حافظ على تشغيله

- [الترقية والنسخ الاحتياطي والاستعادة](/info/work-operations.html)
- [المقاييس والتنبيهات](/info/work-metrics.html)
- [لوحات معلومات الاستخدام](/info/work-telemetry.html)
- [CDN في المقدمة](/info/work-edge-cdn.html)
- [سجل التدقيق](/info/work-audit.html)

## الفحص والبناء

- [الفحوص التي اجتازتها كل حزمة](/info/work-official-installations.html)
- [كيف تتكامل الأجزاء](/info/work-deployment.html)
- [الفحص قبل الإنتاج](/info/work-production-readiness.html)
- [بناء التطبيقات بنفسك](/info/build-guide.html)
:::
