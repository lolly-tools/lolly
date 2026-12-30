# Lolly आर्किटेक्चर

![Lolly आइकन - हरी और सफ़ेद बड़ी लॉलीपॉप कैंडी](/info/icon.svg)

Lolly में एक इंजन, कई शेल और टूल के पैक हैं। इंजन हर फ़ाइल बनाता है, शेल इंजन को एक प्लैटफ़ॉर्म पर चलाता है, और टूल डेटा का फ़ोल्डर है जिसे कोई भी शेल लोड कर सकता है। Lolly क्या करता है और उसे कौन इस्तेमाल करता है, यह जानने के लिए पहले [Lolly कैसे काम करता है](/info/how-lolly-works.html) पढ़ें।

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) इंजन के हर मॉड्यूल का नक्शा देता है और कोड से बनता है। [खतरा मॉडल और भरोसे की सीमाएँ](/info/threat-model.html) इसी आर्किटेक्चर को भरोसे की सीमाओं के रूप में बताता है और वह सूची देता है जिसे इंजन अविश्वसनीय मानता है।

<!--i:eti-layers-->
## समग्र तस्वीर

सबसे ऊपर टूल हैं, जो डेटा हैं। बीच का इंजन किसी प्लेटफ़ॉर्म पर निर्भर नहीं है। नीचे के शेल एक ही अनुबंध लागू करते हैं, और कैटलॉग सामग्री देते हैं।

![टूल साझा इंजन को मैनिफ़ेस्ट, टेम्पलेट और हुक देते हैं। Web, Tauri और टर्मिनल शेल HostV1 क्षमता ब्रिज लागू करते हैं और कैटलॉग से टूल और एसेट पढ़ते हैं।](/info/diagrams/concepts/platform-layers.svg)

जो कुछ शुद्ध डेटा और Handlebars में लिखा जा सकता है, वह **इंजन** में आता है। जो कुछ DOM, फ़ाइलसिस्टम, नेटवर्क या ब्राउज़र या ऑपरेटिंग सिस्टम के किसी API को छूता है, वह **होस्ट** में आता है, जो ब्रिज का शेल वाला पक्ष है। इंजन ओपन सोर्स है। किसी एक ब्रांड से जुड़ी कोई चीज़ इंजन में नहीं जाती।

<!--i:eti-folder-shared-->
## रिपॉज़िटरी की संरचना

Lolly एक रिपॉज़िटरी है। नीचे दी गई हर डायरेक्टरी सामान्य डायरेक्टरी है, सिवाय `brands/suse` के: SUSE टूल पैक और कैटलॉग वाला एक **निजी** git सबमॉड्यूल, जिसे सार्वजनिक क्लोन नहीं लाता। कंटेंट प्रोफ़ाइल (`profiles.json`) तय करता है कि बिल्ड कौन से पैक पढ़ता है। हर प्रक्रिया अपना प्रोफ़ाइल खुद तय करती है और कोई वैश्विक स्विच नहीं है। [बिल्ड गाइड](/info/build-guide.html) में क्लोन कमांड और निजी पैक के भीतर बदलाव कमिट करने का तरीका है।

| डायरेक्टरी | इसमें क्या है |
|---|---|
| `engine/` | किसी प्लेटफ़ॉर्म पर निर्भर न रहने वाला कोर: लोडर, रनटाइम, इनपुट, टेम्पलेट, URL मोड, इकाइयाँ और फ़ॉर्मैट मॉड्यूल |
| `shells/` | वेब ऐप, Tauri के डेस्कटॉप और मोबाइल ऐप, CLI, TUI और ब्राउज़र एक्सटेंशन |
| `packages/` | टूल बनाने वालों का SDK (`@lolly-tools/core`), Node शेल के साझा हिस्से, डॉक्स रेंडरर और दूसरी चीज़ें |
| `community/` | किसी ब्रांड से न जुड़े टूल, और साझा इमोजी पैक |
| `brands/` | ब्रांड पैक: `lolly-demo` (Lolly Demo, वह डिज़ाइन सिस्टम जिस पर lolly.tools चलता है), `lolly-start` (खाली शुरुआती पैक) और निजी `suse` |
| `services/` | वैकल्पिक MCP, प्रमाणपत्र और Penpot सेवाएँ, और उनका साझा सर्वर कोड |
| `schemas/` | टूल मैनिफ़ेस्ट, एसेट प्रविष्टियों और एसेट संदर्भों का JSON Schema |
| `scripts/`, `tests/`, `docs/`, `api/` | बिल्ड और कैटलॉग स्क्रिप्ट, इंजन के टेस्ट, ये दस्तावेज़ और जनरेट किए गए सर्वरलेस बंडल |

::: details इंजन और शेल की वे फ़ाइलें जिनसे पहले परिचय होता है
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

::: note रिपॉज़िटरी के रूट में `tools/` या `catalog/` डायरेक्टरी नहीं है
`packages/node-shell/src/content-roots.ts` हर टूल और कैटलॉग को `profiles.json` की मदद से ढूँढता है। असली `tools/` और `catalog/` केवल बिल्ड आउटपुट में लिखे जाते हैं, जैसे `dist/`, RPM पेलोड या कंटेनर इमेज, क्योंकि ब्राउज़र इन्हीं दो पाथ को HTTP से लाता है।
:::

<!--i:eti-monitor-->
## Lolly कहाँ चलता है

हर ऐप में वही इंजन और वही टूल फ़ाइलें हैं।

- **वेब ऐप।** एक प्रोग्रेसिव वेब ऐप। सर्विस वर्कर के टूल और एसेट कैश कर लेने के बाद यह ऑफ़लाइन चलता है। इसे खाता नहीं चाहिए, और स्थिति हर डिवाइस के IndexedDB में रहती है। एक ही रिस्पॉन्सिव लेआउट डेस्कटॉप और फ़ोन, दोनों पर चलता है। फ़ोन पर कंट्रोल एक शीट में आ जाते हैं और एक्सपोर्ट के कंट्रोल तैरते बटन से खुलते हैं।
- **डेस्कटॉप और मोबाइल ऐप।** उसी वेब ऐप के Tauri पैकेज, नेटिव फ़ाइल डायलॉग, फ़ाइलसिस्टम में रखी स्थिति और पूरे ऑफ़लाइन उपयोग के साथ।
- **CLI।** `lolly <tool-id> --input=value --output=file.png` वही इंजन हेडलेस DOM में लोड करता है और फ़ाइल लिखता है। यह दूसरे रास्ते से चलने वाला URL मोड ही है। [CLI](/info/cli.html) देखें।
- **TUI।** पूरी स्क्रीन वाला टर्मिनल ऐप, जो मुख्यतः कीबोर्ड से चलता है। यह CLI का ब्रिज इस्तेमाल करता है और सहेजे सेशन डिस्क पर रखता है: डेस्कटॉप ऐप इंस्टॉल हो तो उसके फ़ोल्डर में, नहीं तो `~/.lolly` में। सीमित दायरे वाला हेडलेस ब्राउज़र यह तभी शुरू करता है जब किसी फ़ॉर्मैट को चाहिए। [TUI](/info/tui.html) देखें।

![डेस्कटॉप का स्प्लिट व्यू: बाईं ओर मैनिफ़ेस्ट से बने नियंत्रण, दाईं ओर लाइव कैनवास](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

फ़ोन की चौड़ाई पर नियंत्रण शीट ऊपर होती है और प्रीव्यू स्क्रीन भर लेता है।

![430px चौड़ी स्क्रीन पर ऑडियोग्राम: ऊपर नियंत्रण शीट, नीचे तैयार चौकोर आर्टवर्क और फ़्लोटिंग एक्सपोर्ट पिल](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

वेब ऐप में **बैच** (`#/batch`, `shells/web/src/pro/`) भी है: स्प्रेडशीट जैसा ग्रिड, जो एक या कई टूल की बहुत सी पंक्तियाँ एक साथ रेंडर करता है। [Lolly Batch और Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design) देखें। Lolly जो कुछ कर सकता है, उसकी सूची **सेटिंग्स → क्षमताएँ** में है।

![Batch ग्रिड में कमरों के चार साइनबोर्ड, हर पंक्ति में एक](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## आर्किटेक्चर की प्रतिबद्धताएँ

ये निर्णय तय हैं। कोडबेस का हर दूसरा निर्णय इन पर निर्भर है, इसलिए इनमें से किसी एक को बदलना बड़ा काम है।

### 1. घोषणात्मक टूल, ज़रूरत पड़ने पर निर्देशात्मक कोड का विकल्प

टूल में मैनिफ़ेस्ट (`tool.json`), टेम्पलेट (`template.html`) और वैकल्पिक `hooks.js` होते हैं। **मैनिफ़ेस्ट इनपुट घोषित करता है**। इनपुट कभी टेम्पलेट के Handlebars टोकन से अनुमानित नहीं होते। अधिकतर टूल केवल मैनिफ़ेस्ट और टेम्पलेट होते हैं, इसलिए डेवलपर न होने पर भी उन्हें बनाया जा सकता है।

![Street Map का साइडबार: Place सेक्शन खुला है, शहर के फ़ील्ड और सहेजे गए व्यू के साथ, नीचे पाँच और सेक्शन बंद हैं, हर एक मैनिफ़ेस्ट से बना](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

जो टूल मान निकालते हैं, जैसे QR एन्कोडिंग या चार्ट का आकार, वे हुक जोड़ते हैं: नाम वाले लाइफ़साइकल फ़ंक्शन, जिन्हें रनटाइम कैपेबिलिटी ब्रिज देकर कॉल करता है। हुक पोर्टेबिलिटी का अनुबंध हैं, सुरक्षा सैंडबॉक्स नहीं। वे तय समय-सीमा में चलते हैं। जिन टूल के हुक के बारे में साबित हो चुका है कि वे पेज के ग्लोबल पर निर्भर नहीं, वे `isolate: true` रखते हैं और Worker में चलते हैं। लाइफ़साइकल और समय-सीमाएँ [टूल हुक](/info/tool-hooks.html) में हैं। [खतरा मॉडल](/info/threat-model.html) बताता है कि पेज के भीतर चलने वाला एक्ज़िक्यूटर क्या रोकता है और क्या नहीं।

### 2. टूल और एसेट डेटा हैं, बंडल किया कोड नहीं

वेब और Tauri ऐप शुरू होते समय टूल और एसेट कैटलॉग लाते हैं, उन्हें कैश करते हैं और कैश की गई सामग्री के साथ काम करते हैं। नए टूल या एसेट के लिए ऐप की नई रिलीज़ की ज़रूरत नहीं होती। एसेट के बाइट्स का SHA-256 चेकसम जाँचा जाता है। एसेट का `id` और `version` तय करते हैं कि कैश कब अमान्य होगा।

### 3. क्षमता ब्रिज ही एकमात्र API है जो टूल को दिखता है

टूल अपने टेम्पलेट के बाहर DOM को कभी नहीं छूते, सीधे `fetch` कभी कॉल नहीं करते और फ़ाइलसिस्टम कभी नहीं पढ़ते। वे संस्करण वाले `host.*` मेथड कॉल करते हैं। अनुबंध टूल लेखक के SDK `@lolly-tools/core` में `packages/core/src/host-v1.ts` में परिभाषित है। तीसरा पक्ष इंजन पर निर्भर हुए बिना SDK के आधार पर निर्माण कर सकता है। `engine/src/bridge/host-v1.ts` इसके टाइप दोबारा एक्सपोर्ट करता है।

| आवश्यक API | यह क्या करता है |
|---|---|
| `host.profile` | उपयोगकर्ता का विवरण; `bindToProfile` से इनपुट पहले से भरता है |
| `host.assets` | कैटलॉग क्वेरी, एसेट ढूँढ़ना और होस्ट का पिकर |
| `host.state` | इनपुट स्लॉट सहेजना और लोड करना: वेब पर IndexedDB, Tauri में फ़ाइलसिस्टम, CLI में मेमोरी |
| `host.clipboard` | प्लेटफ़ॉर्म के फ़ॉलबैक विकल्पों के साथ क्लिपबोर्ड पर टेक्स्ट या इमेज लिखना |
| `host.export` | रेंडर लक्ष्य को रैस्टराइज़ या सीरियलाइज़ करना और डिवाइस पर फ़ाइल बदलने का रास्ता |
| `host.log` | स्तरों के अनुसार होस्ट में लॉग लिखना |

बाकी हर API वैकल्पिक है और क्षमता जोड़ता है: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` और कई दूसरे। मैनिफ़ेस्ट का `requires` उन वैकल्पिक API की सूची है जिन्हें उसके हुक बिना जाँचे कॉल करते हैं। जिस होस्ट में इनमें से कोई न हो, वह टूल को नहीं खोलता। बाकी के लिए हुक खुद जाँचते हैं कि सुविधा है या नहीं। कुछ को, जैसे `recorder`, डिवाइस की ऐसी क्षमता भी चाहिए जिसे टूल घोषित करता है। पूरी सूची `packages/core/src/host-v1/apis.ts` में है और हर एक का विवरण [होस्ट API](/info/host-api.html) में। मेथड जोड़ना माइनर संस्करण है। किसी मेथड को हटाना या बदलना मेजर संस्करण है, और v2 आने पर भी v1 चलता रहता है।

### 4. एसेट id स्थायी हैं

`lolly/logo/primary` एक अनुबंध है। प्रकाशित होने के बाद id कभी नहीं बदलता और कभी दोबारा इस्तेमाल नहीं होता। बाइट में बदलाव से एसेट प्रविष्टि का `version` बढ़ता है। प्रतिस्थापन पर `deprecated: true` और वैकल्पिक रूप से `replacedBy` सेट होता है। मौजूदा संदर्भों से एसेट हमेशा मिलते हैं, इसलिए सहेजे सत्र और साझा लिंक वर्षों तक काम करते रहते हैं।

### 5. URL मोड एक मुख्य सुविधा है

हर इनपुट को URL पैरामीटर के रूप में लिखा जा सकता है, इसलिए लिंक ही तैयार फ़ाइल है:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![बड़े अक्षरों वाला उद्धरण कार्ड: Six voices, one room, no amplification, श्रेय Phase को](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

पैरामीटर बदलें और अलग फ़ाइल मिलेगी। इस पैलेट में एक शुरुआती रंग, रंगों का सामंजस्य और चरणों की संख्या है:

![चार रंगतों में नौ शेड, सब एक ही शुरुआती रंग से बने](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI अपने आर्ग्युमेंट से वही URL स्थिति बनाता है और वही पाइपलाइन चलाता है, इसलिए CLI ऐप से अलग नहीं हो सकता। `engine/src/url-mode.ts` URL स्थिति को पार्स और सीरियलाइज़ करता है। आरक्षित नाम (`format`, `width`, `dpi`, `c2pa`, `z` और दूसरे) टूल को कभी नहीं दिए जाते। पूरी सूची [आरक्षित URL पैरामीटर](/info/url-parameters.html) में है। एसेट इनपुट `id` से दिए जाते हैं और टेम्पलेट भरने से पहले `host.assets.get()` से मिलते हैं।

### 6. स्टोरेज ब्रिज से होकर जाता है

वेब ऐप IndexedDB इस्तेमाल करता है, Tauri फ़ाइलसिस्टम और CLI मेमोरी। टूल को केवल `host.state.save(slot, data)` और `host.state.load(slot)` दिखते हैं, `localStorage` कभी नहीं। लोग बिना खाते के हर टूल के कई नाम वाले सेशन रख सकते हैं। सारा स्टोरेज ब्रिज से होकर जाता है, इसलिए यह स्थिति पोर्टेबल भी है। `shells/web/src/data-transfer.ts` उसे एक `lolly-backup` फ़ाइल के रूप में एक्सपोर्ट करता है, जिसे किसी भी दूसरे इंस्टॉल पर इंपोर्ट किया जा सकता है ([डेटा ट्रांसफ़र](/info/data-transfer.html))। [Sync](/info/sync.html) वही बंडल व्यक्ति के चुने स्टोरेज पर भेजता है।

### 7. परिपक्वता टैग बताते हैं कि टूल किस स्तर का है

हर मैनिफ़ेस्ट में `status: official | community | experimental` तय होता है। गैलरी इसी के अनुसार क्रम लगाती है। प्रायोगिक टूल के एक्सपोर्ट पर डिफ़ॉल्ट रूप से वॉटरमार्क आता है: रनटाइम उसे चालू करता है, बशर्ते कॉल करने वाला `watermark: false` न दे। डिवाइस पर चलने वाले टूल को छूट है। टीम की अपनी कैटलॉग प्रक्रिया इन टैग के ऊपर चलती है।

### 8. इनपुट के टाइप मैनिफ़ेस्ट में तय होते हैं

इनपुट का एक `type` होता है: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` या `file`। हर टाइप का कंट्रोल होस्ट बनाता है, इसलिए टूल को कंट्रोल का कोड नहीं लिखना पड़ता। किसी भी इनपुट में `bindToProfile` हो सकता है। तीन टाइप सबसे अहम हैं:

- **`asset`**, `filter` और `allowUpload` के साथ, एसेट सिस्टम से जोड़ता है। `allowUpload: false` स्लॉट को लाइब्रेरी के एसेट तक सीमित करता है। यूज़र के अपलोड भी लाइब्रेरी वाला `AssetRef` टाइप ही इस्तेमाल करते हैं।
- **`blocks`** फ़ील्ड का दोहराया जाने वाला समूह है, जो साइड पैनल में संपादित होता है। Agenda, Wayfinding, Diagrams और दूसरे टूल इसे इस्तेमाल करते हैं। रेंडर किए ब्लॉक पर क्लिक करने से उसकी पंक्ति फ़ोकस में आती है।
- **`file`** यूज़र की अपनी फ़ाइल को मेमोरी में रखता है, Lolly Clean और Lolly Pages जैसी डिवाइस पर चलने वाली यूटिलिटी के लिए, और **`vector`** संख्याओं के तय समूह को एक कंट्रोल में जोड़ता है।

### 9. टेम्पलेट में तर्क नहीं होता

टेम्पलेट Handlebars में हैं, इसलिए जो डेवलपर नहीं हैं वे भी इन्हें लिख सकते हैं। `{{x}}` एस्केप करता है, और `{{{x}}}` तभी लगता है जब आप उसे खुद चुनें। तर्क `hooks.js` में रहता है, जहाँ उसकी समीक्षा हो सकती है। कई टेम्पलेट हुक से बने मार्कअप के लिए `{{{` इस्तेमाल करते हैं, इसलिए हर हुक को वह सब एस्केप करना होता है जो वह सौंपता है। हेल्पर हैं `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` और `media`, और साथ वाले `.ics`, `.vcf` और `.csv` टेम्पलेट के लिए `icsStamp`, `rfcText`, `csvCell` और `arrow`। इनका विवरण [टेम्पलेट और रेंडरिंग](/info/tool-rendering.html) में है।

### 10. टूल दूसरे टूल को जोड़ते हैं

टूल दूसरे टूल से इम्पोर्ट किए बिना उसका रेंडर एम्बेड कर सकता है। इंजन इस संयोजन को संभालता है। मैनिफ़ेस्ट `composes: [{ id, tool, inputs }]` घोषित कर सकता है और `{{asset <id>}}` से चाइल्ड को रख सकता है। पोर्टेबल एम्बेड URL (`https://lolly.tools/tool/<id>.svg?…`) चाइल्ड को स्थानीय रूप से रेंडर करता है; Lolly Design इसी तरह लाइव QR कोड या चार्ट रखता है। SVG या PDF पैरेंट में SVG चाइल्ड वेक्टर बना रहता है। चाइल्ड बीच के परिणाम हैं और उन पर कभी वॉटरमार्क या स्टैम्प नहीं लगते। जो शेल चाइल्ड को रेंडर नहीं कर सकता, वह स्लॉट खाली छोड़ता है और पैरेंट फिर भी रेंडर होता है। [संयोजन और ब्रांड ओवरले](/info/tool-composition.html) में विवरण है।

<!--i:eti-scissors-->
## हमने क्या न करने का फैसला किया

- **टेम्पलेट में मनमाना JavaScript नहीं।** तर्क `hooks.js` में रहता है।
- **एसेट सर्वर ज़रूरी नहीं।** लोग ऐप के एसेट व्यू में अपनी फ़ाइलें जोड़ते हैं और काम को सेशन के रूप में आगे देते हैं: इनपुट और सेटिंग के लिए शेयर लिंक, अपलोड भी साथ हों तो `.lolly` फ़ाइल। साझा किया गया सेशन टूल के चयन पैनल में टेम्पलेट बन सकता है। जिस संगठन को नियंत्रित कैटलॉग चाहिए, वह Lolly Work के कैटलॉग, अनुमोदन और नीतियाँ इस्तेमाल कर सकता है, या ब्रांड पैक को git में रखकर वहीं बदलावों की समीक्षा कर सकता है।
- **पहुँच नियंत्रण थोपा नहीं जाता।** खुला ऐप डिफ़ॉल्ट रूप से सार्वजनिक है। परिपक्वता के टैग और वॉटरमार्क ब्रांड के जोखिम को संभालते हैं। टीम चाहे, तो संगठन का साइन-इन, भूमिकाएँ और नीति Lolly Work से मिलती हैं।
- **कोई केंद्रीय डेटाबेस नहीं।** यूज़र की स्थिति हर डिवाइस पर रहती है, और वैकल्पिक Sync उसे व्यक्ति के चुने स्टोरेज पर कॉपी करता है, Lolly के डेटाबेस पर कभी नहीं।
- **टूल और इंजन के बीच साझा कोड नहीं।** इंजन और कम्युनिटी टूल ओपन सोर्स हैं। निजी `brands/suse/` जैसे ब्रांड पैक के अपने टूल और कैटलॉग होते हैं, अपनी शर्तों पर। कोई टूल `engine/` से इंपोर्ट नहीं करता।

<!--i:eti-refresh-->
## एक रेंडर का जीवनचक्र

कोई `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H` खोलता है:

1. **शुरू होना।** वेब ऐप IndexedDB खोलता है, कैपेबिलिटी ब्रिज बनाता है और टूल व एसेट के कैटलॉग सिंक करता है, या ऑफ़लाइन होने पर उन्हें कैश से लोड करता है।
2. **रूट।** पाथ से `qr-code` का टूल व्यू चुना जाता है, और क्वेरी उसके शुरुआती मान देती है।
3. **लोड।** `loadTool` `tool.json` लाता है, उसे स्कीमा से जाँचता है और टेम्पलेट, स्टाइल और हुक लाता है।
4. **लिंक पढ़ना।** `parseUrlState` पैरामीटर को इनपुट के मानों में बदलता है। `?logo=lolly/logo/primary` जैसा एसेट संदर्भ एक अनसुलझा `{ id }` बन जाता है।
5. **रनटाइम शुरू करना।** `createRuntime(tool, host, initialValues)` प्रोफ़ाइल डेटा, डिफ़ॉल्ट और लिंक से इनपुट मॉडल बनाता है, एसेट संदर्भ सुलझाता है, हुक लोड करता है और `onInit` कॉल करता है।
6. **रेंडर।** शेल रनटाइम को सब्सक्राइब करता है, मॉडल से कंट्रोल बनाता है और भरा हुआ टेम्पलेट `#tool-canvas` में लिखता है।
7. **इस्तेमाल।** टाइप करने पर `runtime.setInput` कॉल होता है, जो सीमाएँ लागू करता है, `onInput` कॉल करता है, टेम्पलेट फिर भरता है और दोबारा बनाता है।
8. **एक्सपोर्ट।** **डाउनलोड करें** से `runtime.export(node, format)` कॉल होता है, और शेल का `host.export` फ़ाइल बनाता है: रैस्टर, DOM वॉकर से वेक्टर, PDF, दस्तावेज़ या `schemas/tool.schema.json` का कोई और फ़ॉर्मैट। भौतिक इकाइयाँ हर फ़ॉर्मैट के हिसाब से बदली जाती हैं। जहाँ फ़ॉर्मैट में जगह हो, वहाँ मेटाडेटा और Content Credentials एम्बेड होते हैं। प्रायोगिक टूल का वॉटरमार्क होस्ट लगाता है, टूल नहीं। एक्सपोर्ट के चरण का विवरण [टेम्पलेट और रेंडरिंग](/info/tool-rendering.html) और [फ़ाइल एक्सपोर्ट करें](/info/exporting.html) में है।

![?options से खुलने वाला एक्सपोर्ट पैनल: फ़ाइल का नाम और फ़ॉर्मैट, आकार, और फ़ाइल लिखने वाले बटन](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

यही जीवनचक्र Tauri में और हेडलेस DOM के साथ CLI में चलता है, जहाँ आउटपुट फ़ाइल या stdout में जाता है।

<!--i:eti-stamp-->
## लाइसेंस

कोड, जिसमें `engine/`, `shells/`, `services/`, `schemas/` और दस्तावेज़ जनरेटर शामिल हैं, MPL-2.0 के तहत एक सार्वजनिक रिपॉज़िटरी, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly), में है। दस्तावेज़ों का लेखन CC BY-SA 4.0 के तहत है। हर ब्रांड पैक की अपनी शर्तें उसके `NOTICE.md` में हैं: कम्युनिटी टूल MPL-2.0 के तहत हैं, और निजी SUSE पैक SUSE की संपत्ति है। लाइसेंस की पूरी जानकारी [परिचय](/info/about.html) में है।
