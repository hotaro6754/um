<p align="center"><img src="docs/logo.png" width="132" alt="The Um logo: the face of a pink letter m with big uneven eyes and a wobbly mouth, looking up for the word."></p>

<img src="docs/um.webp" width="100%" alt="Um. You know the answer. And then, um. Three characters stand together: Bun, a blue rabbit. Um, a pink letter m who looks worried. And a tall green examiner in glasses.">

**Um is where a student practises saying what they already know, before it counts.**

You talk, in your own language or in English. Three characters listen, each in a different way. Sarvam's models hear you, find the idea that did not come out, and ask you for exactly that one. No typing, no score, and never a ready answer before you have tried.

Built for the Sarvam Year-End Hackathon 2026. Track: **Learn a New Skill**.

[The problem](#the-problem) · [How it solves it](#one-idea-three-listeners) · [How we use Sarvam](#how-we-use-sarvam) · [Run it](#run-it) · [The research](#the-research-behind-it) · [What we measured](#what-we-measured) · [What it can't do yet](#what-it-cant-do-yet)

<a href="docs/um-demo.mp4"><img src="docs/play.webp" width="100%" alt="Moving demo of the app: an Um sits on each stuck idea and jumps off when you say it, Bun gets lost and asks why, and the examiner reads a report. Tap for the full 2 minute video with sound."></a>

<br>

## The problem

You built the project. You know why it works. Then the examiner asks, in English, "why did you choose this?" and what comes out is *um*.

That gap is not a knowledge gap. The idea is there, often in Telugu or Hindi or Tamil. What is missing is a place to say it badly first, find the exact part that gets stuck, and say it again.

A friend gets bored. A teacher has sixty students. A chatbot gives you *its* answer, and then you have read a good answer, not said one.

So Um has one rule: **it never answers for you before you have tried.** You always speak first.

**Who it is for.** First, engineering and degree students with a project viva coming, who think in one language and are examined in another. The same gap is there in a job interview, a seminar or a thesis defence, or any time you explain your work to someone outside your field. Bun and the report examiner already work for those, because they take any topic and any report with enough text in it.

<br>

## One idea, three listeners

<table>
<tr>
<td width="33%" valign="top"><img src="docs/say.webp" width="100%" alt="Recording: a student retries the stuck ideas, and the little pink Ums sitting on those lines jump away."></td>
<td width="33%" valign="top"><img src="docs/explain.webp" width="100%" alt="Recording: Bun is lost at the word ESP32, his ears drop, and he asks what it is."></td>
<td width="33%" valign="top"><img src="docs/defend.webp" width="100%" alt="Recording: the examiner listens to an answer, his eyebrows rise, and he says you held your ground."></td>
</tr>
<tr>
<td valign="top"><h3>Um</h3><b>Say it.</b> Messy, in your own language. Then once in English. An Um sits on every idea that got stuck. Say that idea again and he leaves.</td>
<td valign="top"><h3>Bun</h3><b>Explain it.</b> He knows only what you tell him. His ears fall when he is lost, and he asks about the word that lost him. Then he tells it back, so you hear what really arrived.</td>
<td valign="top"><h3>The examiner</h3><b>Defend it.</b> A project, a subject, or your own PDF report. A thin answer gets pushed once. "We worked hard, sir" does not pass.</td>
</tr>
</table>

<br>

## Bring your report

<img src="docs/report.webp" align="right" width="32%" alt="Recording: a 14 page report is read in a few seconds and becomes 12 ideas to defend, each with its page number.">

Give it your project report as a PDF. In a few seconds you get the questions that report invites, and every idea in the answer names **the page it came from**.

* The file stays on your phone. Only its words are read.
* An idea needs a quote. If the quote is not really in the report, the idea is thrown away.
* Then the idea is checked against the whole page, because a real quote can still be misread.
* Two questions stay hidden until the end. No help, no second try.
* If you say nothing useful in English, it asks for the same answer in your language. Now you know whether to fix the idea or the English.

A locked, broken or scanned file gets a plain sentence about what to do. No PDF with you? There is a made-up sample report on that screen.

<br clear="right">

## How we use Sarvam

Four Sarvam products, one job each. This is what happens in the few seconds after you stop talking:

<img src="docs/turn.webp" width="100%" alt="Five steps. Your phone hears you stop. Saaras v4 writes it down. Sarvam 105B finds the gap. Prism checks it. Bulbul v4 Flash asks you.">

| Sarvam product | Its job in Um | Where |
| --- | --- | --- |
| **Saaras v4**<br>speech to text | Hears the student. `translit` writes Telugu or Hindi in English letters, `codemix` keeps mixed speech mixed. `keyterms` carry the names from your own story and report | [`transcribe`](app/api/transcribe/route.ts) |
| **Sarvam 105B**<br>language model | Finds the ideas. It splits a messy story into separate ideas, reads a whole report into viva questions, and works out what Bun did not get. It replies in a strict JSON shape, so the app never has to guess what it meant | [`points`](app/api/points/route.ts) · [`report`](app/api/report/route.ts) · [`bun`](lib/bun.ts) |
| **Prism**<br>yes or no, with a probability | The judge. Was this idea said? Is this sentence supported by the page? Had you finished talking? It checks what 105B wrote before you see it | [`check`](app/api/check/route.ts) · [`judge`](lib/sarvam.ts) |
| **Bulbul v4 Flash**<br>text to speech | A voice for each character, picked by ear. The mouth on the screen opens with the real sound. The phone takes the sharp edge off first | [`voices`](lib/voices.ts) · [`soft`](lib/soft.ts) |

### One real run, step by step

This is real output from the app. The voice was made by a computer, speaking Telugu.

**1. Say it messy.** Saaras v4 wrote down, in English letters:

> Nenu chepala cheruvuki oka alarm cheshanu. Raatri oxygen thagguthundi, appudu chepalu chanipothaayi. ESP3 to aidu nimishalaku okasaari chaduvuthundi, thakkuvaithe raithu phone moguthundi.

It heard "ESP3" where the voice said ESP32. That happens, so see step 3.

**2. Find the ideas.** Sarvam 105B turned that into four things the student clearly knows:

> I made an alarm. · The fish die when oxygen decreases at night. · It reads data every five minutes. · The farmer's phone rings if the level is low.

**3. Now in English.** The student tried once. With `ESP32` given as a key term, Saaras got it right:

> I made an alarm for a fish pond. If oxygen is low, the ESP32 call to farmer phone.

**4. What arrived?** Prism gave each idea a number. The broken grammar did not matter:

| Idea | Was it said? | On screen |
| --- | --- | --- |
| I made an alarm | 0.95 | Said |
| The fish die when oxygen decreases at night | 0.04 | **An Um sits on it** |
| It reads data every five minutes | 0.02 | **An Um sits on it** |
| The farmer's phone rings if the level is low | 0.83 | Said |

So the student is asked for two ideas, not for the whole speech again.

**5. Then a friend who knows nothing.** Bun heard the same sentence and said, in his Bulbul voice:

> Wait. You lost me at "ESP32". What is that?

### Why this is not a wrapper

A wrapper sends your words to a model and shows you its reply. Here the models never get the last word:

* **One model checks another.** 105B writes, Prism checks, and plain code throws out what fails. In a report, every idea must have a quote that is really on that page.
* **Bun's questions are chosen by code.** It looks at what you left out, in a fixed order. A hard word comes first, because it blocks everything after it.
* **Turn taking is ours.** A speech detector runs in your browser. While you are quiet, Prism is asked whether that sounded finished. If it did, the reply comes sooner. If you stopped halfway, Um keeps waiting.
* **Your progress is yours.** The app remembers which ideas got stuck, and brings them back later with no help.

**Why Sarvam?** A student starts in Telugu, drops in "oxygen sensor" and finishes in English, all in one breath. The first step has to survive that. And Prism gives a number we can set a limit on, where a chat model gives an opinion.

<br>

## The research behind it

<img src="docs/research.webp" width="100%" alt="Four findings. 46 percent of the time speakers thought they were understood, they were not. Tell is what people do when they teach. 0.71 effect when the learner asked questions. 0.40 effect of being tested on questions you had not practised.">

| What they found | What we built because of it |
| --- | --- |
| Speakers believed they had been understood and were wrong 46% of the time. The sentences were made to be ambiguous. [Keysar and Henly, 2002](http://chronicle.uchicago.edu/020509/keysarresearch.shtml) | Bun **tells it back**. You see what arrived, and what never did |
| People who teach drift into *telling* what they know instead of *building* it, even when trained not to. [Roscoe and Chi, 2007](https://education.asu.edu/sites/default/files/lcl/rod_chi_rer_07_3.pdf) | Bun asks *why*, asks for an example, and stops you at a hard word |
| With 40 beginners, an AI learner that asked questions brought out far more real knowledge, effect size 0.71. It did not clearly improve how people judged their own teaching. [Jin and others, CHI 2024](https://arxiv.org/abs/2309.14534) | Bun knows **only** what you told him. At the end he gives one tip, since questions alone were not enough |
| Being tested helps on new questions too, d = 0.40 over 122 experiments. The gain shrinks a lot without the right conditions. [Pan and Rickard, 2018](https://sc-pan.github.io/pdf/PR_2018.pdf) | You say it from memory, come back to it later with no help, and face surprise questions |
| Second-language speakers pause more, and longer, in the middle of a thought. [Huensch, 2023](https://doi.org/10.1017/S0272263123000323) | It waits for you. A pause halfway through a sentence is not the end of your turn |
| In one group of Indian school students, 78% felt anxious speaking English, and named fear of mistakes. [Shashidhara and others, 2026](https://arxiv.org/abs/2601.19304) | No score out of 100. **Nothing here grades your accent, grammar or confidence.** Only: did the idea arrive? |

These studies shaped the design. They do not prove that Um works. Only students can show that.

<br>

## What we measured

Small checks on our own test sets, using computer-made voices.

| Check | Result |
| --- | --- |
| Time until Bun answers | **3.7 to 5 s**, down from 7.6 to 8.9 s |
| Finished answers it noticed were finished | **17 of 17** |
| Unfinished answers it cut off by mistake | **1 of 19** |
| Good and useless viva answers told apart | **10 of 10** |
| False ideas we planted that the page check caught | **9 of 9** |
| Its own ideas from 5 reports that the same check threw out | **3 of 65** |
| PDFs tried through the real upload button | **5 of 5** real ones became questions in 4 to 8 s. **5 of 5** bad ones got a clear message |
| Works with a loud fan, or a crowd behind you | Yes. A very loud crowd still beats it |

The page check exists because we caught a mistake. The app had written "low accuracy when students wore masks *in the evening*". The report never connects the two.

<br>

## Details we care about

* **They are alive.** Mouths open with the actual sound. They blink, look at your finger, lean in while you talk and get bored if you go quiet. Poke one. Poke him three times and see.
* **You can say "I didn't say that".** When it mishears, you remove the word and it never comes back.
* **30 seconds at a time.** A viva answer is short, so practice is too.
* **It stays with you.** Stories, recordings and results live in your browser. There is no account. Your voice goes through our server to Sarvam to be written down, and we do not store it.
* **It keeps its budget.** A daily limit on calls, and a share per network, so one person can't use up the day.

<br>

## Run it

You need Node 22.18 or newer and a [Sarvam API key](https://dashboard.sarvam.ai).

```bash
npm install
cp .env.example .env.local     # put your key in it
npm run build && npm start     # http://localhost:3000
```

The microphone needs `localhost` or `https`. It is made for a phone, so make the window narrow on a laptop.

```bash
npm test                       # 33 tests, no key needed
npm run typecheck
```

<details>
<summary><b>Where things are</b></summary>

```
app/app.tsx            Home, Um, the examiner, and moving between them
app/bun.tsx            Bun
app/report.tsx         PDF report and its viva
app/api/               One small route for each job, the key stays on the server
components/faces.tsx   Every face, drawn live as SVG
scripts/draw.cjs       Draws the grainy bodies, dot by dot
lib/vad.ts             Speech detector running in the browser
lib/ears.ts            Is it you talking, or the room?
lib/useTake.ts         One turn: listen, notice the end, write it down early
lib/voices.ts          Which voice belongs to which character
lib/soft.ts            Takes the sharp edge off the voices
lib/noise.ts           Hello, hmm, yay and grumble, made in code
lib/ground.ts          Finds which page a quote is really on
```

Next.js 16, React 19, TypeScript and plain CSS. No UI kit. The speech detector is [Silero VAD](https://github.com/snakers4/silero-vad), rewritten to run without a machine learning library.
</details>

<br>

## How it was built

From scratch, during the hackathon. All times are Indian time, 25 December 2026.

| When | What |
| --- | --- |
| 2:02 to 3:29 AM | The first version: Um, Bun, the examiner and PDF reports |
| 9:21 to 10:51 AM | Faster replies, voices and sounds, tests, this README, going online |
| After that | Softer voices on Bulbul v4 Flash, smoother moves between screens, fixes for short phones |

The first commits are from 10:05 AM because that is when the repo was made, so the night's work arrived there in 13 commits together.

<br>

## What it can't do yet

* It has not been tested with real students or a teacher yet, so we can't say it helps. That comes next.
* It has not been tested on real iPhones and Android phones in a real corridor.
* Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi and Odia are open. Native speakers still need to check each one. Bengali, Gujarati and Punjabi are listed but closed.
* Scanned reports are turned away. Reading them needs Document AI.
* Slides with a few words on each page do not give enough to ask about.

<br>

## Credits

Built with help from Claude Code. Fonts and the speech detector belong to other people, see [THIRD_PARTY.md](THIRD_PARTY.md). Code is [MIT](LICENSE).
