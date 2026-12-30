# डिप्लॉयमेंट

Lolly को Kubernetes, एक सर्वर, क्लाउड खाते, YunoHost या स्टैटिक होस्ट पर चलाएँ। [lolly.tools](https://lolly.tools/) के ऐप को किसी सेटअप की ज़रूरत नहीं, इसलिए डिप्लॉय तब करें जब आपको अपना पता, डिज़ाइन सिस्टम या साझा वर्कस्पेस चाहिए।

## आप दो चीज़ें चला सकते हैं

- ![Lolly गैलरी में डिज़ाइन टूल](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lolly वेब ऐप](/info/deployment.html)** किसी भी वेब सर्वर पर स्टैटिक फ़ाइलें। हर व्यक्ति का काम उसके ब्राउज़र में रहता है।
- ![Lolly Work कंसोल का Overview पेज](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** वही ऐप, सर्वर के साथ: साइन-इन, साझा प्रोजेक्ट, ब्रांड लाइब्रेरी, अनुमोदन और सर्वर एक्सपोर्ट।

## आपके पास जो है, उसे चुनें

::: cards
- <!--i:eti-hexagon--> **[Kubernetes और Rancher](/info/work-platform-deployment.html)** चाहिए: क्लस्टर, PostgreSQL और पहचान प्रदाता। मिलता है: हस्ताक्षरित Helm चार्ट से Lolly Work।
- <!--i:eti-monitor--> **[एक सर्वर](/info/work-ready-made-package.html)** चाहिए: Docker वाली Linux मशीन और डोमेन। मिलता है: HTTPS और पासवर्ड साइन-इन के साथ Lolly Work।
- <!--i:eti-layers--> **[AWS या MulgaDC Spinifex](/info/work-aws-compatible.html)** चाहिए: ऐसा खाता जो सर्वर बना सके। मिलता है: क्लस्टर या एक वर्चुअल मशीन पर Lolly Work।
- <!--i:eti-globe--> **[UpCloud या Evroc](/info/work-cloud-deployment.html)** चाहिए: खाता और OpenTofu या Terraform। मिलता है: नया सर्वर और फ़ायरवॉल, Lolly Work के लिए तैयार।
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** चाहिए: YunoHost सर्वर और पूरा डोमेन। मिलता है: आपके YunoHost खातों से साइन-इन वाला Lolly Work।
- <!--i:eti-file--> **[स्टैटिक होस्ट](/info/deployment.html#build-the-files)** चाहिए: कोई भी वेब सर्वर या CDN। मिलता है: केवल वेब ऐप, ऑनलाइन या आपके फ़ायरवॉल के पीछे।
:::

क्लस्टर पर केवल वेब ऐप के लिए [वेब ऐप का अपना चार्ट](/info/build-kubernetes.html) इस्तेमाल करें। डेस्कटॉप और मोबाइल ऐप बाँटने के लिए [आपके डिवाइस पर Lolly](/info/install.html) से शुरू करें।

## पहले Lolly Work आज़माएँ

::: cards
- <!--i:eti-eye--> **[सार्वजनिक डेमो](/info/start/what-lolly-work-does-today.html#try-the-demo)** अपने ब्राउज़र में नमूना मार्केटर या एडमिन के रूप में साइन इन करें।
- <!--i:eti-hexagon--> **[एक Helm कमांड](/info/work-platform-deployment.html#try-it-with-one-command)** आपके क्लस्टर पर एडमिन कंसोल, नमूना लोगों के साथ और बिना डेटाबेस के।
- <!--i:eti-cpu--> **[आपका अपना कंप्यूटर](/info/work-install.html#1-try-it-on-your-computer)** Node के साथ, सोर्स से स्थानीय कॉपी।
:::

## इंस्टॉल के बाद

::: cols
## इंस्टेंस कॉन्फ़िगर करें

- [पहली सेटिंग](/info/work-customer-setup.html)
- [हर सेटिंग](/info/work-configuration.html)
- [सिंगल साइन-ऑन और SCIM](/info/work-enterprise-identity.html)
- [हस्ताक्षरित एक्सपोर्ट](/info/work-c2pa.html)
- [बाहरी सेवाएँ जिन तक ऐप पहुँच सकता है](/info/connector-origins.html)

## चालू रखें

- [अपग्रेड, बैकअप और रिकवरी](/info/work-operations.html)
- [मेट्रिक्स और अलर्ट](/info/work-metrics.html)
- [उपयोग के डैशबोर्ड](/info/work-telemetry.html)
- [सामने CDN](/info/work-edge-cdn.html)
- [ऑडिट लॉग](/info/work-audit.html)

## जाँचें और बिल्ड करें

- [हर पैकेज किन जाँचों से गुज़रा है](/info/work-official-installations.html)
- [हिस्से आपस में कैसे जुड़ते हैं](/info/work-deployment.html)
- [प्रोडक्शन से पहले जाँचें](/info/work-production-readiness.html)
- [ऐप खुद बिल्ड करें](/info/build-guide.html)
:::
