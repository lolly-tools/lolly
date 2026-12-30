# शुरुआत

कोई तैयार डिज़ाइन खोलें, शब्द बदलें और अपना डिज़ाइन एक्सपोर्ट करें। आपको कोई खाता नहीं चाहिए।

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[और उदाहरण](/info/examples.html) · [अपनी पहली फ़ाइल बनाएँ, कदम दर कदम](/info/make-something.html) · [Lolly क्या है?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## अपना ब्रांड जोड़ें

lolly.tools नमूना डिज़ाइन सिस्टम [Lolly Demo](/info/lolly-demo.html) में खुलता है। अपना डिज़ाइन सिस्टम सेट करें और हर टूल आपके रंग, फ़ॉन्ट और लोगो इस्तेमाल करता है।

![नए design system पर Lolly Design System Setup का Colours कक्ष: एक लाइव चिप, एक फ़ील्ड और पहले निर्णय की पूरी प्रक्रिया](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start) खोलें और आपके पास जो है उससे शुरू करें:

- <!--i:palette--> **एक रंग।** अपना मुख्य रंग चुनें। Lolly उस रंग से पैलेट बनाता है, लाइट और डार्क लुक के साथ।
- <!--i:upload--> **टोकन फ़ाइल।** **यहाँ से जोड़ें…** Penpot या Tokens Studio की टोकन फ़ाइल, SVG या `LollyBrand` पैक लेता है।
- <!--i:pentool--> **तैयार डिज़ाइन।** Lolly Design में **कोई डिज़ाइन इंपोर्ट करें** चुनें और [Figma, Penpot, Illustrator, InDesign या PowerPoint फ़ाइल](/info/design-import.html#what-comes-in-from-each-app) खोलें।
- <!--i:document--> **ब्रांड दिशानिर्देश।** पूरी पहचान के लिए [ब्रांड दिशानिर्देश से डिज़ाइन सिस्टम तक](/info/onboard-a-brand.html) पढ़ें।

आप एक रंग के बाद रुक सकते हैं। [Lolly Design System Setup](/info/brand-studio.html) हर कक्ष के बारे में बताता है।

::: details डिज़ाइन सिस्टम देखें, बदलें और साझा करें
- **सेटिंग्स → डिज़ाइन सिस्टम** में **चालू डिज़ाइन सिस्टम देखें**।
- **सेटिंग्स → वरीयताएँ → डिज़ाइन सिस्टम** में **दूसरा चुनें**। एक संगठन के कई डिज़ाइन सिस्टम हो सकते हैं। [ब्रांड आर्किटेक्चर](/info/brand-architectures.html) इन व्यवस्थाओं की तुलना करता है।
- डिज़ाइन सिस्टम को `LollyBrand` फ़ाइल के रूप में **साझा करें**। सहकर्मी फ़ाइल इंपोर्ट करता है और उसे वही रंग, फ़ॉन्ट और नियम मिलते हैं।
- **प्रबंधित डिज़ाइन सिस्टम** आपके संगठन से आता है और उस पर ताला होता है। बदलने के लिए उसकी कॉपी बनाएँ।

![सेटिंग्स का “डिज़ाइन सिस्टम” टैब: चालू डिज़ाइन सिस्टम, कवर और पेजों के रूप में](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details डेवलपर के लिए: कमांड लाइन से ब्रांड पैक बनाएँ
`ingest:brand` एक `tokens.json`, `$metadata.json` वाला टोकन सेट का फ़ोल्डर या `project.penpot` आर्काइव पढ़ता है।

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` ब्रांड को प्रोफ़ाइल के रूप में दर्ज करता है और उसका कैटलॉग बनाता है। नया पैक इस्तेमाल करने के लिए `LOLLY_PROFILE=acme` के साथ चलाएँ। [कॉन्फ़िगरेशन](/info/configuration.html) और [डिज़ाइन टोकन](/info/design-tokens.html) देखें।
:::

<!--i:eti-folder-move-->
## जो आपके पास है उसे लाएँ

- <!--i:pentool--> **डिज़ाइन** Lolly Design में खुलते हैं, टेक्स्ट और लेयर एडिट करने लायक़ रहते हैं। हर फ़ॉर्मैट [डिज़ाइन इंपोर्ट करें](/info/design-import.html) में है।
- <!--i:document--> **डेक।** PowerPoint फ़ाइल छोड़ें और उसकी स्लाइड इस्तेमाल करें, या [पूरे डेक को अपने डिज़ाइन सिस्टम पर ले आएँ](/info/rebrand.html)।
- <!--i:layers--> **डेटा।** चार्ट, एजेंडा या टिकटों का सेट भरने के लिए टेबल पेस्ट करें या CSV फ़ाइल छोड़ें।

आपकी फ़ाइलें आपके डिवाइस पर पढ़ी जाती हैं। कोई वेबसाइट भी [लिंक से फ़ाइल को Lolly में खोल](/info/url-app-links.html#open-a-file-from-a-link) सकती है।

<!--i:eti-repeat-->
## कई बनाएँ, साझा करें और ऑटोमेट करें

एक पोस्टर और स्प्रेडशीट की चार पंक्तियाँ:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) में **हर पंक्ति के लिए एक फ़ाइल बनाएँ**।
- <!--i:link--> **लिंक साझा करें** जो वही डिज़ाइन दूसरी स्क्रीन पर खोले, या [तय करें कि लोग कौन से हिस्से बदल सकते हैं](/info/create-a-tool.html)।
- <!--i:download--> प्रिंट, स्क्रीन या वीडियो के लिए **एक्सपोर्ट करें**। आकार और फ़ॉर्मैट [फ़ाइल एक्सपोर्ट करें](/info/exporting.html) में हैं।
- <!--i:cpu--> [AI असिस्टेंट](/info/collaborating-with-agents.html), [कमांड लाइन](/info/cli.html) या [MCP](/info/mcp.html) से **ऑटोमेट करें**।
