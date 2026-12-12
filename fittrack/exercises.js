/* Exercise library: well-known lifts with sensible defaults.
   [name, muscle group, type, sets, rep min, rep max, animation, aliases] */
(function () {
  const C = 'compound', I = 'isolation';
  const L = [
    // Chest
    ['Barbell Bench Press', 'Chest', C, 3, 6, 10, 'bench', 'flat bench bb'],
    ['Dumbbell Bench Press', 'Chest', C, 3, 8, 12, 'bench:db', 'db flat press'],
    ['Incline Barbell Bench Press', 'Chest', C, 3, 6, 10, 'incline:bb', 'incline bb'],
    ['Incline Dumbbell Press', 'Chest', C, 3, 8, 12, 'incline', 'incline db'],
    ['Decline Bench Press', 'Chest', C, 3, 8, 12, 'bench:decline', 'decline'],
    ['Close-Grip Bench Press', 'Triceps', C, 3, 6, 10, 'bench:close', 'cgbp narrow'],
    ['Smith Machine Bench Press', 'Chest', C, 3, 8, 12, 'bench:smith', 'smith'],
    ['Smith Machine Incline Press', 'Chest', C, 3, 8, 12, 'incline:bb', 'smith incline'],
    ['Machine Chest Press', 'Chest', C, 3, 8, 12, 'machinepress', 'chest press machine hammer strength'],
    ['Incline Machine Press', 'Chest', C, 3, 8, 12, 'machinepress', 'incline chest press machine'],
    ['Pec Deck Fly', 'Chest', I, 3, 12, 15, 'pecdeck', 'butterfly machine fly'],
    ['Cable Chest Fly', 'Chest', I, 3, 12, 15, 'cablefly', 'cable crossover'],
    ['Low-to-High Cable Fly', 'Chest', I, 3, 12, 15, 'cablefly:low', 'upper chest cable fly'],
    ['Dumbbell Fly', 'Chest', I, 3, 10, 15, 'dbfly', 'db flyes'],
    ['Incline Dumbbell Fly', 'Chest', I, 3, 10, 15, 'dbfly:incline', 'incline flyes'],
    ['Push-Up', 'Chest', C, 3, 10, 20, 'pushup', 'press up pushup'],
    ['Weighted Push-Up', 'Chest', C, 3, 8, 15, 'pushup', 'pushup'],
    ['Chest Dip', 'Chest', C, 3, 8, 12, 'dip', 'dips'],
    ['Landmine Press', 'Chest', C, 3, 8, 12, 'landpress', 'landmine chest press upper chest'],
    ['Cable Crossover (High-to-Low)', 'Chest', I, 3, 12, 15, 'cablefly', 'high to low cable fly lower chest crossover'],
    ['Dumbbell Squeeze Press', 'Chest', C, 3, 10, 12, 'bench:db', 'crush press squeeze db'],
    ['Wide Push-Up', 'Chest', C, 3, 10, 20, 'pushup', 'wide grip pushup press up'],
    // Back
    ['Lat Pulldown', 'Back', C, 3, 8, 12, 'pulldown', 'wide grip pulldown lats'],
    ['Neutral-Grip Lat Pulldown', 'Back', C, 3, 10, 12, 'pulldown:close', 'close grip pulldown v-bar'],
    ['Reverse-Grip Lat Pulldown', 'Back', C, 3, 10, 12, 'pulldown', 'underhand pulldown'],
    ['Single-Arm Cable Pulldown', 'Back', C, 3, 10, 15, 'pulldown:close', 'one arm pulldown'],
    ['Pull-Up', 'Back', C, 3, 5, 10, 'pullup', 'pullup'],
    ['Chin-Up', 'Back', C, 3, 5, 10, 'pullup:chin', 'chinup underhand'],
    ['Assisted Pull-Up', 'Back', C, 3, 8, 12, 'pullup', 'machine assisted'],
    ['Seated Cable Row', 'Back', C, 3, 10, 12, 'row', 'low row cable'],
    ['Wide-Grip Cable Row', 'Back', C, 3, 10, 12, 'row:wide', 'upper back row'],
    ['Machine Row', 'Back', C, 3, 10, 12, 'row', 'seated row machine hammer strength'],
    ['Chest-Supported Row', 'Back', C, 3, 10, 12, 'csrow', 'incline dumbbell row seal row'],
    ['T-Bar Row', 'Back', C, 3, 8, 12, 'tbar', 'tbar landmine row'],
    ['Barbell Row', 'Back', C, 3, 6, 10, 'bbrow', 'bent over row bb pendlay'],
    ['Pendlay Row', 'Back', C, 3, 5, 8, 'bbrow:pendlay', 'barbell row from floor'],
    ['One-Arm Dumbbell Row', 'Back', C, 3, 8, 12, 'dbrow', 'single arm db row kroc'],
    ['Straight-Arm Cable Pulldown', 'Back', I, 3, 12, 15, 'straightarm', 'straight arm pushdown lat prayer'],
    ['Inverted Row', 'Back', C, 3, 8, 15, 'invrow', 'bodyweight row australian pull up body row'],
    ['Meadows Row', 'Back', C, 3, 8, 12, 'tbar', 'landmine single arm row'],
    ['Single-Arm Cable Row', 'Back', C, 3, 10, 12, 'row', 'one arm seated cable row'],
    ['Superman', 'Back', I, 3, 10, 15, 'superman', 'floor back extension prone'],
    ['Dumbbell Pullover', 'Back', I, 3, 10, 15, 'pullover', 'pullover'],
    ['Deadlift', 'Back', C, 3, 3, 6, 'deadlift', 'conventional deadlift'],
    ['Rack Pull', 'Back', C, 3, 4, 8, 'deadlift', 'block pull'],
    ['Back Extension', 'Back', I, 3, 10, 15, 'backext', 'hyperextension lower back'],
    ['Barbell Shrug', 'Back', I, 3, 10, 15, 'shrug:bb', 'traps shrugs'],
    ['Dumbbell Shrug', 'Back', I, 3, 10, 15, 'shrug', 'traps shrugs db'],
    // Shoulders
    ['Overhead Press', 'Shoulders', C, 3, 5, 8, 'ohpress', 'ohp military press standing barbell'],
    ['Seated Dumbbell Shoulder Press', 'Shoulders', C, 3, 8, 12, 'dbpress', 'db shoulder press'],
    ['Machine Shoulder Press', 'Shoulders', C, 3, 8, 12, 'dbpress:machine', 'shoulder press machine'],
    ['Arnold Press', 'Shoulders', C, 3, 8, 12, 'dbpress', 'arnold'],
    ['Push Press', 'Shoulders', C, 3, 4, 8, 'ohpress', 'push press'],
    ['Dumbbell Lateral Raises', 'Shoulders', I, 3, 12, 15, 'lateral', 'side raise db lateral'],
    ['Cable Lateral Raises', 'Shoulders', I, 3, 12, 15, 'lateral:cable', 'cable side raise'],
    ['Machine Lateral Raise', 'Shoulders', I, 3, 12, 15, 'lateral', 'lateral raise machine'],
    ['Front Raise', 'Shoulders', I, 3, 10, 15, 'frontraise', 'dumbbell front raise plate'],
    ['Upright Row', 'Shoulders', C, 3, 10, 12, 'uprightrow', 'cable barbell upright row'],
    ['Reverse Pec Deck', 'Shoulders', I, 3, 12, 15, 'reversefly', 'rear delt machine fly'],
    ['Rear Delt Dumbbell Fly', 'Shoulders', I, 3, 12, 15, 'reardelt', 'bent over reverse fly'],
    ['Face Pull', 'Shoulders', I, 3, 12, 15, 'facepull', 'rope face pull rear delt'],
    ['Cable Rear Delt Fly', 'Shoulders', I, 3, 12, 15, 'facepull:cable', 'reverse cable crossover'],
    ['Pike Push-Up', 'Shoulders', C, 3, 8, 12, 'pushup:pike', 'pike pushup bodyweight shoulder press'],
    ['Landmine Shoulder Press', 'Shoulders', C, 3, 8, 12, 'landpress', 'landmine overhead press angled press'],
    ['Dumbbell Upright Row', 'Shoulders', C, 3, 10, 12, 'uprightrow', 'db upright row'],
    ['Band Pull-Apart', 'Shoulders', I, 3, 15, 20, 'pullapart', 'resistance band rear delt pull apart'],
    // Biceps
    ['Dumbbell Biceps Curls', 'Biceps', I, 3, 10, 12, 'curl', 'db curl bicep'],
    ['Barbell Curl', 'Biceps', I, 3, 8, 12, 'curl:bb', 'bb curl ez bar'],
    ['EZ-Bar Curl', 'Biceps', I, 3, 8, 12, 'curl:bb', 'ez curl'],
    ['Hammer Curl', 'Biceps', I, 3, 10, 12, 'curl:hammer', 'neutral grip curl brachialis'],
    ['Incline Dumbbell Curl', 'Biceps', I, 3, 10, 12, 'inclinecurl', 'incline curl'],
    ['Preacher Curl', 'Biceps', I, 3, 10, 12, 'preacher', 'scott curl machine'],
    ['Cable Curl', 'Biceps', I, 3, 10, 15, 'curl:cable', 'cable bicep curl'],
    ['Bayesian Cable Curl', 'Biceps', I, 3, 10, 15, 'curl:cable', 'behind body cable curl'],
    ['Concentration Curl', 'Biceps', I, 3, 10, 12, 'preacher', 'seated concentration'],
    ['Spider Curl', 'Biceps', I, 3, 10, 15, 'preacher', 'prone curl'],
    ['Reverse Curl', 'Biceps', I, 3, 10, 15, 'curl:bb', 'forearm reverse grip curl'],
    ['Wrist Curl', 'Biceps', I, 3, 12, 20, 'preacher', 'forearms wrist'],
    ['Zottman Curl', 'Biceps', I, 3, 10, 12, 'curl', 'zottman forearm curl'],
    ['Rope Hammer Curl', 'Biceps', I, 3, 10, 15, 'curl:hammer', 'cable rope hammer curl'],
    ['Drag Curl', 'Biceps', I, 3, 8, 12, 'curl:bb', 'barbell drag curl'],
    // Triceps
    ['Rope Triceps Pushdown', 'Triceps', I, 3, 10, 12, 'pushdown', 'rope pushdown tricep'],
    ['Straight-Bar Pushdown', 'Triceps', I, 3, 10, 12, 'pushdown:bar', 'v-bar bar pushdown tricep'],
    ['Single-Arm Cable Pushdown', 'Triceps', I, 3, 10, 15, 'pushdown', 'one arm pushdown'],
    ['Overhead Cable Triceps Extension', 'Triceps', I, 3, 10, 12, 'ohext', 'overhead rope extension tricep'],
    ['Overhead Dumbbell Extension', 'Triceps', I, 3, 10, 12, 'ohext:db', 'db french press seated tricep'],
    ['Skull Crusher', 'Triceps', I, 3, 8, 12, 'skull', 'lying triceps extension ez bar'],
    ['Dumbbell Skull Crusher', 'Triceps', I, 3, 10, 12, 'skull:db', 'lying db extension'],
    ['Triceps Kickback', 'Triceps', I, 3, 12, 15, 'kickback', 'db cable kickback'],
    ['Triceps Dip', 'Triceps', C, 3, 8, 12, 'dip', 'parallel bar dips'],
    ['Bench Dip', 'Triceps', C, 3, 10, 15, 'benchdip', 'bench dips'],
    ['Machine Triceps Extension', 'Triceps', I, 3, 10, 15, 'pushdown:bar', 'tricep machine'],
    ['Diamond Push-Up', 'Triceps', C, 3, 8, 15, 'pushup:close', 'close grip pushup'],
    ['JM Press', 'Triceps', C, 3, 8, 12, 'bench:close', 'jm press smith'],
    ['Cable Triceps Kickback', 'Triceps', I, 3, 12, 15, 'kickback', 'cable kickback tricep'],
    ['Overhead Rope Extension (Low Pulley)', 'Triceps', I, 3, 10, 15, 'ohext', 'overhead tricep rope'],
    // Legs (quads)
    ['Barbell Back Squat', 'Legs', C, 3, 5, 8, 'squat', 'squat back squat'],
    ['Front Squat', 'Legs', C, 3, 5, 8, 'frontsquat', 'front squat'],
    ['Goblet Squat', 'Legs', C, 3, 8, 12, 'goblet', 'db kb goblet'],
    ['Hack Squat', 'Legs', C, 3, 8, 12, 'hack', 'hack machine'],
    ['Smith Machine Squat', 'Legs', C, 3, 8, 12, 'squat:smith', 'smith squat'],
    ['Leg Press', 'Legs', C, 3, 10, 15, 'legpress', 'leg press machine'],
    ['Bulgarian Split Squat', 'Legs', C, 3, 8, 12, 'lunge:bulgarian', 'rear foot elevated split squat rfess'],
    ['Walking Lunge', 'Legs', C, 3, 10, 12, 'lunge', 'lunges'],
    ['Reverse Lunge', 'Legs', C, 3, 8, 12, 'lunge', 'lunges'],
    ['Step-Up', 'Legs', C, 3, 8, 12, 'lunge:stepup', 'box step up'],
    ['Leg Extension', 'Legs', I, 3, 12, 15, 'legext', 'quad extension machine'],
    ['Box Squat', 'Legs', C, 3, 5, 8, 'squat:box', 'box squat'],
    ['Pause Squat', 'Legs', C, 3, 4, 6, 'squat', 'paused squat'],
    ['Bodyweight Squat', 'Legs', C, 3, 15, 25, 'bwsquat', 'air squat bodyweight'],
    ['Jump Squat', 'Legs', C, 3, 8, 12, 'bwsquat', 'squat jump plyometric'],
    ['Wall Sit', 'Legs', I, 3, 30, 60, 'wallsit', 'wall squat hold seconds isometric'],
    ['Pendulum Squat', 'Legs', C, 3, 8, 12, 'hack', 'pendulum machine'],
    ['Single-Leg Leg Press', 'Legs', C, 3, 10, 12, 'legpress', 'one leg press unilateral'],
    // Hamstrings & glutes
    ['Romanian Deadlift', 'Hamstrings', C, 3, 8, 10, 'rdl', 'rdl barbell'],
    ['Dumbbell Romanian Deadlift', 'Hamstrings', C, 3, 8, 12, 'rdl:db', 'db rdl'],
    ['Stiff-Leg Deadlift', 'Hamstrings', C, 3, 8, 10, 'rdl', 'sldl stiff legged'],
    ['Good Morning', 'Hamstrings', C, 3, 8, 12, 'rdl:gm', 'good morning'],
    ['Lying Leg Curl', 'Hamstrings', I, 3, 10, 15, 'legcurl', 'hamstring curl prone'],
    ['Seated Leg Curl', 'Hamstrings', I, 3, 10, 15, 'legcurl:seated', 'hamstring curl seated'],
    ['Nordic Curl', 'Hamstrings', I, 3, 5, 8, 'nordic', 'nordic ham'],
    ['Single-Leg Romanian Deadlift', 'Hamstrings', C, 3, 8, 12, 'rdl:single', 'single leg rdl one leg'],
    ['Glute-Ham Raise', 'Hamstrings', I, 3, 6, 10, 'nordic', 'ghr glute ham'],
    ['Kettlebell Romanian Deadlift', 'Hamstrings', C, 3, 10, 12, 'rdl:db', 'kb rdl'],
    ['Sumo Deadlift', 'Glutes', C, 3, 3, 6, 'deadlift:sumo', 'sumo'],
    ['Trap Bar Deadlift', 'Glutes', C, 3, 5, 8, 'deadlift:trap', 'hex bar'],
    ['Barbell Hip Thrust', 'Glutes', C, 3, 8, 12, 'hipthrust', 'hip thrust glutes'],
    ['Glute Bridge', 'Glutes', C, 3, 10, 15, 'hipthrust:bridge', 'bridge'],
    ['Cable Glute Kickback', 'Glutes', I, 3, 12, 15, 'glutekick', 'glute kickback'],
    ['Hip Abduction Machine', 'Glutes', I, 3, 12, 20, 'hipabd', 'abductor outer thigh'],
    ['Cable Pull-Through', 'Glutes', C, 3, 12, 15, 'pullthrough', 'pull through rope hinge'],
    ['Single-Leg Glute Bridge', 'Glutes', I, 3, 10, 15, 'hipthrust:bridge', 'one leg bridge'],
    ['Frog Pump', 'Glutes', I, 3, 15, 25, 'hipthrust:bridge', 'frog pumps'],
    ['Hip Adduction Machine', 'Legs', I, 3, 12, 20, 'hipabd:add', 'adductor inner thigh'],
    // Calves
    ['Standing Calf Raise', 'Calves', I, 3, 10, 15, 'calf', 'calf raise machine'],
    ['Seated Calf Raise', 'Calves', I, 3, 12, 20, 'calf:seated', 'seated calf'],
    ['Leg Press Calf Raise', 'Calves', I, 3, 12, 20, 'calf', 'calf press'],
    ['Single-Leg Calf Raise', 'Calves', I, 3, 10, 15, 'calf', 'one leg calf'],
    ['Smith Machine Calf Raise', 'Calves', I, 3, 10, 15, 'calf', 'smith calf'],
    ['Donkey Calf Raise', 'Calves', I, 3, 12, 20, 'calf', 'donkey calf'],
    // Core
    ['Crunch', 'Core', I, 3, 12, 20, 'crunch', 'abs crunches'],
    ['Cable Crunch', 'Core', I, 3, 10, 15, 'cablecrunch', 'kneeling cable crunch abs'],
    ['Machine Crunch', 'Core', I, 3, 10, 15, 'cablecrunch', 'ab machine'],
    ['Hanging Leg Raise', 'Core', I, 3, 8, 15, 'hangleg', 'leg raises abs'],
    ['Lying Leg Raise', 'Core', I, 3, 10, 20, 'legraise', 'leg raises abs'],
    ['Sit-Up', 'Core', I, 3, 10, 20, 'crunch:situp', 'situp'],
    ['Plank', 'Core', I, 3, 30, 60, 'plank', 'plank seconds hold'],
    ['Russian Twist', 'Core', I, 3, 12, 20, 'crunch:twist', 'oblique twist'],
    ['Ab Wheel Rollout', 'Core', I, 3, 8, 12, 'plank:wheel', 'ab roller'],
    ['Cable Woodchop', 'Core', I, 3, 10, 15, 'woodchop', 'woodchopper oblique'],
    ['Dead Bug', 'Core', I, 3, 8, 12, 'deadbug', 'deadbug core'],
    ['Bird Dog', 'Core', I, 3, 8, 12, 'birddog', 'birddog core lower back'],
    ['Mountain Climber', 'Core', C, 3, 20, 40, 'climber', 'mountain climbers cardio'],
    ['V-Up', 'Core', I, 3, 8, 15, 'vup', 'v up jackknife'],
    ['Hollow Hold', 'Core', I, 3, 20, 40, 'vup:hollow', 'hollow body hold seconds'],
    ['Bicycle Crunch', 'Core', I, 3, 12, 20, 'bicycle', 'bicycle crunches oblique'],
    ['Pallof Press', 'Core', I, 3, 10, 12, 'pallof', 'anti rotation press'],
    ['Hanging Knee Raise', 'Core', I, 3, 10, 15, 'hangleg', 'knee raises captain chair'],
    ['Decline Crunch', 'Core', I, 3, 10, 15, 'crunch', 'decline sit-up crunch bench'],
    // Full body / power
    ['Power Clean', 'Full body', C, 3, 3, 5, 'clean', 'clean olympic'],
    ['Kettlebell Swing', 'Full body', C, 3, 12, 20, 'rdl:kb', 'kb swing'],
    ['Farmer\'s Walk', 'Full body', C, 3, 20, 40, 'walk:farmer', 'farmers carry loaded carry'],
    ['Thruster', 'Full body', C, 3, 8, 12, 'thruster', 'squat press'],
    ['Dumbbell Thruster', 'Full body', C, 3, 8, 12, 'thruster', 'db thruster'],
    ['Hang Clean', 'Full body', C, 3, 3, 5, 'clean', 'hang power clean'],
    ['Kettlebell Goblet Squat', 'Legs', C, 3, 10, 15, 'goblet', 'kb goblet squat'],
    // Conditioning & bands (timed ones count seconds)
    ['Sled Push', 'Full body', C, 4, 15, 25, 'sledpush', 'prowler push sled drive seconds conditioning'],
    ['Battle Ropes', 'Full body', C, 3, 20, 30, 'ropes', 'battle rope waves slams seconds conditioning'],
    ['Box Jump', 'Full body', C, 3, 5, 8, 'boxjump', 'plyo jump box plyometric'],
    ['Burpee', 'Full body', C, 3, 8, 12, 'burpee', 'burpees conditioning'],
    ['Rowing Machine', 'Full body', C, 4, 30, 60, 'rower', 'rower erg concept2 seconds intervals conditioning'],
    ['Exercise Bike Sprint', 'Full body', C, 4, 20, 40, 'bike', 'bike sprint assault spin cycle seconds intervals conditioning'],
    ['Side Plank', 'Core', I, 3, 20, 45, 'sideplank', 'side plank oblique seconds hold'],
    ['Band Curl', 'Biceps', I, 3, 12, 20, 'curl:band', 'resistance band curl home'],
    ['Band Row', 'Back', C, 3, 12, 20, 'bandrow', 'resistance band row home standing'],
    ['Smith Machine Lunge', 'Legs', C, 3, 8, 12, 'lunge:smith', 'smith split squat lunge']
  ];
  const groups = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Full body'];
  // animations these exercises used before the 3D figures (so saved workouts follow the new ones)
  const OLD = {"Dumbbell Bench Press": "bench", "Incline Barbell Bench Press": "incline", "Decline Bench Press": "bench", "Close-Grip Bench Press": "bench", "Smith Machine Bench Press": "bench", "Smith Machine Incline Press": "incline", "Low-to-High Cable Fly": "cablefly", "Dumbbell Fly": "cablefly", "Incline Dumbbell Fly": "cablefly", "Neutral-Grip Lat Pulldown": "pulldown", "Single-Arm Cable Pulldown": "pulldown", "Chin-Up": "pullup", "Wide-Grip Cable Row": "row", "Barbell Row": "tbar", "Pendlay Row": "tbar", "One-Arm Dumbbell Row": "csrow", "Dumbbell Pullover": "straightarm", "Back Extension": "rdl", "Barbell Shrug": "shrug", "Seated Dumbbell Shoulder Press": "ohpress", "Machine Shoulder Press": "ohpress", "Arnold Press": "ohpress", "Cable Lateral Raises": "lateral", "Rear Delt Dumbbell Fly": "reversefly", "Face Pull": "reversefly", "Cable Rear Delt Fly": "reversefly", "Barbell Curl": "curl", "EZ-Bar Curl": "curl", "Hammer Curl": "curl", "Incline Dumbbell Curl": "curl", "Preacher Curl": "curl", "Cable Curl": "curl", "Bayesian Cable Curl": "curl", "Concentration Curl": "curl", "Spider Curl": "curl", "Reverse Curl": "curl", "Wrist Curl": "curl", "Straight-Bar Pushdown": "pushdown", "Overhead Dumbbell Extension": "ohext", "Dumbbell Skull Crusher": "skull", "Bench Dip": "dip", "Machine Triceps Extension": "pushdown", "Diamond Push-Up": "pushup", "Front Squat": "squat", "Goblet Squat": "squat", "Hack Squat": "legpress", "Smith Machine Squat": "squat", "Bulgarian Split Squat": "lunge", "Step-Up": "lunge", "Dumbbell Romanian Deadlift": "rdl", "Good Morning": "rdl", "Seated Leg Curl": "legcurl", "Nordic Curl": "legcurl", "Sumo Deadlift": "deadlift", "Trap Bar Deadlift": "deadlift", "Glute Bridge": "hipthrust", "Cable Glute Kickback": "kickback", "Hip Abduction Machine": "legext", "Hip Adduction Machine": "legext", "Seated Calf Raise": "calf", "Leg Press Calf Raise": "legpress", "Cable Crunch": "crunch", "Machine Crunch": "crunch", "Hanging Leg Raise": "crunch", "Lying Leg Raise": "crunch", "Sit-Up": "crunch", "Plank": "pushup", "Russian Twist": "crunch", "Ab Wheel Rollout": "pushup", "Cable Woodchop": "straightarm", "Power Clean": "deadlift", "Kettlebell Swing": "rdl", "Farmer's Walk": "walk", "Thruster": "squat"};
  const list = L.map(([name, group, type, sets, repMin, repMax, anim, alias], i) => ({ i, name, group, type, sets, repMin, repMax, anim, oldAnim: OLD[name] || anim, hay: (name + ' ' + group + ' ' + (alias || '')).toLowerCase() }));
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

/* Ready-made workouts. Each exercise name must exist in the library above.
   [name, focus, search keys, [[exercise, sets?], ...]] */
(function () {
  const T = [
    ['Leg Day: Quads', 'Squat-focused lower body', 'legs leg quads quad lower squat thighs', [['Barbell Back Squat', 4], ['Leg Press'], ['Bulgarian Split Squat'], ['Leg Extension'], ['Lying Leg Curl'], ['Standing Calf Raise']]],
    ['Leg Day: Hamstrings & Glutes', 'Hinge-focused posterior chain', 'legs leg hamstrings hamstring glutes glute booty lower posterior', [['Romanian Deadlift', 4], ['Barbell Hip Thrust'], ['Walking Lunge'], ['Seated Leg Curl'], ['Hip Abduction Machine'], ['Seated Calf Raise']]],
    ['Machine Leg Day', 'Beginner-friendly, all machines', 'legs leg beginner machine lower quads hamstrings easy', [['Leg Press', 4], ['Hack Squat'], ['Leg Extension'], ['Seated Leg Curl'], ['Hip Adduction Machine'], ['Standing Calf Raise']]],
    ['Core Basics', 'Abs and core stability', 'abs ab core stomach six pack sixpack obliques', [['Crunch'], ['Lying Leg Raise'], ['Plank'], ['Russian Twist']]],
    ['Ab Burner', 'Weighted and hanging abs', 'abs ab core stomach six pack sixpack hard advanced', [['Cable Crunch', 4], ['Hanging Leg Raise'], ['Ab Wheel Rollout'], ['Cable Woodchop']]],
    ['Quick 10-Minute Abs', 'Short finisher after lifting', 'abs ab core stomach quick short finisher', [['Crunch', 2], ['Sit-Up', 2], ['Plank', 2]]],
    ['Chest Day', 'Presses and flies', 'chest pecs pec push', [['Barbell Bench Press', 4], ['Incline Dumbbell Press'], ['Machine Chest Press'], ['Cable Chest Fly'], ['Chest Dip']]],
    ['Upper Chest Focus', 'Incline-heavy chest', 'chest pecs upper incline', [['Incline Barbell Bench Press', 4], ['Incline Machine Press'], ['Low-to-High Cable Fly'], ['Pec Deck Fly'], ['Push-Up']]],
    ['Back Day: Width', 'Lat-focused pulling', 'back lats lat width v-taper pull', [['Pull-Up', 4], ['Lat Pulldown'], ['Neutral-Grip Lat Pulldown'], ['Straight-Arm Cable Pulldown'], ['Face Pull']]],
    ['Back Day: Thickness', 'Rows and deadlifts', 'back thickness rows row traps pull', [['Deadlift', 3], ['Barbell Row'], ['Chest-Supported Row'], ['Seated Cable Row'], ['Barbell Shrug']]],
    ['Shoulder Day', 'Round 3D delts', 'shoulders shoulder delts delt', [['Overhead Press', 4], ['Seated Dumbbell Shoulder Press'], ['Dumbbell Lateral Raises'], ['Cable Lateral Raises'], ['Reverse Pec Deck'], ['Face Pull']]],
    ['Side Delt Specialisation', 'Wider shoulders', 'shoulders shoulder delts delt lateral side wide', [['Machine Shoulder Press'], ['Dumbbell Lateral Raises', 4], ['Cable Lateral Raises', 4], ['Upright Row'], ['Rear Delt Dumbbell Fly']]],
    ['Arm Day', 'Biceps and triceps supersets', 'arms arm biceps bicep triceps tricep guns', [['Close-Grip Bench Press'], ['Barbell Curl'], ['Skull Crusher'], ['Hammer Curl'], ['Rope Triceps Pushdown'], ['Incline Dumbbell Curl'], ['Overhead Cable Triceps Extension']]],
    ['Biceps Blast', 'Every curl angle', 'biceps bicep arms arm curls', [['EZ-Bar Curl', 4], ['Incline Dumbbell Curl'], ['Preacher Curl'], ['Hammer Curl'], ['Bayesian Cable Curl']]],
    ['Triceps Blast', 'All three heads', 'triceps tricep arms arm', [['Close-Grip Bench Press', 4], ['Skull Crusher'], ['Overhead Cable Triceps Extension'], ['Rope Triceps Pushdown'], ['Triceps Kickback']]],
    ['Glute Builder', 'Glute-focused lower body', 'glutes glute booty hips legs', [['Barbell Hip Thrust', 4], ['Romanian Deadlift'], ['Bulgarian Split Squat'], ['Cable Glute Kickback'], ['Hip Abduction Machine']]],
    ['Push Day', 'Chest, shoulders, triceps', 'push ppl chest shoulders triceps', [['Barbell Bench Press', 4], ['Overhead Press'], ['Incline Dumbbell Press'], ['Dumbbell Lateral Raises'], ['Rope Triceps Pushdown'], ['Overhead Cable Triceps Extension']]],
    ['Pull Day', 'Back, rear delts, biceps', 'pull ppl back biceps', [['Pull-Up', 4], ['Barbell Row'], ['Lat Pulldown'], ['Face Pull'], ['Barbell Curl'], ['Hammer Curl']]],
    ['Upper Body', 'Chest, back, shoulders, arms', 'upper body chest back shoulders arms', [['Barbell Bench Press'], ['Seated Cable Row'], ['Seated Dumbbell Shoulder Press'], ['Lat Pulldown'], ['Dumbbell Biceps Curls'], ['Rope Triceps Pushdown']]],
    ['Lower Body', 'Squat, hinge, single-leg', 'lower body legs leg glutes', [['Barbell Back Squat', 4], ['Romanian Deadlift'], ['Leg Press'], ['Lying Leg Curl'], ['Standing Calf Raise'], ['Hanging Leg Raise']]],
    ['Full Body A', 'Everything in ~50 min', 'full body fullbody total beginner whole', [['Barbell Back Squat'], ['Barbell Bench Press'], ['Barbell Row'], ['Overhead Press'], ['Romanian Deadlift'], ['Plank']]],
    ['Full Body B', 'Dumbbells and machines', 'full body fullbody total beginner dumbbell whole', [['Goblet Squat'], ['Incline Dumbbell Press'], ['One-Arm Dumbbell Row'], ['Leg Press'], ['Dumbbell Lateral Raises'], ['Cable Crunch']]]
  ];
  const lib = window.ExLib;
  const list = T.map(([name, focus, keys, ex], i) => ({
    id: 't' + i, name, focus, keys: keys.split(' '),
    ex: ex.map(([n, sets]) => { const x = lib.find(n); if (!x) throw new Error('Unknown exercise in template: ' + n); return Object.assign({}, x, { sets: sets || x.sets }); })
  }));
  // a template matches when every typed word is the start of one of its keys
  function match(q, limit) {
    const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 2);
    if (!words.length) return [];
    const fits = (k, w) => k.startsWith(w) || (w.startsWith(k) && k.length >= 3);
    const hits = [];
    for (const t of list) {
      if (!words.every((w) => t.keys.some((k) => fits(k, w)))) continue;
      // rank: how early the matching keys appear (key 0 = the routine's main muscle)
      const score = words.reduce((a, w) => a + t.keys.findIndex((k) => fits(k, w)), 0);
      hits.push([score, t]);
    }
    return hits.sort((a, b) => a[0] - b[0]).slice(0, limit || 3).map((x) => x[1]);
  }
  const GROUP_KEYS = { Chest: 'chest', Back: 'back', Shoulders: 'shoulders', Biceps: 'biceps', Triceps: 'triceps', Legs: 'legs', Hamstrings: 'hamstrings', Glutes: 'glutes', Calves: 'legs', Core: 'abs', 'Full body': 'full body' };
  lib.templates = { list, match, forGroup: (g) => match(GROUP_KEYS[g] || g) };
})();
