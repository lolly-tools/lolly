# নির্মাতাদের জন্য Lolly

লিংক, স্ক্রিপ্ট, কমান্ড লাইন বা AI এজেন্ট থেকে Lolly ফাইল তৈরি করুন।

::: try attendance-bars
:::

এই লিংক আপনার নিজের সংখ্যা দিয়ে চার্টটি খোলে:

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## শুরু করার চার উপায়

::: cards
- <!--i:eti-link--> **[লিংক](/info/url-mode.html)** টুলের প্রতিটি ফিল্ড ঠিকানায় রাখা যায়। ইনস্টল লাগে না, অ্যাকাউন্টও না।
- <!--i:eti-keyboard--> **[কমান্ড লাইন](/info/cli.html)** স্ক্রিপ্ট বা বিল্ডে একটি ফাইল বা ফোল্ডারভর্তি ফাইল রেন্ডার করুন।
- <!--i:eti-chat--> **[AI এজেন্ট](/info/mcp.html)** একটি সহকারী সংযুক্ত করে চার্ট, ব্যাজ বা ডেক চান।
- <!--i:eti-building--> **[আপনার প্রতিষ্ঠানের সার্ভার](/info/work-automation-api.html)** Lolly Work API-তে জব পাঠান আর ফাইল নিয়ে আসুন।
:::

সব উপায়েই একই টুল চলে, তাই স্ক্রিপ্ট আর মানুষ একই ফাইল পায়।

<!--i:eti-hammer-->
## নিজের টুল তৈরি করুন

টুল হলো একটি ফোল্ডার, যাতে থাকে ইনপুটের তালিকা, একটি টেমপ্লেট আর কিছু CSS। ফর্ম, প্রিভিউ ও এক্সপোর্ট মেনু Lolly নিজেই আঁকে।

::: steps
- <!--i:eti-pen-tool--> **[একটি টুল তৈরি করুন](/info/authoring-tools.html)** চালু একটি উদাহরণসহ গাইডটি অনুসরণ করুন।
- <!--i:eti-chat--> **[বা এজেন্টকে বলুন](/info/agents-make-tools.html)** এজেন্ট টুলটি লেখে, ফাইলগুলো যাচাই করে আর আপনার খোলার জন্য প্যাক করে।
- <!--i:eti-file-plus--> **[টেমপ্লেট যোগ করুন](/info/tool-starters.html)** শুরু করার জন্য মানুষকে তৈরি উদাহরণ দিন।
:::

<!--i:eti-search-->
## সব গাইড

::: cols
## লিংক ও এজেন্ট

- [ওয়েব ঠিকানা থেকে ছবি আঁকুন](/info/render-from-url.html)
- [খুললেই কাজ করে এমন লিংক](/info/url-export.html)
- [অ্যাপের বিভিন্ন জায়গার লিংক](/info/url-app-links.html)
- [AI এজেন্ট](/info/ai-agents.html)
- [এজেন্ট দিয়ে খোলা ডকুমেন্ট সম্পাদনা করুন](/info/open-document-agents.html)
- [শেয়ার করা ডকুমেন্টে এজেন্টকে আমন্ত্রণ জানান](/info/work-document-agents.html)
- [ডিজাইনটির কাজ থেকে শুরু করুন](/info/visual-intent.html)
- [ব্র্যান্ড স্কিল](/info/brand-skills.html)

## কমান্ড লাইন

- [CLI দিয়ে রেন্ডার করুন](/info/cli-rendering.html)
- [ফাইল](/info/cli-files.html)
- [ডেক](/info/cli-decks.html)
- [ব্যাচ ও জব](/info/cli-automation.html)
- [প্রকাশের আগে যাচাই করুন](/info/production-checks.html)
- [টার্মিনাল থেকে স্বাক্ষর](/info/cli-signing.html)
- [টার্মিনাল অ্যাপ](/info/tui.html)

## ডিজাইন সিস্টেমের ফাইল

- [ডিজাইন টোকেন](/info/design-tokens.html)
- [টোকেন ওয়ার্কফ্লো](/info/token-workflows.html)
- [ব্র্যান্ড প্যাক](/info/brand-pack.html)
- [অ্যাসেট](/info/authoring-assets.html)
- [একটি ডিজাইন ইমপোর্ট করুন](/info/design-import.html)
- [ডিজাইন সিস্টেম সেট আপ করুন](/info/brand-studio.html)

## Lolly Work

- [API](/info/work-api.html)
- [lw কমান্ড লাইন](/info/work-cli.html)
- [লার্নিং সিস্টেম](/info/learning-integration.html)
- [থেমে গিয়ে আবার চলা আপলোড](/info/work-resumable-uploads.html)

## Lolly যেভাবে তৈরি

- [আর্কিটেকচার](/info/overview.html)
- [সীমাবদ্ধতা](/info/constraints.html)
- [ডিটারমিনিজম](/info/determinism.html)
- [পুনরুৎপাদনযোগ্যতা](/info/reproducibility.html)
- [সোর্স নিন](/info/contributing-setup.html)
- [বিল্ড গাইড](/info/build-guide.html)
- [প্রোফাইল ও কনফিগারেশন](/info/configuration.html)
- [হুমকি মডেল](/info/threat-model.html)

## রেফারেন্স

- [হোস্ট API](/info/host-api.html)
- [টুল ম্যানিফেস্ট](/info/tool-manifest.html)
- [সংরক্ষিত URL প্যারামিটার](/info/url-parameters.html)
- [CLI রেফারেন্স](/info/cli-reference.html)
- [ডেটা ট্রান্সফার](/info/data-transfer.html)
- [শব্দকোষ](/info/glossary.html)
:::
