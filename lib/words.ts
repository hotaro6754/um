import type { Report } from "./types.ts";

/** Names speech recognition often mishears. "ESP32" used to come back as "SP32". Any other subject is heard the same with or without them. */
const USUAL = ["ESP32", "ESP8266", "Arduino", "Raspberry Pi", "MQTT", "RFID", "GSM", "IoT", "LoRa", "DHT11", "PCB", "Firebase", "MongoDB", "MySQL", "PostgreSQL", "Flask", "Django", "FastAPI", "React", "Node.js", "API", "JWT", "Docker", "GitHub", "CNN", "YOLO", "OpenCV", "TensorFlow", "XGBoost", "LSTM", "LLM", "RAG", "JVM", "mutex", "semaphore"];

const NAME = /\b(?:[A-Z]{2,}[A-Za-z]*[-.]?\d*|[A-Z][a-z]+[A-Z]\w*|[A-Za-z]{2,}-?\d+)\b/g;
const plain = (w: string) => /^[\w .+#-]{3,32}$/.test(w);

/**
 * The words to listen out for, at most 50. Only from print: the student's own document.
 * Never from what was heard before, or one mishearing would teach the next.
 */
export function listenFor(report?: Report): string[] {
  const print = report?.ideas.map((i) => `${i.name} ${i.quote}`).join(" ") ?? "";
  return [...new Set([...(report?.ideas.map((i) => i.name).filter(plain) ?? []), ...(print.match(NAME) ?? []).filter((w) => w.length <= 24).slice(0, 15), ...USUAL])].slice(0, 50);
}

const DIGIT: Record<string, string> = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
/** Spelled-out part numbers: "ESP three two" is ESP32. */
export const joinNumbers = (text: string) =>
  text.replace(new RegExp(`\\b([A-Z]{2,5})((?:[ -](?:${Object.keys(DIGIT).join("|")}))+)\\b`, "g"), (_, a: string, b: string) => a + b.trim().split(/[ -]/).map((w) => DIGIT[w]).join(""));

/** Ends on a word that needs another one after it, so they are not done whatever the pause. */
export const hanging = (text: string) =>
  /(?:\b(?:and|but|so|or|because|then|if|when|which|that|the|a|an|to|of|for|with|in|on|my|is|was|are|um|uh|like|aur|lekin|kyunki|toh|matlab|mariyu|kaani|ante|enduku ante|aana|appuram|pan|ani|kintu|ebong|mattu)[\s,.…-]*|(?:^|\s)(?:మరియు|కానీ|ఎందుకంటే|అయితే|అంటే|और|लेकिन|क्योंकि|तो|मतलब|कि|மற்றும்|ஆனால்|ஏனென்றால்|ಮತ್ತು|ಆದರೆ|ಯಾಕಂದ್ರೆ|ಯಾಕೆಂದರೆ|ಅಂದ್ರೆ|പക്ഷേ|കാരണം|അതായത്|आणि|पण|कारण|म्हणजे|ଏବଂ|କିନ୍ତୁ|କାରଣ|ମାନେ|এবং|আর|কিন্তু|কারণ|মানে|અને|પણ|કારણ કે|કેમ કે|એટલે|ਅਤੇ|ਤੇ|ਪਰ|ਕਿਉਂਕਿ|ਮਤਲਬ|ਕਿ)[\s,.…-]*|,\s*|…\s*|-\s*)$/i.test(text.trim());

/** Was this said as a word of its own? "pH" is not in "phone". */
export const hasWord = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text);

const long = (x: string) => x.toLowerCase().match(/[a-z]{4,}/g) ?? [];
/** Words from our own instructions that the student never said. "Away from the metal" once came back as "away from the speech", because the instructions talked about speech recognition. */
export const leaked = (line: string, said: string, rules: string): string[] => {
  const own = new Set(long(said)), ours = new Set(long(rules));
  return long(line).filter((w) => ours.has(w) && !own.has(w));
};

/** The same text with these words taken out. */
export const without = (text: string, words: string[]) =>
  words.reduce((t, w) => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu"), " "), text).replace(/\s+([,.!?])/g, "$1").replace(/\s+/g, " ").trim();

/** "I will tell you how the ball swings" is how people start, not an idea. */
export const opener = (en: string) =>
  /^(?:(?:so|ok|okay|today|now|well|first|here),?\s+)*(?:i(?:['’]m| am| will|['’]ll| want to| would like to| have to)|let me|we(?: will|['’]ll| are))\s+(?:now |going to |gonna |here to )*(?:(?:talk|speak|explain|describe)(?:ing)?|(?:tell|say)(?:ing)? (?:you|about|what|how|why))\b/i.test(en.trim());

/** Which pages he could not read, so nobody thinks he will ask about them. */
export const unread = (pages: number[]) =>
  `I found no words on page${pages.length > 1 ? "s" : ""} ${pages.length > 1 ? `${pages.slice(0, -1).join(", ")} and ${pages.at(-1)}` : pages[0]}. If something is written there, bring a clearer photo of it.`;
