# ডিপ্লয়মেন্ট

Kubernetes, একটি সার্ভার, ক্লাউড অ্যাকাউন্ট, YunoHost বা স্ট্যাটিক হোস্টে Lolly চালান। [lolly.tools](https://lolly.tools/)-এর অ্যাপে কোনো সেটআপ লাগে না, তাই নিজের ঠিকানা, ডিজাইন সিস্টেম বা শেয়ার করা ওয়ার্কস্পেস চাইলে তবেই ডিপ্লয় করুন।

## যে দুটি জিনিস চালাতে পারেন

- ![Lolly গ্যালারিতে Design টুল](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly ওয়েব অ্যাপ](/info/deployment.html)** যেকোনো ওয়েব সার্ভারে স্ট্যাটিক ফাইল। প্রত্যেকের কাজ তাঁর নিজের ব্রাউজারেই থাকে।
- ![Lolly Work কনসোলের Overview পেজ](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** একই অ্যাপ, সঙ্গে সার্ভার: সাইন-ইন, শেয়ার করা প্রজেক্ট, ব্র্যান্ড লাইব্রেরি, অনুমোদন ও সার্ভার এক্সপোর্ট।

## আপনার যা আছে তা বেছে নিন

::: cards
- <!--i:eti-hexagon--> **[Kubernetes ও Rancher](/info/work-platform-deployment.html)** লাগবে: একটি ক্লাস্টার, PostgreSQL ও পরিচয় প্রদানকারী। পাবেন: স্বাক্ষরিত Helm চার্ট থেকে Lolly Work।
- <!--i:eti-monitor--> **[একটি সার্ভার](/info/work-ready-made-package.html)** লাগবে: Docker থাকা একটি Linux মেশিন ও একটি ডোমেইন। পাবেন: HTTPS ও পাসওয়ার্ড সাইন-ইনসহ Lolly Work।
- <!--i:eti-layers--> **[AWS বা MulgaDC Spinifex](/info/work-aws-compatible.html)** লাগবে: এমন একটি অ্যাকাউন্ট যা সার্ভার তৈরি করতে পারে। পাবেন: ক্লাস্টারে বা একটি ভার্চুয়াল মেশিনে Lolly Work।
- <!--i:eti-globe--> **[UpCloud বা Evroc](/info/work-cloud-deployment.html)** লাগবে: একটি অ্যাকাউন্ট এবং OpenTofu বা Terraform। পাবেন: Lolly Work-এর জন্য তৈরি নতুন সার্ভার ও ফায়ারওয়াল।
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** লাগবে: একটি YunoHost সার্ভার ও আস্ত একটি ডোমেইন। পাবেন: আপনার YunoHost অ্যাকাউন্ট দিয়ে সাইন-ইনসহ Lolly Work।
- <!--i:eti-file--> **[স্ট্যাটিক হোস্ট](/info/deployment.html#build-the-files)** লাগবে: যেকোনো ওয়েব সার্ভার বা CDN। পাবেন: শুধু ওয়েব অ্যাপ, অনলাইনে বা আপনার ফায়ারওয়ালের ভেতরে।
:::

ক্লাস্টারে শুধু ওয়েব অ্যাপ চালাতে [ওয়েব অ্যাপের নিজস্ব চার্ট](/info/build-kubernetes.html) ব্যবহার করুন। ডেস্কটপ ও মোবাইল অ্যাপ বিলি করতে [আপনার ডিভাইসে Lolly](/info/install.html) দিয়ে শুরু করুন।

## আগে Lolly Work ব্যবহার করে দেখুন

::: cards
- <!--i:eti-eye--> **[উন্মুক্ত ডেমো](/info/start/what-lolly-work-does-today.html#try-the-demo)** ব্রাউজারে নমুনা মার্কেটার বা অ্যাডমিন হিসেবে সাইন ইন করুন।
- <!--i:eti-hexagon--> **[একটি Helm কমান্ড](/info/work-platform-deployment.html#try-it-with-one-command)** আপনার ক্লাস্টারে অ্যাডমিন কনসোল, নমুনা লোকজনসহ, ডেটাবেস ছাড়াই।
- <!--i:eti-cpu--> **[নিজের কম্পিউটার](/info/work-install.html#1-try-it-on-your-computer)** Node দিয়ে সোর্স থেকে একটি স্থানীয় কপি।
:::

## ইনস্টলের পর

::: cols
## ইনস্ট্যান্স কনফিগার করুন

- [প্রথম সেটিং](/info/work-customer-setup.html)
- [সব সেটিং](/info/work-configuration.html)
- [সিঙ্গেল সাইন-অন ও SCIM](/info/work-enterprise-identity.html)
- [স্বাক্ষরিত এক্সপোর্ট](/info/work-c2pa.html)
- [বাইরের যেসব সার্ভিসে অ্যাপ পৌঁছাতে পারে](/info/connector-origins.html)

## চালু রাখুন

- [আপগ্রেড, ব্যাকআপ ও পুনরুদ্ধার](/info/work-operations.html)
- [মেট্রিক ও অ্যালার্ট](/info/work-metrics.html)
- [ব্যবহারের ড্যাশবোর্ড](/info/work-telemetry.html)
- [সামনে একটি CDN](/info/work-edge-cdn.html)
- [অডিট লগ](/info/work-audit.html)

## যাচাই ও বিল্ড

- [প্রতিটি প্যাকেজ কোন কোন পরীক্ষা পেরিয়েছে](/info/work-official-installations.html)
- [অংশগুলো কীভাবে একসঙ্গে কাজ করে](/info/work-deployment.html)
- [প্রোডাকশনের আগে যাচাই করুন](/info/work-production-readiness.html)
- [অ্যাপ নিজে বিল্ড করুন](/info/build-guide.html)
:::
