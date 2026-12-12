/* Which muscles each exercise works: p = main muscles, s = helpers.
   Ids match the regions drawn on the 3D figure (anim.js).
   Library exercises use their animation's muscles unless listed in BY_NAME. */
(function () {
  const M = (p, s) => ({ p: p.split(' ').filter(Boolean), s: (s || '').split(' ').filter(Boolean) });
  const BY_ANIM = {
    // chest
    bench: M('chestM chestL', 'chestU deltF triceps'), 'bench:db': M('chestM chestL', 'chestU deltF triceps'),
    'bench:close': M('triceps chestM', 'deltF'), 'bench:smith': M('chestM chestL', 'deltF triceps'), 'bench:decline': M('chestL', 'chestM triceps'),
    incline: M('chestU', 'deltF triceps'), 'incline:bb': M('chestU', 'deltF triceps'),
    machinepress: M('chestM', 'chestL deltF triceps'), pecdeck: M('chestM', 'chestU chestL deltF'),
    cablefly: M('chestM chestL', 'deltF'), 'cablefly:low': M('chestU', 'deltF'),
    dbfly: M('chestM', 'chestU deltF'), 'dbfly:incline': M('chestU', 'deltF'),
    pushup: M('chestM triceps', 'deltF abs'), 'pushup:close': M('triceps', 'chestM deltF'), 'pushup:pike': M('deltF', 'triceps chestU traps'),
    dip: M('chestL triceps', 'deltF'), benchdip: M('triceps', 'deltF chestL'), landpress: M('chestU deltF', 'triceps deltS abs'),
    // back
    pulldown: M('lats', 'midback biceps deltR'), 'pulldown:close': M('lats', 'midback biceps'),
    pullup: M('lats', 'midback biceps forearm'), 'pullup:chin': M('lats biceps', 'midback'),
    row: M('midback lats', 'deltR biceps'), 'row:wide': M('midback deltR', 'lats traps biceps'),
    csrow: M('midback lats', 'deltR biceps'), dbrow: M('lats', 'midback deltR biceps'), tbar: M('midback lats', 'deltR biceps lowback'),
    bbrow: M('lats midback', 'deltR biceps lowback hams'), 'bbrow:pendlay': M('lats midback', 'deltR biceps lowback'),
    invrow: M('midback lats', 'biceps deltR abs'), straightarm: M('lats', 'triceps abs'), pullover: M('lats chestM', 'triceps'),
    deadlift: M('glutes hams lowback', 'quads traps forearm'), 'deadlift:sumo': M('glutes quads adductors', 'hams lowback traps'),
    'deadlift:trap': M('quads glutes', 'hams lowback traps'),
    rdl: M('hams glutes', 'lowback forearm'), 'rdl:db': M('hams glutes', 'lowback forearm'), 'rdl:gm': M('hams lowback', 'glutes'),
    'rdl:kb': M('glutes hams', 'lowback abs'), 'rdl:single': M('hams glutes', 'gluteMed lowback'),
    backext: M('lowback glutes', 'hams'), superman: M('lowback', 'glutes midback'), pullthrough: M('glutes hams', 'lowback'),
    shrug: M('traps', 'forearm'), 'shrug:bb': M('traps', 'forearm'),
    // shoulders
    ohpress: M('deltF', 'deltS triceps chestU abs'), dbpress: M('deltF deltS', 'triceps'), 'dbpress:machine': M('deltF deltS', 'triceps'),
    lateral: M('deltS', 'traps deltF'), 'lateral:cable': M('deltS', 'traps'), frontraise: M('deltF', 'chestU deltS'),
    uprightrow: M('deltS traps', 'deltF biceps'), reversefly: M('deltR', 'midback traps'), reardelt: M('deltR', 'midback'),
    facepull: M('deltR midback', 'traps'), 'facepull:cable': M('deltR', 'midback'),
    // arms
    curl: M('biceps', 'forearm'), 'curl:bb': M('biceps', 'forearm'), 'curl:hammer': M('brach forearm', 'biceps'), 'curl:cable': M('biceps', 'forearm'),
    inclinecurl: M('biceps', 'forearm'), preacher: M('biceps', 'brach'),
    pushdown: M('triceps', 'forearm'), 'pushdown:bar': M('triceps', 'forearm'), ohext: M('triceps'), 'ohext:db': M('triceps'),
    skull: M('triceps'), 'skull:db': M('triceps'), kickback: M('triceps', 'deltR'),
    // legs
    squat: M('quads glutes', 'adductors lowback hams'), 'squat:smith': M('quads glutes', 'adductors'), 'squat:box': M('glutes quads', 'hams lowback'),
    frontsquat: M('quads', 'glutes abs midback'), goblet: M('quads glutes', 'abs adductors'), thruster: M('quads deltF', 'glutes triceps deltS'),
    legpress: M('quads glutes', 'adductors hams'), hack: M('quads', 'glutes adductors'),
    lunge: M('quads glutes', 'adductors hams calves'), 'lunge:bulgarian': M('quads glutes', 'adductors gluteMed'), 'lunge:stepup': M('glutes quads', 'hams calves'),
    legext: M('quads'), hipabd: M('gluteMed', 'glutes'), 'hipabd:add': M('adductors'),
    legcurl: M('hams', 'calves'), 'legcurl:seated': M('hams'), nordic: M('hams', 'glutes calves'),
    calf: M('calves'), 'calf:seated': M('calves'),
    hipthrust: M('glutes', 'hams quads'), 'hipthrust:bridge': M('glutes', 'hams abs'), glutekick: M('glutes', 'hams'),
    wallsit: M('quads', 'glutes adductors'), bwsquat: M('quads glutes', 'adductors calves'),
    // core
    crunch: M('abs'), 'crunch:situp': M('abs hipflex', 'obliques'), 'crunch:twist': M('obliques', 'abs'),
    cablecrunch: M('abs', 'obliques'), hangleg: M('abs hipflex', 'obliques forearm'), legraise: M('abs hipflex'),
    plank: M('abs', 'obliques deltF glutes'), 'plank:wheel': M('abs', 'lats deltF'), woodchop: M('obliques', 'abs deltF'),
    deadbug: M('abs', 'hipflex obliques'), birddog: M('lowback glutes', 'abs deltF'), climber: M('abs hipflex', 'deltF quads'),
    vup: M('abs hipflex', 'obliques'), 'vup:hollow': M('abs', 'hipflex'), bicycle: M('obliques abs', 'hipflex'), pallof: M('obliques abs', 'deltF'),
    // full body / cardio
    sledpush: M('quads glutes', 'calves deltF triceps abs'), ropes: M('deltF deltS', 'forearm abs biceps'),
    boxjump: M('quads glutes', 'calves hams'), burpee: M('quads chestM', 'deltF triceps abs glutes'),
    rower: M('lats quads', 'midback hams glutes biceps'), bike: M('quads', 'glutes calves hams'),
    sideplank: M('obliques', 'abs gluteMed deltS'), 'curl:band': M('biceps', 'brach forearm'), bandrow: M('midback lats', 'deltR biceps'),
    'lunge:smith': M('quads glutes', 'adductors hams'),
    clean: M('glutes hams traps', 'quads deltF lowback'), walk: M('quads calves', 'glutes hams'), 'walk:farmer': M('forearm traps', 'abs obliques glutes'),
    // warm-ups (what they loosen) and stretches (what they stretch)
    jacks: M('calves deltS', 'quads glutes'), armcircle: M('deltS deltF deltR'), chestopen: M('chestM', 'deltF'), pullapart: M('deltR midback'),
    catcow: M('lowback abs'), legswing: M('hams hipflex', 'glutes'), twist: M('obliques'), doorway: M('chestM deltF'),
    crossbody: M('deltR', 'midback'), triceps: M('triceps', 'lats'), childpose: M('lats lowback'), quad: M('quads hipflex'),
    hamstring: M('hams', 'calves lowback'), cobra: M('abs', 'hipflex'), calfwall: M('calves'),
    generic: M('biceps', 'forearm')
  };
  // library exercises whose muscles differ from their animation's
  const BY_NAME = {
    'Incline Machine Press': M('chestU', 'deltF triceps'),
    'Triceps Dip': M('triceps', 'chestL deltF'),
    'Reverse-Grip Lat Pulldown': M('lats biceps', 'midback'),
    'Rack Pull': M('lowback glutes traps', 'hams forearm'),
    'Arnold Press': M('deltF deltS', 'triceps'),
    'Push Press': M('deltF', 'deltS triceps quads'),
    'Reverse Curl': M('brach forearm', 'biceps'),
    'Zottman Curl': M('biceps brach', 'forearm'),
    'Wrist Curl': M('forearm'),
    'Cable Crossover (High-to-Low)': M('chestL', 'chestM deltF'),
    'Dumbbell Squeeze Press': M('chestM', 'triceps deltF'),
    'JM Press': M('triceps', 'chestM'),
    'Stiff-Leg Deadlift': M('hams', 'glutes lowback'),
    'Glute-Ham Raise': M('hams glutes', 'calves'),
    'Single-Leg Glute Bridge': M('glutes', 'hams gluteMed'),
    'Frog Pump': M('glutes', 'adductors'),
    'Hanging Knee Raise': M('abs hipflex', 'forearm'),
    'Pause Squat': M('quads glutes', 'adductors lowback'),
    'Jump Squat': M('quads glutes', 'calves hams'),
    'Bodyweight Squat': M('quads glutes', 'adductors'),
    'Meadows Row': M('lats', 'midback deltR biceps'),
    'Single-Arm Cable Row': M('lats', 'midback deltR biceps'),
    'Dumbbell Upright Row': M('deltS traps', 'deltF'),
    'Band Pull-Apart': M('deltR midback', 'traps'),
    'Leg Press Calf Raise': M('calves'),
    'Seated Calf Raise': M('calves'),
    'Kettlebell Swing': M('glutes hams', 'lowback abs deltF'),
    "Farmer's Walk": M('forearm traps', 'abs obliques glutes'),
    'Decline Crunch': M('abs', 'hipflex')
  };
  const NAME = (id) => (window.ExAnim ? window.ExAnim.muscleName(id) : id);
  function of(name, anim) {
    const n = String(name || '').trim().toLowerCase();
    const k = Object.keys(BY_NAME).find((x) => x.toLowerCase() === n);
    if (k) return BY_NAME[k];
    const a = String(anim || 'generic');
    return BY_ANIM[a] || BY_ANIM[a.split(':')[0]] || BY_ANIM.generic;
  }
  // other library exercises for the same muscles, best match first
  function alternatives(name, anim, limit) {
    const lib = window.ExLib;
    if (!lib) return [];
    const me = of(name, anim), n = String(name || '').trim().toLowerCase();
    const mine = lib.find(name);
    const score = (o) => {
      let s = 0;
      me.p.forEach((m, i) => { if (o.p.includes(m)) s += i === 0 ? 6 : 4; else if (o.s.includes(m)) s += 1.5; });
      o.p.forEach((m) => { if (!me.p.includes(m)) s -= me.s.includes(m) ? 0.8 : 2; });
      me.s.forEach((m) => { if (o.s.includes(m)) s += 0.4; });
      return s;
    };
    const out = [];
    for (const x of lib.list) {
      if (x.name.toLowerCase() === n) continue;
      const sc = score(of(x.name, x.anim));
      if (sc >= 4) out.push([sc + (mine && x.type === mine.type ? 0.6 : 0) + (mine && x.group === mine.group ? 0.3 : 0), x]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, limit || 6).map((p) => p[1]);
  }
  window.Muscles = { of, alternatives, name: NAME, BY_ANIM };
})();
