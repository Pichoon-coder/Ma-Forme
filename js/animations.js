// =====================================================================
//  ANIMATIONS DES GESTES : un petit bonhomme articulé qui montre le mouvement
//  Os de longueur fixe ; bras et jambes placés par cinématique inverse
//  (on donne la hanche, l'angle du buste, la cheville et la main).
//  Chaque geste = quelques positions clés, lissées et jouées en boucle.
//  Pour ajouter un exercice : une entrée dans ANIM, puis son id dans GESTE_DE.
// =====================================================================
(function () {
  const OS = { torse: 48, cuisse: 34, tibia: 34, bras: 26, avbras: 24, pied: 13 };
  const rad = (d) => (d * Math.PI) / 180;
  const pol = (p, l, a) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))];
  // genou ou coude : position du milieu d'une chaîne de 2 os (S → T), plié du côté « bend »
  function ik(S, T, L1, L2, bend) {
    const dx = T[0] - S[0], dy = T[1] - S[1], d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.01);
    const b = Math.atan2(dy, dx), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    return [S[0] + L1 * Math.cos(b + bend * a), S[1] + L1 * Math.sin(b + bend * a)];
  }
  const tenir = (t, p) => [t, p];
  // per : durée d'un cycle (ms) · f : sens du regard (1 = droite) · kb / eb : sens de pliage genou / coude
  // fa : décalage de la jambe du fond · pied : angle du pied · props : décor (chaise, mur…)
  // k : [moment 0→1, { hip, t (angle du buste), ank, ha (main) ou hr (main relative à l'épaule), tete }]
  const DEBOUT = { hip: [97, 108], t: -88, ank: [98, 176], hr: [40, 12] };
  const ANIM = {
    chaise: { per: 4200, fa: 7, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M28 149h50M32 149v31M74 149v31M32 149V98"/>',
      k: [tenir(0, DEBOUT), tenir(0.12, DEBOUT), [0.32, { hip: [82, 127], t: -62, ank: [98, 176], hr: [42, 4] }], [0.46, { hip: [66, 140], t: -76, ank: [98, 176], hr: [40, 8] }], [0.6, { hip: [66, 140], t: -76, ank: [98, 176], hr: [40, 8] }], [0.76, { hip: [82, 127], t: -60, ank: [98, 176], hr: [42, 4] }], tenir(0.92, DEBOUT), tenir(1, DEBOUT)] },
    squat: { per: 3800, fa: 7, f: 1, kb: -1, eb: 1, pied: 0, props: "",
      k: [tenir(0, DEBOUT), tenir(0.1, DEBOUT), [0.45, { hip: [74, 140], t: -58, ank: [98, 176], hr: [44, 2] }], [0.58, { hip: [74, 140], t: -58, ank: [98, 176], hr: [44, 2] }], tenir(0.92, DEBOUT), tenir(1, DEBOUT)] },
    chaise_murale: { per: 5000, fa: 7, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M46 16v166"/>',
      k: [[0, { hip: [62, 140], t: -90, ank: [96, 176], hr: [16, 34] }], [0.5, { hip: [62, 139], t: -90, ank: [96, 176], hr: [16, 34], tete: -4 }], [1, { hip: [62, 140], t: -90, ank: [96, 176], hr: [16, 34] }]] },
    mur: { per: 3600, fa: -5, f: 1, kb: -1, eb: 1, pied: 38, props: '<path d="M182 16v164"/>',
      k: [[0, { hip: [97, 120], t: -55, ank: [58, 176], ha: [175, 84] }], [0.12, { hip: [97, 120], t: -55, ank: [58, 176], ha: [175, 84] }], [0.5, { hip: [104, 126], t: -47, ank: [58, 176], ha: [175, 84] }], [0.62, { hip: [104, 126], t: -47, ank: [58, 176], ha: [175, 84] }], [1, { hip: [97, 120], t: -55, ank: [58, 176], ha: [175, 84] }]] },
    inclinee: { per: 3600, fa: -5, f: 1, kb: -1, eb: 1, pied: 60, props: '<path d="M150 136h56M154 136v44M202 136v44"/>',
      k: [[0, { hip: [92, 146], t: -29, ank: [40, 176], ha: [168, 131] }], [0.12, { hip: [92, 146], t: -29, ank: [40, 176], ha: [168, 131] }], [0.5, { hip: [98, 152], t: -20, ank: [40, 176], ha: [168, 131] }], [0.62, { hip: [98, 152], t: -20, ank: [40, 176], ha: [168, 131] }], [1, { hip: [92, 146], t: -29, ank: [40, 176], ha: [168, 131] }]] },
    planche: { per: 4400, fa: -5, f: -1, kb: 1, eb: 1, pied: 96, props: "",
      k: [[0, { hip: [120, 162], t: -168, ank: [186, 176], ha: [97, 178] }], [0.5, { hip: [120, 159], t: -166, ank: [186, 176], ha: [97, 178], tete: -6 }], [1, { hip: [120, 162], t: -168, ank: [186, 176], ha: [97, 178] }]] },
    pont: { per: 4000, fa: 6, f: -1, kb: -1, eb: 1, pied: 96, props: "",
      k: [[0, { hip: [112, 168], t: 178, ank: [150, 176], ha: [100, 178] }], [0.12, { hip: [112, 168], t: 178, ank: [150, 176], ha: [100, 178] }], [0.45, { hip: [114, 140], t: 152, ank: [150, 176], ha: [100, 178] }], [0.6, { hip: [114, 140], t: 152, ank: [150, 176], ha: [100, 178] }], [0.92, { hip: [112, 168], t: 178, ank: [150, 176], ha: [100, 178] }], [1, { hip: [112, 168], t: 178, ank: [150, 176], ha: [100, 178] }]] },
    // marche sur place : un genou monte, puis l'autre, les bras se balancent
    marche: { per: 1700, fa: 0, f: 1, kb: -1, eb: 1, pied: 0, props: "",
      k: [[0, { hip: [97, 106], t: -88, ank: [126, 146], ank2: [96, 176], hr: [-10, 46], hr2: [20, 42] }],
        [0.25, { hip: [97, 109], t: -89, ank: [98, 176], ank2: [97, 176], hr: [5, 49], hr2: [5, 49] }],
        [0.5, { hip: [97, 106], t: -88, ank: [97, 176], ank2: [126, 146], hr: [20, 42], hr2: [-10, 46] }],
        [0.75, { hip: [97, 109], t: -89, ank: [98, 176], ank2: [97, 176], hr: [5, 49], hr2: [5, 49] }],
        [1, { hip: [97, 106], t: -88, ank: [126, 146], ank2: [96, 176], hr: [-10, 46], hr2: [20, 42] }]] },
    // montée de marche
    step: { per: 3400, fa: 0, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M112 156h62v26M112 156v26"/>',
      k: [[0, { hip: [96, 110], t: -86, ank: [132, 152], ank2: [94, 176], hr: [8, 48] }], [0.1, { hip: [96, 110], t: -86, ank: [132, 152], ank2: [94, 176], hr: [8, 48] }],
        [0.42, { hip: [130, 88], t: -88, ank: [134, 152], ank2: [146, 152], hr: [6, 48] }], [0.58, { hip: [130, 88], t: -88, ank: [134, 152], ank2: [146, 152], hr: [6, 48] }],
        [0.9, { hip: [96, 110], t: -86, ank: [132, 152], ank2: [94, 176], hr: [8, 48] }], [1, { hip: [96, 110], t: -86, ank: [132, 152], ank2: [94, 176], hr: [8, 48] }]] },
    // fente arrière, une main sur un dossier
    fente: { per: 3800, fa: 0, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M150 149h40M154 149v31M186 149v31M154 149V100"/>',
      k: [[0, { hip: [100, 108], t: -88, ank: [104, 176], ank2: [96, 176], ha: [154, 102] }], [0.1, { hip: [100, 108], t: -88, ank: [104, 176], ank2: [96, 176], ha: [154, 102] }],
        [0.45, { hip: [88, 132], t: -86, ank: [114, 176], ank2: [44, 172], ha: [154, 104] }], [0.6, { hip: [88, 132], t: -86, ank: [114, 176], ank2: [44, 172], ha: [154, 104] }],
        [0.92, { hip: [100, 108], t: -88, ank: [104, 176], ank2: [96, 176], ha: [154, 102] }], [1, { hip: [100, 108], t: -88, ank: [104, 176], ank2: [96, 176], ha: [154, 102] }]] },
    // étirement des mollets au mur
    mollets: { per: 5000, fa: 0, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M182 16v166"/>',
      k: [[0, { hip: [110, 112], t: -72, ank: [142, 176], ank2: [62, 176], ha: [176, 78] }], [0.5, { hip: [116, 114], t: -70, ank: [142, 176], ank2: [62, 176], ha: [176, 78], tete: -4 }], [1, { hip: [110, 112], t: -72, ank: [142, 176], ank2: [62, 176], ha: [176, 78] }]] },
    // étirement avant de cuisse : talon vers la fesse, main au mur
    cuisse: { per: 5000, fa: 0, f: 1, kb: -1, eb: -1, pied: 0, props: '<path d="M160 16v166"/>',
      k: [[0, { hip: [100, 108], t: -88, ank: [74, 128], ank2: [102, 176], ha: [76, 124], ha2: [156, 80] }], [0.5, { hip: [100, 108], t: -86, ank: [72, 124], ank2: [102, 176], ha: [74, 120], ha2: [156, 80], tete: -3 }], [1, { hip: [100, 108], t: -88, ank: [74, 128], ank2: [102, 176], ha: [76, 124], ha2: [156, 80] }]] },
    // étirement arrière de cuisse assis au bord de la chaise
    ischios: { per: 5200, fa: 0, f: 1, kb: -1, eb: 1, pied: -70, props: '<path d="M40 149h50M44 149v31M86 149v31M44 149V98"/>',
      k: [[0, { hip: [78, 140], t: -70, ank: [146, 172], ank2: [104, 176], ha: [124, 150] }], [0.5, { hip: [78, 140], t: -48, ank: [146, 172], ank2: [104, 176], ha: [138, 158] }], [1, { hip: [78, 140], t: -70, ank: [146, 172], ank2: [104, 176], ha: [124, 150] }]] },
    // cercles des bras (mouvement continu)
    bras: { per: 2600, lin: true, fa: 6, f: 1, kb: -1, eb: 1, pied: 0, props: "",
      k: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = (i / 8) * 360 - 90, h = [Math.cos(rad(a)) * 46, Math.sin(rad(a)) * 46]; return [i / 8, { hip: [97, 108], t: -88, ank: [98, 176], hr: h, hr2: [-h[0], h[1]] }]; }) },
    // rotations du bassin, mains sur les hanches
    bassin: { per: 3000, fa: 6, f: 1, kb: -1, eb: 1, pied: 0, props: "",
      k: [[0, { hip: [97, 108], t: -88, ank: [98, 176], ha: [104, 112] }], [0.25, { hip: [104, 108], t: -94, ank: [98, 176], ha: [110, 112] }], [0.5, { hip: [97, 108], t: -88, ank: [98, 176], ha: [104, 112] }], [0.75, { hip: [90, 108], t: -82, ank: [98, 176], ha: [96, 112] }], [1, { hip: [97, 108], t: -88, ank: [98, 176], ha: [104, 112] }]] },
    // respiration : assis, une main sur le ventre
    respiration: { per: 6000, fa: 7, f: 1, kb: -1, eb: 1, pied: 0, props: '<path d="M28 149h50M32 149v31M74 149v31M32 149V98"/>',
      k: [[0, { hip: [66, 140], t: -90, ank: [104, 176], ha: [80, 128] }], [0.4, { hip: [66, 140], t: -94, ank: [104, 176], ha: [82, 126], tete: -6 }], [1, { hip: [66, 140], t: -90, ank: [104, 176], ha: [80, 128] }]] },
  };
  // exercice (id de exercices.js) → geste
  const GESTE_DE = {
    assis_debout: "chaise", squat_chaise: "chaise", squat: "squat", goblet_squat: "squat",
    chaise_murale: "chaise_murale", pompes_mur: "mur", gainage_mur: "mur",
    pompes_inclinees: "inclinee", planche: "planche", pont_fessier: "pont",
    marche_place: "marche", cardio_maison: "marche", montee_step: "step", fente_arriere_appui: "fente",
    etir_mollets: "mollets", etir_cuisses: "cuisse", etir_ischios_assis: "ischios", cercles_bras: "bras",
    rotations_bassin: "bassin", respiration: "respiration",
  };

  const ease = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
  function pose(A, u) {
    const K = A.k; let i = 0;
    while (i < K.length - 2 && u > K[i + 1][0]) i++;
    const [t0, a] = K[i], [t1, b] = K[i + 1], x0 = Math.max(0, Math.min(1, (u - t0) / (t1 - t0 || 1))), x = A.lin ? x0 : ease(x0);
    const m = (p, q) => p + (q - p) * x, mm = (p, q) => (p && q ? [m(p[0], q[0]), m(p[1], q[1])] : p || q);
    return { hip: mm(a.hip, b.hip), t: m(a.t, b.t), ank: mm(a.ank, b.ank), ha: mm(a.ha, b.ha), hr: mm(a.hr, b.hr), ank2: mm(a.ank2, b.ank2), ha2: mm(a.ha2, b.ha2), hr2: mm(a.hr2, b.hr2), tete: m(a.tete || 0, b.tete || 0) };
  }
  const PEAU = "#f1bf98", SHORT = "var(--logo)", MAILLOT = "var(--accent)", CHAUS = "#2a2a36", CHEV = "#3b2a20";
  const seg = (a, b, c, w) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`;
  const mid = (a, b, r) => [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];

  function poser(svg, u) {
    const A = ANIM[svg.dataset.geste]; if (!A) return;
    const P = pose(A, u), f = A.f;
    const hip = P.hip, sh = pol(hip, OS.torse, P.t), hd = pol(sh, 21, P.t + P.tete * f);
    const ha = P.ha || [sh[0] + P.hr[0], sh[1] + P.hr[1]];
    const membre = (hipP, ankP, haP, loin) => {
      const kn = ik(hipP, ankP, OS.cuisse, OS.tibia, A.kb), el = ik(sh, haP, OS.bras, OS.avbras, A.eb), toe = pol(ankP, OS.pied, f > 0 ? A.pied : 180 - A.pied);
      const o = loin ? ' opacity=".5"' : "";
      return {
        jambe: `<g${o}>${seg(hipP, kn, PEAU, 11)}${seg(hipP, mid(hipP, kn, 0.55), SHORT, 14)}${seg(kn, ankP, PEAU, 10)}${seg(ankP, toe, CHAUS, 9)}</g>`,
        bras: `<g${o}>${seg(sh, el, PEAU, 9)}${seg(sh, mid(sh, el, 0.45), MAILLOT, 12)}${seg(el, haP, PEAU, 8)}<circle cx="${haP[0].toFixed(1)}" cy="${haP[1].toFixed(1)}" r="5" fill="${PEAU}"/></g>`,
      };
    };
    const ank2 = P.ank2 || [P.ank[0] + A.fa * f, P.ank[1]];
    const ha2 = P.ha2 || (P.hr2 ? [sh[0] + P.hr2[0], sh[1] + P.hr2[1]] : [ha[0] - 4 * f, ha[1] + 5]);
    const loin = membre([hip[0] - 3 * f, hip[1]], ank2, ha2, true), pres = membre(hip, P.ank, ha, false);
    const up = P.t + P.tete * f, eye = pol(pol(hd, 5.5, up + 90 * f), -2.5, up);
    const arc = (a1, a2, r) => { const p1 = pol(hd, r, a1), p2 = pol(hd, r, a2); return `<path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}A${r} ${r} 0 0 ${f > 0 ? 0 : 1} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" stroke="${CHEV}" stroke-width="7"/>`; };
    svg.querySelector("[data-corps]").innerHTML = loin.jambe + loin.bras +
      seg(pol(sh, 4, P.t + 180), hip, MAILLOT, 22) + seg(hip, pol(hip, 6, P.t), SHORT, 19) + seg(sh, pol(sh, 9, P.t), PEAU, 8) +
      pres.jambe + `<circle cx="${hd[0].toFixed(1)}" cy="${hd[1].toFixed(1)}" r="12.5" fill="${PEAU}" stroke="none"/>` + arc(up + 30 * f, up - 115 * f, 10) +
      `<circle cx="${eye[0].toFixed(1)}" cy="${eye[1].toFixed(1)}" r="1.8" fill="${CHAUS}" stroke="none"/>` + pres.bras;
  }

  const geste = (id) => GESTE_DE[id] || (ANIM[id] ? id : null);
  function figure(id, taille = 160) {
    const g = geste(id); if (!g) return "";
    return `<svg class="geste" data-geste="${g}" viewBox="0 0 220 200" width="${taille}" height="${Math.round((taille * 200) / 220)}" role="img" aria-label="Animation du mouvement">
      <g fill="none" stroke="var(--doux)" stroke-width="4" stroke-linecap="round" opacity=".45"><path d="M8 182h204"/>${ANIM[g].props}</g>
      <g data-corps stroke-linecap="round" stroke-linejoin="round" fill="none"></g></svg>`;
  }

  // une seule boucle pour toutes les animations à l'écran (rien ne tourne s'il n'y en a pas)
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let tourne = false;
  function boucle(ms) {
    const svgs = document.querySelectorAll("svg[data-geste]");
    if (!svgs.length) { tourne = false; return; }
    svgs.forEach((svg) => { const per = ANIM[svg.dataset.geste].per; poser(svg, calme.matches ? 0.5 : (ms % per) / per); });
    requestAnimationFrame(boucle);
  }
  function animer() { if (!tourne) { tourne = true; requestAnimationFrame(boucle); } }
  new MutationObserver(() => { if (document.querySelector("svg[data-geste]")) animer(); }).observe(document.body, { childList: true, subtree: true });

  window.Gestes = { figure, existe: (id) => !!geste(id), animer, poser, ANIM, GESTE_DE };
})();
