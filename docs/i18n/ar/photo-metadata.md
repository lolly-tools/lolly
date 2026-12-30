# أزل الموقع من صورة

قد تحمل الصورة المكان الذي التقطت فيه والوقت والهاتف. اطلع على ما بداخلها، ثم احفظ نسخة نظيفة. يقرأ Lolly الصورة على جهازك ولا يرفع شيئا.

<!--i:eti-checklist-->
## نظف صورة

::: steps
- <!--i:eti-upload--> **[افتح Verify](/#/verify)** أفلت صورتك على الصفحة.
- <!--i:eti-eye--> **اقرأ ما بداخلها** يسرد قسم **بيانات وصفية مضمنة** الموقع والجهاز والمؤلف.
- <!--i:eti-download--> **اضغط Cleaned copy** لا يتضمن الملف الجديد هذه البيانات.
:::

::: note صورة من iPhone
لا تتوفر نسخة نظيفة لصور HEIC بعد. [حولها إلى JPEG](/info/convert/heic-to-jpg/) بدلا من ذلك. لا ينتقل الموقع ما لم تحدد **Keep location**.
:::

<!--i:eti-file-->
## ملفات أخرى

ينظف Verify ملفات JPEG وPNG وSVG وPDF، وملفات الصوت مثل MP3 وWAV. لمستند Word، افتح [Prepare for sharing](/#/prepare) واختر الخصائص التي تريد إزالتها.

ومن [سطر الأوامر](/info/cli-files.html)، تنجز المهمة نفسها بأمر واحد:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

هل سترسل مستندا في نصه أسماء؟ [سود الكلمات](/t/redact).
