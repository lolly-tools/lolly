# শুরু

একটি তৈরি ডিজাইন খুলুন, কথাগুলো বদলান আর নিজেরটি এক্সপোর্ট করুন। কোনো অ্যাকাউন্ট লাগে না।

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[আরও উদাহরণ](/info/examples.html) · [ধাপে ধাপে আপনার প্রথম ফাইল](/info/make-something.html) · [Lolly কী?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## আপনার ব্র্যান্ড যোগ করুন

lolly.tools খোলে নমুনা ডিজাইন সিস্টেম [Lolly Demo](/info/lolly-demo.html)-তে। নিজেরটি সেট আপ করলে সব টুল আপনার রঙ, ফন্ট ও লোগো ব্যবহার করে।

![নতুন ডিজাইন সিস্টেমে Lolly Design System Setup-এর Colours ঘর: একটি লাইভ চিপ, একটি ফিল্ড ও প্রথম সিদ্ধান্তের পুরোটা](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start) খুলুন আর আপনার যা আছে তা দিয়ে শুরু করুন:

- <!--i:palette--> **একটি রঙ।** আপনার প্রধান রঙ বেছে নিন। Lolly সেই রঙ থেকে একটি প্যালেট বানায়, লাইট ও ডার্ক লুকসহ।
- <!--i:upload--> **টোকেন ফাইল।** **এখান থেকে যোগ করুন…** দিয়ে Penpot বা Tokens Studio-র টোকেন ফাইল, SVG বা `LollyBrand` প্যাক আনা যায়।
- <!--i:pentool--> **তৈরি ডিজাইন।** Lolly Design-এ **একটি ডিজাইন ইমপোর্ট করুন** বেছে নিয়ে [Figma, Penpot, Illustrator, InDesign বা PowerPoint ফাইল](/info/design-import.html#what-comes-in-from-each-app) খুলুন।
- <!--i:document--> **ব্র্যান্ড গাইডলাইন।** পুরো পরিচিতির জন্য পড়ুন [ব্র্যান্ড গাইডলাইন থেকে ডিজাইন সিস্টেম](/info/onboard-a-brand.html)।

একটি রঙের পরেই থেমে যেতে পারেন। প্রতিটি ঘরের কথা [Lolly Design System Setup](/info/brand-studio.html) পৃষ্ঠায় বোঝানো আছে।

::: details ডিজাইন সিস্টেম দেখুন, বদলান ও শেয়ার করুন
- **সেটিংস → ডিজাইন সিস্টেম** অংশে **চালু ডিজাইন সিস্টেমটি দেখুন**।
- **সেটিংস → পছন্দ → ডিজাইন সিস্টেম** থেকে **অন্যটি বেছে নিন**। একটি প্রতিষ্ঠানের একাধিক ডিজাইন সিস্টেম থাকতে পারে। [ব্র্যান্ড আর্কিটেকচার](/info/brand-architectures.html) পৃষ্ঠায় বিন্যাসগুলোর তুলনা আছে।
- ডিজাইন সিস্টেম `LollyBrand` ফাইল হিসেবে **শেয়ার করুন**। সহকর্মী ফাইলটি ইমপোর্ট করলে একই রঙ, ফন্ট ও নিয়ম পান।
- **পরিচালিত ডিজাইন সিস্টেম** আসে আপনার প্রতিষ্ঠান থেকে আর তাতে তালা থাকে। সম্পাদনা করতে একটি কপি তৈরি করুন।

![সেটিংসের “ডিজাইন সিস্টেম” ট্যাব: চালু ডিজাইন সিস্টেম, কভার ও পৃষ্ঠা হিসেবে](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details ডেভেলপারদের জন্য: কমান্ড লাইন থেকে ব্র্যান্ড প্যাক তৈরি করুন
`ingest:brand` একটি `tokens.json`, `$metadata.json`সহ টোকেন সেটের একটি ফোল্ডার, বা একটি `project.penpot` আর্কাইভ পড়ে।

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` ব্র্যান্ডটিকে প্রোফাইল হিসেবে নথিভুক্ত করে আর তার ক্যাটালগ বানায়। নতুন প্যাক ব্যবহার করতে `LOLLY_PROFILE=acme` দিয়ে চালান। দেখুন [কনফিগারেশন](/info/configuration.html) ও [ডিজাইন টোকেন](/info/design-tokens.html)।
:::

<!--i:eti-folder-move-->
## আপনার যা আছে তা নিয়ে আসুন

- <!--i:pentool--> **ডিজাইন** Lolly Design-এ খোলে, টেক্সট ও লেয়ার সম্পাদনাযোগ্য থাকে। প্রতিটি ফরম্যাটের তালিকা [একটি ডিজাইন ইমপোর্ট করুন](/info/design-import.html) পৃষ্ঠায় আছে।
- <!--i:document--> **ডেক।** একটি PowerPoint ফাইল ছেড়ে দিয়ে তার স্লাইড ব্যবহার করুন, বা [পুরো ডেক আপনার ডিজাইন সিস্টেমে আনুন](/info/rebrand.html)।
- <!--i:layers--> **ডেটা।** চার্ট, এজেন্ডা বা একগুচ্ছ টিকিট পূরণ করতে টেবিল পেস্ট করুন বা CSV ফাইল ছেড়ে দিন।

আপনার ফাইল আপনার ডিভাইসেই পড়া হয়। কোনো ওয়েবসাইটও [লিংক থেকে Lolly-তে একটি ফাইল খুলতে](/info/url-app-links.html#open-a-file-from-a-link) পারে।

<!--i:eti-repeat-->
## অনেকগুলো বানান, শেয়ার করুন ও স্বয়ংক্রিয়ভাবে চালান

একটি পোস্টার আর স্প্রেডশিটের চারটি সারি:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)-এ **প্রতি সারি থেকে একটি করে তৈরি করুন**।
- <!--i:link--> **একটি লিংক শেয়ার করুন** যা অন্য স্ক্রিনে একই ডিজাইন খোলে, বা [মানুষ কোন অংশ বদলাতে পারবেন তা ঠিক করুন](/info/create-a-tool.html)।
- <!--i:download--> প্রিন্ট, স্ক্রিন বা ভিডিওর জন্য **এক্সপোর্ট করুন**। মাপ ও ফরম্যাট আছে [ফাইল এক্সপোর্ট করুন](/info/exporting.html) পৃষ্ঠায়।
- <!--i:cpu--> [AI সহকারী](/info/collaborating-with-agents.html), [কমান্ড লাইন](/info/cli.html) বা [MCP](/info/mcp.html) দিয়ে **অটোমেট করুন**।
