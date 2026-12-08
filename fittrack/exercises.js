/* Exercise library: well-known lifts with sensible defaults.
   [name, muscle group, type, sets, rep min, rep max, animation, aliases] */
(function () {
  const C = 'compound', I = 'isolation';
  const L = [
    // Chest
    ['Barbell Bench Press', 'Chest', C, 3, 6, 10, 'bench', 'flat bench bb'],
    ['Dumbbell Bench Press', 'Chest', C, 3, 8, 12, 'bench', 'db flat press'],
    ['Incline Barbell Bench Press', 'Chest', C, 3, 6, 10, 'incline', 'incline bb'],
    ['Incline Dumbbell Press', 'Chest', C, 3, 8, 12, 'incline', 'incline db'],
    ['Decline Bench Press', 'Chest', C, 3, 8, 12, 'bench', 'decline'],
    ['Close-Grip Bench Press', 'Triceps', C, 3, 6, 10, 'bench', 'cgbp narrow'],
    ['Smith Machine Bench Press', 'Chest', C, 3, 8, 12, 'bench', 'smith'],
    ['Smith Machine Incline Press', 'Chest', C, 3, 8, 12, 'incline', 'smith incline'],
    ['Machine Chest Press', 'Chest', C, 3, 8, 12, 'machinepress', 'chest press machine hammer strength'],
    ['Incline Machine Press', 'Chest', C, 3, 8, 12, 'machinepress', 'incline chest press machine'],
    ['Pec Deck Fly', 'Chest', I, 3, 12, 15, 'pecdeck', 'butterfly machine fly'],
    ['Cable Chest Fly', 'Chest', I, 3, 12, 15, 'cablefly', 'cable crossover'],
    ['Low-to-High Cable Fly', 'Chest', I, 3, 12, 15, 'cablefly', 'upper chest cable fly'],
    ['Dumbbell Fly', 'Chest', I, 3, 10, 15, 'cablefly', 'db flyes'],
    ['Incline Dumbbell Fly', 'Chest', I, 3, 10, 15, 'cablefly', 'incline flyes'],
    ['Push-Up', 'Chest', C, 3, 10, 20, 'pushup', 'press up pushup'],
    ['Weighted Push-Up', 'Chest', C, 3, 8, 15, 'pushup', 'pushup'],
    ['Chest Dip', 'Chest', C, 3, 8, 12, 'dip', 'dips'],
    // Back
    ['Lat Pulldown', 'Back', C, 3, 8, 12, 'pulldown', 'wide grip pulldown lats'],
    ['Neutral-Grip Lat Pulldown', 'Back', C, 3, 10, 12, 'pulldown', 'close grip pulldown v-bar'],
    ['Reverse-Grip Lat Pulldown', 'Back', C, 3, 10, 12, 'pulldown', 'underhand pulldown'],
    ['Single-Arm Cable Pulldown', 'Back', C, 3, 10, 15, 'pulldown', 'one arm pulldown'],
    ['Pull-Up', 'Back', C, 3, 5, 10, 'pullup', 'pullup'],
    ['Chin-Up', 'Back', C, 3, 5, 10, 'pullup', 'chinup underhand'],
    ['Assisted Pull-Up', 'Back', C, 3, 8, 12, 'pullup', 'machine assisted'],
    ['Seated Cable Row', 'Back', C, 3, 10, 12, 'row', 'low row cable'],
    ['Wide-Grip Cable Row', 'Back', C, 3, 10, 12, 'row', 'upper back row'],
    ['Machine Row', 'Back', C, 3, 10, 12, 'row', 'seated row machine hammer strength'],
    ['Chest-Supported Row', 'Back', C, 3, 10, 12, 'csrow', 'incline dumbbell row seal row'],
    ['T-Bar Row', 'Back', C, 3, 8, 12, 'tbar', 'tbar landmine row'],
    ['Barbell Row', 'Back', C, 3, 6, 10, 'tbar', 'bent over row bb pendlay'],
    ['Pendlay Row', 'Back', C, 3, 5, 8, 'tbar', 'barbell row from floor'],
    ['One-Arm Dumbbell Row', 'Back', C, 3, 8, 12, 'csrow', 'single arm db row kroc'],
    ['Straight-Arm Cable Pulldown', 'Back', I, 3, 12, 15, 'straightarm', 'straight arm pushdown lat prayer'],
    ['Dumbbell Pullover', 'Back', I, 3, 10, 15, 'straightarm', 'pullover'],
    ['Deadlift', 'Back', C, 3, 3, 6, 'deadlift', 'conventional deadlift'],
    ['Rack Pull', 'Back', C, 3, 4, 8, 'deadlift', 'block pull'],
    ['Back Extension', 'Back', I, 3, 10, 15, 'rdl', 'hyperextension lower back'],
    ['Barbell Shrug', 'Back', I, 3, 10, 15, 'shrug', 'traps shrugs'],
    ['Dumbbell Shrug', 'Back', I, 3, 10, 15, 'shrug', 'traps shrugs db'],
    // Shoulders
    ['Overhead Press', 'Shoulders', C, 3, 5, 8, 'ohpress', 'ohp military press standing barbell'],
    ['Seated Dumbbell Shoulder Press', 'Shoulders', C, 3, 8, 12, 'ohpress', 'db shoulder press'],
    ['Machine Shoulder Press', 'Shoulders', C, 3, 8, 12, 'ohpress', 'shoulder press machine'],
    ['Arnold Press', 'Shoulders', C, 3, 8, 12, 'ohpress', 'arnold'],
    ['Push Press', 'Shoulders', C, 3, 4, 8, 'ohpress', 'push press'],
    ['Dumbbell Lateral Raises', 'Shoulders', I, 3, 12, 15, 'lateral', 'side raise db lateral'],
    ['Cable Lateral Raises', 'Shoulders', I, 3, 12, 15, 'lateral', 'cable side raise'],
    ['Machine Lateral Raise', 'Shoulders', I, 3, 12, 15, 'lateral', 'lateral raise machine'],
    ['Front Raise', 'Shoulders', I, 3, 10, 15, 'frontraise', 'dumbbell front raise plate'],
    ['Upright Row', 'Shoulders', C, 3, 10, 12, 'uprightrow', 'cable barbell upright row'],
    ['Reverse Pec Deck', 'Shoulders', I, 3, 12, 15, 'reversefly', 'rear delt machine fly'],
    ['Rear Delt Dumbbell Fly', 'Shoulders', I, 3, 12, 15, 'reversefly', 'bent over reverse fly'],
    ['Face Pull', 'Shoulders', I, 3, 12, 15, 'reversefly', 'rope face pull rear delt'],
    ['Cable Rear Delt Fly', 'Shoulders', I, 3, 12, 15, 'reversefly', 'reverse cable crossover'],
    // Biceps
    ['Dumbbell Biceps Curls', 'Biceps', I, 3, 10, 12, 'curl', 'db curl bicep'],
    ['Barbell Curl', 'Biceps', I, 3, 8, 12, 'curl', 'bb curl ez bar'],
    ['EZ-Bar Curl', 'Biceps', I, 3, 8, 12, 'curl', 'ez curl'],
    ['Hammer Curl', 'Biceps', I, 3, 10, 12, 'curl', 'neutral grip curl brachialis'],
    ['Incline Dumbbell Curl', 'Biceps', I, 3, 10, 12, 'curl', 'incline curl'],
    ['Preacher Curl', 'Biceps', I, 3, 10, 12, 'curl', 'scott curl machine'],
    ['Cable Curl', 'Biceps', I, 3, 10, 15, 'curl', 'cable bicep curl'],
    ['Bayesian Cable Curl', 'Biceps', I, 3, 10, 15, 'curl', 'behind body cable curl'],
    ['Concentration Curl', 'Biceps', I, 3, 10, 12, 'curl', 'seated concentration'],
    ['Spider Curl', 'Biceps', I, 3, 10, 15, 'curl', 'prone curl'],
    ['Reverse Curl', 'Biceps', I, 3, 10, 15, 'curl', 'forearm reverse grip curl'],
    ['Wrist Curl', 'Biceps', I, 3, 12, 20, 'curl', 'forearms wrist'],
    // Triceps
    ['Rope Triceps Pushdown', 'Triceps', I, 3, 10, 12, 'pushdown', 'rope pushdown tricep'],
    ['Straight-Bar Pushdown', 'Triceps', I, 3, 10, 12, 'pushdown', 'v-bar bar pushdown tricep'],
    ['Single-Arm Cable Pushdown', 'Triceps', I, 3, 10, 15, 'pushdown', 'one arm pushdown'],
    ['Overhead Cable Triceps Extension', 'Triceps', I, 3, 10, 12, 'ohext', 'overhead rope extension tricep'],
    ['Overhead Dumbbell Extension', 'Triceps', I, 3, 10, 12, 'ohext', 'db french press seated tricep'],
    ['Skull Crusher', 'Triceps', I, 3, 8, 12, 'skull', 'lying triceps extension ez bar'],
    ['Dumbbell Skull Crusher', 'Triceps', I, 3, 10, 12, 'skull', 'lying db extension'],
    ['Triceps Kickback', 'Triceps', I, 3, 12, 15, 'kickback', 'db cable kickback'],
    ['Triceps Dip', 'Triceps', C, 3, 8, 12, 'dip', 'parallel bar dips'],
    ['Bench Dip', 'Triceps', C, 3, 10, 15, 'dip', 'bench dips'],
    ['Machine Triceps Extension', 'Triceps', I, 3, 10, 15, 'pushdown', 'tricep machine'],
    ['Diamond Push-Up', 'Triceps', C, 3, 8, 15, 'pushup', 'close grip pushup'],
    // Legs (quads)
    ['Barbell Back Squat', 'Legs', C, 3, 5, 8, 'squat', 'squat back squat'],
    ['Front Squat', 'Legs', C, 3, 5, 8, 'squat', 'front squat'],
    ['Goblet Squat', 'Legs', C, 3, 8, 12, 'squat', 'db kb goblet'],
    ['Hack Squat', 'Legs', C, 3, 8, 12, 'legpress', 'hack machine'],
    ['Smith Machine Squat', 'Legs', C, 3, 8, 12, 'squat', 'smith squat'],
    ['Leg Press', 'Legs', C, 3, 10, 15, 'legpress', 'leg press machine'],
    ['Bulgarian Split Squat', 'Legs', C, 3, 8, 12, 'lunge', 'rear foot elevated split squat rfess'],
    ['Walking Lunge', 'Legs', C, 3, 10, 12, 'lunge', 'lunges'],
    ['Reverse Lunge', 'Legs', C, 3, 8, 12, 'lunge', 'lunges'],
    ['Step-Up', 'Legs', C, 3, 8, 12, 'lunge', 'box step up'],
    ['Leg Extension', 'Legs', I, 3, 12, 15, 'legext', 'quad extension machine'],
    // Hamstrings & glutes
    ['Romanian Deadlift', 'Hamstrings', C, 3, 8, 10, 'rdl', 'rdl barbell'],
    ['Dumbbell Romanian Deadlift', 'Hamstrings', C, 3, 8, 12, 'rdl', 'db rdl'],
    ['Stiff-Leg Deadlift', 'Hamstrings', C, 3, 8, 10, 'rdl', 'sldl stiff legged'],
    ['Good Morning', 'Hamstrings', C, 3, 8, 12, 'rdl', 'good morning'],
    ['Lying Leg Curl', 'Hamstrings', I, 3, 10, 15, 'legcurl', 'hamstring curl prone'],
    ['Seated Leg Curl', 'Hamstrings', I, 3, 10, 15, 'legcurl', 'hamstring curl seated'],
    ['Nordic Curl', 'Hamstrings', I, 3, 5, 8, 'legcurl', 'nordic ham'],
    ['Sumo Deadlift', 'Glutes', C, 3, 3, 6, 'deadlift', 'sumo'],
    ['Trap Bar Deadlift', 'Glutes', C, 3, 5, 8, 'deadlift', 'hex bar'],
    ['Barbell Hip Thrust', 'Glutes', C, 3, 8, 12, 'hipthrust', 'hip thrust glutes'],
    ['Glute Bridge', 'Glutes', C, 3, 10, 15, 'hipthrust', 'bridge'],
    ['Cable Glute Kickback', 'Glutes', I, 3, 12, 15, 'kickback', 'glute kickback'],
    ['Hip Abduction Machine', 'Glutes', I, 3, 12, 20, 'legext', 'abductor outer thigh'],
    ['Hip Adduction Machine', 'Legs', I, 3, 12, 20, 'legext', 'adductor inner thigh'],
    // Calves
    ['Standing Calf Raise', 'Calves', I, 3, 10, 15, 'calf', 'calf raise machine'],
    ['Seated Calf Raise', 'Calves', I, 3, 12, 20, 'calf', 'seated calf'],
    ['Leg Press Calf Raise', 'Calves', I, 3, 12, 20, 'legpress', 'calf press'],
    ['Single-Leg Calf Raise', 'Calves', I, 3, 10, 15, 'calf', 'one leg calf'],
    // Core
    ['Crunch', 'Core', I, 3, 12, 20, 'crunch', 'abs crunches'],
    ['Cable Crunch', 'Core', I, 3, 10, 15, 'crunch', 'kneeling cable crunch abs'],
    ['Machine Crunch', 'Core', I, 3, 10, 15, 'crunch', 'ab machine'],
    ['Hanging Leg Raise', 'Core', I, 3, 8, 15, 'crunch', 'leg raises abs'],
    ['Lying Leg Raise', 'Core', I, 3, 10, 20, 'crunch', 'leg raises abs'],
    ['Sit-Up', 'Core', I, 3, 10, 20, 'crunch', 'situp'],
    ['Plank', 'Core', I, 3, 30, 60, 'pushup', 'plank seconds hold'],
    ['Russian Twist', 'Core', I, 3, 12, 20, 'crunch', 'oblique twist'],
    ['Ab Wheel Rollout', 'Core', I, 3, 8, 12, 'pushup', 'ab roller'],
    ['Cable Woodchop', 'Core', I, 3, 10, 15, 'straightarm', 'woodchopper oblique'],
    // Full body / power
    ['Power Clean', 'Full body', C, 3, 3, 5, 'deadlift', 'clean olympic'],
    ['Kettlebell Swing', 'Full body', C, 3, 12, 20, 'rdl', 'kb swing'],
    ['Farmer\'s Walk', 'Full body', C, 3, 20, 40, 'walk', 'farmers carry loaded carry'],
    ['Thruster', 'Full body', C, 3, 8, 12, 'squat', 'squat press']
  ];
  const groups = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Full body'];
  const list = L.map(([name, group, type, sets, repMin, repMax, anim, alias], i) => ({ i, name, group, type, sets, repMin, repMax, anim, hay: (name + ' ' + group + ' ' + (alias || '')).toLowerCase() }));
  function search(q, limit) {
    const words = q.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const e of list) {
      if (!words.every((w) => e.hay.includes(w))) continue;
      const n = e.name.toLowerCase();
      let s = 0;
      if (n.startsWith(words[0])) s += 3;
      if (words.every((w) => n.includes(w))) s += 2;
      s -= e.i / 1000; // list order = most common first
      scored.push([s, e]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, limit || 8).map((x) => x[1]);
  }
  function find(name) { const n = (name || '').trim().toLowerCase(); return list.find((e) => e.name.toLowerCase() === n) || null; }
  window.ExLib = { list, groups, search, find, byGroup: (g) => list.filter((e) => e.group === g) };
})();
