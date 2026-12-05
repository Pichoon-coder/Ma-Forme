// =====================================================================
//  CHRONO : sons, minuteur d'intervalles et séance guidée
//  Le chrono continue quand on change d'onglet, et reprend même si
//  l'appli est fermée puis rouverte (sauvegarde sur le téléphone).
// =====================================================================

(function () {
  // ------------------------------------------------------------------
  //  RÉGLAGES (modifiables)
  // ------------------------------------------------------------------
  const R = {
    preparation: 10,        // secondes "Prépare-toi" avant de commencer
    transition: 15,         // secondes entre deux exercices d'un circuit
    reposBlocs: 20,         // secondes de transition entre deux blocs
    fractionneTravail: 120, // cardio fractionné : secondes rapides
    fractionneRecup: 120,   // cardio fractionné : secondes calmes
    bipChaqueMinute: true,  // petit bip toutes les minutes pendant les étapes longues
    annonceMinutes: 5,      // annonce vocale "encore X minutes" toutes les X minutes
  };
  const CLE = "chrono_en_cours";
  const maintenant = () => Date.now() / 1000;

  // ------------------------------------------------------------------
  //  SONS (générés, aucun fichier audio nécessaire) + VOIX
  // ------------------------------------------------------------------
  function wavSilence() {
    // petit fichier audio silencieux : le jouer en boucle "réveille" le son sur iPhone
    const n = 8000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    s(36, "data"); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  }

  const Sons = {
    ctx: null, silence: null,
    actif: localStorage.getItem("chrono_son") !== "0",
    voix: localStorage.getItem("chrono_voix") !== "0",
    debloquer() {
      // À appeler sur un appui (l'iPhone exige une action de l'utilisateur)
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback"; // ignore le mode silencieux (iOS 17+)
        if (!this.silence) { this.silence = new Audio(wavSilence()); this.silence.loop = true; this.silence.volume = 0.01; this.silence.setAttribute("playsinline", ""); }
        this.silence.play().catch(() => {});
        this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state !== "running") this.ctx.resume();
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        g.gain.value = 0.0001; o.connect(g).connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.02);
      } catch (e) { console.warn(e); }
    },
    couper() { try { this.silence?.pause(); } catch (e) {} },
    bip(freq = 880, duree = 0.15, volume = 0.6, decalage = 0) {
      if (!this.actif || !this.ctx) return;
      if (this.ctx.state !== "running") this.ctx.resume();
      const t = this.ctx.currentTime + 0.02 + decalage;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + duree + 0.05);
    },
    compteARebours() { this.bip(880, 0.12, 0.5); },
    debutTravail() { this.bip(1320, 0.18, 0.6); this.bip(1760, 0.4, 0.6, 0.22); },
    debutRepos() { this.bip(660, 0.25, 0.55); this.bip(440, 0.5, 0.55, 0.3); },
    minute() { this.bip(1200, 0.1, 0.45); this.bip(1200, 0.1, 0.45, 0.16); },
    fin() { [523, 659, 784, 1047].forEach((f, i) => this.bip(f, 0.3, 0.6, i * 0.18)); },
    tester() { this.debloquer(); setTimeout(() => { this.debutTravail(); this.parler("Le son fonctionne"); }, 150); },
    parler(texte) {
      if (!this.voix || !window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texte);
      u.lang = "fr-FR"; u.rate = 1.05;
      speechSynthesis.speak(u);
    },
  };
  // Tout appui sur l'écran pendant un chrono réactive le son (utile après réouverture)
  document.addEventListener("pointerdown", () => { if (window.Chrono.actif) Sons.debloquer(); }, { passive: true });

  // ------------------------------------------------------------------
  //  CONSTRUCTION DES ÉTAPES À PARTIR DE LA SÉANCE DU JOUR
  // ------------------------------------------------------------------
  function typeBloc(b) {
    if (b.type) return b.type;
    if (/chauffement/i.test(b.titre)) return "echauffement";
    if (/Renforcement|Gainage/i.test(b.titre)) return "circuit";
    if (/Endurance/i.test(b.titre)) return "cardio";
    if (/calme|Mobilit/i.test(b.titre)) return "retour";
    return "info";
  }

  function construireEtapes(seance, options = {}) {
    const etapes = [];
    const ajout = (e) => etapes.push(e);
    const blocs = seance.blocs.filter((b) => typeBloc(b) !== "info");
    ajout({ phase: "prepa", nom: "Prépare-toi", detail: blocs[0]?.items[0]?.nom ? "On commence par : " + blocs[0].items[0].nom : "", duree: R.preparation, bloc: "Départ" });

    blocs.forEach((b, ib) => {
      const t = typeBloc(b);
      const titreCourt = b.titre.split(" — ")[0].replace(/\s*\(.*\)/, "");

      if (t === "circuit") {
        const tours = options.tours?.[ib] ?? b.tours ?? 2;
        const repos = b.repos ?? 60;
        for (let tour = 1; tour <= tours; tour++) {
          b.items.forEach((it, ie) => {
            ajout({ phase: "travail", nom: it.nom, detail: it.detail, consigne: it.consigne, duree: it.duree || (it.mesure === "temps" ? 30 : 40), reps: it.mesure !== "temps", bloc: titreCourt, info: `Tour ${tour}/${tours} · exercice ${ie + 1}/${b.items.length}` });
            const dernierExo = ie === b.items.length - 1;
            if (!dernierExo) ajout({ phase: "repos", nom: "Transition", detail: "Mets-toi en place", duree: R.transition, bloc: titreCourt, info: `Tour ${tour}/${tours}` });
            else if (tour < tours) ajout({ phase: "repos", nom: "Repos entre les tours", detail: `Tour ${tour + 1} ensuite`, duree: repos, bloc: titreCourt, info: `Fin du tour ${tour}/${tours}` });
          });
        }
      } else if (t === "cardio") {
        const it = b.items[0];
        const ex = (window.EXERCICES || []).find((x) => x.id === it.id);
        const total = (b.minutes || parseInt(b.titre.match(/(\d+)\s*min/)?.[1] || 20)) * 60;
        if (ex?.sequence) {
          // Circuit cardio : on enchaîne les mouvements de la séquence jusqu'à la fin du temps
          let reste = total, k = 0;
          const n = Math.ceil(total / 60);
          while (reste > 0) {
            const [nom, sec] = ex.sequence[k % ex.sequence.length];
            const d = Math.min(sec, reste); reste -= d;
            ajout({ phase: "travail", nom, detail: ex.nom, consigne: "Essoufflement 5-6/10 : on peut parler, pas chanter.", duree: d, bloc: titreCourt, info: `Mouvement ${k + 1}/${n}`, actifCardio: true });
            k++;
          }
        } else if (b.fractionne) {
          let reste = total, n = 1;
          const nbCycles = Math.ceil(total / (R.fractionneTravail + R.fractionneRecup));
          while (reste > 0) {
            const a = Math.min(R.fractionneTravail, reste); reste -= a;
            ajout({ phase: "travail", nom: it.nom + " — plus vite", detail: "Essoufflement 7/10", consigne: it.consigne, duree: a, bloc: titreCourt, info: `Cycle ${n}/${nbCycles}` });
            if (reste <= 0) break;
            const c = Math.min(R.fractionneRecup, reste); reste -= c;
            ajout({ phase: "repos", nom: it.nom + " — allure calme", detail: "Essoufflement 5/10", duree: c, bloc: titreCourt, info: `Cycle ${n}/${nbCycles}`, actif: true });
            n++;
          }
        } else {
          ajout({ phase: "travail", nom: it.nom, detail: it.detail, consigne: it.consigne, duree: total, bloc: titreCourt, info: "Intensité modérée", long: true });
        }
      } else {
        b.items.forEach((it, ie) => ajout({ phase: "travail", nom: it.nom, detail: it.detail, consigne: it.consigne, duree: it.duree || (t === "echauffement" ? 100 : 30), bloc: titreCourt, info: `${ie + 1}/${b.items.length}` }));
      }

      if (ib < blocs.length - 1) {
        const suivant = blocs[ib + 1];
        ajout({ phase: "repos", nom: "Changement de bloc", detail: "Ensuite : " + suivant.titre.split(" — ")[0], duree: R.reposBlocs, bloc: titreCourt, info: "" });
      }
    });
    return etapes;
  }

  function etapesIntervalles({ travail, repos, tours, prepa = R.preparation, nom = "Effort" }) {
    const e = [{ phase: "prepa", nom: "Prépare-toi", detail: "", duree: prepa, bloc: "Intervalles" }];
    for (let i = 1; i <= tours; i++) {
      e.push({ phase: "travail", nom, detail: "", duree: travail, bloc: "Intervalles", info: `Tour ${i}/${tours}` });
      if (repos > 0 && i < tours) e.push({ phase: "repos", nom: "Repos", detail: "", duree: repos, bloc: "Intervalles", info: `Tour ${i}/${tours}` });
    }
    return e;
  }

  // ------------------------------------------------------------------
  //  MOTEUR (basé sur l'heure réelle, sauvegardé à chaque changement)
  // ------------------------------------------------------------------
  class Minuteur {
    constructor(etapes, infos = {}) {
      this.etapes = etapes; this.infos = infos;          // infos : { route, titre, date }
      this.i = 0; this.enPause = true; this.ecoule = 0; this.debut = 0;
      this.dernierEntier = null; this.derniereMinute = null; this.timer = null; this.verrou = null;
      this.vue = null;                                    // fonction d'affichage active
    }
    get etape() { return this.etapes[this.i]; }
    get tempsEtape() { return this.ecoule + (this.enPause ? 0 : maintenant() - this.debut); }
    get restantEtape() { return Math.max(0, this.etape.duree - this.tempsEtape); }
    get dureeTotale() { return this.etapes.reduce((t, e) => t + e.duree, 0); }
    get tempsTotal() { return this.etapes.slice(0, this.i).reduce((t, e) => t + e.duree, 0) + Math.min(this.tempsEtape, this.etape.duree); }
    get prochaine() { return this.etapes[this.i + 1]; }

    sauver() {
      try { localStorage.setItem(CLE, JSON.stringify({ etapes: this.etapes, infos: this.infos, i: this.i, ecoule: this.ecoule, debut: this.debut, enPause: this.enPause })); } catch (e) {}
    }
    static restaurer() {
      try {
        const d = JSON.parse(localStorage.getItem(CLE) || "null");
        if (!d) return null;
        const m = new Minuteur(d.etapes, d.infos);
        Object.assign(m, { i: d.i, ecoule: d.ecoule, debut: d.debut, enPause: d.enPause });
        // rattrape le temps passé appli fermée
        while (!m.enPause && m.tempsEtape >= m.etape.duree) {
          const surplus = m.tempsEtape - m.etape.duree;
          if (m.i >= m.etapes.length - 1) { localStorage.removeItem(CLE); return null; }
          m.i++; m.ecoule = surplus; m.debut = maintenant();
        }
        if (!m.enPause) { m.timer = setInterval(() => m.tick(), 250); m.garderEcran(); }
        m.dernierEntier = Math.ceil(m.restantEtape);
        return m;
      } catch (e) { localStorage.removeItem(CLE); return null; }
    }

    maj() { this.vue?.(this); window.Chrono.majBarre?.(this); }
    demarrer() {
      if (!this.enPause) return;
      Sons.debloquer();
      if (this.i === 0 && this.ecoule === 0) this.annoncer();
      this.enPause = false; this.debut = maintenant();
      this.timer ||= setInterval(() => this.tick(), 250);
      this.garderEcran(); this.sauver(); this.maj();
    }
    pause() {
      if (this.enPause) return;
      this.ecoule = this.tempsEtape; this.enPause = true;
      this.sauver(); this.maj();
    }
    basculer() { this.enPause ? this.demarrer() : this.pause(); }
    aller(n) {
      if (n < 0) n = 0;
      if (n >= this.etapes.length) return this.terminer();
      this.i = n; this.ecoule = 0; this.debut = maintenant(); this.dernierEntier = null; this.derniereMinute = null;
      this.annoncer(); this.sauver(); this.maj();
    }
    suivant() { this.aller(this.i + 1); }
    precedent() { this.aller(this.tempsEtape > 3 ? this.i : this.i - 1); }
    arreter() {
      clearInterval(this.timer); this.timer = null; this.enPause = true;
      this.verrou?.release?.().catch(() => {}); this.verrou = null;
      window.speechSynthesis?.cancel();
      Sons.couper();
      localStorage.removeItem(CLE);
      if (window.Chrono.actif === this) window.Chrono.actif = null;
      window.Chrono.majBarre?.(null);
    }
    terminer() {
      const total = this.tempsTotal;
      this.arreter(); Sons.fin(); Sons.parler("Séance terminée. Bravo !");
      window.Chrono.surFin?.(this, total);
    }
    tick() {
      if (this.enPause) return;
      const e = this.etape, t = this.tempsEtape, reste = this.restantEtape;
      const entier = Math.ceil(reste);
      if (entier !== this.dernierEntier) {
        if (entier <= 3 && entier >= 1 && e.duree > 5) Sons.compteARebours();
        this.dernierEntier = entier;
      }
      // bip toutes les minutes pendant les étapes longues (> 2 min)
      const minute = Math.floor(t / 60);
      if (R.bipChaqueMinute && e.duree >= 120 && minute > 0 && minute !== this.derniereMinute && reste > 5) {
        if (this.derniereMinute !== null) {
          Sons.minute();
          const restMin = Math.round(reste / 60);
          if (R.annonceMinutes && restMin > 0 && minute % R.annonceMinutes === 0) Sons.parler(`Encore ${restMin} minute${restMin > 1 ? "s" : ""}`);
        }
      }
      this.derniereMinute = minute;
      if (reste <= 0) {
        if (this.i >= this.etapes.length - 1) return this.terminer();
        this.i++; this.ecoule = 0; this.debut = maintenant(); this.dernierEntier = null; this.derniereMinute = null;
        this.annoncer(); this.sauver();
      }
      this.maj();
    }
    annoncer() {
      const e = this.etape, n = this.prochaine;
      if (e.phase === "travail") {
        Sons.debutTravail();
        Sons.parler(e.nom + (e.detail && e.reps ? ", " + e.detail : ""));
      } else if (e.phase === "repos") {
        Sons.debutRepos();
        Sons.parler(`${e.nom}, ${Math.round(e.duree)} secondes.` + (n ? " Ensuite : " + n.nom : ""));
      } else {
        Sons.parler("Prépare-toi." + (n ? " On commence par : " + n.nom : ""));
      }
    }
    async garderEcran() {
      try { if ("wakeLock" in navigator && !this.verrou) this.verrou = await navigator.wakeLock.request("screen"); } catch (e) { /* non supporté */ }
    }
  }
  document.addEventListener("visibilitychange", () => {
    const m = window.Chrono.actif;
    if (document.visibilityState === "visible" && m && !m.enPause) { m.verrou = null; m.garderEcran(); m.tick(); }
  });

  const format = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, "0")}`; };

  window.Chrono = { R, Sons, construireEtapes, etapesIntervalles, Minuteur, format, typeBloc, actif: null, surFin: null, majBarre: null };
  window.Chrono.actif = Minuteur.restaurer();
})();
