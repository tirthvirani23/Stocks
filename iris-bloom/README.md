# Iris & Bloom 🌸

**Guide:** [Iris-Bloom-Guide.pdf](Iris-Bloom-Guide.pdf)

A cute study, food and wellbeing tracker for Vandana's cornea, phaco and refractive fellowship. It runs on the iPhone home screen and works offline. All data stays on the phone.

## What's inside

**Study 📚**
- Study timer that keeps running when the app is closed, or add sessions by hand.
- For each session: topic (Cornea, Refractive surgery, Investigations, Cataract & IOL, Conjunctiva, Lids, Retina, Glaucoma, Squint, Other), subtopics, type (📖 Reading / 🔁 Revision / ✍️ Notes making), 1st / 2nd / 3rd+ reading, book, first and last page (pages read are counted), notes.
- Photos of the first and last page. ✨ Iris can read the page numbers and key points from them, and those points feed the MCQs.
- 🩺 Patients to read about, with a 🚨 stat flag, carried over until ticked.
- 🦪 Pearl of the day.
- 🗓️ Daily reading plan, filled from a recommended weekly fellowship schedule (which you can edit).
- 🔁 Spaced revision: first readings get revisions after 1, 3, 7, 21 and 45 days. Logging a Revision session ticks one off.
- 🧠 **Daily 10 MCQs** written by Claude from what she studied that day, plus due revisions and past mistakes. Each has the answer, why each wrong option is wrong, and a memory tip. Wrong answers go to the 📕 mistake notebook and come back after 3 days until answered right twice.
- 📚 Book shelf with progress bars, and suggested fellowship books (Krachmer, BCSC 8/11/13, Seibel, Sinjab, IOL Calculations and more) that can be added to her books or straight into a day's plan.
- 🗺️ Coverage map of every subtopic, scores by topic, quiz history and an exam countdown.

**Food & water 🍓**
- 📸 Snap a meal: Claude identifies each item, estimates portions, calories, protein, carbs, fat and fibre, and labels it Protein-rich, Carb-rich, Fat-rich or Balanced with a score out of 10. Every number can be edited, and portions rescaled (½×, 1×, 1½×, 2×).
- A heads-up appears when a meal is low in protein, oily or scores poorly. Reminders through the day cover low protein, water, fibre, skipped breakfast, too much tea or coffee, and going over or under calories.
- Daily targets from height, age, weight and goal (or set your own), favourite meals, water glasses, tea/coffee counter, and a full history since day one.

**Me 🌙**: sleep hours and quality, mood out of 10, weight with a graph and BMI, optional period tracker.

**Streaks ✨**: 🔥 streaks for Study, MCQs, Sleep, Water and Food logging, a monthly calendar, 22 badges, a weekly 💌 report card with a grade, and a daily checklist with 🌟 perfect days.

## Streak rules (change them in Streaks → Settings)
- **Study day:** at least 1 hour **and** the 10 MCQs. MCQs can be made optional.
- **Sleep:** at least 7 hours. **Water:** 8 glasses. **Food:** 2 meals logged.
- **🏥 Hectic duty day:** flip the switch on the Today screen. Study and MCQ streaks (and sleep, by default) are protected that day. 2 duty days a week by default.
- **🧊 Streak freeze:** 1 missed day a week is forgiven automatically.

## Backups 💾
Everything lives only on the phone. Every 7 days the Today screen asks for a backup. Tap **Back up**, then **Save to Files → iCloud Drive**. To restore, use Streaks → Backup → Restore. The API key is never put in a backup.

## Put it on the iPhone home screen
The app needs an HTTPS address. GitHub Pages is free:
1. On GitHub, open the **Stocks** repository → **Settings → Pages**.
2. Under *Build and deployment*, choose **Deploy from a branch**, pick the branch that contains the `iris-bloom` folder, choose `/ (root)`, and save.
3. After a minute, open `https://tirthvirani23.github.io/Stocks/iris-bloom/` in **Safari** on her iPhone.
4. Tap **Share → Add to Home Screen**.

The home-screen app keeps its data separately from Safari, so always open it from the icon.

## Adding the Anthropic API key (for food photos and MCQs)
1. On a computer, go to **console.anthropic.com** and sign up or log in. This account is separate from a claude.ai subscription.
2. Open **Settings → Billing** and buy a small prepaid credit (for example $5). There's no subscription: credit is used only when she taps ✨ Make MCQs, ✨ Analyse or ✨ Read pages. Leave auto-reload off.
3. Open **API Keys → Create Key**, name it "Iris & Bloom", and copy the key (it starts with `sk-ant-`). It is shown only once.
4. Send the key to her phone privately (for example AirDrop it in a note, then delete the note).
5. In the app: **Streaks → Settings → ✨ Claude AI**, paste it into **API key**, then tap **Test the key**. "✓ Key works!" means it's set.
6. Optional: set a monthly spend limit under **Settings → Limits** in the console.

Model choice in Settings: **Sonnet 5.5** is the default (very good, roughly ₹2 per meal photo and ₹10 per day's MCQs, estimates). Days without AI use cost ₹0, and **Streaks → ✨ AI usage** shows what each use cost. **Opus 5.5** is the most accurate at about twice the cost, and **Haiku 5.5** is the cheapest. Each food photo or daily MCQ set is one request.

The key is stored only on her phone and is sent only to Anthropic. Anyone holding the phone unlocked could see it in Settings, so keep a spend limit on it.
