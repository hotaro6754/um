import type { LangCode } from "./types.ts";

export type Language = {
  code: LangCode;
  english: string;
  sarvam: string;
  /** Languages we have run the full flow in. The rest stay visible but closed. */
  open: boolean;
};

export const LANGUAGES: Language[] = [
  { code: "te", english: "Telugu", sarvam: "te-IN", open: true },
  { code: "hi", english: "Hindi", sarvam: "hi-IN", open: true },
  { code: "ta", english: "Tamil", sarvam: "ta-IN", open: true },
  { code: "kn", english: "Kannada", sarvam: "kn-IN", open: true },
  { code: "ml", english: "Malayalam", sarvam: "ml-IN", open: true },
  { code: "mr", english: "Marathi", sarvam: "mr-IN", open: true },
  { code: "or", english: "Odia", sarvam: "od-IN", open: true },
  { code: "bn", english: "Bengali", sarvam: "bn-IN", open: false },
  { code: "gu", english: "Gujarati", sarvam: "gu-IN", open: false },
  { code: "pa", english: "Punjabi", sarvam: "pa-IN", open: false },
];

export const lang = (code: LangCode) => LANGUAGES.find((l) => l.code === code)!;
export const isLang = (x: unknown): x is LangCode => LANGUAGES.some((l) => l.code === x && l.open);

/** What the app says aloud before a student talks. Never shown on screen. */
type Phrases = { projectQuestion: string; subjectLead: string };

const PHRASES: Partial<Record<LangCode, Phrases>> = {
  te: { projectQuestion: "మీరు చేసిన ఒక project గురించి చెప్పండి. మీ భాషలోనే చెప్పండి, English పదాలు కలిపినా పర్వాలేదు.", subjectLead: "ఈ ప్రశ్నకు మీ భాషలో జవాబు చెప్పండి." },
  hi: { projectQuestion: "अपने किसी एक project के बारे में बताइए। अपनी भाषा में बोलिए, English के शब्द मिलाना ठीक है।", subjectLead: "इस सवाल का जवाब अपनी भाषा में दीजिए।" },
  ta: { projectQuestion: "நீங்கள் செய்த ஒரு project பற்றி சொல்லுங்கள். உங்கள் மொழியிலேயே பேசுங்கள், English வார்த்தைகள் கலந்தாலும் பரவாயில்லை.", subjectLead: "இந்தக் கேள்விக்கு உங்கள் மொழியில் பதில் சொல்லுங்கள்." },
  kn: { projectQuestion: "ನೀವು ಮಾಡಿದ ಒಂದು project ಬಗ್ಗೆ ಹೇಳಿ. ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲೇ ಮಾತನಾಡಿ, English ಪದಗಳನ್ನು ಸೇರಿಸಿದರೂ ಪರವಾಗಿಲ್ಲ.", subjectLead: "ಈ ಪ್ರಶ್ನೆಗೆ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಉತ್ತರ ಹೇಳಿ." },
  ml: { projectQuestion: "നിങ്ങൾ ചെയ്ത ഒരു project നെക്കുറിച്ച് പറയൂ. നിങ്ങളുടെ ഭാഷയിൽ തന്നെ സംസാരിക്കൂ, English വാക്കുകൾ ചേർത്താലും കുഴപ്പമില്ല.", subjectLead: "ഈ ചോദ്യത്തിന് നിങ്ങളുടെ ഭാഷയിൽ ഉത്തരം പറയൂ." },
  mr: { projectQuestion: "तुम्ही केलेल्या एका project बद्दल सांगा. तुमच्या भाषेतच बोला, English शब्द वापरले तरी चालेल.", subjectLead: "या प्रश्नाचे उत्तर तुमच्या भाषेत सांगा." },
  or: { projectQuestion: "ଆପଣ କରିଥିବା ଗୋଟିଏ project ବିଷୟରେ କୁହନ୍ତୁ। ନିଜ ଭାଷାରେ କୁହନ୍ତୁ, English ଶବ୍ଦ ମିଶାଇଲେ ବି ଚଳିବ।", subjectLead: "ଏହି ପ୍ରଶ୍ନର ଉତ୍ତର ନିଜ ଭାଷାରେ କୁହନ୍ତୁ।" },
};

export const phrases = (code: LangCode) => PHRASES[code] ?? PHRASES.hi!;
