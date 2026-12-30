// SPDX-License-Identifier: MPL-2.0
/**
 * The small words of a question, per language: articles, pronouns, prepositions and the
 * question words themselves. Ask ranks a section by how many of the question's words it
 * has, so "wie erstelle ich einen QR-Code" used to open the page with the most "ich"
 * and "einen" in its text. English has its own list in retrieve.ts, which every language uses as well,
 * and the particles of Japanese and Chinese are dropped when the question is split into
 * words (lib/search/words.ts).
 *
 * A word is listed only when it says nothing about the subject in that language. The
 * lists are written as people write them and folded here, exactly as a question is.
 */
import type { Lang } from '../../i18n.ts';
import { fold } from '../search/match.ts';

const WORDS: Partial<Record<Lang, string>> = {
  es: 'cómo como qué que cuál cuándo dónde donde quién por para con sin en de del al a el la los las lo un una unos unas y o u es son está están ser hay puedo puede pueden quiero necesito hacer hago mi mis tu su sus me se te si más este esta esto',
  de: 'wie was wo wann warum welche welcher welches wer kann können könnte soll muss möchte will ich mir mich du wir man es der die das den dem des ein eine einen einem einer und oder in im an am auf aus mit ohne von vom zu zum zur für bei nach über ist sind wird werden mein meine meinen meiner dieser diese dieses gibt mache machen mach macht erstelle erstellen füge hinzu hinzufügen',
  fr: 'comment que quoi quel quelle quels quelles où quand pourquoi qui est-ce est sont puis-je peut peux je tu il on nous vous veux voudrais faire fais un une des le la les l du de d au aux et ou en dans sur sous avec sans pour par mon ma mes votre vos ce cette ces se me y a',
  pt: 'como que o qual quais quando onde quem porque por para com sem em no na nos nas de do da dos das ao à a os as um uma uns umas e ou é são está ser há posso pode podem quero preciso fazer faço meu minha meus minhas seu sua me se este esta isto',
  it: 'come che cosa quale quali quando dove chi perché è sono può posso possono voglio vorrei fare faccio un uno una il lo la i gli le l di del della dei delle a al alla in nel nella su sul con senza per da dal e o mio mia miei mie si mi questo questa',
  nl: 'hoe wat waar wanneer waarom welke wie kan kunnen moet wil ik mij me je we een de het en of in op aan met zonder van voor naar bij uit is zijn wordt mijn deze dit dat er te om maak maken doe doen voeg toe toevoegen',
  sv: 'hur vad var när varför vilken vilka vem kan ska vill jag mig du vi man en ett den det de och eller i på av med utan från för till om är finns blir min mitt mina gör göra denna detta att',
  no: 'hvordan hva hvor når hvorfor hvilken hvilke hvem kan skal vil jeg meg du vi man en et ei den det de og eller i på av med uten fra for til om er finnes blir min mitt mine gjør gjøre denne dette å',
  ro: 'cum ce care când unde cine de la pe în din cu fără pentru prin un o unei unui al a ai ale și sau este sunt e pot poate vreau fac face eu îmi mă să se mea meu mele mei acest această acestui',
  pl: 'jak co jaki jaka jakie który która które kiedy gdzie kto dlaczego czy mogę można może chcę zrobić robić ja mi się w we z ze na do od dla po o u i oraz lub albo jest są być mój moja moje moich ten ta to tego bez',
  cs: 'jak co jaký jaká jaké který která které kdy kde kdo proč mohu můžu může lze chci udělat dělat já mi se si v ve z ze na do od pro po o u a i nebo je jsou být můj moje moji ten ta to toho bez',
  tr: 'nasıl ne neden niçin hangi nerede nereden nereye zaman kim mı mi mu mü ve veya ya da ile için bir bu şu o ben benim bana var yok olur olarak yapabilirim yapılır yaparım yapmak edebilirim edilir istiyorum gibi',
  vi: 'làm thế nào sao cách để gì là có thể không tôi của và hoặc hay một các những cho với trong trên từ đến ở đâu khi ai nào được bị này đó muốn tại',
  id: 'bagaimana apa apakah mana kapan mengapa kenapa siapa cara untuk dengan tanpa di ke dari pada dan atau adalah ini itu yang saya aku kami bisa dapat ingin mau sebuah suatu saja agar buat membuat menambahkan',
  ms: 'bagaimana apa apakah mana bila mengapa kenapa siapa cara untuk dengan tanpa di ke dari pada dan atau ialah adalah ini itu yang saya aku kami boleh dapat ingin mahu sebuah suatu sahaja supaya buat membuat menambah',
  tl: 'paano ano alin saan kailan bakit sino ang ng sa mga na at o ay ko ako akin aking ito iyon para may mayroon pwede puwede maaari ba gusto kong isang gumawa gawin',
  hi: 'कैसे क्या कब कहाँ कहां क्यों कौन कौनसा किस का की के को में से पर और या है हैं हूँ हूं मैं मेरा मेरी मेरे मुझे हम यह वह एक करें करूँ करूं करना कर सकता सकती सकते बनाएं लिए साथ',
  bn: 'কীভাবে কিভাবে কী কি কখন কোথায় কেন কে কোন এর এবং বা ও আমি আমার আমাকে আমরা এটি এই সেই একটি একটা করব করতে করা করে পারি পারে হয় আছে জন্য সাথে থেকে দিয়ে',
  ur: 'کیسے کیا کب کہاں کیوں کون کونسا کس کا کی کے کو میں سے پر اور یا ہے ہیں ہوں میرا میری میرے مجھے ہم یہ وہ ایک کریں کروں کرنا کر سکتا سکتی سکتے لیے ساتھ',
  ar: 'كيف كيفية ما ماذا متى أين لماذا من هل أي في على إلى عن مع بدون أن إن هو هي هذا هذه ذلك التي الذي أنا لي أريد يمكن يمكنني أستطيع يمكنك و أو ثم كل أصنع أنشئ أعمل أضيف',
  ko: '어떻게 무엇 무엇을 뭐 언제 어디 어디서 어디에 왜 누가 누구 어떤 어느 나는 내 제 저는 이 그 저 및 또는 수 있나요 있습니까 있어요 하나요 합니까 방법 방법은 방법을 하는 싶어요 위해 만들려면 만들고 만드는 만들 만들기',
  bg: 'как какво какъв каква какви кой коя кое кои кога къде защо дали мога може могат искам да се си ме ми аз на в във с със от до за по при и или е са съм този тази това без има правя направя',
  uk: 'як що який яка яке які коли де куди чому хто чи можу можна може хочу зробити робити я мені мій моя моє мої в у на з із зі до від для по про при і й та або є це цей ця без',
};

const cache = new Map<Lang, ReadonlySet<string>>();

/** The words to leave out of a question asked in `lang`, folded. */
export function questionWords(lang: Lang): ReadonlySet<string> {
  let words = cache.get(lang);
  if (!words) { words = new Set((WORDS[lang] ?? '').split(' ').filter(Boolean).map(fold)); cache.set(lang, words); }
  return words;
}
