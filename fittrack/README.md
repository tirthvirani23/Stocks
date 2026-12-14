# LiftStreak

A workout, cardio and protein tracker for your iPhone or Android home screen. **Friends guide:** [LiftStreak-Guide.pdf](LiftStreak-Guide.pdf) It works offline, and all data stays on your phone.

## What a day needs
- **Lifting:** tick off **every** exercise, then take a gym photo to finish. Both are needed. Sunday is the rest day.
- **Cardio:** log walking or jogging until you reach **200 kcal**, **and** add **two screenshots** of that day's workout from the Fitbit app: **1. the summary** (top of the workout page) and **2. the heart-rate zones** (scroll down). No other photo counts. If you turn off *Fitbit proof* under *More*, any cardio photo counts again (treadmill screen, watch summary or you on your walk).
- **Protein + heart rate:** log **1 glass** **and** add a photo of you drinking it, **and** at night add a screenshot of the day's **heart-rate graph** from the Fitbit app. The green ring and the day only close once it's in. A *Before bed* card from 9 pm and an 11 pm ping (plus an optional daily 11 pm calendar alarm under *More*) remind you.

**Rest days (😴) are full rest:** on a planned rest day, lifting, cardio and protein are all not needed, and the day counts as complete. Anything you do log is a bonus, and it still counts toward your cardio and protein totals. This also applies to past rest days. A punishment day that falls on a rest day still needs cardio and protein.

**Editing a workout never changes the past:** each day is judged on the exercises its workout had that day. Adding or deleting an exercise in *Plan* only affects today (until it's finished) and future days.

When all three are done, the day is complete and your 🔥 streak grows. You may miss **1 day per week** without losing the streak; it shows as 💤. You can change the number of free days under *Plan → Daily goals*.

Every **perfect week** (every day of the week complete) banks one extra rest day, up to 3. A banked day is used automatically when you miss a day beyond the weekly allowance, and shows as 🛡️.

**Punishment days:** if a missed day would still break the streak, the next day becomes a ⚔️ punishment day: your workout with 1.5× the sets (3 sets → 5), **30 min** of cardio plus the usual 200 kcal, and your protein. Complete it and the missed day is forgiven (🩹), so the streak continues. Miss it and the streak resets. On a rest day, the punishment is cardio and protein only. You can change the minutes and the set multiplier in *Plan*.

**Warm-up and stretches:** every workout starts with a guided ~3 min warm-up (animated moves with timers, picked for the muscles you train, ending with 2 ramp-up sets) and ends with ~2 min of stretches. 10+ minutes of cardio before lifting counts as the warm-up. Sets can't be ticked before the warm-up, and lifting only counts once the stretches are done too. Switch it off under *More*.

**Monthly report card:** a grade (A+ to E), stats against last month, PRs and badges for any month, with a shareable image. *Streaks → Monthly report card*, or the card on Today in the first week of a new month.

**Moving a rest day:** skipping the gym? Tap *Rest* on that day and this week's next rest day becomes a gym day with the skipped workout. Rest can't add extra rest days, and tapping the workout again undoes the swap.

**Dumbbells:** log the weight of **one** dumbbell (from 14 Dec 2026). For moves with a dumbbell in each hand, volume counts both (×2): workout summary, weekly recap, totals, Progress and the PDF report. One-dumbbell moves (goblet squat, pullover, overhead extension) count as logged. The set table says *kg each*. Older dumbbell logs were halved once so charts and records line up; if you already logged one dumbbell before, *More → Units → undo* puts them back.

**Bodyweight moves:** crunches, leg raises, knee raises, sit-ups, planks, dead bugs, bird dogs, mountain climbers, V-ups, hollow holds, ab wheel, push-ups, inverted rows and bodyweight squats are **reps only**: no weight box in the set table or the coach, and records and progress go by reps. Cable, machine or weighted versions (cable crunch, machine crunch) keep the weight. Any weight logged on them before was cleared.

**What a week is:** a week is **6 workouts**, not Monday to Sunday. Rest days don't count; each one belongs to the week of the workout before it. With Sunday off that's still Mon–Sun; with 2 rest days a week lasts 8 or 9 days. Everything weekly uses it: the free rest day, perfect weeks, the full-body goal, heart points, sets per week, the recap, the *This week* strip (it shows *workout 3 of 6*), moving a rest day, cardio per week, badges and the PDF report. It started on 14 Dec 2026 (or the day you install); older days keep their Mon–Sun weeks.

**Rest days per week:** in *Plan*, pick 1 (the weekly schedule, Sunday off) or 2. With 2 you choose the second rest day, and training days rotate A → B → C so no workout is skipped. It only changes today onwards.

**Genuine reasons (🧾):** for a serious emergency, an out-of-town trip or an illness, tap *Can't train? Add a genuine reason* on Today, pick the dates and add 1–3 proof photos (hospital papers, ticket, doctor's note…). Excused days pause the streak instead of breaking it. Up to 5 a month (trips don't count), 7 days back or 30 days ahead. Optional: add your own Anthropic API key under *More → 🤖 AI* and Claude checks the photos before approving. The key stays on the phone and is never put in backups.

Photos must be taken on the day they prove. The app reads each photo's date and refuses photos from other days.

## Features
- **Workout coach**: tap ▶ Start coach (or ▶ Coach me through this on any exercise). It waits while you set weight and reps, gives you a 5-second count-in, counts your reps out loud at your chosen tempo (or from phone motion, beta), logs the set, runs the rest timer and starts the next set by itself. It pauses when you leave the app mid-set and picks up where you left off.
- **Metric units throughout**: kg and g, km, m (distances under 1 km) and cm. Fitbit screenshots in miles, yards, mph or /mi pace (and kJ) are converted to km, min/km and kcal automatically. Anyone who had logged in lb is converted to kg once.
- **⌚ Fitbit heart rate** (with an Anthropic key): Claude checks both cardio screenshots are from the same Fitbit workout on that day (if one is wrong, only that one is removed). It reads everything on them: activity, device, start time, duration, calories, distance, steps, pace, average and max heart rate, cardio load, zone minutes, time in each heart-rate zone and the zone thresholds. These show under the cardio card on Today, and it logs the cardio for you if you haven't. If you logged it yourself, Fitbit's minutes, calories and distance replace yours on the matching entry (the one closest in time, within 10 minutes or half the workout), with your numbers shown underneath and an *Undo* button; after Undo it's left alone. From the whole-day screenshot it reads resting, low and high heart rate and your heart rate during the workout. The numbers show on *Body → ❤️ Cardio*: weekly zone minutes, cardio load and workout steps, a resting heart rate trend, zones this week and every workout's numbers. Fitbit zone minutes replace the estimated heart points for that workout. Without a key or offline, screenshots still count. The rules start the day after you update (today and earlier never change), and rest days need neither.
- **Cardio on the muscle map**: 🔥 Worked and 🔋 Rest include cardio as about 1 set per 20 minutes (1.5 if vigorous, at most 3 a session) for the muscles each activity works most, half for helpers. Tap *🏃 Cardio included* to see lifting only. The weekly full-body goal and badges count lifting only.
- **Body tab: ❤️ Cardio**: heart points this week (1 per moderate minute, 2 per vigorous minute) against the WHO goal of 150, the last 8 weeks, an effort mix (easy, steady, tempo, hard, estimated from the activity type), a front and back figure of the muscles your cardio works, and every activity with its minutes, for the last 7 days, 4 weeks or 12 weeks. The effort mix is estimated from the activity type; your Fitbit numbers appear in the heart-rate card above it.
- **Body tab: 📈 Progress**: every exercise you've logged and how much stronger you've got over 4 weeks, 3 months, 6 months or all time: lifts trained, how many got stronger, the average change in estimated max, new bests, your biggest gains and lifts that are stuck (no new best in 3 sessions). Each lift has a mini chart and its change since the start of the period; filter by body part, sort by recent, most gain or A–Z, and tap one for its full chart, best set, strength level and every session.
- **📄 Progress report (PDF)** to send to a partner or coach (*Body → Progress → PDF*, *Streaks*, or *More → Share my progress*): 7 days, 30 days, 3 months or all time. Overview (perfect days, workouts, streaks, PRs, weight lifted, cardio, heart points, protein, daily goals hit, a consistency calendar, highlights), strength charts and a table of every lift, muscles trained with the heat map, cardio and Fitbit heart rate, and an optional day-by-day log. Made on the phone and shared with the share sheet; photos are never included.
- **Body tab: muscle heat map**: a front and back figure with 23 muscles coloured by sets per week (this week, 4 weeks or 3 months), recovery (days since each muscle was worked) or your plan for the next 7 days. Shows muscles on target, push/pull, upper/lower and front/back balance, and a detail card for each muscle (8-week trend, your exercises for it, more ideas, build a workout for it).
- **Progress on every exercise**: best set, estimated one-rep max, volume and today vs last time, a chart (estimated max, top weight or volume; reps for bodyweight moves), today's target and every session's sets. All past sets are included: the history is rebuilt from every logged day, and adding, removing or editing sets updates it.
- **How did that set feel?** One tap after each set (Easy, Good, Hard; the coach asks during rest). It tunes the next target: add weight sooner when everything felt easy, go a little lighter when it felt hard and reps fell short.
- **Workout summary** when you finish: time, weight lifted, sets and reps, records, a map of the muscles worked, each exercise's top set and volume vs the last time you did that workout, with a shareable image.
- **All my records**: best set, estimated max and best volume for every exercise, newest first (from Progress or Streaks → Recent PRs).
- **Strength level** for the big lifts: Beginner → Elite for your estimated max and bodyweight, with what you need for the next level.
- **Full-body week**: on the Body tab, hit 10+ sets for chest, back, shoulders, arms and legs and 6+ for core in one week for +25 coins, with badges at 1, 4 and 12 weeks.
- **Voice coach**: spoken rep counts, rest warnings, and move names and side switches during warm-ups and stretches. Choose the voice (the most natural Premium/Enhanced voices first) and its speed in More → Coach & figure, with a Test button.
- **Create tab**: build a workout for any body part, several body parts together, a shortcut (Push, Pull, Legs, Upper, Lower, Full body, Arms, Abs) or a two-in-one pair (Legs + Abs, Chest + Triceps, Back + Biceps…) by goal, time, kit and level; swap, shuffle, add or remove moves, check muscle coverage, then save it and pick its days. It can also plan a whole 2–6 day week, and it holds the ready-made workouts and a short guide to building good workouts.
- **🤖 AI workout check** (optional, uses your own Anthropic API key): tap *Ask AI to check this workout* under any workout in *Plan*, or *Done, then ask AI to check it* after saving one in Create. Claude reviews the exercise order, balance, sets and reps, and exercise choice. It also looks at your other workouts, your weekly schedule and your recent lifts. It suggests a better order, swaps, adds, removes, set/rep changes and tips; you tick the ones you want and tap *Apply*. *Undo AI changes* puts the workout back. The last check is saved, so reopening it is free.
- **Demo controls**: play/pause, a slider to scrub through one rep, 1×, ½× and ¼× slow motion, a ⚠️ Mistake view of the most common error, muscle labels that glow as each muscle works, and tabs for Form, Muscles and Progress.
- **Your figure**: a man or woman figure in a lean, regular or muscular build, plus rep tempo (natural, 2-0-1, 3-1-1 or 4-0-2).
- Swap suggestions when editing an exercise: other exercises that train the same muscles.
- Day and night mode (More → Appearance: Night, Day or Auto to follow the phone).
- An exercise library of 175+ well-known lifts with 135+ 3D animations on real equipment (racks, benches, cables, machines, sled, battle ropes, plyo box, rower, bike, bands): search or browse by muscle when adding an exercise, and its sets, reps, type and animation are filled in for you.
- Ready-made workouts: search "legs", "abs", "chest", "push", "full body" and so on to get 2–3 complete workouts. Add one as a new workout (then pick its day) or add all its exercises to an existing workout.
- Cardio timer with 12 cardio types, calorie estimates from your bodyweight, distance and pace, interval sessions with beeps (walk/jog, HIIT, 12-3-30 and an 8-level walk-to-run plan), and a cardio progress chart with personal bests on the Streaks tab.
- Workouts A, B and C from the programme: A Mon, B Tue, C Wed, then A Thu, B Fri, C Sat. Sunday is rest. Edit exercises, sets, reps, order and schedule any time in **Plan**.
- A 3D demo for each exercise that you can drag to turn and see from any angle, with the muscles it works highlighted and named on the figure (main muscles in red, helpers in orange), posture instructions (set up, move, avoid) written for every exercise, editable weight and reps for each set, the numbers from last time, a hint to add weight, and a rest timer.
- A strength chart for every exercise and 🏆 personal-record alerts.
- Recommended weight and reps for each exercise, using double progression: add reps until every set hits the top of the range for 2 sessions, then add weight (+2.5 kg compound, +2 kg isolation) and start again at the bottom of the range. Tap *Apply* to fill in your sets.
- A weekly recap at the start of each week comparing last week with the week before.
- Streaks (perfect days, workouts, cardio, protein), XP levels, 60 badges and a calendar. **Rewards:** coins for every perfect day, workout, PR, perfect week and badge; a shop with streak freezes, colour themes and fire confetti; flame tiers (Spark → Bronze → Silver → Gold → Diamond → Legendary) as your streak grows; and your own real rewards (e.g. new shoes at a 30-day streak) with progress bars and an unlock celebration.
- **Share**: makes a streak image (optionally with today's photo), or a **progress link** that opens a read-only page with your streaks, calendar, badges and recent workouts as of that moment.
- A reminder every 7 days to back up to iCloud Drive (one tap: the file is ready in advance), a daily snapshot kept on the phone for the last 7 days (works offline; More → Backup → Restore a daily snapshot), plus import to restore (More tab).

## Put it on your iPhone
The app must be served over HTTPS. The free option is GitHub Pages:
1. On GitHub, open this repository → **Settings → Pages**.
2. Under *Build and deployment*, set the source to **Deploy from a branch**, choose the branch that contains this folder, choose `/ (root)`, and save.
3. After a minute, open `https://<your-username>.github.io/<repo>/fittrack/` in **Safari** on your iPhone.
4. Tap **Share → Add to Home Screen**.

The home-screen app keeps its data separately from Safari, so log from the app icon.
