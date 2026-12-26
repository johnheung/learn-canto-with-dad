# Learn Canto with Dad

A mobile app for learning Cantonese a few minutes a day. It's built with Expo (React Native) for **Android**, and only Android builds are set up. There's no login: progress is saved on the phone.

## Features

- **Learning path**: 8 units (Greetings, Numbers, Food & Drink, Family, Time, Getting Around, Shopping, Daily Life). Each has 4 lessons and a checkpoint test. Lessons unlock in order, and passing a checkpoint (80%) opens the next unit. Locked units have a **Jump here?** button that runs the previous checkpoint, so you can test out of material you already know.
- **Exercise types**:

  | Exercise | What you do |
  |---|---|
  | Meaning | Pick the English meaning of a Cantonese word |
  | Say it | Pick the Cantonese for an English word |
  | Listen | Pick the word you hear |
  | Match | Tap Cantonese/English pairs |
  | Tones | Pick the tone (1–6) of a syllable |
  | Build | Make a sentence from a word bank, in either direction |
  | Type | Type the Jyutping, with tone numbers required at higher difficulty |

- **Motivation**: XP, a daily goal, a streak, hearts (optional), lesson levels (each lesson can be levelled up 3 times), and a celebration screen. Wrong answers come back at the end of the lesson.
- **Practice**: a spaced-repetition review (Leitner boxes) of your weakest and overdue words. Each practice session earns a heart.
- **Buddy**: pick an animal (🐼 🐱 🐶 🐰 🐯 🐲) and name it. It hatches after the first lesson and grows through 5 stages with XP. Its mood shows whether you practised today, and it cheers you on in Cantonese.
- **Stars and stickers**: 1–3 stars per lesson by accuracy. Every finished session earns an emoji sticker of a word from that unit. Filling a unit's page earns 5 bonus stars.
- **Rewards from a parent**: in the PIN-locked **Settings → Parent area**, set real rewards and what unlocks them.
  - **Star rewards cost stars.** Stars are a balance, like pocket money: every star ever earned counts, and claiming spends them.
  - **Other goals** (lessons finished, a streak, new words, unit tests passed) count everything done so far; streaks use the current streak.
  - Rewards can repeat.
  - A claimable reward glows on the Rewards tab. The learner taps it and the parent confirms with the PIN.
- **Three ways to learn**: a **📝 Questions | 🏮 Lanterns | 🔦 Night Shift** toggle on the Learn screen (also in Settings).
  - **Lantern Catch**: hear a Cantonese word and tap the falling lantern with its meaning before it reaches the river. 3 lives, combos up to ×4, and it speeds up as she goes; at higher levels the lanterns show Cantonese instead.
  - **Night Shift**: guard a closed dim sum shop from wind-up toys, from 12 AM to 6 AM. Each unit's four lessons are nights 1–4, and a briefing first shows tonight's words with no clock running.
    - Hear a Cantonese word, then look through the **7 room cameras** for the toy whose sign has its meaning. The other toys are decoys.
    - Toys start on the Stage and move room to room. Dining Room → Left Hall: shut the **left door**. Kitchen → Right Hall: shut the **right door**. Storeroom → Vent: there's no door, so put on the **mask**.
    - A toy that isn't stopped gets into the office. There are 3.5 seconds to put the mask on (15% power), or it jumps out and eats one of 3 dumplings. The missed word is then shown and spoken.
    - The toys are **scary** by default: broken and sharp-toothed, with a jump scare and slowly failing lights. **Settings → Scary Night Shift toys** switches to silly ones and a gentle "BOO!".
    - Power: raising the cameras 1%, listening again 2%, showing the word 4%, a wrong door or mask 8%. No dumplings or no power ends the night.
    - At higher levels the word is in English and the signs are in Cantonese, with a fourth toy. With sound off, or no Cantonese voice, the word is shown instead of only spoken.
  - A finished game counts like a lesson: stars, a sticker, a lesson level and XP. Losing a game ends it with no stars. Each game keeps its own high scores.
  - Unit tests are always questions.
- **Writing on/off**: a **✍️ Writing** button on the Learn screen (also in Settings → Lesson options) turns typing Jyutping and building Cantonese sentences on or off. When off, lessons use only reading, listening and tapping questions.
- **Characters on/off**: a **字 Characters** button on the Learn screen (also in Settings → Lesson options). Off shows Jyutping only, with no Chinese characters, in every question, answer, word bank and game lantern, for learners who haven't learnt characters.
- **Casual or formal**: a **👋 Words: Casual / 🎩 Words: Formal** button on the Learn screen (also in Settings) switches the words, sentences and translations in every lesson, game, practice and unit test. Formal is polite *spoken* Cantonese (爸爸 → 父親, 廁所 → 洗手間), not written Chinese. Words with no politer version stay the same. Progress is shared between the two, and a word she has only met in one style is introduced as new in the other. A lesson left part-way can be continued in the style it was started in.
- **Skip**: every question has a **Skip** button. Tap **←** to go back to a skipped question and answer it any time; at the end of the lesson, any still unanswered are listed with **Go back and answer** or **Finish anyway**. A lesson finished with skips isn't passed: no level-up, and it's marked orange with **Skipped · not passed** on the map. The next lesson still opens, but the unit test stays locked (and **Jump here?** past that unit is hidden) until the lesson is redone without skipping. A unit test finished with any skip doesn't pass.
- **Saved place**: a question lesson is saved after every answer. Leaving it (✕, back, or closing the app) keeps her place; the map shows **▶ In progress** with **Continue** or **Start over**.
- **Lesson clock**: a small running timer in lessons and the game shows how long the current one has been going, including time from earlier sittings of a resumed lesson.
- **Looking back**: during a lesson, **←** shows earlier questions with her answer and the correct one. It's read-only, so scores are unaffected.
- **Learning dashboard** (Profile → Learning dashboard): time today and this week, sessions, average session length, bar charts of minutes and stars per day (7 or 30 days), time in each way of learning, and a log of every session. Only time with the app open counts.
- **Phones and tablets**: phones stay in portrait. Tablets rotate freely and get larger text, with two columns in landscape (the path beside the buddy, and rewards beside the sticker book). The rules are in `lib/layout.ts`.
- **Audio**: the phone's Cantonese text-to-speech voice (`yue-HK` / `zh-HK`). If none is installed, the Learn screen shows a one-time tip and Settings gives the steps: *Settings → System → Languages → Text-to-speech output → Speech Services by Google → ⚙ → Install voice data → Cantonese (Hong Kong)*. Then tap **Check again** in the app's Settings.

## Difficulty

You choose a level when you start, and can change it in **Settings**:

| Level | Starts at | Base difficulty |
|---|---|---|
| Beginner | Unit 1 | 0 |
| Intermediate | Unit 3 | 2 |
| Advanced | Unit 5 | 4 |

Each lesson gets a difficulty score from 0 to 10: `level base + 0.75 × unit + lesson level`. As the score rises (`lib/engine/difficulty.ts`):

- Recognition exercises give way to production: building sentences and typing
- You get more answer options, and the wrong options look more like the right one
- More extra words appear in word banks, and tone questions have more options
- The script moves from Jyutping first, to characters and Jyutping, to characters only (tap a prompt for a hint)
- Typed answers must include tone numbers
- More older words are mixed in for review

## Running it

```bash
npm install
npm run start   # scan the QR code with the Expo Go app on your Android phone, or press a for an emulator
npm run web     # run in the browser
npm test        # engine, progress and exercise component tests
npm run typecheck
```

## Building and deploying

Builds run on EAS Build from GitHub Actions. They need an `EXPO_TOKEN` secret in this repo (Settings → Secrets and variables → Actions).

- **Automatically:** every merged pull request (any push to `main`, except README/Markdown-only changes) builds a `preview` APK.
- **Manually:** open **Actions → EAS Build (Android) → Run workflow** and pick a profile:
  - `preview`: an installable APK for internal testing
  - `production`: a store build with automatic version numbers

When a build finishes, its run page on GitHub shows an **install link** in the summary.

The profiles are in `eas.json`. The workflow is in `.github/workflows/eas-build.yml`.

### Installing the APK on your phone

1. When the `preview` run finishes, open it on GitHub (Actions tab). The summary at the top shows the install link; it's also at the end of the **Build on EAS** step's log.
2. Open that link on your phone, or scan the build page's QR code, and tap **Install** to download the `.apk`.
3. Open the downloaded file. The first time, Android asks you to allow your browser to **Install unknown apps**. Allow it, then install.

Because EAS signs every build with the same stored key, a new `preview` build installs over the old one and keeps your progress.

## Project structure

```
app/                 Expo Router screens: tabs (Learn, Practice, Profile, Settings), onboarding, lesson runner
components/          UI building blocks and exercises/ (one component per exercise type)
lib/content/         Course data (course.ts) and lookups
lib/engine/          Pure logic: difficulty, lesson generation, grading, spaced repetition, lesson planning
lib/progress.ts      XP, streaks, hearts, unlocking (pure functions)
lib/context/         React context that persists progress with AsyncStorage
lib/rewards.ts       Reward goals, progress, claiming (pure functions)
lib/stickers.ts      Sticker pages (one per unit) and sticker picking
lib/mascot.ts        Buddy species, growth stages, mood and cheers
lib/game.ts          Lantern Catch: waves, speed, scoring (pure functions)
lib/night.ts         Night Shift: rooms, routes, power, clock (pure functions); words come from lib/game.ts
lib/nightSounds.ts   Night Shift sound effects (files in assets/night/)
lib/dashboard.ts     Session time totals and per-day stats for the dashboard
__tests__/           Jest tests: engine, progress rules, rewards, stickers, buddy and every exercise component
```

To add content, add words or sentences in `lib/content/course.ts`. In a sentence, separate the tokens with `|` in both the characters and the Jyutping. Each token's Jyutping needs one syllable per character, and the tests check this. If it has a politer version, add that to `lib/content/formal.ts` under the casual word or sentence.

## Content note

The vocabulary, Jyutping and tones were written carefully, but they **should be reviewed by a native Cantonese speaker** before a public release.
