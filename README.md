<p align="center"><img src="docs/logo.png" width="132" alt="The Um logo: the face of a pink letter m with big uneven eyes and a wobbly mouth, looking up for the word."></p>

<img src="docs/um.webp" width="100%" alt="Um. You know the answer. And then, um. Three characters stand together: Bun, a blue rabbit. Um, a pink letter m who looks worried. And a tall green examiner in glasses.">

**Um is where a student practises saying what they already know, before it counts.**

You talk for up to three minutes, in your own language mixed with English. Three characters listen, each in a different way. The first time, the app leads you from one to the next. After one full round you pick who you want. Sarvam's models hear you, find the idea that did not come out in English, and give you the words for exactly that one. No typing, no score out of 100, and never a ready answer before you have tried. It works for any subject.

Built for the Sarvam Year-End Hackathon 2026. Track: **Learn a New Skill**. &nbsp;[![check](https://github.com/hotaro6754/um/actions/workflows/check.yml/badge.svg)](https://github.com/hotaro6754/um/actions/workflows/check.yml)

[The problem](#the-problem) · [How it solves it](#one-idea-three-listeners) · [How we use Sarvam](#how-we-use-sarvam) · [Run it](#run-it) · [The research](#the-research-behind-it) · [What we measured](#what-we-measured) · [What it can't do yet](#what-it-cant-do-yet)

<a href="https://um-pink.vercel.app/um-demo.mp4"><img src="docs/play.webp" width="100%" alt="Moving preview of the demo. The word um stretches across the hills. On a phone, a student talks about vaccines in Telugu and English, Um gives the one missing word, Bun asks what is missing, and the examiner pushes on a wrong idea. Tap for the full 2 minute video with sound."></a>

<p align="center"><sub>Tap for the 2 minute video with sound. It replays <a href="#one-real-run">a real run on vaccines</a> in the app as it is now, shortened: the waiting and some of the questions are cut. The student's voice is made by Bulbul.</sub></p>

<p align="center"><sub>Short on time? <a href="https://um-pink.vercel.app/um-15s.mp4"><b>Watch 15 seconds</b></a>: one live run, nothing sped up. A Telugu word slips in, and Um gives the English one. It names the Sarvam model at work at each moment.</sub></p>

<br>

## The problem

You built the project. You know why it works. Then the examiner asks, in English, "why did you choose this?" and what comes out is *um*.

That gap is not a knowledge gap. The idea is there, often in Telugu or Hindi or Tamil. What is missing is a place to say it badly first, find the exact part that gets stuck, and practise just that.

A friend gets bored. A teacher has sixty students. A chatbot gives you *its* answer, and then you have read a good answer, not said one.

So Um has one rule: **it never answers for you before you have tried.** You always speak first.

**Who it is for.** Students who think in one language and are examined in another. A project viva, a seminar, an interview, or a chapter you have to explain tomorrow. Farming, history, law and databases all work the same way, because no subject is built in.

<br>

## One idea, three listeners

<table>
<tr>
<td width="33%" valign="top"><img src="docs/say.webp" width="100%" alt="Recording: the student said it again in English, and the little pink Ums sitting on those lines jump away. Three are left."></td>
<td width="33%" valign="top"><img src="docs/explain.webp" width="100%" alt="Recording: Bun asks in Telugu how memory cells remember the virus, and listens to the answer."></td>
<td width="33%" valign="top"><img src="docs/defend.webp" width="100%" alt="Recording: the examiner asks what memory cells keep, if they do not hold the virus itself, and the student answers."></td>
</tr>
<tr>
<td valign="top"><h3>Um</h3><b>Say it.</b> Any way it comes, mixed or in English. If it was all in English, once is enough. If you mixed, you say the same thing once more only in English, so he can find the words you are missing. Both go on one list, and a new idea joins it. If your language slips in, he shows the English for those words and you start again, once. An Um sits on every idea that got stuck. He gives you the line, you practise it, and he jumps off.</td>
<td valign="top"><h3>Bun</h3><b>Explain it.</b> Um tells him what you said, so you never explain twice. Bun checks every point. If one is not true he stops you, says what is true and why, and holds on to it if you argue. If you don't know the answer to his question, he gives it to you. He marks each part clear, thin, lost or not right, and asks about the gaps. He keeps a list of what you said at the start and ticks off what he has asked about, so he moves on to the next gap and does not circle around one. What is clear stays clear. Then he tells it back, and shows what got cleared up, what still isn't right, which points to add, and a better order to tell it in.</td>
<td valign="top"><h3>The examiner</h3><b>Defend it.</b> He reads everything Um and Bun heard, or your PDF, or photos of your notes. He says what he understood before he asks, and starts where Bun was still lost. One short question at a time, from your last answer. If something is wrong he says so, gives you one hint and one more try. Ask him something and he answers.</td>
</tr>
</table>

<br>

## Um remembers

<img src="docs/remembers.webp" width="100%" alt="Three screens. Home says 2 ums came back. Then Um shows the student's own Telugu and English words and asks for them in English. Then yesterday's words stand above today's English sentence.">

<p align="center"><sub>An example. The student is made up.</sub></p>

Saying a line right after you hear it proves little. So whatever did not come out in English waits, and Um asks for it **on another day**.

* He shows **your own words** from that day, in your language. No English on the screen.
* You say it out loud and he checks it. There is no "I knew this" button to tap.
* It came out: that um is gone. It did not: he gives you the line, you say it once with help, and it comes back the next day.
* Not sure is not a no. You get one more go first.

At most four at a time. [`remember`](lib/remember.ts) decides what comes back and when, with no model involved.

<br>

## Bring your notes

A PDF, a scan, or photos of your notes. A few seconds later you see the ideas in it, each with **the page it came from**, and the examiner asks about them. If he finds no words on a page of a long scan, he tells you which one.

* An idea needs a quote. If the quote is not really in your document, the idea is thrown away.
* You can go beyond the document. He says whether a question came from your words, from page 6, or from the subject itself.
* No PDF with you? There is a made-up sample report on that screen.

<br>

## Eleven ways to talk

Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Odia, Bengali, Gujarati and Punjabi, each mixed with English, or only English. Um and Bun answer in what you spoke last: pick Hindi, explain in English, and they talk English until you go back. The examiner asks in English, because the real one usually will. One tap changes that, and he understands you either way.

<br>

## How we use Sarvam

Six Sarvam models and services, one job each. Take one away and a part of the app stops working. A seventh model, from outside Sarvam, has a single job: to disagree.

| Sarvam product | Its job in Um | Where |
| --- | --- | --- |
| **Saaras v4**<br>speech to text | Hears the student. `codemix` keeps Telugu in Telugu letters and English in English letters, and that is how Um knows which words were missing. A one-minute answer is cut at your pauses and each piece is sent while you are still talking | [`transcribe`](app/api/transcribe/route.ts) · [`cut`](lib/cut.ts) |
| **Sarvam 105B**<br>language model | Splits a messy story into ideas, finds the words you need, writes Bun's and the examiner's next question from your last answer, and writes the result | [`points`](app/api/points/route.ts) · [`bun`](lib/bun.ts) · [`viva`](lib/viva.ts) |
| **Prism**<br>yes or no, with a probability | The judge. Was this idea said in English? Is that claim really wrong? Is this advice true? Did that answer really give a reason? It checks what 105B wrote before you see it | [`check`](app/api/check/route.ts) · [`judge`](lib/sarvam.ts) |
| **Embeddings** | Two jobs. They find the page of your document that fits your answer, even when you answer in Telugu and the page is in English. And they stop a character from asking the same question twice in other words | [`shelf`](lib/shelf.ts) · [`fresh`](lib/fresh.ts) |
| **Document AI** | Reads photos of your notes and scanned pages | [`document`](app/api/document/route.ts) |
| **GLM 5.3 Flash**<br>on Sarvam's Token Factory | The outsider. Gives its own opinion on every claim a student makes, on what Bun says back, and on every fact he or the examiner teaches. If it does not agree, nobody is told they are wrong. If it is late or down, the app works without it | [`second`](lib/second.ts) |
| **Bulbul v4 Flash**<br>text to speech | A voice for each character, in every language. The mouth on the screen opens with the real sound | [`voices`](lib/voices.ts) |

### One real run

Real output from one go through the whole app, start to end. The student was played by a computer: a made voice, and answers written by a model.

**1. Say it mixed.** 47 seconds of Telugu and English about how vaccines work. Um heard every word and found eight ideas, like:

> Memory cells ఆ virus-ని చాలా కాలం గుర్తుంచుకుంటాయి. *(Memory cells remember that virus for a long time.)*

**2. Now only in English.** Three ideas came out in English and five still had an Um on them. For one of them:

> మా చెల్లికి చిన్నప్పుడు vaccine వేస్తే 2 రోజులు fever వచ్చింది. → **My sister got a fever after vaccine.**

After one more try, three were left.

**3. Bun** had heard all of it from Um, and asked about the missing link:

> antibodies special proteins అని చెప్పావు, అవి viruses ని ఎలా గుర్తిస్తాయి? *(You said antibodies are special proteins. How do they recognise viruses?)*

**4. The examiner** started from the student's own words, and did not let a wrong idea pass:

> **Student:** They store the mark by keeping a small copy of the virus in their own cell.<br>
> **Examiner:** If memory cells do not hold the virus itself, what exactly do they keep to recognise the invader next time?<br>
> **Student:** They keep only the shape and design of the virus, not the live virus itself.

(This talk is from 27 December. Since then he first says plainly that the answer is not right.)

And when the student was not sure and asked back, he answered:

> **Student:** What part of the virus is actually dangerous, sir?<br>
> **Examiner:** The dangerous part is usually the genetic material like RNA or DNA that lets the virus copy itself inside your cells, so leaving it out keeps the vaccine safe.

**What this run got wrong.** Um let one Telugu word pass in the English round, *veganga*, because it was written down in English letters. And the examiner's result praised a line he had marked wrong. Both are fixed. A later check found that the result could still list something as missing after the student had said it, and give a reason that did not fit the level. That is fixed too, and [the tests](tests) check for both.

### Why this is not a wrapper

A wrapper sends your words to a model and shows you its reply. Here the models never get the last word:

* **Nothing is taken on trust.** 105B writes. Prism is asked about it separately and gives a probability. Plain code decides, and throws out what fails. Prism is itself [built on 105B](https://docs.sarvam.ai/api/token-factory/models/sarvam-prism), so this is a second look and not an independent judge. That is why quotes are matched by code, letter for letter.
* **A hard question earns nothing.** "Applied" and "Defended" come only from what your answer showed, never from what he asked. What he did not test, he says he did not test. The reason next to each level is written by code, so it always fits the level. Nothing is listed as missing before Prism has compared it with everything you said, to him, to Bun and to Um.
* **You are not called wrong on a hunch.** 105B, Prism and a model that other people trained each check every claim. If they do not agree, the examiner pushes on that point and never says it is wrong, and that answer counts as "Mentioned" at most.
* **He tells you straight away.** When the checks agree that something is wrong, he says so in the same reply, with your own words, one hint and one more try. The hint may not give the answer away, and code leaves it out if it does. Still wrong, or you don't know? Then he tells you the right fact with one short reason, checked like everything he teaches, and goes on. If you put it right in that second try, the last page says so. While one mistake stands, he never says "I believe you".
* **Code decides the next move.** [`moves`](lib/topic.ts) tells the examiner what he may do now: probe, challenge, try a real case, make it simpler, or move on. So he can't sit on one topic or go easy for the whole viva.
* **One memory.** What you told Um goes to Bun, and both go to the examiner, in the words you used.
* **Turn taking is ours.** A speech detector runs in your browser. If you stopped halfway through a thought, it keeps waiting.
* **The examiner checks his own answers.** When a student asks him something, Prism reads his reply before it is spoken. On 13 test replies in four languages, every wrong one scored 0.95 or more and every right one 0.34 or less. A wrong reply is written again, and if that fails too he says he is not sure. It is still a model checking a model. A price is different, because he can't know it: once he told a student a village would pay "about five thousand rupees". Now code stops any amount that is not in the student's own pages.
* **"I don't know" is a real answer.** He leaves that question and asks an easier one, closer to something you did say. It is never counted as something you got right, and he never asks the same thing again in other words.
* **Bun does not nod along, and he does not correct on a hunch.** 105B lists every claim in an answer. Prism checks each one twice, with the conversation around it and all alone, and a model that other people trained checks it too, because 105B and Prism can share a mistake. If they agree that it is wrong, he says so, but only after the real fact is written down and has passed one more check. If they do not agree, or nobody could answer, he says "I'm not sure about this" and asks why. Until your answer settles it, that part is never called clear, and at the end he tells you to check it in your book. What he tells back, and every point he adds, goes through the same checks. We wrote 112 short talks in 11 languages and marked them right or wrong before running them: 57 with a mistake, 55 with none. Many are hard on purpose, with one small mistake inside a good answer, or something true that sounds false. Each was played three times to the version before this one and to this one. Mistakes he let pass: **14 of 171 before, 6 of 171 now**. Right talks he corrected: 1 of 165, both times. We used 14 of the talks for tuning, and fixed some wording after seeing earlier runs of the others. Why not 105B for that second opinion too? We tried, with its own prompt, on the 98 talks not used for tuning: it let 6 of 150 mistakes pass and corrected 4 of 144 right talks. GLM let 4 pass and corrected 1. He still often accepts that thunder three seconds after the lightning means three kilometres. If Bun is the one who got something wrong, you tap his line and it is never counted against you. Two more checks came later: the claim has to be what you really said, and the fact has to go against it. Then a family member told him that moving the soil keeps its water in, and he nodded. Now every check is asked about every claim. A long talk had another hole: the model writes down at most seven things, and three minutes hold forty. So Prism now also reads every single sentence, in a third of a second, and what looks wrong joins the list. One run of this version over the same 112 talks told all 57 mistakes and corrected none of the 55 right ones. He asked "why?" about something true in 3 of those. A mistake you take back leaves his list. If you insist on one, he does not give in: that part never turns clear.
* **Bun's memory is code, not a prompt.** Told to "stay away from what you already asked", 105B still asked about judicial review four times in one Hindi talk and never about the other ideas. Now the list of ideas is made once, the app keeps it, and each question is checked against it. In the next Hindi talks, all four questions were about different ideas.
* **We measured the model and worked around it.** On one real story, 105B handed back an empty form in 8 of 8 tries. With a smallest length on each field it was 0 of 8.

**Why Sarvam?** A student starts in Telugu, drops in "database" or "photosynthesis" and finishes in English, all in one breath. The first step has to survive that, in eleven languages. And Prism gives a number we can set a limit on, where a chat model gives an opinion.

<br>

## The research behind it

<img src="docs/research.webp" width="100%" alt="Four findings. 46 percent of the time speakers thought they were understood, they were not. Tell is what people do when they teach. 0.71 effect when the learner asked questions. 0.40 effect of being tested on questions you had not practised.">

| What they found | What we built because of it |
| --- | --- |
| Speakers believed they had been understood and were wrong 46% of the time. The sentences were made to be ambiguous. [Keysar and Henly, 2002](http://chronicle.uchicago.edu/020509/keysarresearch.shtml) | Bun **tells it back**. You see what arrived, and what never did |
| People who teach drift into *telling* what they know instead of *building* it, even when trained not to. [Roscoe and Chi, 2007](https://education.asu.edu/sites/default/files/lcl/rod_chi_rer_07_3.pdf) | Bun asks *why*, asks for an example, and stops you at a hard word |
| With 40 beginners in programming, an AI learner that asked questions got them to explain and build on ideas more, effect size 0.71 for how much of the talk did that. It did not test whether they learned more. [Jin and others, CHI 2024](https://arxiv.org/abs/2309.14534) | Bun knows **only** what you told him. At the end he shows what worked and a better order, since questions alone were not enough |
| Being tested helps on new questions too, d = 0.40 over 122 experiments. The gain shrinks a lot without the right conditions. [Pan and Rickard, 2018](https://sc-pan.github.io/pdf/PR_2018.pdf) | You say it from memory, come back to it later with no help, and face questions you did not prepare |
| 116 Japanese learners of English practised speaking in four sessions, one day or one week apart. Both groups had similar gains 7 and 28 days later. [Kakitani and Kormos, 2024](https://doi.org/10.1017/S0272263124000251) | What got stuck comes back **on another day**, and a daily gap is enough |
| 72 university students planned a talk together, then gave it alone in English. Those who planned in mixed languages had more ideas. Those who planned in English paused less mid-sentence. [Luo and Sun, 2025](https://doi.org/10.1177/13621688241307029) | First mixed, to get the ideas out. **Then only English**, to get it flowing. If you already tell it in English, you tell it once |
| 32 learners of English gave the same talk six times. Their speed improved most over the first three, and some things kept improving after that. [Lambert, Kormos and Minn, 2017](https://doi.org/10.1017/S0272263116000085) | Um asks for the whole thing **three times at most**: mixed, in English, and once more only if you mixed again. A story told in English is asked for once. After that you practise single ideas |
| Second-language speakers pause more, and longer, in the middle of a thought. [Huensch, 2023](https://doi.org/10.1017/S0272263123000323) | It waits for you. A pause halfway through a sentence is not the end of your turn |
| In a small study of 23 students in four low-fee schools in Delhi, 78% felt anxious speaking English, and named fear of mistakes. That is one group, not all of India. [Shashidhara and others, 2026](https://arxiv.org/abs/2601.19304) | No score out of 100. **Nothing here grades your accent, grammar or confidence.** Only: did the idea arrive? |

These studies shaped the design. They do not prove that Um works. Only students can show that.

<br>

## What we measured

Small checks on our own test sets, using computer-made voices.

| Check | Result |
| --- | --- |
| A 37 to 53 second answer in each of the first 8 languages: words spoken and words written down | **558 and 554**. A few were spelled differently |
| A longer answer in Bengali, Gujarati and Punjabi: words spoken, and written down exactly right | **215 and 214** |
| Examiner noticed when the student asked him something, 11 answers in the first 8 languages, twice | **22 of 22** |
| A photo of one page of notes read | **3.6 s** |
| Bun's or the examiner's reply written | **about 1.5 to 5 s**, and he starts while you finish |
| Finished answers it noticed were finished | **17 of 17** |
| Unfinished answers it cut off by mistake | **1 of 19** |
| Right things a student said that the second check would call wrong, 14 claims in 5 subjects | **0 of 8** |
| Wrong things it caught, same 14 | **5 of 6** |
| Words of 7 languages written in English letters, caught in the English round, 9 sentences | **9 of 9**, after a fix for the one it first missed |
| Broken but clean English wrongly called mixed, 9 sentences | **0 of 9** |
| Mistakes Bun let pass, 57 talks with a mistake, once each, this version. He told all of them | **0 of 57** |
| One false sentence hidden at the start, in the middle or at the end of a right 3 minute talk, 15 talks each, English and Hindi. Told by Bun, and by the examiner | **15 and 15**. Before Prism read every sentence: 5 and 11 |
| Right talks Bun corrected by mistake, 55 talks, once each, this version | **0 of 55** |
| The same two, an earlier version, three times each | 6 of 171, 1 of 165 |
| Mistakes the examiner let pass, the same 57 talks as an answer to him, the last two versions, once each | **0 and 1 of 57** |
| Right talks the examiner called wrong, the same 55 | **0 of 55** |
| A 12 page scan of 17 MB read, page by page | **21 s** |

<br>

## Details we care about

* **They are alive.** Mouths open with the actual sound. They blink, look at your finger, lean in while you talk and get bored if you go quiet. Poke one. Poke him three times and see.
* **You can say "I didn't say that".** When it mishears, you remove the word and it never comes back.
* **One minute at a time.** Pauses don't cut you off. Go quiet and it waits before it ends your turn.
* **It stays with you.** Stories, recordings and results live in your browser. There is no account. To work, your voice, your words and the pages that fit your answer go through our server to Sarvam. We do not store them.
* **It keeps its budget.** A daily limit on calls that all copies of the server share, and a part of it per network, so one person can't use up the day.

<br>

## Run it

You need Node 22.18 or newer and a [Sarvam API key](https://dashboard.sarvam.ai).

```bash
npm install
cp .env.example .env.local     # put your key in it
npm run build && npm start     # http://localhost:3000
```

The microphone needs `localhost` or `https`. The front page is at `/` and the app is at `/talk`. On a laptop the app is drawn inside a phone.

```bash
npm test                       # 198 tests, no key needed
npm run typecheck
```

<details>
<summary><b>Where things are</b></summary>

```
app/site.tsx           The front page, one scroll story drawn in the same style
app/app.tsx            Home, Um, the examiner, and moving between them
app/bun.tsx            Bun
app/show.tsx           Show me first: the whole idea in 35 seconds, no microphone
app/viva.tsx           The examiner, and bringing a PDF or photos
app/api/               One small route for each job, the key stays on the server
components/faces.tsx   Every face, drawn live as SVG
scripts/draw.cjs       Draws the grainy bodies, dot by dot
lib/vad.ts             Speech detector running in the browser
lib/ears.ts            Is it you talking, or the room?
lib/useTake.ts         One turn: listen, notice the end, write it down early
lib/cut.ts             Cuts a long answer at its pauses
lib/topic.ts           The shared memory, and what the examiner may do next
lib/viva.ts            The examiner
lib/shelf.ts           Finds the right page of a document
lib/voices.ts          Which voice belongs to which character
lib/soft.ts            Takes the sharp edge off the voices
lib/noise.ts           Hello, hmm, yay and grumble, made in code
lib/ground.ts          Finds which page a quote is really on
```

Next.js 16, React 19, TypeScript and plain CSS. No UI kit. The front page moves with [GSAP](https://gsap.com), [Motion](https://motion.dev) and [Lenis](https://lenis.dev), and its hills, sun and paper cut-outs are drawn by [`scripts/draw.cjs`](scripts/draw.cjs), like the characters. The speech detector is [Silero VAD](https://github.com/snakers4/silero-vad), rewritten to run without a machine learning library.
</details>

<br>

## How it was built

From scratch, during the hackathon. All times are Indian time. The first four rows are 25 December 2026.

| When | What |
| --- | --- |
| 2:02 to 3:29 AM | The first version: Um, Bun, the examiner and PDF reports |
| 9:21 to 10:51 AM | Faster replies, voices and sounds, tests, this README, going online |
| After that | Softer voices, smoother moves, a logo. Then a family member tried it and it failed them: it cut long answers, repeated itself and only knew engineering. So Um, Bun and the examiner were rebuilt |
| Evening | The scroll story on the front page, a full run on a new subject, the fixes it asked for, and a new demo video |
| 26 to 28 December | Long scans, an examiner who checks his own answers, and a Bun who checks the facts instead of nodding along |

The first commits are from 10:05 AM because that is when the repo was made, so the night's work arrived there in 13 commits together.

<br>

## What it can't do yet

* **We can't say it helps yet.** Three people we know have tried it. They told us Bun asked one question and drifted off the topic, and the examiner did not listen to the answers. Both were rebuilt because of that. Those three have not tried the new version yet. A fourth person tried it later. They said that Defend it works great, and that they did not want to be pushed into one language, so now you can change it at any time. Nobody has measured whether students speak better after using it.
* **Not enough real phones.** Most testing was in a browser with computer-made voices, not on many different phones in a noisy corridor.
* **Native speakers still need to check each language.** The app runs in all eleven, but only computer voices have spoken them from start to finish.
* **Real handwriting is untested.** Photos and scans were tested with computer-made pages.
* **The examiner can be wrong.** He calls you wrong only when two checks agree, but they are models, not a teacher. When books themselves disagree, like on whether loosening the soil saves its water, he can only say that he is not sure.
* **It does not hear pronunciation.** It works with the words, so it can't tell you how to say one.

**Limits we removed:** a scan over 4 MB was turned away, now it reads the first 30 pages. A Telugu word written in English letters, like *veganga*, slipped through the English round, now it is caught. The daily limit was counted separately by each copy of the server, now they share one count. In Malayalam, Bun sometimes gave up, because Sarvam's strict answer format gets stuck inside words like ആകുമ്പോൾ. Now those answers are written freely and checked by our own code: 12 of 12. And you needed to talk out loud to see what Um does, now you can tap **Show me first**.

<br>

## Credits

Built with help from Claude Code. Fonts and the speech detector belong to other people, see [THIRD_PARTY.md](THIRD_PARTY.md). Code is [MIT](LICENSE).
