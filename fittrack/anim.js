/* Exercise animations: a small pose engine.
   Each pattern has two poses (A and B) made of named points in a 120x100 box.
   The figure moves back and forth between them. Props (benches, cables,
   plates, dumbbells) are drawn around the figure. */
(function () {
  const SIDE_BONES = [['sh', 'hip'], ['sh', 'el'], ['el', 'ha'], ['hip', 'kn'], ['kn', 'ft']];
  const SIDE_BONES_2LEG = [['sh', 'hip'], ['hip', 'kn2'], ['kn2', 'ft2'], ['sh', 'el2'], ['el2', 'ha2'],
    ['sh', 'el'], ['el', 'ha'], ['hip', 'kn'], ['kn', 'ft']];
  const FRONT_BONES = [['lsh', 'rsh'], ['lsh', 'lhip'], ['rsh', 'rhip'], ['lhip', 'rhip'],
    ['lsh', 'lel'], ['lel', 'lha'], ['rsh', 'rel'], ['rel', 'rha'],
    ['lhip', 'lkn'], ['lkn', 'lft'], ['rhip', 'rkn'], ['rkn', 'rft']];

  const standLegs = { hip: [56, 60], kn: [57, 78], ft: [56, 96] };
  const front = (o) => Object.assign({
    head: [60, 15], lsh: [51, 26], rsh: [69, 26], lhip: [54, 56], rhip: [66, 56],
    lkn: [53, 76], rkn: [67, 76], lft: [52, 96], rft: [68, 96]
  }, o);
  const frontSeated = (o) => Object.assign(front({}), {
    head: [60, 25], lsh: [51, 36], rsh: [69, 36], lhip: [54, 64], rhip: [66, 64],
    lkn: [46, 76], rkn: [74, 76], lft: [46, 96], rft: [74, 96]
  }, o);

  const P = {
    bench: {
      label: 'Flat press', view: 'side',
      statics: '<rect x="24" y="61" width="58" height="5" rx="2" class="eq"/><line x1="30" y1="66" x2="30" y2="97" class="eq-l"/><line x1="76" y1="66" x2="76" y2="97" class="eq-l"/>',
      a: { head: [29, 55], sh: [37, 57], hip: [67, 57], kn: [83, 55], ft: [88, 96], el: [45, 67], ha: [41, 49] },
      b: { head: [29, 55], sh: [37, 57], hip: [67, 57], kn: [83, 55], ft: [88, 96], el: [38, 41], ha: [38, 25] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    incline: {
      label: 'Incline press', view: 'side',
      statics: '<line x1="40" y1="34" x2="70" y2="66" class="eq-w"/><line x1="66" y1="66" x2="66" y2="97" class="eq-l"/><line x1="56" y1="56" x2="50" y2="97" class="eq-l"/>',
      a: { head: [41, 26], sh: [46, 34], hip: [66, 60], kn: [83, 60], ft: [86, 96], el: [44, 51], ha: [50, 37] },
      b: { head: [41, 26], sh: [46, 34], hip: [66, 60], kn: [83, 60], ft: [86, 96], el: [52, 19], ha: [56, 4] },
      props: [{ t: 'db', at: 'ha' }]
    },
    machinepress: {
      label: 'Machine press', view: 'side',
      statics: '<line x1="38" y1="22" x2="44" y2="68" class="eq-w"/><rect x="40" y="66" width="26" height="5" rx="2" class="eq"/><line x1="53" y1="71" x2="53" y2="97" class="eq-l"/><line x1="96" y1="20" x2="96" y2="97" class="eq-l"/>',
      a: { head: [45, 28], sh: [46, 37], hip: [50, 65], kn: [70, 66], ft: [72, 96], el: [44, 52], ha: [58, 46] },
      b: { head: [45, 28], sh: [46, 37], hip: [50, 65], kn: [70, 66], ft: [72, 96], el: [62, 42], ha: [78, 42] },
      props: [{ t: 'handle', at: 'ha' }, { t: 'cable', from: [96, 42], to: 'ha', dashed: true }]
    },
    row: {
      label: 'Seated row', view: 'side',
      statics: '<rect x="28" y="68" width="30" height="5" rx="2" class="eq"/><line x1="43" y1="73" x2="43" y2="97" class="eq-l"/><line x1="84" y1="60" x2="84" y2="97" class="eq-l"/><circle cx="100" cy="66" r="3" class="eq"/>',
      a: { head: [50, 29], sh: [48, 38], hip: [40, 67], kn: [62, 56], ft: [82, 68], el: [62, 47], ha: [77, 50] },
      b: { head: [44, 29], sh: [42, 38], hip: [40, 67], kn: [62, 56], ft: [82, 68], el: [30, 50], ha: [45, 55] },
      props: [{ t: 'cable', from: [100, 66], to: 'ha' }, { t: 'handle', at: 'ha' }]
    },
    pulldown: {
      label: 'Pulldown', view: 'side',
      statics: '<rect x="40" y="68" width="30" height="5" rx="2" class="eq"/><line x1="55" y1="73" x2="55" y2="97" class="eq-l"/><rect x="64" y="58" width="16" height="4" rx="2" class="eq"/><circle cx="66" cy="3" r="3" class="eq"/>',
      a: { head: [55, 31], sh: [55, 40], hip: [55, 67], kn: [72, 66], ft: [74, 96], el: [64, 26], ha: [66, 10] },
      b: { head: [54, 31], sh: [54, 40], hip: [55, 67], kn: [72, 66], ft: [74, 96], el: [44, 52], ha: [55, 38] },
      props: [{ t: 'cable', from: [66, 3], to: 'ha' }, { t: 'bar', at: 'ha' }]
    },
    csrow: {
      label: 'Supported row', view: 'side',
      statics: '<line x1="46" y1="60" x2="84" y2="40" class="eq-w"/><line x1="62" y1="54" x2="62" y2="97" class="eq-l"/>',
      a: { head: [80, 30], sh: [72, 38], hip: [44, 58], kn: [42, 78], ft: [38, 96], el: [74, 54], ha: [75, 70] },
      b: { head: [80, 30], sh: [72, 38], hip: [44, 58], kn: [42, 78], ft: [38, 96], el: [57, 37], ha: [60, 52] },
      props: [{ t: 'db', at: 'ha' }]
    },
    tbar: {
      label: 'T-bar row', view: 'side',
      statics: '<line x1="4" y1="96" x2="20" y2="96" class="eq-w"/>',
      a: { head: [82, 36], sh: [74, 42], hip: [46, 56], kn: [52, 76], ft: [46, 96], el: [75, 58], ha: [76, 74] },
      b: { head: [82, 34], sh: [74, 40], hip: [46, 56], kn: [52, 76], ft: [46, 96], el: [59, 42], ha: [64, 56] },
      props: [{ t: 'cable', from: [10, 96], to: 'ha', solid: true }, { t: 'plate', at: 'ha' }]
    },
    straightarm: {
      label: 'Straight-arm pulldown', view: 'side',
      statics: '<circle cx="98" cy="4" r="3" class="eq"/>',
      a: { head: [62, 26], sh: [58, 34], hip: [52, 60], kn: [55, 78], ft: [52, 96], el: [70, 23], ha: [82, 13] },
      b: { head: [62, 26], sh: [58, 34], hip: [52, 60], kn: [55, 78], ft: [52, 96], el: [61, 50], ha: [63, 66] },
      props: [{ t: 'cable', from: [98, 4], to: 'ha' }, { t: 'bar', at: 'ha' }]
    },
    curl: {
      label: 'Curl', view: 'side',
      a: Object.assign({ head: [56, 18], sh: [56, 28], el: [57, 44], ha: [59, 60] }, standLegs),
      b: Object.assign({ head: [56, 18], sh: [56, 28], el: [57, 44], ha: [69, 33] }, standLegs),
      props: [{ t: 'db', at: 'ha' }]
    },
    pushdown: {
      label: 'Pushdown', view: 'side',
      statics: '<circle cx="80" cy="4" r="3" class="eq"/>',
      a: Object.assign({ head: [58, 19], sh: [57, 28], el: [58, 44], ha: [70, 34] }, standLegs),
      b: Object.assign({ head: [58, 19], sh: [57, 28], el: [58, 44], ha: [62, 60] }, standLegs),
      props: [{ t: 'cable', from: [80, 4], to: 'ha' }, { t: 'rope', at: 'ha' }]
    },
    ohext: {
      label: 'Overhead extension', view: 'side',
      statics: '<circle cx="18" cy="90" r="3" class="eq"/>',
      a: { head: [60, 26], sh: [58, 36], hip: [54, 64], kn: [58, 80], ft: [56, 96], el: [61, 20], ha: [49, 30] },
      b: { head: [60, 26], sh: [58, 36], hip: [54, 64], kn: [58, 80], ft: [56, 96], el: [61, 20], ha: [64, 4] },
      props: [{ t: 'cable', from: [18, 90], to: 'ha' }, { t: 'rope', at: 'ha' }]
    },
    lateral: {
      label: 'Lateral raise', view: 'front',
      a: front({ lel: [46, 42], lha: [44, 57], rel: [74, 42], rha: [76, 57] }),
      b: front({ lel: [37, 28], lha: [23, 30], rel: [83, 28], rha: [97, 30] }),
      props: [{ t: 'db', at: 'lha' }, { t: 'db', at: 'rha' }]
    },
    pecdeck: {
      label: 'Pec deck', view: 'front', seated: true,
      statics: '<rect x="48" y="66" width="24" height="5" rx="2" class="eq"/><line x1="60" y1="71" x2="60" y2="97" class="eq-l"/>',
      a: frontSeated({ lel: [35, 38], lha: [34, 22], rel: [85, 38], rha: [86, 22] }),
      b: frontSeated({ lel: [52, 46], lha: [57, 31], rel: [68, 46], rha: [63, 31] }),
      props: [{ t: 'pad', at: 'lel', to: 'lha' }, { t: 'pad', at: 'rel', to: 'rha' }]
    },
    cablefly: {
      label: 'Cable fly', view: 'front',
      statics: '<circle cx="6" cy="8" r="3" class="eq"/><circle cx="114" cy="8" r="3" class="eq"/>',
      a: front({ lel: [37, 27], lha: [21, 24], rel: [83, 27], rha: [99, 24] }),
      b: front({ lel: [47, 38], lha: [58, 47], rel: [73, 38], rha: [62, 47] }),
      props: [{ t: 'cable', from: [6, 8], to: 'lha' }, { t: 'cable', from: [114, 8], to: 'rha' }, { t: 'handle', at: 'lha' }, { t: 'handle', at: 'rha' }]
    },
    reversefly: {
      label: 'Reverse fly', view: 'front', seated: true,
      statics: '<rect x="48" y="66" width="24" height="5" rx="2" class="eq"/><line x1="60" y1="71" x2="60" y2="97" class="eq-l"/>',
      a: frontSeated({ lel: [50, 42], lha: [57, 46], rel: [70, 42], rha: [63, 46] }),
      b: frontSeated({ lel: [36, 37], lha: [20, 38], rel: [84, 37], rha: [100, 38] }),
      props: [{ t: 'handle', at: 'lha' }, { t: 'handle', at: 'rha' }]
    },
    walk: {
      label: 'Walk / jog', view: 'side2', period: 1100, linear: true,
      a: { head: [60, 16], sh: [59, 26], hip: [58, 56], kn: [68, 74], ft: [72, 94], kn2: [52, 76], ft2: [42, 90], el: [52, 40], ha: [58, 52], el2: [66, 40], ha2: [74, 34] },
      b: { head: [60, 16], sh: [59, 26], hip: [58, 56], kn: [52, 76], ft: [42, 90], kn2: [68, 74], ft2: [72, 94], el: [66, 40], ha: [74, 34], el2: [52, 40], ha2: [58, 52] },
      props: []
    }
  };

  // ---- legs, glutes, full body, core ----
  const L = (o) => o; // readability
  Object.assign(P, {
    squat: {
      label: 'Squat', view: 'side',
      a: { head: [58, 16], sh: [58, 26], hip: [56, 56], kn: [57, 76], ft: [56, 96], el: [48, 34], ha: [55, 24] },
      b: { head: [61, 39], sh: [57, 47], hip: [40, 73], kn: [63, 76], ft: [56, 96], el: [47, 55], ha: [54, 45] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    deadlift: {
      label: 'Deadlift', view: 'side',
      a: { head: [58, 16], sh: [57, 26], hip: [54, 56], kn: [56, 76], ft: [55, 96], el: [58, 42], ha: [59, 58] },
      b: { head: [77, 41], sh: [70, 48], hip: [45, 66], kn: [61, 75], ft: [55, 96], el: [70, 64], ha: [70, 80] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    rdl: {
      label: 'Hip hinge', view: 'side',
      a: { head: [58, 16], sh: [57, 26], hip: [54, 56], kn: [56, 76], ft: [55, 96], el: [58, 42], ha: [59, 58] },
      b: { head: [80, 37], sh: [72, 43], hip: [45, 58], kn: [51, 77], ft: [52, 96], el: [72, 59], ha: [72, 75] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    lunge: {
      label: 'Lunge / split squat', view: 'side2',
      a: { head: [58, 16], sh: [58, 26], hip: [58, 56], kn: [67, 74], ft: [71, 95], kn2: [52, 75], ft2: [42, 93], el: [58, 42], ha: [59, 58], el2: [57, 42], ha2: [57, 58] },
      b: { head: [58, 28], sh: [58, 38], hip: [58, 68], kn: [75, 70], ft: [74, 95], kn2: [54, 86], ft2: [37, 92], el: [58, 54], ha: [59, 70], el2: [57, 54], ha2: [57, 70] },
      props: [{ t: 'db', at: 'ha' }]
    },
    ohpress: {
      label: 'Overhead press', view: 'side',
      a: { head: [58, 30], sh: [58, 40], hip: [56, 68], kn: [57, 82], ft: [56, 96], el: [66, 52], ha: [63, 37] },
      b: { head: [58, 30], sh: [58, 40], hip: [56, 68], kn: [57, 82], ft: [56, 96], el: [60, 24], ha: [60, 8] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    legpress: {
      label: 'Leg press', view: 'side',
      statics: '<line x1="12" y1="46" x2="40" y2="76" class="eq-w"/><line x1="40" y1="76" x2="40" y2="97" class="eq-l"/>',
      a: { head: [20, 46], sh: [26, 54], hip: [42, 72], kn: [47, 54], ft: [63, 47], el: [32, 66], ha: [42, 76] },
      b: { head: [20, 46], sh: [26, 54], hip: [42, 72], kn: [58, 62], ft: [74, 53], el: [32, 66], ha: [42, 76] },
      props: [{ t: 'plat', at: 'ft' }]
    },
    legext: {
      label: 'Leg extension', view: 'side',
      statics: '<line x1="40" y1="28" x2="44" y2="66" class="eq-w"/><rect x="42" y="64" width="24" height="5" rx="2" class="eq"/><line x1="52" y1="69" x2="52" y2="97" class="eq-l"/>',
      a: { head: [48, 27], sh: [48, 36], hip: [48, 63], kn: [66, 63], ft: [64, 81], el: [50, 50], ha: [58, 62] },
      b: { head: [48, 27], sh: [48, 36], hip: [48, 63], kn: [66, 63], ft: [83, 57], el: [50, 50], ha: [58, 62] },
      props: [{ t: 'handle', at: 'ft' }]
    },
    legcurl: {
      label: 'Leg curl', view: 'side',
      statics: '<rect x="14" y="60" width="66" height="5" rx="2" class="eq"/><line x1="24" y1="65" x2="24" y2="97" class="eq-l"/><line x1="70" y1="65" x2="70" y2="97" class="eq-l"/>',
      a: { head: [20, 50], sh: [28, 56], hip: [58, 56], kn: [76, 56], ft: [94, 56], el: [26, 66], ha: [18, 64] },
      b: { head: [20, 50], sh: [28, 56], hip: [58, 56], kn: [76, 56], ft: [80, 38], el: [26, 66], ha: [18, 64] },
      props: [{ t: 'handle', at: 'ft' }]
    },
    calf: {
      label: 'Calf raise', view: 'side',
      statics: '<rect x="44" y="93" width="22" height="4" rx="1" class="eq"/>',
      a: { head: [58, 18], sh: [58, 28], hip: [56, 58], kn: [57, 76], ft: [55, 93], el: [58, 44], ha: [59, 60] },
      b: { head: [59, 11], sh: [59, 21], hip: [57, 51], kn: [58, 69], ft: [57, 88], el: [59, 37], ha: [60, 53] },
      props: [{ t: 'db', at: 'ha' }]
    },
    hipthrust: {
      label: 'Hip thrust', view: 'side',
      statics: '<rect x="8" y="62" width="26" height="35" rx="3" class="eq"/>',
      a: { head: [22, 54], sh: [30, 62], hip: [50, 80], kn: [70, 72], ft: [77, 96], el: [38, 74], ha: [50, 76] },
      b: { head: [22, 54], sh: [30, 62], hip: [58, 60], kn: [76, 66], ft: [77, 96], el: [44, 64], ha: [58, 56] },
      props: [{ t: 'plate', at: 'ha' }]
    },
    pullup: {
      label: 'Pull-up', view: 'side',
      statics: '<line x1="30" y1="6" x2="90" y2="6" class="eq-w"/>',
      a: { head: [64, 30], sh: [58, 38], hip: [58, 66], kn: [60, 82], ft: [55, 95], el: [57, 22], ha: [56, 7] },
      b: { head: [64, 12], sh: [58, 20], hip: [58, 48], kn: [60, 64], ft: [55, 77], el: [44, 13], ha: [56, 7] },
      props: []
    },
    dip: {
      label: 'Dip', view: 'side',
      statics: '<line x1="40" y1="55" x2="84" y2="55" class="eq-w"/><line x1="78" y1="55" x2="78" y2="97" class="eq-l"/>',
      a: { head: [62, 12], sh: [60, 21], hip: [58, 50], kn: [61, 66], ft: [50, 77], el: [60, 37], ha: [60, 53] },
      b: { head: [64, 26], sh: [62, 35], hip: [58, 64], kn: [61, 80], ft: [50, 90], el: [46, 42], ha: [60, 53] },
      props: []
    },
    pushup: {
      label: 'Push-up', view: 'side',
      a: { head: [30, 64], sh: [38, 70], hip: [68, 82], kn: [82, 88], ft: [96, 95], el: [38, 83], ha: [38, 96] },
      b: { head: [29, 80], sh: [38, 85], hip: [68, 90], kn: [82, 93], ft: [96, 95], el: [50, 82], ha: [38, 96] },
      props: []
    },
    shrug: {
      label: 'Shrug', view: 'side',
      a: { head: [58, 18], sh: [58, 29], hip: [56, 58], kn: [57, 77], ft: [56, 96], el: [58, 45], ha: [59, 61] },
      b: { head: [58, 15], sh: [58, 24], hip: [56, 58], kn: [57, 77], ft: [56, 96], el: [58, 40], ha: [59, 56] },
      props: [{ t: 'db', at: 'ha' }]
    },
    frontraise: {
      label: 'Front raise', view: 'side',
      a: Object.assign({ head: [56, 18], sh: [56, 28], el: [58, 44], ha: [60, 60] }, standLegs),
      b: Object.assign({ head: [56, 18], sh: [56, 28], el: [72, 28], ha: [88, 27] }, standLegs),
      props: [{ t: 'db', at: 'ha' }]
    },
    uprightrow: {
      label: 'Upright row', view: 'side',
      a: Object.assign({ head: [56, 18], sh: [56, 28], el: [58, 44], ha: [61, 60] }, standLegs),
      b: Object.assign({ head: [56, 18], sh: [56, 28], el: [43, 23], ha: [60, 30] }, standLegs),
      props: [{ t: 'bar', at: 'ha' }]
    },
    crunch: {
      label: 'Crunch / abs', view: 'side',
      a: { head: [17, 86], sh: [26, 89], hip: [56, 91], kn: [70, 74], ft: [84, 94], el: [34, 86], ha: [40, 82] },
      b: { head: [28, 72], sh: [35, 79], hip: [56, 91], kn: [70, 74], ft: [84, 94], el: [42, 76], ha: [49, 73] },
      props: []
    },
    skull: {
      label: 'Skull crusher', view: 'side',
      statics: '<rect x="24" y="61" width="58" height="5" rx="2" class="eq"/><line x1="30" y1="66" x2="30" y2="97" class="eq-l"/><line x1="76" y1="66" x2="76" y2="97" class="eq-l"/>',
      a: { head: [29, 55], sh: [37, 57], hip: [67, 57], kn: [83, 55], ft: [88, 96], el: [39, 41], ha: [26, 50] },
      b: { head: [29, 55], sh: [37, 57], hip: [67, 57], kn: [83, 55], ft: [88, 96], el: [39, 41], ha: [39, 25] },
      props: [{ t: 'bar', at: 'ha' }]
    },
    kickback: {
      label: 'Triceps kickback', view: 'side',
      a: { head: [80, 34], sh: [72, 42], hip: [44, 58], kn: [50, 77], ft: [46, 96], el: [57, 48], ha: [59, 64] },
      b: { head: [80, 34], sh: [72, 42], hip: [44, 58], kn: [50, 77], ft: [46, 96], el: [57, 48], ha: [41, 54] },
      props: [{ t: 'db', at: 'ha' }]
    }
  });

  // ---- warm-ups and stretches ----
  Object.assign(P, {
    jacks: {
      label: 'Jumping jacks', view: 'front', period: 1000, linear: true,
      a: front({ lel: [47, 42], lha: [45, 57], rel: [73, 42], rha: [75, 57] }),
      b: front({ head: [60, 12], lsh: [51, 23], rsh: [69, 23], lhip: [54, 53], rhip: [66, 53], lel: [42, 11], lha: [50, 0], rel: [78, 11], rha: [70, 0], lkn: [45, 74], lft: [37, 95], rkn: [75, 74], rft: [83, 95] })
    },
    armcircle: {
      label: 'Arm circles', view: 'side', period: 2200,
      frames: [
        Object.assign({ head: [56, 18], sh: [56, 30], el: [56.0, 44.0], ha: [56.0, 58.0] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [65.9, 39.9], ha: [75.8, 49.8] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [70.0, 30.0], ha: [84.0, 30.0] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [65.9, 20.1], ha: [75.8, 10.2] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [56.0, 16.0], ha: [56.0, 2.0] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [46.1, 20.1], ha: [36.2, 10.2] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [42.0, 30.0], ha: [28.0, 30.0] }, standLegs),
        Object.assign({ head: [56, 18], sh: [56, 30], el: [46.1, 39.9], ha: [36.2, 49.8] }, standLegs)
      ]
    },
    chestopen: {
      label: 'Chest openers', view: 'front', period: 1700, linear: true,
      a: front({ lel: [56, 38], lha: [72, 33], rel: [64, 40], rha: [48, 35] }),
      b: front({ lel: [38, 30], lha: [23, 27], rel: [82, 30], rha: [97, 27] })
    },
    pullapart: {
      label: 'Pull-aparts', view: 'front', period: 1800,
      a: front({ lel: [52, 36], lha: [57, 31], rel: [68, 36], rha: [63, 31] }),
      b: front({ lel: [37, 27], lha: [21, 27], rel: [83, 27], rha: [99, 27] })
    },
    catcow: {
      label: 'Cat-cow', view: 'side', period: 3400,
      a: { head: [25, 72], sh: [33, 60], hip: [70, 61], kn: [70, 96], ft: [92, 96], el: [33, 78], ha: [33, 96] },
      b: { head: [20, 50], sh: [32, 66], hip: [70, 64], kn: [70, 96], ft: [92, 96], el: [32, 81], ha: [33, 96] }
    },
    bwsquat: {
      label: 'Bodyweight squat', view: 'side',
      a: { head: [56, 16], sh: [56, 26], hip: [56, 56], kn: [57, 76], ft: [56, 96], el: [70, 27], ha: [84, 27] },
      b: { head: [61, 39], sh: [57, 48], hip: [40, 73], kn: [63, 76], ft: [56, 96], el: [71, 47], ha: [85, 46] }
    },
    legswing: {
      label: 'Leg swings', view: 'side2', period: 1500, linear: true,
      statics: '<rect x="26" y="14" width="5" height="83" rx="2" class="eq"/>',
      a: { head: [48, 16], sh: [48, 26], hip: [48, 56], kn2: [48, 76], ft2: [48, 96], el2: [40, 34], ha2: [31, 38], el: [52, 41], ha: [55, 55], kn: [66, 70], ft: [82, 80] },
      b: { head: [48, 16], sh: [48, 26], hip: [48, 56], kn2: [48, 76], ft2: [48, 96], el2: [40, 34], ha2: [31, 38], el: [52, 41], ha: [55, 55], kn: [38, 74], ft: [28, 90] }
    },
    twist: {
      label: 'Torso twists', view: 'front', period: 1700, linear: true,
      a: front({ head: [58, 15], lel: [41, 30], lha: [27, 30], rel: [57, 34], rha: [45, 31] }),
      b: front({ head: [62, 15], lel: [63, 34], lha: [75, 31], rel: [79, 30], rha: [93, 30] })
    },
    doorway: {
      label: 'Doorway chest stretch', view: 'side', period: 4200, linear: true,
      statics: '<rect x="28" y="6" width="5" height="91" rx="2" class="eq"/>',
      a: { head: [58, 16], sh: [56, 26], hip: [56, 56], kn: [58, 76], ft: [58, 96], el: [44, 26], ha: [34, 16] },
      b: { head: [62, 17], sh: [59, 27], hip: [57, 56], kn: [58, 76], ft: [58, 96], el: [46, 26], ha: [34, 16] }
    },
    crossbody: {
      label: 'Cross-body shoulder stretch', view: 'front', period: 4200, linear: true,
      a: front({ rel: [60, 31], rha: [44, 30], lel: [46, 42], lha: [57, 33] }),
      b: front({ rel: [58, 31], rha: [41, 30], lel: [45, 41], lha: [55, 32] })
    },
    triceps: {
      label: 'Overhead triceps stretch', view: 'front', period: 4200, linear: true,
      a: front({ rel: [71, 7], rha: [61, 22], lel: [47, 12], lha: [66, 6] }),
      b: front({ rel: [69, 5], rha: [60, 24], lel: [46, 10], lha: [64, 4] })
    },
    childpose: {
      label: "Child's pose", view: 'side', period: 4200, linear: true,
      a: { head: [38, 86], sh: [48, 82], hip: [80, 82], kn: [60, 96], ft: [88, 96], el: [33, 90], ha: [16, 95] },
      b: { head: [36, 89], sh: [46, 85], hip: [83, 86], kn: [60, 96], ft: [88, 96], el: [31, 92], ha: [14, 95] }
    },
    quad: {
      label: 'Standing quad stretch', view: 'side2', period: 4200, linear: true,
      statics: '<rect x="86" y="14" width="5" height="83" rx="2" class="eq"/>',
      a: { head: [58, 16], sh: [58, 26], hip: [57, 56], kn2: [57, 76], ft2: [57, 96], el2: [70, 33], ha2: [85, 36], kn: [56, 77], ft: [42, 63], el: [48, 45], ha: [43, 60] },
      b: { head: [58, 16], sh: [58, 26], hip: [57, 56], kn2: [57, 76], ft2: [57, 96], el2: [70, 33], ha2: [85, 36], kn: [55, 78], ft: [40, 60], el: [47, 44], ha: [41, 57] }
    },
    hamstring: {
      label: 'Seated hamstring stretch', view: 'side', period: 4200, linear: true,
      a: { head: [50, 58], sh: [47, 67], hip: [40, 92], kn: [62, 92], ft: [84, 92], el: [60, 76], ha: [72, 83] },
      b: { head: [66, 69], sh: [58, 74], hip: [40, 92], kn: [62, 92], ft: [84, 92], el: [70, 81], ha: [82, 87] }
    },
    cobra: {
      label: 'Cobra', view: 'side', period: 4200, linear: true,
      a: { head: [28, 82], sh: [37, 86], hip: [62, 92], kn: [80, 94], ft: [98, 95], el: [44, 91], ha: [36, 96] },
      b: { head: [27, 60], sh: [35, 69], hip: [62, 92], kn: [80, 94], ft: [98, 95], el: [36, 83], ha: [34, 96] }
    },
    calfwall: {
      label: 'Calf stretch', view: 'side2', period: 4200, linear: true,
      statics: '<rect x="12" y="6" width="5" height="91" rx="2" class="eq"/>',
      a: { head: [34, 26], sh: [42, 35], hip: [60, 58], kn2: [46, 74], ft2: [42, 96], el2: [30, 37], ha2: [18, 34], kn: [72, 77], ft: [84, 96], el: [29, 38], ha: [18, 36] },
      b: { head: [31, 28], sh: [39, 37], hip: [57, 60], kn2: [44, 75], ft2: [42, 96], el2: [28, 38], ha2: [18, 34], kn: [70, 78], ft: [84, 96], el: [27, 39], ha: [18, 36] }
    }
  });
  // generic fallback: standing press-ish motion
  P.generic = P.curl;

  const NS = 'http://www.w3.org/2000/svg';
  const instances = new Set();

  function guessPattern(name) {
    const n = (name || '').toLowerCase();
    const has = (...w) => w.some((x) => n.includes(x));
    if (has('walk', 'jog', 'run', 'cardio', 'treadmill')) return 'walk';
    if (has('leg press', 'hack squat')) return 'legpress';
    if (has('leg extension')) return 'legext';
    if (has('leg curl', 'hamstring curl', 'nordic')) return 'legcurl';
    if (has('calf')) return 'calf';
    if (has('hip thrust', 'glute bridge')) return 'hipthrust';
    if (has('romanian', 'rdl', 'stiff', 'good morning', 'hyperextension', 'back extension')) return 'rdl';
    if (has('deadlift', 'rack pull', 'clean')) return 'deadlift';
    if (has('lunge', 'split squat', 'step-up', 'step up', 'bulgarian')) return 'lunge';
    if (has('squat', 'goblet')) return 'squat';
    if (has('pull-up', 'pull up', 'pullup', 'chin')) return 'pullup';
    if (has('dip')) return 'dip';
    if (has('push-up', 'push up', 'pushup')) return 'pushup';
    if (has('shrug')) return 'shrug';
    if (has('front raise')) return 'frontraise';
    if (has('upright row')) return 'uprightrow';
    if (has('crunch', 'sit-up', 'sit up', 'leg raise', 'ab ', 'abs', 'plank', 'russian twist', 'woodchop', 'rollout')) return 'crunch';
    if (has('skull', 'lying triceps', 'lying tricep')) return 'skull';
    if (has('kickback')) return 'kickback';
    if (has('overhead press', 'military', 'shoulder press', 'arnold', 'push press')) return 'ohpress';
    if (has('reverse pec', 'reverse fly', 'rear delt', 'face pull')) return 'reversefly';
    if (has('straight-arm', 'straight arm', 'pullover')) return 'straightarm';
    if (has('pec deck', 'butterfly')) return 'pecdeck';
    if (has('fly', 'flye', 'crossover')) return 'cablefly';
    if (has('lateral', 'side raise')) return 'lateral';
    if (has('overhead', 'skull', 'french')) return 'ohext';
    if (has('pushdown', 'push down', 'pressdown', 'tricep')) return 'pushdown';
    if (has('curl', 'bicep')) return 'curl';
    if (has('pulldown', 'pull-down', 'pull up', 'pull-up', 'chin')) return 'pulldown';
    if (has('t-bar', 't bar', 'barbell row', 'bent over')) return 'tbar';
    if (has('chest-supported', 'chest supported', 'dumbbell row', 'one arm row')) return 'csrow';
    if (has('row')) return 'row';
    if (has('machine', 'chest press', 'shoulder press')) return 'machinepress';
    if (has('incline')) return 'incline';
    if (has('bench', 'press', 'push')) return 'bench';
    return 'generic';
  }

  function el(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function create(patternId, color, fixedT) {
    const p = P[patternId] || P.generic;
    const svg = el('svg', { viewBox: '0 0 120 100', class: 'ex-anim' });
    svg.style.setProperty('--fig', color || '#fff');
    svg.innerHTML = '<line x1="2" y1="97.5" x2="118" y2="97.5" class="floor"/>' + (p.statics || '');
    const gProps = el('g', {});
    const gFig = el('g', { class: 'fig' });
    svg.appendChild(gProps);
    svg.appendChild(gFig);

    const view = p.view;
    const bones = view === 'front' ? FRONT_BONES : view === 'side2' ? SIDE_BONES_2LEG : SIDE_BONES;
    const lines = bones.map((b, i) => {
      const back = view === 'side2' && i >= 1 && i <= 4;
      const l = el('line', { class: back ? 'bone back' : 'bone' });
      gFig.appendChild(l);
      return l;
    });
    let torso = null;
    if (view === 'front') {
      torso = el('polygon', { class: 'torso' });
      gFig.insertBefore(torso, gFig.firstChild);
    }
    const head = el('circle', { r: view === 'front' ? 7 : 6.5, class: 'head' });
    gFig.appendChild(head);

    const propEls = (p.props || []).map((pr) => {
      let node;
      if (pr.t === 'cable') node = el('line', { class: pr.solid ? 'eq-w' : 'cable' + (pr.dashed ? ' dashed' : '') });
      else if (pr.t === 'plate') node = el('circle', { r: 7.5, class: 'plate' });
      else if (pr.t === 'db') node = el('rect', { width: 10, height: 6, rx: 2, class: 'db' });
      else if (pr.t === 'bar') node = el('rect', { width: 14, height: 3, rx: 1.5, class: 'db' });
      else if (pr.t === 'handle') node = el('circle', { r: 2.6, class: 'db' });
      else if (pr.t === 'rope') node = el('path', { class: 'cable thick' });
      else if (pr.t === 'pad') node = el('line', { class: 'pad' });
      else if (pr.t === 'plat') node = el('line', { class: 'eq-w' });
      (pr.t === 'cable' ? gProps : svg).appendChild(node);
      return node;
    });

    const inst = {
      svg, p, lines, bones, head, torso, propEls,
      period: p.period || 2600,
      offset: Math.random() * 400,
      paused: false,
      draw(t) {
        const pos = {};
        let pa = p.a, pb = p.b;
        if (p.frames) { // cyclic keyframes (e.g. arm circles): t runs 0..1 around the loop
          const n = p.frames.length, s0 = (((t % 1) + 1) % 1) * n, i = Math.floor(s0);
          pa = p.frames[i]; pb = p.frames[(i + 1) % n]; t = s0 - i;
        }
        for (const k in pa) {
          const a = pa[k], b = pb[k] || a;
          pos[k] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        }
        bones.forEach(([s, e], i) => {
          const A = pos[s], B = pos[e];
          if (!A || !B) return;
          const l = lines[i];
          l.setAttribute('x1', A[0]); l.setAttribute('y1', A[1]);
          l.setAttribute('x2', B[0]); l.setAttribute('y2', B[1]);
        });
        if (torso) torso.setAttribute('points', ['lsh', 'rsh', 'rhip', 'lhip'].map((k) => pos[k].join(',')).join(' '));
        head.setAttribute('cx', pos.head[0]); head.setAttribute('cy', pos.head[1]);
        (p.props || []).forEach((pr, i) => {
          const n = propEls[i];
          const at = pos[pr.at || pr.to];
          if (pr.t === 'cable') {
            const f = pr.from;
            n.setAttribute('x1', f[0]); n.setAttribute('y1', f[1]);
            n.setAttribute('x2', at[0]); n.setAttribute('y2', at[1]);
          } else if (pr.t === 'plate' || pr.t === 'handle') {
            n.setAttribute('cx', at[0]); n.setAttribute('cy', at[1]);
          } else if (pr.t === 'db') {
            n.setAttribute('x', at[0] - 5); n.setAttribute('y', at[1] - 3);
          } else if (pr.t === 'bar') {
            n.setAttribute('x', at[0] - 7); n.setAttribute('y', at[1] - 1.5);
          } else if (pr.t === 'rope') {
            n.setAttribute('d', `M${at[0]} ${at[1]} l-3 6 M${at[0]} ${at[1]} l3 6`);
          } else if (pr.t === 'plat') {
            n.setAttribute('x1', at[0] - 5); n.setAttribute('y1', at[1] - 9);
            n.setAttribute('x2', at[0] + 5); n.setAttribute('y2', at[1] + 9);
          } else if (pr.t === 'pad') {
            const a2 = pos[pr.at], b2 = pos[pr.to];
            n.setAttribute('x1', a2[0]); n.setAttribute('y1', a2[1]);
            n.setAttribute('x2', b2[0]); n.setAttribute('y2', b2[1]);
          }
        });
      }
    };
    inst.draw(fixedT === undefined ? 0 : fixedT);
    if (fixedT !== undefined) return svg; // static pose, no animation
    instances.add(inst);
    ensureLoop();
    return svg;
  }

  let running = false;
  function ensureLoop() {
    if (running) return;
    running = true;
    requestAnimationFrame(loop);
  }
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function loop(now) {
    if (!instances.size) { running = false; return; }
    for (const inst of instances) {
      if (!inst.svg.isConnected) { instances.delete(inst); continue; }
      if (inst.paused) continue;
      const ph = ((now + inst.offset) % inst.period) / inst.period; // 0..1
      // go out (0->1) then back (1->0) with a little hold at each end
      if (inst.p.frames) { inst.draw(ph); continue; }
      let x = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      if (!inst.p.linear) { x = Math.min(1, Math.max(0, (x - 0.08) / 0.84)); x = ease(x); }
      else x = (1 - Math.cos(x * Math.PI)) / 2;
      inst.draw(x);
    }
    requestAnimationFrame(loop);
  }

  window.ExAnim = {
    create, guessPattern,
    patterns: Object.keys(P).filter((k) => k !== 'generic').map((k) => ({ id: k, label: P[k].label }))
  };
})();
