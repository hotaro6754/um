import type { LangCode } from "./types.ts";

export type Language = { code: LangCode; english: string; sarvam: string; script: string };

/** Each of these is spoken mixed with English, the way students really talk. */
export const LANGUAGES: Language[] = [
  { code: "te", english: "Telugu", sarvam: "te-IN", script: "Telugu" },
  { code: "hi", english: "Hindi", sarvam: "hi-IN", script: "Devanagari" },
  { code: "ta", english: "Tamil", sarvam: "ta-IN", script: "Tamil" },
  { code: "kn", english: "Kannada", sarvam: "kn-IN", script: "Kannada" },
  { code: "ml", english: "Malayalam", sarvam: "ml-IN", script: "Malayalam" },
  { code: "mr", english: "Marathi", sarvam: "mr-IN", script: "Devanagari" },
  { code: "or", english: "Odia", sarvam: "od-IN", script: "Odia" },
  { code: "bn", english: "Bengali", sarvam: "bn-IN", script: "Bengali" },
  { code: "gu", english: "Gujarati", sarvam: "gu-IN", script: "Gujarati" },
  { code: "pa", english: "Punjabi", sarvam: "pa-IN", script: "Gurmukhi" },
  { code: "en", english: "English", sarvam: "en-IN", script: "Latin" },
];

export const lang = (code: LangCode) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES.at(-1)!;
export const isLang = (x: unknown): x is LangCode => LANGUAGES.some((l) => l.code === x);
/** "Telugu + English", or just "English". */
export const mix = (code: LangCode) => (code === "en" ? "English" : `${lang(code).english} + English`);

/** How to write in the student's language. One rule for every line the app makes up, so all three talk alike. */
export const style = (code: LangCode) => code === "en"
  ? "Write in simple spoken English."
  : `Write the way young people in India really speak ${lang(code).english}: ${lang(code).english} grammar and everyday words in ${lang(code).script} script, with every technical or common English word (like data, energy, example, project, water, result) kept in English letters. Never use a bookish ${lang(code).english} word where people would say the English one. Never write ${lang(code).english} in English letters.`;

const POLITE: Partial<Record<LangCode, string>> = { te: "మీరు", hi: "आप", ta: "நீங்கள்", kn: "ನೀವು", ml: "നിങ്ങൾ", mr: "तुम्ही", or: "ଆପଣ", bn: "আপনি", gu: "તમે", pa: "ਤੁਸੀਂ" };
/** The examiner is strict, and speaks to them with respect. */
export const polite = (code: LangCode) => `${style(code)}${POLITE[code] ? ` Say "you" only in the respectful way: ${POLITE[code]}, with the verb forms that go with it, never the informal way.` : ""}`;

const FRIEND: Partial<Record<LangCode, string>> = { te: "నువ్వు", hi: "तुम", ta: "நீ", kn: "ನೀನು", ml: "നീ", mr: "तू", or: "ତୁମେ", bn: "তুমি", gu: "તું", pa: "ਤੂੰ" };
/** Bun is a close friend. Without this he sometimes turns formal. */
export const friendly = (code: LangCode) => `${style(code)}${FRIEND[code] ? ` Always say "you" the way close friends do: ${FRIEND[code]}, with the verb forms that go with it, never the formal way.` : ""}`;

/** Lines that never change, so they are written once by hand. */
type Phrases = { /** Bun is not sure that this is true. */ doubt: (said: string) => string; /** His question about a mistake, when no other one is good enough. It only uses their own words. */ why: (said: string) => string; /** When a fact check stopped his answer twice. */ unsure: string; tell: string; bun: (title: string) => string; teach: string; got: string; lost: string };
const PHRASES: Record<LangCode, Phrases> = {
  en: { doubt: (x) => `I’m not sure about this: “${x}”. Why is that so?`, why: (x) => `You said “${x}”. Why do you think so?`, unsure: "I'm not sure about that one. Please check it in your textbook.", tell: "What do you want to talk about today? Say it any way it comes out.", bun: (t) => `What is ${t}? Tell me simply.`, teach: "Teach me something new!", got: "So here’s what I got.", lost: "I’m still lost. Can you start again, slowly?" },
  te: { doubt: (x) => `నాకు దీని గురించి ఒక doubt ఉంది: “${x}”. అలా ఎందుకు అవుతుంది?`, why: (x) => `మీరు “${x}” అని చెప్పారు. అలా ఎందుకు అనుకుంటున్నారు?`, unsure: "దీని గురించి నాకు ఖచ్చితంగా తెలియదు. మీ textbook లో ఒకసారి check చేయండి.", tell: "ఈరోజు ఏ topic గురించి చెప్తారు? ఎలా వస్తే అలా చెప్పండి, English కలిపినా పర్వాలేదు.", bun: (t) => `${t} అంటే ఏంటి? Simple గా చెప్పు.`, teach: "నాకు ఏదైనా కొత్త విషయం నేర్పించు!", got: "నాకు అర్థమైంది ఇది.", lost: "నాకు ఇంకా అర్థం కాలేదు. మళ్ళీ మొదటి నుంచి, మెల్లగా చెప్తావా?" },
  hi: { doubt: (x) => `मुझे इसमें थोड़ा doubt है: “${x}”। ऐसा क्यों होता है?`, why: (x) => `आपने कहा “${x}”। आपको ऐसा क्यों लगता है?`, unsure: "इसके बारे में मुझे पक्का नहीं पता। अपनी textbook में एक बार check कर लीजिए।", tell: "आज किस topic के बारे में बताएँगे? जैसे आए वैसे बोलिए, English मिलाना ठीक है।", bun: (t) => `${t} क्या होता है? Simple करके बताओ।`, teach: "मुझे कुछ नया सिखाओ!", got: "मुझे ये समझ आया।", lost: "मुझे अभी भी समझ नहीं आया। फिर से, धीरे धीरे बताओगे?" },
  ta: { doubt: (x) => `எனக்கு இதுல ஒரு doubt இருக்கு: “${x}”. ஏன் அப்படி நடக்குது?`, why: (x) => `நீங்கள் “${x}” என்று சொன்னீர்கள். ஏன் அப்படி நினைக்கிறீர்கள்?`, unsure: "இது பத்தி எனக்கு உறுதியா தெரியல. உங்க textbook ல ஒரு தடவை check பண்ணுங்க.", tell: "இன்று எந்த topic பற்றி சொல்லப் போகிறீர்கள்? எப்படி வருகிறதோ அப்படியே சொல்லுங்கள், English கலந்தாலும் பரவாயில்லை.", bun: (t) => `${t} என்றால் என்ன? Simple ஆக சொல்லு.`, teach: "எனக்கு ஏதாவது புதுசா சொல்லிக் கொடு!", got: "எனக்குப் புரிந்தது இது.", lost: "எனக்கு இன்னும் புரியவில்லை. மறுபடியும் மெதுவாக சொல்கிறாயா?" },
  kn: { doubt: (x) => `ನನಗೆ ಇದರಲ್ಲಿ ಒಂದು doubt ಇದೆ: “${x}”. ಯಾಕೆ ಹಾಗೆ ಆಗುತ್ತದೆ?`, why: (x) => `ನೀವು “${x}” ಅಂತ ಹೇಳಿದ್ದೀರಿ. ನಿಮಗೆ ಯಾಕೆ ಹಾಗೆ ಅನಿಸುತ್ತದೆ?`, unsure: "ಇದರ ಬಗ್ಗೆ ನನಗೆ ಖಚಿತವಾಗಿ ಗೊತ್ತಿಲ್ಲ. ನಿಮ್ಮ textbook ನಲ್ಲಿ ಒಮ್ಮೆ check ಮಾಡಿ.", tell: "ಇವತ್ತು ಯಾವ topic ಬಗ್ಗೆ ಹೇಳುತ್ತೀರಿ? ಹೇಗೆ ಬರುತ್ತದೋ ಹಾಗೆ ಹೇಳಿ, English ಸೇರಿಸಿದರೂ ಪರವಾಗಿಲ್ಲ.", bun: (t) => `${t} ಅಂದರೆ ಏನು? Simple ಆಗಿ ಹೇಳು.`, teach: "ನನಗೆ ಏನಾದರೂ ಹೊಸದು ಕಲಿಸು!", got: "ನನಗೆ ಅರ್ಥವಾಗಿದ್ದು ಇದು.", lost: "ನನಗೆ ಇನ್ನೂ ಅರ್ಥವಾಗಿಲ್ಲ. ಮತ್ತೆ ಮೊದಲಿಂದ, ನಿಧಾನವಾಗಿ ಹೇಳುತ್ತೀಯಾ?" },
  ml: { doubt: (x) => `എനിക്ക് ഇതിൽ ഒരു doubt ഉണ്ട്: “${x}”. എന്തുകൊണ്ടാണ് അങ്ങനെ?`, why: (x) => `നിങ്ങൾ “${x}” എന്ന് പറഞ്ഞു. എന്തുകൊണ്ടാണ് അങ്ങനെ തോന്നുന്നത്?`, unsure: "ഇതിനെക്കുറിച്ച് എനിക്ക് ഉറപ്പില്ല. നിങ്ങളുടെ textbook-ൽ ഒന്ന് check ചെയ്യൂ.", tell: "ഇന്ന് ഏത് topic നെക്കുറിച്ചാണ് പറയുന്നത്? വരുന്നതുപോലെ പറയൂ, English ചേർത്താലും കുഴപ്പമില്ല.", bun: (t) => `${t} എന്നാൽ എന്താ? Simple ആയി പറഞ്ഞുതാ.`, teach: "എനിക്ക് പുതിയ എന്തെങ്കിലും പഠിപ്പിച്ചുതാ!", got: "എനിക്ക് മനസ്സിലായത് ഇതാണ്.", lost: "എനിക്ക് ഇപ്പോഴും മനസ്സിലായില്ല. ഒന്നുകൂടി പതുക്കെ പറയാമോ?" },
  mr: { doubt: (x) => `मला यात थोडा doubt आहे: “${x}”. असं का होतं?`, why: (x) => `तुम्ही “${x}” असं म्हणालात. तुम्हाला असं का वाटतं?`, unsure: "याबद्दल मला नक्की माहीत नाही. तुमच्या textbook मध्ये एकदा check करा.", tell: "आज कोणत्या topic बद्दल सांगणार? जसं येईल तसं बोला, English मिसळलं तरी चालेल.", bun: (t) => `${t} म्हणजे काय? Simple करून सांग.`, teach: "मला काहीतरी नवीन शिकव!", got: "मला हे समजलं.", lost: "मला अजून समजलं नाही. पुन्हा पहिल्यापासून, हळू सांगशील का?" },
  or: { doubt: (x) => `ମୋର ଏଥିରେ ଗୋଟେ doubt ଅଛି: “${x}”। ଏମିତି କାହିଁକି ହୁଏ?`, why: (x) => `ଆପଣ “${x}” ବୋଲି କହିଲେ। ଆପଣଙ୍କୁ ଏମିତି କାହିଁକି ଲାଗୁଛି?`, unsure: "ଏହା ବିଷୟରେ ମୁଁ ନିଶ୍ଚିତ ନୁହେଁ। ଆପଣଙ୍କ textbook ରେ ଥରେ check କରନ୍ତୁ।", tell: "ଆଜି କେଉଁ topic ବିଷୟରେ କହିବେ? ଯେମିତି ଆସୁଛି ସେମିତି କୁହନ୍ତୁ, English ମିଶାଇଲେ ବି ଚଳିବ।", bun: (t) => `${t} ମାନେ କ’ଣ? Simple କରି କୁହ।`, teach: "ମୋତେ କିଛି ନୂଆ ଶିଖାଅ!", got: "ମୁଁ ଏହା ବୁଝିଲି।", lost: "ମୁଁ ଏବେ ବି ବୁଝିପାରିଲି ନାହିଁ। ପୁଣି ଥରେ ଧୀରେ ଧୀରେ କହିବ?" },
  bn: { doubt: (x) => `আমার এটা নিয়ে একটু doubt আছে: “${x}”। এমন কেন হয়?`, why: (x) => `আপনি বলেছেন “${x}”। আপনার এমন কেন মনে হয়?`, unsure: "এটা নিয়ে আমি নিশ্চিত নই। আপনার textbook এ একবার check করে নিন।", tell: "আজ কোন topic নিয়ে বলবেন? যেভাবে আসে সেভাবেই বলুন, English মেশালেও চলবে।", bun: (t) => `${t} মানে কী? Simple করে বলো।`, teach: "আমাকে নতুন কিছু শেখাও!", got: "আমি এটা বুঝলাম।", lost: "আমি এখনও বুঝতে পারিনি। আবার প্রথম থেকে, আস্তে আস্তে বলবে?" },
  gu: { doubt: (x) => `મને આમાં થોડો doubt છે: “${x}”. એવું કેમ થાય છે?`, why: (x) => `તમે કહ્યું “${x}”. તમને એવું કેમ લાગે છે?`, unsure: "આના વિશે મને પાકી ખબર નથી. તમારી textbook માં એક વાર check કરી લો.", tell: "આજે કયા topic વિશે કહેશો? જેમ આવે તેમ બોલો, English ભેળવો તો પણ ચાલશે.", bun: (t) => `${t} એટલે શું? Simple કરીને સમજાવ.`, teach: "મને કંઈક નવું શીખવ!", got: "મને આ સમજાયું.", lost: "મને હજી સમજાયું નથી. ફરીથી પહેલેથી, ધીમે ધીમે કહીશ?" },
  pa: { doubt: (x) => `ਮੈਨੂੰ ਇਸ ਵਿੱਚ ਥੋੜ੍ਹਾ doubt ਹੈ: “${x}”। ਇਸ ਤਰ੍ਹਾਂ ਕਿਉਂ ਹੁੰਦਾ ਹੈ?`, why: (x) => `ਤੁਸੀਂ ਕਿਹਾ “${x}”। ਤੁਹਾਨੂੰ ਇਸ ਤਰ੍ਹਾਂ ਕਿਉਂ ਲੱਗਦਾ ਹੈ?`, unsure: "ਇਸ ਬਾਰੇ ਮੈਨੂੰ ਪੱਕਾ ਨਹੀਂ ਪਤਾ। ਆਪਣੀ textbook ਵਿੱਚ ਇੱਕ ਵਾਰ check ਕਰ ਲਓ।", tell: "ਅੱਜ ਕਿਸ topic ਬਾਰੇ ਦੱਸੋਗੇ? ਜਿਵੇਂ ਆਵੇ ਉਵੇਂ ਬੋਲੋ, English ਮਿਲਾਉਣਾ ਵੀ ਠੀਕ ਹੈ।", bun: (t) => `${t} ਕੀ ਹੁੰਦਾ ਹੈ? Simple ਕਰਕੇ ਦੱਸ।`, teach: "ਮੈਨੂੰ ਕੁਝ ਨਵਾਂ ਸਿਖਾ!", got: "ਮੈਨੂੰ ਇਹ ਸਮਝ ਆਇਆ।", lost: "ਮੈਨੂੰ ਅਜੇ ਵੀ ਸਮਝ ਨਹੀਂ ਆਇਆ। ਫਿਰ ਤੋਂ ਸ਼ੁਰੂ ਤੋਂ, ਹੌਲੀ ਹੌਲੀ ਦੱਸ।" },
};
export const phrases = (code: LangCode) => PHRASES[code] ?? PHRASES.en;
