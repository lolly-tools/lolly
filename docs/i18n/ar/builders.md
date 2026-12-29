# Lolly للبنائين

الوثائق التقنية - لكل من يؤلف الأدوات، أو يدمج Lolly في خط إنتاج آلي، أو يستضيفه ذاتيا، أو يوسع المنصة.

**ما الذي ستجنيه أنت.** ابن أداة مرة واحدة فيتوقف الطلب عن العودة إليك. عبارة «هلا صنعت لي...» المتكررة التي تلتهم فترات ما بعد الظهيرة لديك تصبح قالبا يملؤه الآخرون بأنفسهم - بشكل صحيح، ومن دونك في الحلقة. عملك HTML/CSS/JS عادي: مدار بالإصدارات، وقابل للمقارنة والمراجعة، ويعمل على محرك مفتوح بلا احتكار مورد، فيبقى ملكك. أتمت جولة الإنتاج فيذهب وقتك إلى المشكلة المثيرة، لا إلى التصدير رقم عشرة آلاف.

Lolly **محرك** محايد تجاه المنصات يشغل مسار التصيير نفسه عبر عدة **أغلفة** (ويب PWA، وTauri لسطح المكتب/الهاتف، وCLI، وTUI). والأدوات **بيانات، لا كود مضمن** - بيان تعريف مع قالب مع خطافات اختيارية - فتشحن الأدوات الجديدة من دون تحديث للتطبيق. ابدأ بـ[نظرة عامة](/info/overview.html) للبنية، ثم اتبع المسار الذي يناسب ما تبنيه.

جديد على المنصة؟ **[البدء السريع](/info/quickstart.html)** يجهز علامة تجارية وأول تصيير لك قبل أن تتعمق.

## افهم البنية



- **[نظرة عامة](/info/overview.html)** - لماذا وجد Lolly، وفصل المحرك/الأغلفة/الأدوات، وجسر القدرات، والالتزامات المعمارية المستقرة.
- **[رموز التصميم](/info/design-tokens.html)** - نموذج رموز DTCG الذي تعبر به العلامات التجارية، وكيف تستهلكه الأدوات.

## ألف الأدوات

كل عنصر تحكم أدناه أنشئ من مدخل معلن في `tool.json`. أنت تكتب سطر بيان التعريف، والمضيف يرسم عنصر الواجهة، والنموذج نفسه يقود CLI والرابط.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[تأليف الأدوات](/info/authoring-tools.html)** - الدليل الكامل: بيان التعريف، والقالب، والأنماط، والخطافات، والتركيب، والنشر.
- **[تأليف الأصول](/info/authoring-assets.html)** - أصول الكتالوج، والمستويات، واللغات المحلية، ولوحات الألوان، والأيقونات المتوافقة مع السمات، والخطوط.
- **[واجهة المضيف](/info/host-api.html)** - جسر القدرات `HostV1` الذي تكتب كل أداة استنادا إليه (الواجهة الوحيدة التي تراها الأدوات).
- **[وضع URL](/info/url-mode.html)** - كل مدخل كمعامل URL؛ المعاملات المحجوزة، والترميز المضغوط، والروابط المحزومة.

## شغل وكامل

- **[CLI](/info/cli.html)** - تصيير من دون واجهة؛ مسار التصيير نفسه كالواجهة الرسومية، تقوده معاملات `--foo=bar` في argv.
- **[TUI](/info/tui.html)** - غلاف الطرفية التفاعلي.
- **[خادم MCP](/info/mcp.html)** - نقطة النهاية الأصلية التي تتيح لوكيل ذكاء اصطناعي اكتشاف الأدوات وتشغيلها.
- **[وكلاء الذكاء الاصطناعي](/info/ai-agents.html)** - قيادة Lolly من نموذج: الرابط هو الواجهة البرمجية.
- **[امتداد Chrome](/info/extension.html)** - التقط عنوان URL حيا كأصل قابل لإعادة الاستخدام.

## اشحنه وشغله

- **[دليل البناء](/info/build-guide.html)** - ابن كل الأهداف: CLI وTUI وسطح المكتب والهاتف.
- **[النشر](/info/deployment.html)** - تطبيق الويب، والتطبيقات، وخدمات الواجهة الخلفية؛ وأين يعمل كل جزء.
- **[الإعداد](/info/configuration.html)** - ملفات التعريف، وحزم العلامات التجارية، وبوابات القدرات، وأعلام الميزات، والتحقق من الكتالوج.

## الثقة والبيانات

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[هوية Content Credentials](/info/content-credentials-identity.html)** - توقيع صادر عن مرجع إصدار (CA) لاعتمادات C2PA على الجهاز؛ عقود المحرك ودليل التشغيل للمشغلين.
- **[نقل البيانات](/info/data-transfer.html)** - حزمة `lolly-backup`: الغلاف، والسلامة، والضمانات عبر الأغلفة.
- **[حول المشروع](/info/about.html)** - المشروع، وحدود ترخيصه، والمستودع.
