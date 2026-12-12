/* Poses and gym equipment for every exercise animation.
   Native coordinates: x 0..120 (the figure faces +x), y down (floor ~97.6),
   z = sideways (+ = the near side). Angles: 0 = forward, 90 = up, -90 = down,
   180 = backward; [a, b] = angle a swung b degrees out to the side.
   gp = where the near hand grips (the far hand mirrors it), ap = where the
   near ankle goes; elbows and knees are solved so limbs keep their length. */
(function () {
  const A = window.ExAnim, P = A._P, E = A._EQ, M = A._MAT, FL = A._FLOOR;
  const Q = (...o) => Object.assign({}, ...o);
  const ANK = 94.6; // ankle height when standing
  const ST = { an: 'ft', at: [57, ANK], tr: 90, th: -90, sn: -90, ua: [-90, 7], fa: [-90, 4] };
  const st = (o) => Q(ST, o);
  // standing with planted feet, hips placed by hand
  const legsIK = (hip, o) => Q({ hip, ap: [57, ANK, 6.5], kp: [1, -0.1, 0.3] }, o);
  const SEAT = 78.5; // top of a seat; the hip joint sits about 4.5 above it
  const BENCH_Y = 76;

  // ---------- equipment kit ----------
  const pairZ = (f, a, b, ...r) => [f(a, b, ...r), f([a[0], a[1], -a[2]], [b[0], b[1], -b[2]], ...r)];
  const flatBench = (x0, x1, o) => {
    o = o || {};
    const y = o.y || BENCH_Y, w = o.w || 13, z = o.z || 0;
    return [
      E.pad([x0, y + 2, z], [x1, y + 2, z], 4, w, { low: true }),
      E.box([x0 + 4, y + 5, z], [x1 - 4, y + 5, z], 2.4, 4, { low: true }),
      E.rod([x0 + 5, y + 5, z], [x0 + 5, FL - 1, z], 2.6),
      E.rod([x1 - 5, y + 5, z], [x1 - 5, FL - 1, z], 2.6),
      E.rod([x0 + 5, FL - 1, z - 8], [x0 + 5, FL - 1, z + 8], 2.4),
      E.rod([x1 - 5, FL - 1, z - 8], [x1 - 5, FL - 1, z + 8], 2.4)
    ];
  };
  const benchRack = (x, hookY) => [
    ...pairZ(E.rod, [x, FL, 27], [x, hookY - 14, 27], 2.6),
    ...pairZ(E.rod, [x, hookY, 27], [x + 5, hookY - 2, 27], 1.6, { col: M.chrome }),
    ...pairZ(E.rod, [x - 8, FL - 0.8, 27], [x + 8, FL - 0.8, 27], 2.4)
  ];
  const squatRack = (x, hookY) => [
    ...pairZ(E.box, [x, FL, 31], [x, hookY - 22, 31], 3, 3, { hint: [1, 0, 0] }),
    ...pairZ(E.box, [x + 26, FL, 31], [x + 26, hookY - 22, 31], 3, 3, { hint: [1, 0, 0] }),
    ...pairZ(E.rod, [x, hookY - 22, 31], [x + 26, hookY - 22, 31], 2.4),
    ...pairZ(E.rod, [x - 2, hookY, 31], [x + 4, hookY - 2.4, 31], 1.6, { col: M.chrome }),
    ...pairZ(E.rod, [x - 2, 66, 31], [x + 28, 66, 31], 1.8, { col: M.chrome }),
    ...pairZ(E.rod, [x - 4, FL - 0.8, 31], [x + 30, FL - 0.8, 31], 2.6)
  ];
  const smith = (x, top) => [
    ...pairZ(E.rod, [x, FL, 31], [x, top, 31], 1.8, { col: M.chrome }),
    ...pairZ(E.box, [x - 6, FL, 35], [x - 6, top, 35], 3, 3, { hint: [1, 0, 0] }),
    ...pairZ(E.box, [x + 6, FL, 35], [x + 6, top, 35], 3, 3, { hint: [1, 0, 0] }),
    E.box([x - 6, top, -35], [x - 6, top, 35], 3, 3),
    E.box([x + 6, top, -35], [x + 6, top, 35], 3, 3),
    ...pairZ(E.rod, [x - 10, FL - 0.8, 35], [x + 10, FL - 0.8, 35], 2.6)
  ];
  // upright seat with a back pad; seat front edge at x1
  const seatBack = (x0, x1, o) => {
    o = o || {};
    const y = o.y || SEAT, top = o.top || 36, lean = o.lean || 2;
    return [
      E.pad([x0, y + 2, 0], [x1, y + 2, 0], 4, 15, { low: true }),
      E.pad([x0 - 2.5, y - 1, 0], [x0 - 2.5 - lean, top, 0], 4, 14, { hint: [0, 0, 1] }),
      E.rod([(x0 + x1) / 2, y + 4, 0], [(x0 + x1) / 2, FL - 1, 0], 3),
      E.rod([x0 - 5, y + 2, 0], [x0 - 5 - lean * 0.2, y - 6, 0], 2.4),
      E.box([x0 - 6, FL - 0.8, 0], [x1 + 4, FL - 0.8, 0], 1.6, 16, { col: M.dark })
    ];
  };
  const plainSeat = (x0, x1, o) => {
    o = o || {};
    const y = o.y || SEAT;
    return [E.pad([x0, y + 2, 0], [x1, y + 2, 0], 4, o.w || 15, { low: true }), E.rod([(x0 + x1) / 2, y + 4, 0], [(x0 + x1) / 2, FL - 1, 0], 3), E.box([x0, FL - 0.8, 0], [x1, FL - 0.8, 0], 1.6, 16, { col: M.dark })];
  };
  const tower = (x, z, top, o) => {
    o = o || {};
    const out = [E.box([x, FL, z], [x, top, z], o.w || 6, 5, { hint: [1, 0, 0] }), E.box([x - 4, FL - 0.8, z], [x + 4, FL - 0.8, z], 1.6, 14, { col: M.dark })];
    if (o.stack !== false) out.push(E.box([x + (o.sx || 0), FL - 2, z + (o.sz || 0)], [x + (o.sx || 0), FL - 18, z + (o.sz || 0)], 5, 7, { col: M.stack, top: '#5b5f78' }));
    if (o.arm) out.push(E.rod([x, top + 1, z], o.arm, 2.2));
    return out;
  };
  const platform = (x0, x1) => [E.box([x0, FL - 0.6, 0], [x1, FL - 0.6, 0], 1.2, 44, { col: '#5a4632', top: '#6e5640', low: true })];
  const wall = (x) => [E.box([x, FL, 0], [x, 6, 0], 3, 44, { col: '#2c2e3c', hint: [0, 0, 1] })];
  const post = (x, z) => [E.rod([x, FL, z], [x, 10, z], 3.2), E.rod([x - 5, FL - 0.8, z], [x + 5, FL - 0.8, z], 2.4)];

  const BB = { t: 'bb' };
  const DB = { t: 'db' };

  Object.assign(P, {
    // ================= CHEST =================
    bench: {
      label: 'Flat press', yaw: -38,
      eq: [flatBench(20, 82), benchRack(31, 45)],
      k: [
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [38, 40.5, 14.5], ep: [0.4, 1, 0.9] },
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [47, 64.5, 14.5], ep: [0.6, 1, 0.9] }
      ],
      props: [BB],
      v: {
        db: { label: 'Flat press (dumbbells)', props: [DB], eq: [flatBench(20, 82)], k: [
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [40, 41, 11], ep: [0.4, 1, 0.9] },
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [45, 66, 17], ep: [0.4, 1, 0.9] }] },
        close: { label: 'Close-grip press', k: [
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [39, 40.5, 8], ep: [0.5, 1, 0.3] },
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [49, 65.5, 8], ep: [1, 1, 0.3] }] },
        smith: { label: 'Smith press', eq: [flatBench(20, 82), smith(45, 8)], k: [
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [45, 42, 14.5], ep: [0.5, 1, 0.9] },
          { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [46, 64.5, 14.5], ep: [0.6, 1, 0.9] }] },
        decline: { label: 'Decline press', eq: [[E.pad([22, 84, 0], [80, 72, 0], 4, 13, { low: true }), E.rod([30, 86, 0], [30, FL, 0], 2.6), E.rod([74, 76, 0], [74, FL, 0], 2.6), E.rod([84, 72, 0], [92, 78, 0], 2.4), E.rod([92, 80, -10], [92, 80, 10], 4.4, { col: M.pad, hl: false }), E.rod([92, 78, 0], [92, FL, 0], 2.4)], benchRack(33, 50)],
          k: [
            { hip: [66, 66.5], tr: 192, hd: 190, ap: [90, 84, 6], kp: [0.3, -1, 0.2], gp: [41, 45.5, 14.5], ep: [0.4, 1, 0.9] },
            { hip: [66, 66.5], tr: 192, hd: 190, ap: [90, 84, 6], kp: [0.3, -1, 0.2], gp: [51, 66, 14.5], ep: [0.6, 1, 0.9] }] }
      }
    },
    incline: {
      label: 'Incline press', yaw: -38,
      eq: [[E.pad([58, 77, 0], [37, 50, 0], 4, 13, { hint: [0, 0, 1] }), E.pad([58, SEAT + 2, 0], [76, SEAT + 2, 0], 4, 14, { low: true }),
        E.rod([66, SEAT + 4, 0], [66, FL, 0], 3), E.rod([46, 62, 0], [42, FL, 0], 2.4), E.box([36, FL - 0.8, 0], [80, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
      k: [
        { hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [46, 20, 10], ep: [0.4, 1, 0.9] },
        { hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [53, 47, 17], ep: [0.5, 1, 1] }
      ],
      props: [DB],
      v: {
        bb: { label: 'Incline press (barbell)', props: [BB], eq: [[E.pad([58, 77, 0], [37, 50, 0], 4, 13, { hint: [0, 0, 1] }), E.pad([58, SEAT + 2, 0], [76, SEAT + 2, 0], 4, 14, { low: true }), E.rod([66, SEAT + 4, 0], [66, FL, 0], 3), E.rod([46, 62, 0], [42, FL, 0], 2.4), ...pairZ(E.rod, [34, FL, 27], [34, 14, 27], 2.6), ...pairZ(E.rod, [34, 24, 27], [39, 22, 27], 1.6, { col: M.chrome }), E.box([30, FL - 0.8, 0], [80, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
          k: [
            { hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [46, 19, 14], ep: [0.4, 1, 0.9] },
            { hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [53, 46, 14], ep: [0.5, 1, 1] }] }
      }
    },
    machinepress: {
      label: 'Machine chest press', yaw: -40,
      eq: [seatBack(43, 60, { top: 30, lean: 3 }), [...pairZ(E.box, [78, FL, 23], [78, 6, 23], 4, 4, { hint: [1, 0, 0] }), E.box([78, 5, -25], [78, 5, 25], 4, 4), E.rod([76, 9, -18], [76, 9, 18], 2.2, { col: M.chrome }), ...pairZ(E.rod, [30, FL - 0.8, 23], [86, FL - 0.8, 23], 2.6)]],
      k: [
        { hip: [52, 74], tr: 94, ap: [78, ANK, 9], gp: [63, 44, 16], ep: [-1, 0.5, 0.9] },
        { hip: [52, 74], tr: 94, ap: [78, ANK, 9], gp: [83, 44, 12], ep: [-0.5, 1, 0.9] }
      ],
      props: [{ t: 'lever', from: [76, 9, 17], gax: 'y' }]
    },
    pecdeck: {
      label: 'Pec deck', yaw: -60,
      eq: [seatBack(46, 62, { top: 24, lean: 1 }), tower(36, 0, 8, { sx: -6 }), [E.box([36, 9, -14], [36, 9, 14], 3, 4)]],
      k: [
        { hip: [54, 74], tr: 92, ap: [76, ANK, 9], ua: [-4, 92], fa: [90, 2] },
        { hip: [54, 74], tr: 92, ap: [76, ANK, 9], ua: [-4, 26], fa: [90, -6] }
      ],
      props: [{ t: 'pad' }, { t: 'lever', from: [52, 13, 11], to: 'wr', grip: false, w: 2 }]
    },
    cablefly: {
      label: 'Cable fly', yaw: -66,
      eq: [tower(58, 46, 6, { sz: 4 }), tower(58, -46, 6, { sz: -4 }), [E.pulley([58, 12, 43]), E.pulley([58, 12, -43]), E.box([58, 6, -46], [58, 6, 46], 3, 4)]],
      k: [
        legsIK([56, 55.6], { ap: [57, ANK, 8], tr: 84, gp: [58, 30, 34], ep: [0, 0.6, 1] }),
        legsIK([56, 55.6], { ap: [57, ANK, 8], tr: 84, gp: [80, 50, 3], ep: [-0.2, 0.8, 1] })
      ],
      props: [{ t: 'cable', from: [58, 12, 43], each: true, to: 'gr' }, { t: 'handle' }],
      v: {
        low: { label: 'Low-to-high cable fly', eq: [tower(58, 46, 6, { sz: 4 }), tower(58, -46, 6, { sz: -4 }), [E.pulley([58, 90, 43]), E.pulley([58, 90, -43]), E.box([58, 6, -46], [58, 6, 46], 3, 4)]],
          props: [{ t: 'cable', from: [58, 90, 43], each: true, to: 'gr' }, { t: 'handle' }],
          k: [legsIK([56, 55.6], { ap: [57, ANK, 8], tr: 86, gp: [60, 70, 30], ep: [0, 0.6, 1] }), legsIK([56, 55.6], { ap: [57, ANK, 8], tr: 86, gp: [80, 34, 3], ep: [-0.2, 0.8, 1] })] }
      }
    },
    dbfly: {
      label: 'Dumbbell fly', yaw: -40,
      eq: [flatBench(20, 82)],
      k: [
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [42, 40, 7], ep: [0.3, 0.6, 1] },
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [41, 64, 31], ep: [0.3, 0.6, 1] }
      ],
      props: [{ t: 'db', ax: 'x' }],
      v: {
        incline: { label: 'Incline dumbbell fly', eq: [[E.pad([58, 77, 0], [37, 50, 0], 4, 13, { hint: [0, 0, 1] }), E.pad([58, SEAT + 2, 0], [76, SEAT + 2, 0], 4, 14, { low: true }), E.rod([66, SEAT + 4, 0], [66, FL, 0], 3), E.rod([46, 62, 0], [42, FL, 0], 2.4), E.box([36, FL - 0.8, 0], [80, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
          k: [{ hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [48, 20, 7], ep: [0.3, 0.6, 1] },
            { hip: [64, 73], tr: 130, hd: 120, ap: [87, ANK, 10], kp: [0.6, -1, 0.4], gp: [50, 46, 31], ep: [0.3, 0.6, 1] }] }
      }
    },
    pushup: {
      label: 'Push-up', yaw: -30,
      k: [
        { hip: [62.5, 75.7], tr: 24, hd: 20, ap: [26, 92, 6], kp: [0, 1, 0], fo: -72, gp: [90, 96, 12.5], ep: [-0.6, -1, 0.7] },
        { hip: [65.9, 89.4], tr: 3, hd: 4, ap: [26, 92, 6], kp: [0, 1, 0], fo: -72, gp: [90, 96, 12.5], ep: [-0.8, -1, 0.6] }
      ],
      v: {
        close: { label: 'Diamond push-up', k: [
          { hip: [62.5, 75.7], tr: 24, hd: 20, ap: [26, 92, 6], kp: [0, 1, 0], fo: -72, gp: [90, 96, 3], ep: [-0.8, -1, 0.3] },
          { hip: [65.9, 89.4], tr: 3, hd: 4, ap: [26, 92, 6], kp: [0, 1, 0], fo: -72, gp: [90, 96, 3], ep: [-1, -1, 0.25] }] }
      }
    },
    dip: {
      label: 'Dip', yaw: -36,
      eq: [[...pairZ(E.rod, [42, 45, 13], [82, 45, 13], 2.2, { col: M.chrome }), ...pairZ(E.rod, [46, 45, 13], [46, FL, 13], 2.8), ...pairZ(E.rod, [80, 45, 13], [80, FL, 13], 2.8), ...pairZ(E.rod, [40, FL - 0.8, 13], [86, FL - 0.8, 13], 2.6)]],
      k: [
        { hip: [57, 41.6], tr: 82, ap: [50, 76, 3], kp: [1, 0.2, 0], gp: [61, 45, 13], ep: [-1, 0, 0.1] },
        { hip: [55, 56], tr: 68, ap: [47, 89, 3], kp: [1, 0.2, 0], gp: [61, 45, 13], ep: [-1, 0, 0.1] }
      ]
    },
    benchdip: {
      label: 'Bench dip', yaw: -40,
      eq: [flatBench(10, 46, { w: 14 })],
      k: [
        { hip: [48, 75], tr: 94, ap: [94, ANK, 6], kp: [0, -1, 0], gp: [41, 75.5, 8], ep: [-1, 0, 0.15] },
        { hip: [49, 89], tr: 96, ap: [94, ANK, 6], kp: [0, -1, 0], gp: [41, 75.5, 8], ep: [-1, -0.2, 0.15] }
      ]
    },

    // ================= BACK =================
    pulldown: {
      label: 'Lat pulldown', yaw: -40,
      eq: [plainSeat(44, 62), tower(80, 0, 0, { arm: [58, 0, 0], sx: 6 }), [E.rod([66, 66, -11], [66, 66, 11], 5, { col: M.pad, hl: false }), E.rod([70, 66, 0], [80, 66, 0], 2.2), E.pulley([58, 1.5, 0])]],
      k: [
        { hip: [53, 74], tr: 96, ap: [76, ANK, 8], gp: [58, 6, 21], ep: [0, 1, 1] },
        { hip: [53, 74], tr: 102, ap: [76, ANK, 8], gp: [60, 33, 21], ep: [-0.6, 1, 0.8] }
      ],
      props: [{ t: 'bar', len: 25 }, { t: 'cable', from: [58, 1.5, 0] }],
      v: {
        close: { label: 'Close-grip pulldown', props: [{ t: 'bar', len: 6, caps: false }, { t: 'handle', ax: 'x' }, { t: 'cable', from: [58, 1.5, 0] }],
          k: [{ hip: [53, 74], tr: 96, ap: [76, ANK, 8], gp: [60, 6, 5], ep: [0.6, 1, 0.3] }, { hip: [53, 74], tr: 104, ap: [76, ANK, 8], gp: [62, 33, 5], ep: [-0.6, 1, 0.3] }] }
      }
    },
    pullup: {
      label: 'Pull-up', yaw: -36,
      eq: [[E.rod([60, 8, -30], [60, 8, 30], 1.8, { col: M.chrome }), ...pairZ(E.box, [60, FL, 32], [60, 4, 32], 3.5, 3.5, { hint: [1, 0, 0] }), ...pairZ(E.rod, [50, FL - 0.8, 32], [70, FL - 0.8, 32], 2.6), E.box([60, 3, -32], [60, 3, 32], 3, 3)]],
      k: [
        { an: 'hip', hip: [58.5, 68.4], tr: 96, th: [-96, 3], sn: [-118, 2], fo: -40, gp: [60, 8, 17], ep: [0.2, 1, 1] },
        { an: 'hip', hip: [58, 47], tr: 98, th: [-96, 3], sn: [-118, 2], fo: -40, gp: [60, 8, 17], ep: [-0.2, 1, 1] }
      ],
      v: {
        chin: { label: 'Chin-up', k: [
          { an: 'hip', hip: [58.5, 68.4], tr: 94, th: [-96, 3], sn: [-118, 2], fo: -40, gp: [60, 8, 8], ep: [0.8, 1, 0.2] },
          { an: 'hip', hip: [57, 47], tr: 96, th: [-96, 3], sn: [-118, 2], fo: -40, gp: [60, 8, 8], ep: [0.6, 1, 0.2] }] }
      }
    },
    row: {
      label: 'Seated cable row', yaw: -36,
      eq: [[E.pad([24, 80, 0], [66, 80, 0], 4, 13, { low: true }), E.box([28, 84, 0], [96, 84, 0], 2.6, 6, { low: true }), E.rod([30, 84, 0], [30, FL, 0], 2.6), E.box([86, 60, 0], [88, 78, 0], 1.8, 20, { col: M.dark }), E.rod([92, 84, 0], [92, FL, 0], 2.6)], tower(104, 0, 20, { sx: 4 }), [E.pulley([101, 66, 0])]],
      k: [
        { hip: [44, 75.5], tr: 76, ap: [83, 70, 7], kp: [0, -1, 0.3], fo: 90, gp: [90, 62, 4], ep: [0, 1, 0.4] },
        { hip: [44, 75.5], tr: 94, ap: [83, 70, 7], kp: [0, -1, 0.3], fo: 90, gp: [64, 63, 5], ep: [-1, 0.5, 0.3] }
      ],
      props: [{ t: 'bar', len: 4, caps: false }, { t: 'handle', ax: 'x' }, { t: 'cable', from: [101, 66, 0] }],
      v: {
        wide: { label: 'Wide-grip cable row', props: [{ t: 'bar', len: 16 }, { t: 'cable', from: [101, 66, 0] }],
          k: [{ hip: [44, 75.5], tr: 78, ap: [83, 70, 7], kp: [0, -1, 0.3], fo: 90, gp: [88, 60, 15], ep: [0, 1, 1] }, { hip: [44, 75.5], tr: 94, ap: [83, 70, 7], kp: [0, -1, 0.3], fo: 90, gp: [66, 58, 16], ep: [-1, 0, 1] }] }
      }
    },
    csrow: {
      label: 'Chest-supported row', yaw: -34,
      eq: [[E.pad([50, 74, 0], [84, 50, 0], 4, 14, { hint: [0, 0, 1] }), E.rod([60, 70, 0], [60, FL, 0], 2.6), E.rod([80, 56, 0], [86, FL, 0], 2.4), E.box([44, FL - 0.8, 0], [92, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
      k: [
        legsIK([47, 66], { tr: 36, hd: 40, ap: [40, ANK, 7], kp: [1, 0, 0.2], gp: [72, 83, 11], ep: [-1, 0, 0.3] }),
        legsIK([47, 66], { tr: 36, hd: 40, ap: [40, ANK, 7], kp: [1, 0, 0.2], gp: [61, 62, 12], ep: [-1, -0.4, 0.3] })
      ],
      props: [{ t: 'db', ax: 'x' }]
    },
    dbrow: {
      label: 'One-arm dumbbell row', yaw: -30,
      eq: [flatBench(22, 94, { z: -8 })],
      k: [
        { hip: [50, 57], tr: 14, hd: 18, ap: [56, ANK, 11], kp: [1, 0, 0.3], ap2: [30, 74, -8], kp2: [0, 1, 0], fo2: 182, gp: [80, 82, 10], ep: [-0.3, 1, 0.2], gp2: [84, 75.5, -10], ep2: [-1, 0, -0.2] },
        { hip: [50, 57], tr: 14, hd: 18, ap: [56, ANK, 11], kp: [1, 0, 0.3], ap2: [30, 74, -8], kp2: [0, 1, 0], fo2: 182, gp: [64, 63, 10], ep: [-1, -0.6, 0.1], gp2: [84, 75.5, -10], ep2: [-1, 0, -0.2] }
      ],
      props: [{ t: 'db', ax: 'x', side: 0 }]
    },
    tbar: {
      label: 'T-bar row', yaw: -34,
      eq: [[E.box([10, FL - 1.5, 0], [16, FL - 1.5, 0], 3, 8, { col: M.dark })]],
      k: [
        legsIK([48, 62], { tr: 40, hd: 46, ap: [56, ANK, 9], kp: [1, 0, 0.4], gp: [72, 76, 5], ep: [-0.5, 1, 0.6] }),
        legsIK([48, 62], { tr: 40, hd: 46, ap: [56, ANK, 9], kp: [1, 0, 0.4], gp: [64, 57, 5], ep: [-1, -0.2, 0.6] })
      ],
      props: [{ t: 'landmine', from: [12, 95, 0] }]
    },
    bbrow: {
      label: 'Barbell row', yaw: -34,
      eq: [platform(24, 96)],
      k: [
        legsIK([38, 62], { tr: 30, hd: 38, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [62, 79, 13], ep: [0, 1, 0.3] }),
        legsIK([38, 62], { tr: 30, hd: 38, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [55, 62, 13], ep: [-1, -0.3, 0.6] })
      ],
      props: [BB],
      v: {
        pendlay: { label: 'Pendlay row', k: [
          legsIK([36, 67], { tr: 12, hd: 24, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [62, 86.6, 13], ep: [0, 1, 0.3] }),
          legsIK([36, 67], { tr: 12, hd: 24, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [57, 68, 13], ep: [-1, -0.3, 0.6] })] }
      }
    },
    straightarm: {
      label: 'Straight-arm pulldown', yaw: -36,
      eq: [tower(102, 0, 2, { sx: 4 }), [E.pulley([98, 6, 0]), E.rod([102, 4, 0], [98, 6, 0], 2)]],
      k: [
        legsIK([52, 56], { tr: 74, hd: 70, ap: [57, ANK, 7], gp: [88, 16, 12], ep: [0, -1, 0.3] }),
        legsIK([52, 56], { tr: 74, hd: 70, ap: [57, ANK, 7], gp: [69, 57, 12], ep: [-1, 0, 0.3] })
      ],
      props: [{ t: 'bar', len: 13 }, { t: 'cable', from: [98, 6, 0] }]
    },
    pullover: {
      label: 'Dumbbell pullover', yaw: -40,
      eq: [flatBench(20, 82)],
      k: [
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [42, 42, 2.5], ep: [1, 0, 1] },
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], gp: [12, 62, 2.5], ep: [0, -1, 1] }
      ],
      props: [{ t: 'db', side: 0, at: 'grM', ax: 'fa', dr: 4.2 }]
    },
    deadlift: {
      label: 'Deadlift', yaw: -34,
      eq: [platform(18, 100)],
      k: [
        legsIK([42, 72], { tr: 37, hd: 30, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [61, 86.5, 12.5], ep: [0, 1, 0.2] }),
        legsIK([48, 64.5], { tr: 58, hd: 54, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [60.5, 71, 12.5], ep: [0, 1, 0.2] }),
        legsIK([56, 55], { tr: 92, hd: 92, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [58, 57.5, 12.5], ep: [0, 1, 0.2] })
      ],
      props: [BB],
      v: {
        sumo: { label: 'Sumo deadlift', k: [
          legsIK([46, 77], { tr: 50, hd: 46, ap: [56, ANK, 17], kp: [0.5, 0, 1], ftb: 35, gp: [62, 86.5, 6.5], ep: [0, 1, 0] }),
          legsIK([53, 66], { tr: 72, hd: 70, ap: [56, ANK, 17], kp: [0.5, 0, 1], ftb: 35, gp: [61, 73, 6.5], ep: [0, 1, 0] }),
          legsIK([56, 57.5], { tr: 92, hd: 92, ap: [56, ANK, 17], kp: [0.5, 0, 1], ftb: 35, gp: [58, 61, 6.5], ep: [0, 1, 0] })] },
        trap: { label: 'Trap-bar deadlift', props: [{ t: 'hex' }], k: [
          legsIK([46, 76], { tr: 52, hd: 46, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [56, 84.5, 13.5], ep: [0, 1, 0] }),
          legsIK([56, 55], { tr: 92, hd: 92, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [57, 58, 13.5], ep: [0, 1, 0] })] }
      }
    },
    rdl: {
      label: 'Romanian deadlift', yaw: -34,
      k: [
        legsIK([56, 55], { tr: 92, hd: 92, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [58, 57.5, 12.5], ep: [0, 1, 0.2] }),
        legsIK([39, 61], { tr: 30, hd: 34, ap: [56, ANK, 7], kp: [1, 0, 0.3], gp: [61, 78, 12.5], ep: [0, 1, 0.2] })
      ],
      props: [BB],
      v: {
        db: { label: 'Romanian deadlift (dumbbells)', props: [{ t: 'db', ax: 'z' }] },
        gm: { label: 'Good morning', k: [
          legsIK([56, 55], { tr: 92, hd: 92, ap: [56, ANK, 9], kp: [1, 0, 0.3], gpr: [-4, 1, 15], ep: [-0.5, 1, 0.4] }),
          legsIK([40, 60], { tr: 12, hd: 16, ap: [56, ANK, 9], kp: [1, 0, 0.3], gpr: [-4, 1, 15], ep: [-0.5, 1, 0.4] })] },
        kb: { label: 'Kettlebell swing', props: [{ t: 'kb' }], k: [
          legsIK([40, 64], { tr: 32, hd: 38, ap: [56, ANK, 11], kp: [1, 0, 0.6], ua: [-112, 4], fa: [-112, 2] }),
          legsIK([56, 55], { tr: 92, hd: 92, ap: [56, ANK, 11], kp: [1, 0, 0.6], ua: [-6, 4], fa: [-4, 2] })] }
      }
    },
    backext: {
      label: 'Back extension', yaw: -30,
      eq: [[E.box([22, 93, 0], [30, 86, 0], 2, 16, { col: M.dark }), E.rod([24, 82, -9], [24, 82, 9], 4.6, { col: M.pad, hl: false }), E.pad([52, 68, 0], [60, 60, 0], 4.4, 16, { hint: [0, 0, 1] }), E.rod([26, 92, 0], [56, 68, 0], 2.8), E.rod([56, 68, 0], [62, FL, 0], 2.6), E.box([14, FL - 0.8, 0], [70, FL - 0.8, 0], 1.6, 18, { col: M.dark })]],
      k: [
        { hip: [55, 60], tr: 45, hd: 47, ap: [27, 88, 6], kp: [0, -1, 0], fo: 135, gpr: [5, -7, -3], ep: [0, 1, 0.5] },
        { hip: [55, 60], tr: -48, hd: -54, ap: [27, 88, 6], kp: [0, -1, 0], fo: 135, gpr: [5, -7, -3], ep: [0, 1, 0.5] }
      ]
    },
    shrug: {
      label: 'Shrug',
      k: [st({ ua: [-90, 7], fa: [-90, 3] }), st({ ua: [-90, 7], fa: [-90, 3], se: 3.6 })],
      props: [{ t: 'db', ax: 'x' }],
      v: { bb: { label: 'Barbell shrug', props: [BB], k: [st({ ua: [-84, 7], fa: [-86, 5] }), st({ ua: [-84, 7], fa: [-86, 5], se: 3.6 })] } }
    },

    // ================= SHOULDERS =================
    ohpress: {
      label: 'Overhead press', yaw: -34,
      k: [
        legsIK([56, 55], { tr: 92, hd: 98, ap: [56, ANK, 8], gp: [63, 29, 12], ep: [1, 1, 0.4] }),
        legsIK([56, 55], { tr: 90, hd: 90, ap: [56, ANK, 8], gp: [57, -5.8, 12], ep: [0, 1, 0.6] })
      ],
      props: [BB]
    },
    dbpress: {
      label: 'Seated dumbbell press', yaw: -40,
      eq: [seatBack(48, 64, { top: 30, lean: 1 })],
      k: [
        { hip: [55, 74], tr: 92, ap: [78, ANK, 9], gp: [57, 26, 18], ep: [0, 1, 1] },
        { hip: [55, 74], tr: 92, ap: [78, ANK, 9], gp: [56, -2, 9], ep: [0, 1, 1] }
      ],
      props: [{ t: 'db', ax: 'z' }],
      v: {
        machine: { label: 'Machine shoulder press', props: [{ t: 'lever', from: [44, 30, 22], gax: 'x' }], eq: [seatBack(48, 64, { top: 30, lean: 1 }), [...pairZ(E.box, [44, FL, 24], [44, 4, 24], 3.5, 3.5, { hint: [1, 0, 0] }), E.box([44, 4, -24], [44, 4, 24], 3, 3)]] }
      }
    },
    lateral: {
      label: 'Lateral raise', yaw: -62,
      k: [st({ tr: 86, ua: [-86, 9], fa: [-84, 8] }), st({ tr: 86, ua: [-74, 82], fa: [-74, 76] })],
      props: [{ t: 'db', ax: 'x' }],
      v: {
        cable: { label: 'Cable lateral raise', eq: [tower(58, -40, 30, { sz: -4 }), tower(58, 40, 30, { sz: 4 }), [E.pulley([58, 92, -36]), E.pulley([58, 92, 36])]],
          props: [{ t: 'cable', from: [58, 92, -36], each: true, to: 'gr' }, { t: 'handle' }] }
      }
    },
    frontraise: {
      label: 'Front raise', yaw: -40,
      k: [st({ ua: [-84, 6], fa: [-84, 4] }), st({ ua: [4, 6], fa: [6, 4] })],
      props: [{ t: 'db', ax: 'z' }]
    },
    uprightrow: {
      label: 'Upright row', yaw: -44,
      k: [
        legsIK([56, 55], { tr: 90, ap: [56, ANK, 7], gp: [60, 57, 7], ep: [0, 0.4, 1] }),
        legsIK([56, 55], { tr: 90, ap: [56, ANK, 7], gp: [61, 34, 7.5], ep: [0, -1.2, 1] })
      ],
      props: [{ t: 'bb', len: 26, sleeve: 16, plates: [[7, 2.4]] }]
    },
    reversefly: {
      label: 'Reverse pec deck', yaw: -50,
      eq: [plainSeat(42, 58), [E.pad([66, 70, 0], [66, 36, 0], 4, 13, { hint: [0, 0, 1] }), E.rod([70, 54, 0], [80, 54, 0], 2.4)], tower(80, 0, 22, { sx: 4 }), [E.box([80, 23, -14], [80, 23, 14], 3, 4)]],
      k: [
        { hip: [52, 74], tr: 90, ap: [74, ANK, 9], ua: [0, 10], fa: [0, 6] },
        { hip: [52, 74], tr: 90, ap: [74, ANK, 9], ua: [-6, 88], fa: [-6, 90] }
      ],
      props: [{ t: 'lever', from: [79, 25, 9], gax: 'y' }]
    },
    reardelt: {
      label: 'Bent-over rear delt fly', yaw: -50,
      k: [
        legsIK([42, 62], { tr: 22, hd: 28, ap: [56, ANK, 8], kp: [1, 0, 0.3], ua: [-92, 8], fa: [-94, 2] }),
        legsIK([42, 62], { tr: 22, hd: 28, ap: [56, ANK, 8], kp: [1, 0, 0.3], ua: [-96, 82], fa: [-96, 86] })
      ],
      props: [{ t: 'db', ax: 'x' }]
    },
    facepull: {
      label: 'Face pull', yaw: -40,
      eq: [tower(104, 0, 4, { sx: 4 }), [E.pulley([100, 24, 0]), E.box([100, 20, 0], [100, 28, 0], 1.6, 3, { col: M.chrome })]],
      k: [
        legsIK([54, 55], { tr: 92, ap: [56, ANK, 8], gp: [86, 27, 4], ep: [0, 0.3, 1] }),
        legsIK([54, 55], { tr: 95, ap: [56, ANK, 8], gp: [62, 15, 14], ep: [-0.5, 0, 1] })
      ],
      props: [{ t: 'rope', from: [100, 24, 0] }, { t: 'cable', from: [100, 24, 0], to: 'knot' }],
      v: {
        cable: { label: 'Cable rear delt fly', eq: [tower(70, 42, 6, { sz: 4 }), tower(70, -42, 6, { sz: -4 }), [E.pulley([70, 24, 38]), E.pulley([70, 24, -38])]],
          props: [{ t: 'cable', from: [70, 24, -38], each: true, to: 'gr' }, { t: 'handle', ax: 'y' }],
          k: [legsIK([56, 55], { tr: 90, ap: [56, ANK, 8], gp: [82, 28, -4], ep: [0, 0.3, 1] }), legsIK([56, 55], { tr: 90, ap: [56, ANK, 8], gp: [60, 28, 34], ep: [0, 0.3, 1] })] }
      }
    },

    // ================= ARMS =================
    curl: {
      label: 'Biceps curl', yaw: -40,
      k: [st({ ua: [-90, 6], fa: [-90, 2] }), st({ ua: [-82, 6], fa: [64, 2] })],
      props: [{ t: 'db', ax: 'z' }],
      v: {
        bb: { label: 'Barbell curl', props: [{ t: 'bb', len: 26, sleeve: 16, plates: [[7, 2.4]] }], k: [st({ ua: [-90, 5], fa: [-90, 6] }), st({ ua: [-82, 5], fa: [64, 6] })] },
        hammer: { label: 'Hammer curl', props: [{ t: 'db', ax: 'perp' }] },
        cable: { label: 'Cable curl', eq: [tower(96, 0, 30, { sx: 4 }), [E.pulley([92, 92, 0])]], props: [{ t: 'bar', len: 8 }, { t: 'cable', from: [92, 92, 0] }], k: [st({ ua: [-90, 5], fa: [-88, 3] }), st({ ua: [-80, 5], fa: [66, 3] })] }
      }
    },
    inclinecurl: {
      label: 'Incline curl', yaw: -40,
      eq: [[E.pad([56, 77, 0], [40, 42, 0], 4, 13, { hint: [0, 0, 1] }), E.pad([56, SEAT + 2, 0], [74, SEAT + 2, 0], 4, 14, { low: true }), E.rod([64, SEAT + 4, 0], [64, FL, 0], 3), E.rod([46, 60, 0], [42, FL, 0], 2.4), E.box([36, FL - 0.8, 0], [80, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
      k: [
        { hip: [62, 73.5], tr: 118, hd: 110, ap: [86, ANK, 9], ua: [-96, 6], fa: [-96, 2] },
        { hip: [62, 73.5], tr: 118, hd: 110, ap: [86, ANK, 9], ua: [-96, 6], fa: [40, 2] }
      ],
      props: [{ t: 'db', ax: 'z' }]
    },
    preacher: {
      label: 'Preacher curl', yaw: -40,
      eq: [plainSeat(40, 56), [E.pad([62, 56, 0], [74, 70, 0], 3, 24, { hint: [0, 0, 1] }), E.rod([70, 68, 0], [66, FL, 0], 2.8), E.box([52, FL - 0.8, 0], [76, FL - 0.8, 0], 1.6, 16, { col: M.dark })]],
      k: [
        { hip: [48, 74], tr: 82, ap: [70, ANK, 9], ua: [-46, 8], fa: [-42, 4] },
        { hip: [48, 74], tr: 82, ap: [70, ANK, 9], ua: [-46, 8], fa: [78, 4] }
      ],
      props: [{ t: 'bar', len: 10 }]
    },
    pushdown: {
      label: 'Triceps pushdown', yaw: -40,
      eq: [tower(78, 0, 2, { sx: 5 }), [E.pulley([74, 5, 0]), E.rod([78, 4, 0], [74, 5, 0], 2)]],
      k: [
        legsIK([54, 55.4], { tr: 82, ap: [56, ANK, 7], ua: [-96, 4], fa: [38, 2] }),
        legsIK([54, 55.4], { tr: 82, ap: [56, ANK, 7], ua: [-92, 4], fa: [-86, 2] })
      ],
      props: [{ t: 'rope', from: [74, 5, 0] }, { t: 'cable', from: [74, 5, 0], to: 'knot' }],
      v: {
        bar: { label: 'Bar pushdown', props: [{ t: 'bar', len: 9 }, { t: 'cable', from: [74, 5, 0] }], k: [
          legsIK([54, 55.4], { tr: 82, ap: [56, ANK, 7], ua: [-96, 2], fa: [38, -4] }),
          legsIK([54, 55.4], { tr: 82, ap: [56, ANK, 7], ua: [-92, 2], fa: [-86, -4] })] }
      }
    },
    ohext: {
      label: 'Overhead triceps extension', yaw: -36,
      eq: [tower(20, 0, 30, { sx: -4 }), [E.pulley([24, 90, 0])]],
      k: [
        legsIK([56, 56], { tr: 80, ap: [57, ANK, 9], ua: [104, 8], fa: [-122, 0] }),
        legsIK([56, 56], { tr: 80, ap: [57, ANK, 9], ua: [100, 8], fa: [96, 2] })
      ],
      props: [{ t: 'rope', from: [24, 90, 0], kd: 4 }, { t: 'cable', from: [24, 90, 0], to: 'knot', kd: 4 }],
      v: {
        db: { label: 'Overhead dumbbell extension', eq: [], props: [{ t: 'db', side: 0, at: 'grM', ax: 'fa', dr: 4.2 }],
          k: [st({ ua: [104, 5], fa: [-122, -6] }), st({ ua: [100, 5], fa: [94, -6] })] }
      }
    },
    skull: {
      label: 'Skull crusher', yaw: -38,
      eq: [flatBench(20, 82)],
      k: [
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], ua: [98, 6], fa: [95, -2] },
        { hip: [66, 71], tr: 180, hd: 176, ap: [86, ANK, 10], kp: [0.6, -1, 0.4], ua: [104, 6], fa: [-160, -2] }
      ],
      props: [{ t: 'bar', len: 10 }],
      v: { db: { label: 'Dumbbell skull crusher', props: [{ t: 'db', ax: 'perp' }] } }
    },
    kickback: {
      label: 'Triceps kickback', yaw: -36,
      k: [
        legsIK([44, 62], { tr: 18, hd: 24, ap: [56, ANK, 8], kp: [1, 0, 0.3], ua: [-160, 6], fa: [-90, 2] }),
        legsIK([44, 62], { tr: 18, hd: 24, ap: [56, ANK, 8], kp: [1, 0, 0.3], ua: [-160, 6], fa: [-164, 2] })
      ],
      props: [{ t: 'db', ax: 'perp' }]
    },

    // ================= LEGS =================
    squat: {
      label: 'Back squat', yaw: -34,
      eq: [squatRack(40, 27)],
      k: [
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] }),
        legsIK([41, 75], { tr: 48, hd: 58, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] })
      ],
      props: [BB],
      v: {
        smith: { label: 'Smith squat', eq: [smith(57, 6)] }
      }
    },
    frontsquat: {
      label: 'Front squat', yaw: -34,
      eq: [squatRack(36, 27)],
      k: [
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, gpr: [6, 0, 9], ep: [1, -0.9, 0.25] }),
        legsIK([45, 76], { tr: 68, hd: 76, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, gpr: [6, 0, 9], ep: [1, -0.9, 0.25] })
      ],
      props: [BB]
    },
    goblet: {
      label: 'Goblet squat', yaw: -36,
      k: [
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 10], kp: [1, 0, 0.6], ftb: 18, gpr: [8.5, -6, 2.4], ep: [0, 1, 0.3] }),
        legsIK([45, 77], { tr: 72, hd: 80, ap: [57, ANK, 10], kp: [1, 0, 0.6], ftb: 18, gpr: [8.5, -6, 2.4], ep: [0, 1, 0.3] })
      ],
      props: [{ t: 'db', side: 0, at: 'grM', ax: 'y', dr: 4 }]
    },
    thruster: {
      label: 'Thruster', yaw: -34, cyc: true, period: 3200,
      k: [
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 9], kp: [1, 0, 0.5], ftb: 16, gp: [63, 29, 12], ep: [1, 1, 0.4] }),
        legsIK([45, 76], { tr: 68, hd: 76, ap: [57, ANK, 9], kp: [1, 0, 0.5], ftb: 16, gp: [66, 50, 12], ep: [1, -0.5, 0.3] }),
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 9], kp: [1, 0, 0.5], ftb: 16, gp: [63, 29, 12], ep: [1, 1, 0.4] }),
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 9], kp: [1, 0, 0.5], ftb: 16, gp: [57, -5.6, 12], ep: [0, 1, 0.6] }),
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 9], kp: [1, 0, 0.5], ftb: 16, gp: [63, 29, 12], ep: [1, 1, 0.4] })
      ],
      props: [BB]
    },
    legpress: {
      label: 'Leg press', yaw: -40,
      eq: [[E.pad([30, 86, 0], [48, 82, 0], 4, 15, { low: true }), E.pad([30, 82, 0], [14, 58, 0], 4, 15, { hint: [0, 0, 1] }), E.rod([34, 88, 0], [34, FL, 0], 3),
        ...pairZ(E.rod, [56, 78, 16], [100, 34, 16], 2.6, { col: M.chrome }), ...pairZ(E.rod, [100, 34, 16], [100, FL, 16], 3), ...pairZ(E.rod, [56, 78, 16], [56, FL, 16], 3),
        E.box([14, FL - 0.8, 0], [104, FL - 0.8, 0], 1.6, 36, { col: M.dark, low: true })]],
      k: [
        { hip: [44, 78], tr: 148, hd: 132, ap: [64, 59, 8.5], kp: [0, -1, 0.4], fo: 135, gp: [46, 84, 15], ep: [0, 1, 0.6] },
        { hip: [44, 78], tr: 148, hd: 132, ap: [73, 50, 8.5], kp: [0, -1, 0.4], fo: 135, gp: [46, 84, 15], ep: [0, 1, 0.6] }
      ],
      props: [{ t: 'plat', off: [2.4, -2.4, 0], n: [1, -1, 0], sled: true }]
    },
    hack: {
      label: 'Hack squat', yaw: -40,
      eq: [[...pairZ(E.rod, [62, FL, 15], [26, 8, 15], 2.6, { col: M.chrome }), ...pairZ(E.rod, [26, 8, 15], [26, FL, 15], 3), E.pad([62, 90, 0], [74, 84, 0], 2.4, 28, { col: M.frame, low: true }), E.box([24, FL - 0.8, 0], [80, FL - 0.8, 0], 1.6, 36, { col: M.dark, low: true })]],
      k: [
        { hip: [55, 55], tr: 112, hd: 104, ap: [66, 85, 8], kp: [1, -0.3, 0.4], fo: -12, gpr: [-2, 6, 12], ep: [0, 1, 0.4] },
        { hip: [44, 76], tr: 112, hd: 104, ap: [66, 85, 8], kp: [1, -0.3, 0.4], fo: -12, gpr: [-2, 6, 12], ep: [0, 1, 0.4] }
      ],
      props: [{ t: 'tpad' }]
    },
    lunge: {
      label: 'Lunge', yaw: -26,
      k: [
        { hip: [56, 56.5], tr: 90, ap: [71, ANK, 6], ap2: [37, 91, -6], kp2: [1, 0.3, 0], fo2: -50, ua: [-90, 7], fa: [-90, 3] },
        { hip: [55, 74], tr: 88, ap: [71, ANK, 6], ap2: [37, 91, -6], kp2: [1, 0.3, 0], fo2: -50, ua: [-90, 7], fa: [-90, 3] }
      ],
      props: [{ t: 'db', ax: 'x' }],
      v: {
        bulgarian: { label: 'Bulgarian split squat', eq: [flatBench(14, 42, { z: -6, w: 12 })], k: [
          { hip: [56, 57], tr: 84, ap: [70, ANK, 7], ap2: [32, 73.5, -6], kp2: [1, 0.6, 0], fo2: 186, ua: [-92, 7], fa: [-92, 3] },
          { hip: [52, 74], tr: 80, ap: [70, ANK, 7], ap2: [32, 73.5, -6], kp2: [1, 0.6, 0], fo2: 186, ua: [-94, 7], fa: [-94, 3] }] },
        stepup: { label: 'Step-up', eq: [[E.box([66, FL, 0], [66, 76, 0], 26, 30, { col: M.box, top: '#5a5e74', hint: [0, 0, 1] })]], k: [
          { hip: [55, 56.5], tr: 86, ap: [70, 73.3, 6], kp: [1, -0.2, 0.2], ap2: [48, ANK, -6], ua: [-92, 7], fa: [-92, 3] },
          { hip: [66, 34], tr: 90, ap: [70, 73.3, 6], kp: [1, -0.2, 0.2], ap2: [62, 62, -6], kp2: [1, 0, 0], fo2: -20, ua: [-90, 7], fa: [-90, 3] }] }
      }
    },
    legext: {
      label: 'Leg extension', yaw: -40,
      eq: [seatBack(44, 70, { top: 36, lean: 4, y: 76 }), tower(30, 0, 40, { sx: -4 }), [E.rod([70, 74, -13], [70, 74, 13], 2.4), ...pairZ(E.rod, [60, 80, 14], [62, 74, 14], 2)]],
      k: [
        { hip: [51, 71.5], tr: 100, hd: 94, th: [0, 5], sn: [-94, 0], fo: -4, gp: [62, 74, 14], ep: [-0.5, 1, 0.4] },
        { hip: [51, 71.5], tr: 100, hd: 94, th: [0, 5], sn: [6, 0], fo: 96, gp: [62, 74, 14], ep: [-0.5, 1, 0.4] }
      ],
      props: [{ t: 'roller', off: [2.8, 0, 0], from: [71, 71.5] }]
    },
    hipabd: {
      label: 'Hip abduction', yaw: -66,
      eq: [seatBack(42, 66, { top: 34, lean: 6 })],
      k: [
        { hip: [52, 74], tr: 98, th: [2, 4], sn: [-90, 0], fo: 0, gp: [60, 78, 15], ep: [0, 1, 0.5] },
        { hip: [52, 74], tr: 98, th: [2, 34], sn: [-90, 0], fo: 0, gp: [60, 78, 15], ep: [0, 1, 0.5] }
      ],
      props: [{ t: 'kpad', side: 'out' }],
      v: {
        add: { label: 'Hip adduction', k: [
          { hip: [52, 74], tr: 98, th: [2, 34], sn: [-90, 0], fo: 0, gp: [60, 78, 15], ep: [0, 1, 0.5] },
          { hip: [52, 74], tr: 98, th: [2, 4], sn: [-90, 0], fo: 0, gp: [60, 78, 15], ep: [0, 1, 0.5] }],
          props: [{ t: 'kpad', side: 'in' }] }
      }
    },
    legcurl: {
      label: 'Lying leg curl', yaw: -34,
      eq: [[E.pad([14, 76.5, 0], [56, 76.5, 0], 4, 14, { low: true }), E.pad([56, 76, 0], [98, 79, 0], 4, 14, { low: true }), E.rod([24, 79, 0], [24, FL, 0], 2.6), E.rod([88, 81, 0], [88, FL, 0], 2.6), E.box([14, FL - 0.8, 0], [100, FL - 0.8, 0], 1.6, 18, { col: M.dark }), ...pairZ(E.rod, [94, 80, 10], [94, 86, 10], 2)]],
      k: [
        { hip: [48, 70], tr: 3, hd: 14, th: [180, 3], sn: [180, 0], fo: 270, gp: [96, 84, 10], ep: [0, 1, 0.4] },
        { hip: [48, 70], tr: 3, hd: 14, th: [180, 3], sn: [78, 0], fo: 168, gp: [96, 84, 10], ep: [0, 1, 0.4] }
      ],
      props: [{ t: 'roller', off: [0, -3, 0], from: [28, 70] }],
      v: {
        seated: { label: 'Seated leg curl', eq: [seatBack(42, 68, { top: 36, lean: 6, y: 76 }), [E.rod([70, 64, -13], [70, 64, 13], 4.4, { col: M.pad, hl: false }), E.rod([70, 64, 13], [76, 60, 13], 2), E.rod([76, 60, 13], [76, FL, 13], 2.4)]],
          k: [
            { hip: [51, 71.5], tr: 98, hd: 94, th: [0, 5], sn: [-4, 0], fo: 86, gp: [60, 78, 14], ep: [-0.5, 1, 0.4] },
            { hip: [51, 71.5], tr: 98, hd: 94, th: [0, 5], sn: [-104, 0], fo: -14, gp: [60, 78, 14], ep: [-0.5, 1, 0.4] }],
          props: [{ t: 'roller', off: [0, 2.8, 0], from: [71, 71.5] }] }
      }
    },
    nordic: {
      label: 'Nordic curl', yaw: -32,
      eq: [[E.pad([20, 95, 0], [60, 95, 0], 2.6, 22, { low: true }), E.rod([24, 89, -10], [24, 89, 10], 4, { col: M.pad, hl: false }), E.rod([22, 89, 0], [20, 95, 0], 2)]],
      k: [
        { an: 'kn', at: [52, 92], th: [-90, 2], sn: [180, 0], fo: 270, tr: 90, ua: [-60, 14], fa: [30, -30] },
        { an: 'kn', at: [52, 92], th: [-150, 2], sn: [180, 0], fo: 270, tr: 30, hd: 34, ua: [-60, 14], fa: [10, -20] }
      ]
    },
    calf: {
      label: 'Calf raise', yaw: -30,
      eq: [[E.box([64, FL, 0], [64, 92, 0], 14, 30, { col: M.box, top: '#5a5e74', hint: [0, 0, 1] })]],
      k: [st({ at: [57.6, 93.4], fo: 16, ua: [-90, 7], fa: [-90, 3] }), st({ at: [58.8, 86.6], fo: -42, ua: [-90, 7], fa: [-90, 3] })],
      props: [{ t: 'db', ax: 'x' }],
      v: {
        seated: { label: 'Seated calf raise', eq: [plainSeat(34, 52), [E.box([70, FL, 0], [70, 92, 0], 10, 22, { col: M.box, top: '#5a5e74', hint: [0, 0, 1] }), ...pairZ(E.rod, [64, 70, 12], [64, FL, 12], 2.6)]],
          k: [
            { hip: [44, 74], tr: 92, ap: [67.6, 93.4, 7], kp: [0, -1, 0.2], fo: 16, gp: [64, 70, 9], ep: [0, 1, 0.4] },
            { hip: [44, 74], tr: 92, ap: [68.8, 86.8, 7], kp: [0, -1, 0.2], fo: -42, gp: [64, 64, 9], ep: [0, 1, 0.4] }],
          props: [{ t: 'kpad', side: 'top' }] }
      }
    },
    hipthrust: {
      label: 'Hip thrust', yaw: -36,
            k: [
        { hip: [52, 88], tr: 152, hd: 140, ap: [77, ANK, 9], kp: [0.4, -1, 0.3], gp: [52, 81, 15], ep: [0, 1, 0.3] },
        { hip: [58, 72], tr: 180, hd: 150, ap: [77, ANK, 9], kp: [0.4, -1, 0.3], gp: [58, 65, 15], ep: [0, 1, 0.3] }
      ],
      props: [BB],
      v: {
        bridge: { label: 'Glute bridge', eq: [[E.box([4, FL - 0.4, 0], [60, FL - 0.4, 0], 0.8, 24, { col: '#3a2f4a', low: true })]], props: [],
          k: [
            { hip: [48, 92], tr: 180, hd: 182, ap: [70, ANK, 8], kp: [0.4, -1, 0.3], gp: [46, 96, 13], ep: [0, -1, 0.2] },
            { hip: [53, 78], tr: 196, hd: 196, ap: [70, ANK, 8], kp: [0.4, -1, 0.3], gp: [44, 96, 13], ep: [0, -1, 0.2] }] }
      }
    },
    glutekick: {
      label: 'Cable glute kickback', yaw: -30,
      eq: [tower(96, 0, 10, { sx: 5 }), [E.pulley([92, 92, 0]), E.rod([90, 50, -10], [90, 50, 10], 2, { col: M.chrome })]],
      k: [
        { hip: [58, 56], tr: 76, hd: 76, th: [-88, 3], sn: [-96, 0], ap2: [58, ANK, -6], gp: [89, 50, 10], ep: [-0.4, 1, 0.2] },
        { hip: [58, 56], tr: 70, hd: 72, th: [-140, 3], sn: [-150, 0], ap2: [58, ANK, -6], gp: [89, 50, 10], ep: [-0.4, 1, 0.2] }
      ],
      props: [{ t: 'cable', from: [92, 92, 0], to: 'an' }, { t: 'cuff' }]
    },

    // ================= CORE =================
    crunch: {
      label: 'Crunch', yaw: -36,
      eq: [[E.box([10, FL - 0.4, 0], [80, FL - 0.4, 0], 0.8, 24, { col: '#3a2f4a', low: true })]],
      k: [
        { hip: [52, 91.5], tr: 180, hd: 178, ap: [72, ANK, 7], kp: [0.4, -1, 0.2], gpr: [-1, 10, 7.5], ep: [0, -0.6, 1] },
        { hip: [52, 91.5], tr: 152, hd: 140, arch: 2.4, ap: [72, ANK, 7], kp: [0.4, -1, 0.2], gpr: [-1, 10, 7.5], ep: [0, -0.6, 1] }
      ],
      v: {
        situp: { label: 'Sit-up', k: [
          { hip: [52, 91.5], tr: 180, hd: 178, ap: [72, ANK, 7], kp: [0.4, -1, 0.2], gpr: [5, -7, -3], ep: [0, 1, 0.5] },
          { hip: [52, 91.5], tr: 98, hd: 90, ap: [72, ANK, 7], kp: [0.4, -1, 0.2], gpr: [5, -7, -3], ep: [0, 1, 0.5] }] },
        twist: { label: 'Russian twist', period: 2200, linear: true, props: [{ t: 'db', side: 0, at: 'grM', ax: 'z', dr: 3.8 }], k: [
          { hip: [54, 91.5], tr: 128, hd: 120, th: [40, 6], sn: [-30, 0], fo: 30, gpr: [16, -10, 0], ep: [0, 1, 0.3], tw: -38, arch: 1.5 },
          { hip: [54, 91.5], tr: 128, hd: 120, th: [40, 6], sn: [-30, 0], fo: 30, gpr: [16, -10, 0], ep: [0, 1, 0.3], tw: 38, arch: 1.5 }] }
      }
    },
    cablecrunch: {
      label: 'Cable crunch', yaw: -36,
      eq: [tower(96, 0, 2, { sx: 5 }), [E.pulley([92, 5, 0]), E.rod([96, 4, 0], [92, 5, 0], 2), E.box([30, FL - 0.6, 0], [62, FL - 0.6, 0], 1.2, 24, { col: '#3a2f4a', low: true })]],
      k: [
        { an: 'kn', at: [56, 92.5], th: [-84, 4], sn: [180, 0], fo: 270, tr: 78, hd: 72, gpr: [4, 9, 6], ep: [1, 0.2, 0.6] },
        { an: 'kn', at: [56, 92.5], th: [-74, 4], sn: [180, 0], fo: 270, tr: 18, hd: -10, arch: 3, gpr: [4, 9, 6], ep: [1, 0.2, 0.6] }
      ],
      props: [{ t: 'rope', from: [92, 5, 0], kd: 4 }, { t: 'cable', from: [92, 5, 0], to: 'knot', kd: 4 }]
    },
    hangleg: {
      label: 'Hanging leg raise', yaw: -36,
      eq: [[E.rod([60, 6, -30], [60, 6, 30], 1.8, { col: M.chrome }), ...pairZ(E.box, [60, FL, 32], [60, 2, 32], 3.5, 3.5, { hint: [1, 0, 0] }), ...pairZ(E.rod, [50, FL - 0.8, 32], [70, FL - 0.8, 32], 2.6), E.box([60, 1, -32], [60, 1, 32], 3, 3)]],
      k: [
        { an: 'ha', at: [60, 6], tr: 92, ua: [92, 12], fa: [92, 10], th: [-92, 3], sn: [-92, 0], fo: -10 },
        { an: 'ha', at: [60, 6], tr: 100, ua: [94, 12], fa: [94, 10], th: [6, 3], sn: [2, 0], fo: 80, arch: 1.5 }
      ]
    },
    legraise: {
      label: 'Lying leg raise', yaw: -36,
      eq: [[E.box([8, FL - 0.4, 0], [104, FL - 0.4, 0], 0.8, 24, { col: '#3a2f4a', low: true })]],
      k: [
        { hip: [52, 92], tr: 180, hd: 178, th: [-4, 3], sn: [-4, 0], fo: 70, gp: [64, 96, 11], ep: [0, -1, 0.2] },
        { hip: [52, 92], tr: 180, hd: 178, th: [86, 3], sn: [88, 0], fo: 170, gp: [64, 96, 11], ep: [0, -1, 0.2] }
      ]
    },
    plank: {
      label: 'Plank', yaw: -28, hold: true, period: 3600,
      eq: [[E.box([8, FL - 0.4, 0], [108, FL - 0.4, 0], 0.8, 24, { col: '#3a2f4a', low: true })]],
      k: [
        { hip: [56, 85.6], tr: 12, hd: 10, ap: [16.5, 93.6, 6], kp: [0, 1, 0], fo: -70, gp: [96, 95.5, 4], ep: [0, 1, 0.3] },
        { hip: [56, 85.0], tr: 13, hd: 10, ap: [16.5, 93.6, 6], kp: [0, 1, 0], fo: -70, gp: [96, 95.5, 4], ep: [0, 1, 0.3] }
      ],
      v: {
        wheel: { label: 'Ab wheel rollout', hold: false, props: [{ t: 'wheel' }], k: [
          { an: 'kn', at: [40, 93], th: [-116, 3], sn: [180, 0], fo: 270, tr: 24, hd: 10, arch: 2.5, gp: [70, 91, 5], ep: [-1, 0, 0.3] },
          { an: 'kn', at: [40, 93], th: [-166, 3], sn: [180, 0], fo: 270, tr: 6, hd: 8, gp: [102, 91, 5], ep: [0, -1, 0.3] }] }
      }
    },
    woodchop: {
      label: 'Cable woodchop', yaw: -70,
      eq: [tower(58, 46, 2, { sz: 4 }), [E.pulley([58, 8, 42])]],
      k: [
        legsIK([56, 57], { tr: 90, ap: [57, ANK, 11], kp: [1, 0, 0.6], tw: 38, gp: [64, 16, 34], gp2: [64, 18, 30], ep: [0, 1, 0.4], ep2: [0, 1, -0.2] }),
        legsIK([56, 58], { tr: 86, ap: [57, ANK, 11], kp: [1, 0, 0.6], tw: -34, gp: [72, 68, -16], gp2: [72, 70, -20], ep: [0, 1, 0.4], ep2: [0, 1, -0.2] })
      ],
      props: [{ t: 'cable', from: [58, 8, 42] }, { t: 'handle' }]
    },

    // ================= FULL BODY / CARDIO =================
    clean: {
      label: 'Power clean', yaw: -34,
      eq: [platform(18, 100)],
      k: [
        legsIK([42, 72], { tr: 37, hd: 30, ap: [56, ANK, 7], kp: [1, 0, 0.4], gp: [61, 86.5, 12.5], ep: [0, 1, 0.2] }),
        legsIK([55, 54], { tr: 98, hd: 100, ap: [56, ANK, 7], kp: [1, 0, 0.4], se: 3, gp: [60, 56, 12.5], ep: [0, 1, 0.2] }),
        legsIK([50, 63], { tr: 82, hd: 86, ap: [56, ANK, 8], kp: [1, 0, 0.5], gpr: [6, 0, 9], ep: [1, -0.9, 0.25] })
      ],
      props: [BB]
    },
    walk: {
      label: 'Walk / jog', yaw: -30, cyc: true, period: 1300,
      eq: [[E.box([18, FL - 2, 0], [98, FL - 2, 0], 4, 22, { col: '#262732', top: '#30313f', low: true }), ...pairZ(E.rod, [92, FL - 3, 11], [86, 40, 11], 2.2), E.box([84, 40, 0], [90, 36, 0], 3, 24, { col: M.frame })]],
      k: (() => {
        const a = { an: 'hip', hip: [56, 55.4], tr: 86, th: [-68, 4], sn: [-98, 0], th2: [-112, 4], sn2: [-128, 0], fo2: -50, ua: [-112, 8], fa: [-60, 2], ua2: [-70, 8], fa2: [-10, 2] };
        const b = { an: 'hip', hip: [56, 54.2], tr: 86, th: [-92, 4], sn: [-92, 0], th2: [-78, 4], sn2: [-138, 0], fo2: -40, ua: [-92, 8], fa: [-40, 2], ua2: [-92, 8], fa2: [-40, 2] };
        const sw = (o) => ({ an: 'hip', hip: o.hip, tr: o.tr, th: o.th2, sn: o.sn2, fo: o.fo2, th2: o.th, sn2: o.sn, fo2: o.fo, ua: o.ua2, fa: o.fa2, ua2: o.ua, fa2: o.fa });
        return [a, b, sw(a), sw(b), a];
      })(),
      v: {
        farmer: { label: "Farmer's walk", period: 1500, eq: [], props: [{ t: 'db', ax: 'x', dr: 4.4, dt: 3 }], k: (() => {
          const a = { an: 'hip', hip: [56, 55.4], tr: 90, th: [-74, 4], sn: [-96, 0], th2: [-108, 4], sn2: [-120, 0], fo2: -50, ua: [-90, 10], fa: [-90, 6] };
          const b = { an: 'hip', hip: [56, 54.8], tr: 90, th: [-90, 4], sn: [-90, 0], th2: [-80, 4], sn2: [-130, 0], fo2: -40, ua: [-90, 10], fa: [-90, 6] };
          const sw = (o) => Q(o, { th: o.th2, sn: o.sn2, fo: o.fo2, th2: o.th, sn2: o.sn, fo2: o.fo });
          return [a, b, sw(a), sw(b), a];
        })() }
      }
    },

    // ================= WARM-UPS & STRETCHES =================
    jacks: {
      label: 'Jumping jacks', yaw: -70, period: 1000, linear: true,
      k: [st({ ua: [-90, 8], fa: [-90, 6] }), Q(st({ th: [-90, 16], sn: [-90, 16], ua: [-90, 168], fa: [-90, 172] }), { at: [57, ANK - 3] })]
    },
    armcircle: {
      label: 'Arm circles', yaw: -36, cyc: true, period: 2200,
      k: [-90, -45, 0, 45, 90, 135, 180, 225, 270].map((a) => st({ ua: [a, 14], fa: [a, 14] }))
    },
    chestopen: {
      label: 'Chest openers', yaw: -60, period: 1700, linear: true,
      k: [st({ ua: [0, -8], fa: [4, -30] }), st({ ua: [-4, 104], fa: [-4, 110] })]
    },
    pullapart: {
      label: 'Band pull-aparts', yaw: -60, period: 1800,
      k: [st({ ua: [0, 7], fa: [0, 4] }), st({ ua: [-2, 88], fa: [-2, 90] })],
      props: [{ t: 'band' }]
    },
    catcow: {
      label: 'Cat-cow', yaw: -30, period: 3400,
      eq: [[E.box([16, FL - 0.4, 0], [104, FL - 0.4, 0], 0.8, 26, { col: '#3a2f4a', low: true })]],
      k: [
        { an: 'kn', at: [42, 93.4], th: [-90, 2], sn: [180, 0], fo: 270, tr: -2, hd: -50, arch: 3.4, gp: [71, 96, 9], ep: [-1, 0, 0] },
        { an: 'kn', at: [42, 93.4], th: [-90, 2], sn: [180, 0], fo: 270, tr: 2, hd: 34, arch: -3, gp: [71, 96, 9], ep: [-1, 0, 0] }
      ]
    },
    bwsquat: {
      label: 'Bodyweight squat', yaw: -34,
      k: [
        legsIK([57, 55.3], { tr: 90, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, ua: [-2, 6], fa: [0, 4] }),
        legsIK([42, 75], { tr: 58, hd: 66, ap: [57, ANK, 8], kp: [1, 0, 0.5], ftb: 16, ua: [6, 6], fa: [8, 4] })
      ]
    },
    legswing: {
      label: 'Leg swings', yaw: -30, period: 1500, linear: true,
      eq: [post(56, -26)],
      k: [
        { hip: [56, 55], tr: 90, th: [-42, 5], sn: [-46, 0], fo: 50, ap2: [57, ANK, -6], gp2: [57, 40, -24], ua: [-60, 10], fa: [-60, 10] },
        { hip: [56, 55], tr: 92, th: [-124, 5], sn: [-128, 0], fo: -40, ap2: [57, ANK, -6], gp2: [57, 40, -24], ua: [-110, 10], fa: [-100, 10] }
      ]
    },
    twist: {
      label: 'Torso twists', yaw: -70, period: 1700, linear: true,
      k: [
        legsIK([56, 55.3], { tr: 90, ap: [57, ANK, 10], tw: -50, ua: [-10, 62], fa: [4, -40], ua2: [-10, 62], fa2: [4, -40] }),
        legsIK([56, 55.3], { tr: 90, ap: [57, ANK, 10], tw: 50, ua: [-10, 62], fa: [4, -40], ua2: [-10, 62], fa2: [4, -40] })
      ]
    },
    doorway: {
      label: 'Doorway chest stretch', yaw: -40, period: 4200, linear: true,
      eq: [[E.box([48, FL, 26], [48, 2, 26], 4, 4, { col: '#5a4632', hint: [1, 0, 0] }), E.box([48, FL, -26], [48, 2, -26], 4, 4, { col: '#5a4632', hint: [1, 0, 0] }), E.box([48, 2, -28], [48, 2, 28], 4, 4, { col: '#5a4632' })]],
      k: [
        legsIK([54, 55.3], { tr: 90, ap: [55, ANK, 7], gp: [47, 12, 23], ep: [0, 1, 1], ua2: [-90, 6], fa2: [-88, 4] }),
        legsIK([59, 55.6], { tr: 84, ap: [55, ANK, 7], gp: [47, 12, 23], ep: [-0.6, 1, 1], ua2: [-90, 6], fa2: [-88, 4] })
      ]
    },
    crossbody: {
      label: 'Cross-body shoulder stretch', yaw: -66, period: 4200, linear: true,
      k: [st({ ua2: [-2, -62], fa2: [0, -76], gp: 'elR', ep: [0.4, 1, 0.3] }), st({ ua2: [-2, -72], fa2: [0, -84], gp: 'elR', ep: [0.4, 1, 0.3] })]
    },
    triceps: {
      label: 'Overhead triceps stretch', yaw: -60, period: 4200, linear: true,
      k: [st({ ua2: [96, 10], fa2: [-104, -18], gp: 'elR', ep: [0, -1, 0.6] }), st({ ua2: [100, 6], fa2: [-100, -22], gp: 'elR', ep: [0, -1, 0.6] })]
    },
    childpose: {
      label: "Child's pose", yaw: -30, period: 4200, linear: true,
      eq: [[E.box([16, FL - 0.4, 0], [110, FL - 0.4, 0], 0.8, 26, { col: '#3a2f4a', low: true })]],
      k: [
        { an: 'kn', at: [60, 93.4], th: [-24, 4], sn: [180, 0], fo: 186, tr: -12, hd: -24, arch: 2, gp: [100, 95.5, 9], ep: [0, -1, 0.3] },
        { an: 'kn', at: [60, 93.4], th: [-18, 4], sn: [180, 0], fo: 186, tr: -16, hd: -30, arch: 2.4, gp: [103, 95.5, 9], ep: [0, -1, 0.3] }
      ]
    },
    quad: {
      label: 'Standing quad stretch', yaw: -30, period: 4200, linear: true,
      eq: [wall(98)],
      k: [
        { hip: [58, 55], tr: 90, th: [-92, 3], sn: [102, 0], fo: 170, ap2: [58, ANK, -6], gp: 'anL', ep: [-1, 0.4, 0.4], gp2: [95, 36, -10], ep2: [0, 1, -0.6] },
        { hip: [58, 55], tr: 92, th: [-98, 3], sn: [100, 0], fo: 168, ap2: [58, ANK, -6], gp: 'anL', ep: [-1, 0.4, 0.4], gp2: [95, 36, -10], ep2: [0, 1, -0.6] }
      ]
    },
    hamstring: {
      label: 'Seated hamstring stretch', yaw: -34, period: 4200, linear: true,
      eq: [[E.box([22, FL - 0.4, 0], [110, FL - 0.4, 0], 0.8, 26, { col: '#3a2f4a', low: true })]],
      k: [
        { hip: [40, 92], tr: 92, hd: 88, th: [0, 4], sn: [0, 0], fo: 94, gp: [66, 76, 8], ep: [0, 1, 0.5] },
        { hip: [40, 92], tr: 40, hd: 26, arch: 2, th: [0, 4], sn: [0, 0], fo: 94, gp: [84, 89, 7], ep: [0, 1, 0.5] }
      ]
    },
    cobra: {
      label: 'Cobra', yaw: -30, period: 4200, linear: true,
      eq: [[E.box([4, FL - 0.4, 0], [104, FL - 0.4, 0], 0.8, 26, { col: '#3a2f4a', low: true })]],
      k: [
        { hip: [48, 93], tr: 2, hd: 4, th: [180, 3], sn: [180, 0], fo: 268, gp: [74, 96, 11], ep: [-1, 0, 0.3] },
        { hip: [48, 93], tr: 34, hd: 56, arch: -3, th: [180, 3], sn: [180, 0], fo: 268, gp: [74, 96, 11], ep: [-1, 0, 0.3] }
      ]
    },
    calfwall: {
      label: 'Calf stretch', yaw: -30, period: 4200, linear: true,
      eq: [wall(100)],
      k: [
        { hip: [58, 57], tr: 72, hd: 74, ap: [74, ANK, 6], kp: [1, 0, 0.2], ap2: [32, ANK, -6], fo2: -4, gp: [97, 32, 11], gp2: [97, 32, -11], ep: [0, 1, 0.8] },
        { hip: [62, 58], tr: 66, hd: 70, ap: [74, ANK, 6], kp: [1, 0, 0.2], ap2: [32, ANK, -6], fo2: -4, gp: [97, 32, 11], gp2: [97, 32, -11], ep: [0, 1, 0.8] }
      ]
    }
  });
  // the hip-thrust bench sits across the body (along z)
  P.hipthrust.eq = [[E.box([28, 77.5, -26], [28, 77.5, 26], 3, 9, { col: M.pad, top: '#34364a' }), E.box([28, 80, -24], [28, FL - 1, -24], 7, 3, { col: M.frame, hint: [1, 0, 0] }), E.box([28, 80, 24], [28, FL - 1, 24], 7, 3, { col: M.frame, hint: [1, 0, 0] })]];
  P.generic = P.curl;

  // ---------- name -> animation guess for custom exercises ----------

  // ================= MORE EXERCISES =================
  const MAT_MAT = (x0, x1) => [E.box([x0, FL - 0.4, 0], [x1, FL - 0.4, 0], 0.8, 24, { col: '#3a2f4a', low: true })];
  P.pushup.v.pike = { label: 'Pike push-up', yaw: -30, k: [
    { hip: [56, 56], tr: -48, hd: -48, ap: [40, 92, 6], kp: [0, 1, 0], fo: -72, gp: [88, 96, 11], ep: [-1, 0.3, 0.5] },
    { hip: [59, 60], tr: -60, hd: -45, ap: [40, 92, 6], kp: [0, 1, 0], fo: -72, gp: [88, 96, 11], ep: [-1, 0.4, 0.6] }] };
  P.rdl.v.single = { label: 'Single-leg RDL', props: [{ t: 'db', ax: 'z' }], k: [
    { hip: [56, 55], tr: 92, hd: 92, ap: [56, ANK, 6], kp: [1, 0, 0.3], ap2: [50, 89, -6], kp2: [1, 0, 0], fo2: -40, gp: [58, 58, 11], ep: [0, 1, 0.2] },
    { hip: [40, 58], tr: 14, hd: 22, ap: [56, ANK, 6], kp: [1, 0, 0.3], ap2: [1, 63, -6], kp2: [0, -1, 0], fo2: -96, gp: [62, 87, 9], ep: [0, 1, 0.2] }] };
  P.squat.v.box = { label: 'Box squat', eq: [squatRack(40, 27), [E.box([33, FL, 0], [33, 80.5, 0], 13, 16, { col: M.box, top: '#5a5e74', hint: [0, 0, 1] })]], k: [
    legsIK([57, 55.3], { tr: 90, ap: [59, ANK, 10], kp: [1, 0, 0.6], ftb: 20, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] }),
    legsIK([37, 76], { tr: 54, hd: 62, ap: [59, ANK, 10], kp: [1, 0, 0.6], ftb: 20, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] })] };
  Object.assign(P, {
    invrow: {
      label: 'Inverted row', yaw: -36,
      eq: [[...pairZ(E.box, [45.3, FL, 30], [45.3, 14, 30], 3, 3, { hint: [1, 0, 0] }), ...pairZ(E.rod, [37, FL - 0.8, 30], [53, FL - 0.8, 30], 2.6), E.rod([45.3, 47.4, -30], [45.3, 47.4, 30], 1.6, { col: M.chrome }), E.box([45.3, 13, -31], [45.3, 13, 31], 3, 3)]],
      k: [
        { hip: [58.2, 81.6], tr: 161, hd: 158, ap: [96, ANK, 6], kp: [0, -1, 0], gp: [45.3, 47.4, 13], ep: [0.3, 0, 1] },
        { hip: [64.5, 70], tr: 142, hd: 136, ap: [96, ANK, 6], kp: [0, -1, 0], gp: [45.3, 47.4, 13], ep: [-1, 0.2, 0.8] }
      ]
    },
    landpress: {
      label: 'Landmine press', yaw: -40,
      eq: [[E.box([112, FL - 1.5, 0], [118, FL - 1.5, 0], 3, 8, { col: M.dark })]],
      k: [
        { an: 'hip', hip: [52, 56], tr: 82, hd: 86, ap: [62, ANK, 6], kp: [1, 0, 0.2], ap2: [36, ANK, -6], kp2: [1, 0.2, 0], fo2: -20, gp: [66, 37, 2.5], gp2: [66, 37, -2.5], ep: [0.2, -1, 1], ep2: [0.2, -1, -1] },
        { an: 'hip', hip: [54, 56], tr: 80, hd: 84, ap: [62, ANK, 6], kp: [1, 0, 0.2], ap2: [36, ANK, -6], kp2: [1, 0.2, 0], fo2: -20, gp: [85, 17, 2.5], gp2: [85, 17, -2.5], ep: [0, -1, 0.6], ep2: [0, -1, -0.6] }
      ],
      props: [{ t: 'landmine', from: [115, 95, 0], pl: -7, ext: 1.5, pr: 6, th: false }]
    },
    wallsit: {
      label: 'Wall sit', yaw: -40, hold: true, period: 3600,
      eq: [wall(36)],
      k: [
        { an: 'ft', at: [62, ANK], tr: 90, hd: 92, th: [0, 5], sn: [-90, 3], ua: [-90, 10], fa: [-90, 6] },
        { an: 'ft', at: [62, ANK], tr: 90, hd: 92, th: [1, 5], sn: [-89, 3], ua: [-90, 10], fa: [-90, 6] }
      ]
    },
    deadbug: {
      label: 'Dead bug', yaw: -50, cyc: true, period: 3200,
      eq: [MAT_MAT(8, 100)],
      k: (() => {
        const b = { hip: [56, 92], tr: 180, hd: 178, th: [90, 4], sn: [0, 0], fo: 90, ua: [90, 8], fa: [90, 8] };
        const A = Q(b, { th: [8, 4], sn: [4, 0], fo: 95, ua2: [172, 8], fa2: [172, 8], th2: [90, 4], sn2: [0, 0], ua: [90, 8], fa: [90, 8] });
        const C = Q(b, { th2: [8, 4], sn2: [4, 0], fo2: 95, ua: [172, 8], fa: [172, 8], th: [90, 4], sn: [0, 0], ua2: [90, 8], fa2: [90, 8] });
        const B0 = Q(b, { th2: [90, 4], sn2: [0, 0], ua2: [90, 8], fa2: [90, 8], fo2: 90 });
        return [B0, A, B0, C, B0];
      })()
    },
    birddog: {
      label: 'Bird dog', yaw: -30, period: 3000,
      eq: [MAT_MAT(16, 104)],
      k: [
        { an: 'kn', at: [42, 93.4], th: [-90, 2], sn: [180, 0], fo: 270, th2: [-90, 2], sn2: [180, 0], fo2: 270, tr: 0, hd: -10, gp: [71, 96, 9], ep: [-1, 0, 0] },
        { an: 'kn', at: [42, 93.4], th: [-90, 2], sn: [180, 0], fo: 270, th2: [-178, 2], sn2: [-178, 0], fo2: 266, tr: 0, hd: 2, gp: [101, 70, 5], gp2: [71, 96, -9], ep: [0, 1, 0.2], ep2: [-1, 0, 0] }
      ]
    },
    climber: {
      label: 'Mountain climber', yaw: -30, cyc: true, period: 1000,
      eq: [MAT_MAT(10, 104)],
      k: (() => {
        const b = { hip: [62.5, 74.5], tr: 22, hd: 22, kp: [0, 1, 0.2], fo: -72, gp: [90, 96, 12.5], ep: [-0.6, -1, 0.7] };
        const A = Q(b, { ap: [58, 84, 5], kp: [1, 0.4, 0.2], fo: -40, ap2: [26, 92, -6], kp2: [0, 1, 0], fo2: -72 });
        const C = Q(b, { ap2: [58, 84, -5], kp2: [1, 0.4, -0.2], fo2: -40, ap: [26, 92, 6], fo: -72 });
        return [A, C, A];
      })()
    },
    vup: {
      label: 'V-up', yaw: -40,
      eq: [MAT_MAT(4, 108)],
      k: [
        { hip: [54, 92], tr: 180, hd: 178, th: [-2, 3], sn: [-2, 0], fo: 80, ua: [178, 8], fa: [178, 8] },
        { hip: [54, 92], tr: 126, hd: 118, arch: 2, th: [50, 3], sn: [50, 0], fo: 130, ua: [10, 8], fa: [12, 8] }
      ],
      v: {
        hollow: { label: 'Hollow hold', hold: true, period: 3600, k: [
          { hip: [54, 92], tr: 164, hd: 150, arch: 1.5, th: [14, 3], sn: [14, 0], fo: 100, ua: [168, 8], fa: [168, 8] },
          { hip: [54, 92], tr: 162, hd: 148, arch: 1.5, th: [15, 3], sn: [15, 0], fo: 100, ua: [166, 8], fa: [166, 8] }] }
      }
    },
    bicycle: {
      label: 'Bicycle crunch', yaw: -40, cyc: true, period: 1800,
      eq: [MAT_MAT(8, 100)],
      k: (() => {
        const b = { hip: [52, 92], tr: 150, hd: 140, arch: 2, gpr: [-1, 10, 7.5], ep: [0, -0.6, 1] };
        const A = Q(b, { tw: 30, th: [58, 4], sn: [-30, 0], fo: 60, th2: [12, 4], sn2: [10, 0], fo2: 95 });
        const C = Q(b, { tw: -30, th2: [58, 4], sn2: [-30, 0], fo2: 60, th: [12, 4], sn: [10, 0], fo: 95 });
        return [A, C, A];
      })()
    },
    superman: {
      label: 'Superman', yaw: -40,
      eq: [MAT_MAT(0, 116)],
      k: [
        { hip: [42, 92], tr: 0, hd: 0, th: [180, 4], sn: [180, 0], fo: -90, ua: [0, 10], fa: [0, 10] },
        { hip: [42, 91.5], tr: 12, hd: 18, arch: -1.5, th: [170, 4], sn: [170, 0], fo: -95, ua: [16, 10], fa: [16, 10] }
      ]
    },
    pallof: {
      label: 'Pallof press', yaw: -58,
      eq: [tower(58, 46, 10, { sz: 4 }), [E.pulley([58, 40, 41])]],
      k: [
        legsIK([56, 57], { tr: 90, ap: [57, ANK, 10], kp: [1, 0, 0.6], gp: [67, 42, 1.5], gp2: [67, 42, -1.5], ep: [0, 1, 0.8], ep2: [0, 1, -0.8] }),
        legsIK([56, 57], { tr: 90, ap: [57, ANK, 10], kp: [1, 0, 0.6], gp: [87, 42, 1.5], gp2: [87, 42, -1.5], ep: [0, 1, 0.6], ep2: [0, 1, -0.6] })
      ],
      props: [{ t: 'cable', from: [58, 40, 41] }, { t: 'handle', ax: 'y' }]
    },
    pullthrough: {
      label: 'Cable pull-through', yaw: -36,
      eq: [tower(14, 0, 40, { sx: -4 }), [E.pulley([18, 90, 0])]],
      k: [
        legsIK([56, 55], { tr: 90, hd: 90, ap: [58, ANK, 10], kp: [1, 0, 0.5], gp: [62, 66, 2], ep: [0, 1, 0.5] }),
        legsIK([40, 61], { tr: 26, hd: 34, ap: [58, ANK, 10], kp: [1, 0, 0.5], gp: [44, 76, 2], ep: [0, 1, 0.5] })
      ],
      props: [{ t: 'rope', from: [18, 90, 0], kd: 4 }, { t: 'cable', from: [18, 90, 0], to: 'knot', kd: 4 }]
    }
  });

  // ================= CONDITIONING & BANDS =================
  P.curl.v.band = { label: 'Band curl', props: [{ t: 'bands' }] };
  P.lunge.v.smith = { label: 'Smith machine lunge', yaw: -58, eq: [smith(56, 6)], props: [BB], k: [
    { hip: [56, 56.5], tr: 90, ap: [71, ANK, 7], ap2: [37, 91, -7], kp2: [1, 0.3, 0], fo2: -50, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] },
    { hip: [55, 74], tr: 88, ap: [71, ANK, 7], ap2: [37, 91, -7], kp2: [1, 0.3, 0], fo2: -50, gpr: [-4.2, 1, 15], ep: [-0.6, 1, 0.3] }] };
  const BAND_POST = [post(108, 0), [E.rod([108, 50, -3], [108, 50, 3], 2.6, { col: M.chrome })]];
  Object.assign(P, {
    bandrow: {
      label: 'Band row', yaw: -40, eq: BAND_POST,
      k: [
        legsIK([54, 57], { tr: 84, hd: 88, ap: [58, ANK, 8], kp: [1, 0, 0.5], gp: [80, 54, 8], ep: [0, 1, 0.4] }),
        legsIK([52, 57], { tr: 90, hd: 90, ap: [58, ANK, 8], kp: [1, 0, 0.5], gp: [62, 52, 9], ep: [-1, 0.3, 0.6] })
      ],
      props: [{ t: 'bands', from: [108, 50, 2], col: '#3fb6ff' }, { t: 'handle', ax: 'y' }]
    },
    sledpush: {
      label: 'Sled push', yaw: -34, cyc: true, timed: true, period: 1500,
      eq: [[E.box([90, FL - 3, 0], [116, FL - 3, 0], 6, 24, { col: M.dark, top: '#4a4d60', hint: [0, 0, 1] }),
        ...pairZ(E.rod, [96, FL - 6, 9], [88, 48, 9], 2.6, { col: M.chrome }), E.rod([108, FL - 6, 0], [108, 74, 0], 2.4, { col: M.chrome }),
        E.disc([108, 80, 0], [0, 1, 0], 9, 2.4, { col: M.plate, rim: '#5a5c70', seg: 20 })]],
      k: (() => {
        const b = { an: 'hip', hip: [54, 64], tr: 36, hd: 42, gp: [88, 49, 9], ep: [-0.5, 1, 0.6] };
        const A = Q(b, { th: [-44, 4], sn: [-112, 0], fo: -20, th2: [-140, 4], sn2: [-128, 0], fo2: -48 });
        const B1 = Q(b, { hip: [55, 62.5], th: [-92, 4], sn: [-120, 0], fo: -30, th2: [-96, 4], sn2: [-124, 0], fo2: -36 });
        const C2 = Q(b, { th2: [-44, 4], sn2: [-112, 0], fo2: -20, th: [-140, 4], sn: [-128, 0], fo: -48 });
        const D = Q(B1, { th: B1.th2, sn: B1.sn2, fo: B1.fo2, th2: B1.th, sn2: B1.sn, fo2: B1.fo });
        return [A, B1, C2, D, A];
      })()
    },
    ropes: {
      label: 'Battle ropes', yaw: -40, cyc: true, timed: true, period: 700,
      eq: [[E.box([112, FL - 3, 0], [118, FL - 3, 0], 6, 10, { col: M.dark, hint: [0, 0, 1] })]],
      k: (() => {
        const b = legsIK([47, 66], { tr: 72, hd: 80, ap: [58, ANK, 10], kp: [1, 0, 0.7], ep: [0, 1, 0.8], ep2: [0, 1, -0.8] });
        return [Q(b, { gp: [74, 50, 9], gp2: [74, 72, -9] }), Q(b, { gp: [74, 72, 9], gp2: [74, 50, -9] }), Q(b, { gp: [74, 50, 9], gp2: [74, 72, -9] })];
      })(),
      props: [{ t: 'ropes', from: [114, 92, 0], mid: 61 }]
    },
    boxjump: {
      label: 'Box jump', yaw: -32, cyc: true, period: 2600,
      eq: [[E.box([86, FL, 0], [86, 74, 0], 22, 30, { col: M.box, top: '#5a5e74', hint: [0, 0, 1] })]],
      k: (() => {
        const stand = legsIK([50, 55.3], { tr: 90, hd: 90, ap: [50, ANK, 8], kp: [1, 0, 0.5], ua: [-90, 8], fa: [-80, 6] });
        const load = legsIK([38, 72], { tr: 50, hd: 62, ap: [50, ANK, 8], kp: [1, 0, 0.5], ua: [-150, 8], fa: [-140, 6] });
        const air = legsIK([66, 46], { tr: 82, hd: 84, ap: [80, 64, 8], kp: [1, -0.2, 0.5], ua: [40, 8], fa: [60, 6] });
        const land = legsIK([74, 54], { tr: 56, hd: 64, ap: [86, 71.5, 8], kp: [1, 0, 0.5], ua: [-20, 8], fa: [0, 6] });
        const top = legsIK([86, 34.6], { tr: 90, hd: 90, ap: [86, 71.5, 8], kp: [1, 0, 0.5], ua: [-90, 8], fa: [-80, 6] });
        const down = legsIK([62, 60], { tr: 86, hd: 88, ap: [56, ANK - 4, 8], kp: [1, 0, 0.5], ua: [-90, 8], fa: [-80, 6] });
        return [stand, load, air, land, top, top, down, stand];
      })()
    },
    burpee: {
      label: 'Burpee', yaw: -32, cyc: true, period: 3000,
      eq: [MAT_MAT(0, 106)],
      k: (() => {
        const stand = { hip: [56, 55.3], tr: 90, hd: 90, ap: [57, ANK, 7], kp: [1, 0, 0.4], fo: -2, gp: [60, 86, 12], ep: [-1, 0.4, 0.4] };
        const squat = { hip: [44, 77], tr: 40, hd: 40, ap: [57, ANK, 7], kp: [1, 0, 0.4], fo: -2, gp: [70, 96, 11], ep: [-0.4, -1, 0.5] };
        const plank = { hip: [48, 77], tr: 24, hd: 20, ap: [12, 92, 6], kp: [0, 1, 0], fo: -72, gp: [72, 96, 11], ep: [-0.6, -1, 0.7] };
        const low = { hip: [51, 90], tr: 3, hd: 4, ap: [12, 92, 6], kp: [0, 1, 0], fo: -72, gp: [72, 96, 11], ep: [-0.8, -1, 0.6] };
        const jump = { hip: [56, 46], tr: 90, hd: 96, ap: [57, ANK - 9, 7], kp: [1, 0, 0.4], fo: -20, gp: [60, 6, 9], ep: [0, -1, 0.6] };
        return [stand, squat, plank, low, plank, squat, jump, stand];
      })()
    },
    rower: {
      label: 'Rowing machine', yaw: -38, cyc: true, timed: true, period: 2600,
      eq: [[E.box([6, 92, 0], [100, 92, 0], 2.4, 6, { col: M.frame, low: true }), E.rod([10, 93, -6], [10, FL, -6], 2.4), E.rod([10, 93, 6], [10, FL, 6], 2.4),
        E.box([100, FL, 0], [112, 72, 0], 8, 16, { col: M.dark, top: '#4a4d60', hint: [0, 0, 1] }), E.box([84, 92, 0], [92, 80, 0], 1.6, 18, { col: M.frame })]],
      k: (() => {
        const catchP = { an: 'hip', hip: [58, 85.5], tr: 112, hd: 106, ap: [86, 84, 6], kp: [0.2, -1, 0.3], fo: 60, gp: [88, 74, 6], ep: [0, 1, 0.6] };
        const drive = Q(catchP, { hip: [40, 85.5], tr: 96, hd: 96, gp: [72, 74, 6] });
        const finish = Q(catchP, { hip: [28, 85.5], tr: 74, hd: 80, gp: [40, 72, 7], ep: [-1, 0.3, 0.8] });
        const rec = Q(catchP, { hip: [32, 85.5], tr: 96, hd: 96, gp: [62, 76, 6] });
        return [catchP, drive, finish, rec, catchP];
      })(),
      props: [{ t: 'seat' }, { t: 'bar', len: 6 }, { t: 'cable', from: [100, 76, 0] }]
    },
    bike: {
      label: 'Exercise bike', yaw: -36, cyc: true, timed: true, period: 1100,
      eq: [[E.box([40, 61, 0], [53, 61, 0], 3, 12, { col: M.pad, top: '#34364a' }), E.rod([48, 62, 0], [56, 88, 0], 2.6), E.rod([56, 88, 0], [80, 70, 0], 2.6), E.rod([80, 70, 0], [76, 44, 0], 2.4),
        E.rod([74, 44, -9], [74, 44, 9], 2, { col: M.rubber }), E.box([40, FL - 1, 0], [96, FL - 1, 0], 2, 24, { col: M.frame, low: true }), E.rod([82, FL - 2, 0], [80, 70, 0], 2.6)]],
      k: (() => {
        const hub = [62, 86], R = 7;
        return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return { an: 'hip', hip: [47, 55.6], tr: 62, hd: 70, gp: [74, 44, 8], ep: [-0.6, 1, 0.6],
            ap: [hub[0] + Math.cos(a) * R - 1.2, hub[1] + Math.sin(a) * R - 1.6, 6], kp: [1, -0.4, 0.2], fo: -6,
            ap2: [hub[0] - Math.cos(a) * R - 1.2, hub[1] - Math.sin(a) * R - 1.6, -6], kp2: [1, -0.4, -0.2], fo2: -6 };
        });
      })(),
      props: [{ t: 'crank', from: [62, 86, 0] }]
    },
    sideplank: {
      label: 'Side plank', yaw: -10, pitch: 10, hold: true, period: 3600,
      eq: [MAT_MAT(6, 110)],
      k: [
        { hip: [60, 70], roll: 90, tilt: 17, ground: true, hw: 2.6, tr: 0, hd: 2, th: [180, 0], sn: [180, 0], fo: -90, ua: [0, 90], fa: [0, 90], ua2: [0, 90], fa2: [0, 0] },
        { hip: [60, 70], roll: 90, tilt: 15.5, ground: true, hw: 2.6, tr: 0, hd: 2, th: [180, 0], sn: [180, 0], fo: -90, ua: [0, 90], fa: [0, 90], ua2: [0, 90], fa2: [0, 0] }
      ]
    }
  });

  // ================= COMMON MISTAKES (shown with "Mistake" on the demo) =================
  const F = (ids, f) => ids.forEach((id) => { if (P[id]) P[id].fault = f; });
  const flare = { label: 'Elbows flared out to 90°', at: 'el', mod: (q) => (q.gp ? { gp: [q.gp[0] + 2, q.gp[1], (q.gp[2] || 0) + 4], ep: [0, 0.2, 1.8] } : {}) };
  F(['bench', 'incline', 'machinepress'], flare);
  const sag = { label: 'Hips sagging', at: 'hip', mod: (q) => (q.hip ? { hip: [q.hip[0], q.hip[1] + 4.5], tr: (q.tr || 0) + 9, arch: -2.5 } : {}) };
  F(['pushup', 'plank', 'climber'], sag);
  F(['invrow'], { label: 'Hips sagging', at: 'hip', mod: (q) => ({ hip: [q.hip[0], q.hip[1] + 5], tr: q.tr - 7 }) });
  const rounded = { label: 'Rounded back', at: 'back', mod: (q) => ({ arch: 5, hd: (q.hd != null ? q.hd : q.tr || 90) - 14 }) };
  F(['deadlift', 'rdl', 'bbrow', 'tbar', 'clean', 'pullthrough'], rounded);
  const valgus = { label: 'Knees caving in', at: 'kn', mod: () => ({ kp: [1, 0, -0.55] }) };
  F(['squat', 'frontsquat', 'goblet', 'bwsquat', 'thruster', 'legpress', 'hack', 'lunge', 'wallsit'], valgus);
  F(['ohpress', 'dbpress', 'landpress'], { label: 'Leaning back, lower back arched', at: 'back', mod: (q) => ({ tr: (q.tr || 90) + 14, arch: -3.5 }) });
  F(['pulldown'], { label: 'Leaning way back', at: 'back', mod: (q, i) => (i ? { tr: (q.tr || 90) + 26 } : {}) });
  F(['row', 'csrow'], { label: 'Rocking the torso', at: 'back', mod: (q, i) => ({ tr: (q.tr || 90) + (i ? 20 : -14) }) });
  F(['curl', 'inclinecurl'], { label: 'Swinging, elbows drifting forward', at: 'el', mod: (q, i) => (i ? { tr: 102, ua: [-38, 6] } : { tr: 84 }) });
  F(['pushdown'], { label: 'Elbows drifting forward', at: 'el', mod: (q) => ({ ua: [-58, 4] }) });
  F(['skull'], { label: 'Elbows flaring out', at: 'el', mod: (q) => ({ ua: [q.ua ? q.ua[0] : 100, 32] }) });
  F(['lateral', 'uprightrow', 'shrug'], { label: 'Shrugging the shoulders up', at: 'shC', mod: () => ({ se: 3.2 }) });
  F(['hipthrust'], { label: 'Over-arching the lower back', at: 'back', mod: (q, i) => (i ? { arch: -3.5, tr: (q.tr || 180) + 12 } : {}) });
  F(['crunch', 'bicycle'], { label: 'Pulling on the neck', at: 'head', mod: (q) => ({ hd: (q.hd != null ? q.hd : q.tr) - 34 }) });
  F(['legraise', 'deadbug', 'vup'], { label: 'Lower back arching off the floor', at: 'back', mod: () => ({ arch: -3 }) });
  F(['birddog'], { label: 'Hips twisting', at: 'hip', mod: (q, i) => (i ? { tw: 20 } : {}) });
  F(['dip'], { label: 'Going too deep, shoulders rolling forward', at: 'shC', mod: (q, i) => (i ? { hip: [q.hip[0] - 1, q.hip[1] + 6], tr: (q.tr || 90) - 12 } : {}) });
  F(['burpee'], { label: 'Hips sagging in the plank', at: 'hip', mod: (q, i) => (i === 2 || i === 4 ? { hip: [q.hip[0], q.hip[1] + 6], tr: q.tr + 8, arch: -2.5 } : {}) });
  F(['rower'], { label: 'Rounded back at the catch', at: 'back', mod: (q, i) => (i === 0 || i === 4 ? { arch: 5, hd: q.hd - 18 } : {}) });
  F(['boxjump'], { label: 'Knees caving in on landing', at: 'kn', mod: (q, i) => (i === 3 ? { kp: [1, 0, -0.6] } : {}) });
  F(['backext'], { label: 'Over-extending at the top', at: 'back', mod: (q, i) => (i ? { tr: q.tr + 14, arch: -3.5 } : {}) });

  window.ExAnimGuess = function (name) {
    const n = (name || '').toLowerCase();
    const has = (...w) => w.some((x) => n.includes(x));
    if (has('sled', 'prowler')) return 'sledpush';
    if (has('battle rope', 'rope wave', 'rope slam')) return 'ropes';
    if (has('box jump', 'plyo')) return 'boxjump';
    if (has('burpee')) return 'burpee';
    if (has('rowing machine', 'rower', 'erg', 'ergometer')) return 'rower';
    if (has('bike', 'cycling', 'cycle', 'spin', 'assault')) return 'bike';
    if (has('side plank')) return 'sideplank';
    if (has('band') && has('curl')) return 'curl:band';
    if (has('band') && has('row')) return 'bandrow';
    if (has('smith') && has('lunge', 'split squat')) return 'lunge:smith';
    if (has('farmer', 'carry')) return 'walk:farmer';
    if (has('walk', 'jog', 'run', 'cardio', 'treadmill')) return 'walk';
    if (has('hack squat')) return 'hack';
    if (has('leg press')) return 'legpress';
    if (has('leg extension')) return 'legext';
    if (has('seated leg curl', 'seated hamstring curl')) return 'legcurl:seated';
    if (has('nordic')) return 'nordic';
    if (has('leg curl', 'hamstring curl')) return 'legcurl';
    if (has('abduct')) return 'hipabd';
    if (has('pike')) return 'pushup:pike';
    if (has('inverted row', 'australian', 'body row')) return 'invrow';
    if (has('landmine') && has('press')) return 'landpress';
    if (has('meadows')) return 'tbar';
    if (has('wall sit', 'wall squat')) return 'wallsit';
    if (has('dead bug', 'deadbug')) return 'deadbug';
    if (has('bird dog', 'birddog')) return 'birddog';
    if (has('mountain climber')) return 'climber';
    if (has('hollow')) return 'vup:hollow';
    if (has('v-up', 'v up', 'jackknife')) return 'vup';
    if (has('bicycle')) return 'bicycle';
    if (has('pallof')) return 'pallof';
    if (has('superman')) return 'superman';
    if (has('pull-through', 'pull through')) return 'pullthrough';
    if (has('single-leg', 'single leg', 'one leg') && has('rdl', 'romanian', 'deadlift')) return 'rdl:single';
    if (has('box squat')) return 'squat:box';
    if (has('bodyweight squat', 'air squat', 'jump squat')) return 'bwsquat';
    if (has('frog pump')) return 'hipthrust:bridge';
    if (has('glute-ham', 'glute ham')) return 'nordic';
    if (has('pull-apart', 'pull apart')) return 'pullapart';
    if (has('adduct')) return 'hipabd:add';
    if (has('seated calf')) return 'calf:seated';
    if (has('calf')) return 'calf';
    if (has('glute bridge', 'bridge')) return 'hipthrust:bridge';
    if (has('hip thrust')) return 'hipthrust';
    if (has('glute kickback', 'donkey')) return 'glutekick';
    if (has('kettlebell swing', 'kb swing')) return 'rdl:kb';
    if (has('good morning')) return 'rdl:gm';
    if (has('back extension', 'hyperextension')) return 'backext';
    if (has('romanian', 'rdl', 'stiff')) return 'rdl';
    if (has('sumo')) return 'deadlift:sumo';
    if (has('trap bar', 'hex bar')) return 'deadlift:trap';
    if (has('clean')) return 'clean';
    if (has('deadlift', 'rack pull')) return 'deadlift';
    if (has('bulgarian')) return 'lunge:bulgarian';
    if (has('step-up', 'step up')) return 'lunge:stepup';
    if (has('lunge', 'split squat')) return 'lunge';
    if (has('thruster')) return 'thruster';
    if (has('front squat')) return 'frontsquat';
    if (has('goblet')) return 'goblet';
    if (has('smith') && has('squat')) return 'squat:smith';
    if (has('squat')) return 'squat';
    if (has('chin')) return 'pullup:chin';
    if (has('pull-up', 'pull up', 'pullup')) return 'pullup';
    if (has('bench dip')) return 'benchdip';
    if (has('dip')) return 'dip';
    if (has('diamond')) return 'pushup:close';
    if (has('push-up', 'push up', 'pushup')) return 'pushup';
    if (has('plank')) return 'plank';
    if (has('rollout', 'ab wheel')) return 'plank:wheel';
    if (has('hanging leg', 'hanging knee')) return 'hangleg';
    if (has('leg raise')) return 'legraise';
    if (has('cable crunch', 'machine crunch')) return 'cablecrunch';
    if (has('russian twist')) return 'crunch:twist';
    if (has('sit-up', 'sit up', 'situp')) return 'crunch:situp';
    if (has('woodchop', 'wood chop')) return 'woodchop';
    if (has('crunch', 'abs', 'ab ')) return 'crunch';
    if (has('barbell shrug')) return 'shrug:bb';
    if (has('shrug')) return 'shrug';
    if (has('front raise')) return 'frontraise';
    if (has('upright row')) return 'uprightrow';
    if (has('face pull')) return 'facepull';
    if (has('cable rear delt', 'reverse cable')) return 'facepull:cable';
    if (has('rear delt', 'bent over reverse', 'bent-over reverse')) return 'reardelt';
    if (has('reverse pec', 'reverse fly')) return 'reversefly';
    if (has('skull', 'lying triceps', 'lying tricep')) return has('dumbbell') ? 'skull:db' : 'skull';
    if (has('kickback')) return 'kickback';
    if (has('machine shoulder press')) return 'dbpress:machine';
    if (has('seated dumbbell', 'arnold', 'dumbbell shoulder press', 'db shoulder press')) return 'dbpress';
    if (has('overhead press', 'military', 'shoulder press', 'push press')) return 'ohpress';
    if (has('straight-arm', 'straight arm')) return 'straightarm';
    if (has('pullover')) return 'pullover';
    if (has('pec deck', 'butterfly')) return 'pecdeck';
    if (has('low-to-high', 'low to high')) return 'cablefly:low';
    if (has('incline') && has('fly', 'flye')) return 'dbfly:incline';
    if (has('dumbbell fly', 'db fly', 'dumbbell flye')) return 'dbfly';
    if (has('fly', 'flye', 'crossover')) return 'cablefly';
    if (has('cable lateral')) return 'lateral:cable';
    if (has('lateral', 'side raise')) return 'lateral';
    if (has('overhead') && has('dumbbell')) return 'ohext:db';
    if (has('overhead', 'french')) return 'ohext';
    if (has('pushdown', 'push down', 'pressdown', 'tricep')) return has('bar') ? 'pushdown:bar' : 'pushdown';
    if (has('incline') && has('curl')) return 'inclinecurl';
    if (has('preacher', 'spider', 'concentration', 'wrist curl')) return 'preacher';
    if (has('hammer')) return 'curl:hammer';
    if (has('cable curl', 'bayesian')) return 'curl:cable';
    if (has('barbell curl', 'ez', 'reverse curl')) return 'curl:bb';
    if (has('curl', 'bicep')) return 'curl';
    if (has('neutral', 'close grip pulldown', 'close-grip pulldown', 'v-bar')) return 'pulldown:close';
    if (has('pulldown', 'pull-down')) return 'pulldown';
    if (has('t-bar', 't bar', 'landmine')) return 'tbar';
    if (has('pendlay')) return 'bbrow:pendlay';
    if (has('barbell row', 'bent over', 'bent-over')) return 'bbrow';
    if (has('one-arm', 'one arm', 'single arm', 'single-arm') && has('row')) return 'dbrow';
    if (has('chest-supported', 'chest supported', 'seal row', 'dumbbell row')) return 'csrow';
    if (has('wide') && has('row')) return 'row:wide';
    if (has('row')) return 'row';
    if (has('decline')) return 'bench:decline';
    if (has('close-grip', 'close grip')) return 'bench:close';
    if (has('smith') && has('incline')) return 'incline:bb';
    if (has('smith')) return 'bench:smith';
    if (has('machine', 'chest press')) return 'machinepress';
    if (has('incline')) return has('barbell') ? 'incline:bb' : 'incline';
    if (has('dumbbell') && has('bench', 'press')) return 'bench:db';
    if (has('bench', 'press', 'push')) return 'bench';
    return 'generic';
  };
})();
