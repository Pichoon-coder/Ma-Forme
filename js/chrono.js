// =====================================================================
//  CHRONO : sons, minuteur d'intervalles et séance guidée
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
    rappelCardio: 300,      // bip discret toutes les X s pendant un long cardio
  };

  // ------------------------------------------------------------------
  //  SONS (générés, aucun fichier audio nécessaire) + VOIX
  // ------------------------------------------------------------------
  const Sons = {
    ctx: null,
    actif: localStorage.getItem("chrono_son") !== "0",
    voix: localStorage.getItem("chrono_voix") !== "0",
    debloquer() {
      // À appeler sur un appui (iPhone exige une action de l'utilisateur)
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback"; // joue même en mode silencieux (iOS 17+)
        this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === "suspended") this.ctx.resume();
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        g.gain.value = 0.0001; o.connect(g).connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.01);
      } catch (e) { console.warn(e); }
    },
    bip(freq = 880, duree = 0.15, volume = 0.5, decalage = 0) {
      if (!this.actif || !this.ctx) return;
      const t = this.ctx.currentTime + decalage;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + duree + 0.05);
    },
    compteARebours() { this.bip(880, 0.12, 0.45); },
    debutTravail() { this.bip(1320, 0.18, 0.6); this.bip(1760, 0.35, 0.6, 0.2); },
    debutRepos() { this.bip(660, 0.25, 0.5); this.bip(440, 0.45, 0.5, 0.28); },
    rappel() { this.bip(1000, 0.1, 0.3); },
    fin() { [523, 659, 784, 1047].forEach((f, i) => this.bip(f, 0.3, 0.55, i * 0.18)); },
    parler(texte) {
      if (!this.voix || !window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texte);
      u.lang = "fr-FR"; u.rate = 1.05;
      speechSynthesis.speak(u);
    },
  };

  // ------------------------------------------------------------------
  //  CONSTRUCTION DES ÉTAPES À PARTIR DE LA SÉANCE DU JOUR
  //  Une étape = { phase: travail|repos|prepa, nom, detail, consigne, duree, bloc, info }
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
        const total = (b.minutes || parseInt(b.titre.match(/(\d+)\s*min/)?.[1] || 20)) * 60;
        if (b.fractionne) {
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
        // échauffement / retour au calme : enchaînement simple
        b.items.forEach((it, ie) => ajout({ phase: "travail", nom: it.nom, detail: it.detail, consigne: it.consigne, duree: it.duree || (t === "echauffement" ? 100 : 30), bloc: titreCourt, info: `${ie + 1}/${b.items.length}`, doux: true }));
      }

      if (ib < blocs.length - 1) {
        const suivant = blocs[ib + 1];
        ajout({ phase: "repos", nom: "Changement de bloc", detail: "Ensuite : " + suivant.titre.split(" — ")[0], duree: R.reposBlocs, bloc: titreCourt, info: "" });
      }
    });
    return etapes;
  }

  // Minuteur d'intervalles libre
  function etapesIntervalles({ travail, repos, tours, prepa = R.preparation, nom = "Effort" }) {
    const e = [{ phase: "prepa", nom: "Prépare-toi", detail: "", duree: prepa, bloc: "Intervalles" }];
    for (let i = 1; i <= tours; i++) {
      e.push({ phase: "travail", nom, detail: "", duree: travail, bloc: "Intervalles", info: `Tour ${i}/${tours}` });
      if (repos > 0 && i < tours) e.push({ phase: "repos", nom: "Repos", detail: "", duree: repos, bloc: "Intervalles", info: `Tour ${i}/${tours}` });
    }
    return e;
  }

  // ------------------------------------------------------------------
  //  MOTEUR : basé sur l'heure réelle (reste juste même si l'écran saute)
  // ------------------------------------------------------------------
  class Minuteur {
    constructor(etapes, surMaj, surFin) {
      this.etapes = etapes; this.surMaj = surMaj; this.surFin = surFin;
      this.i = 0; this.enPause = true; this.ecoule = 0; this.debut = 0; this.totalAvant = 0;
      this.dernierEntier = null; this.timer = null; this.verrou = null;
    }
    get etape() { return this.etapes[this.i]; }
    get tempsEtape() { return this.ecoule + (this.enPause ? 0 : (performance.now() - this.debut) / 1000); }
    get restantEtape() { return Math.max(0, this.etape.duree - this.tempsEtape); }
    get dureeTotale() { return this.etapes.reduce((t, e) => t + e.duree, 0); }
    get tempsTotal() { return this.etapes.slice(0, this.i).reduce((t, e) => t + e.duree, 0) + Math.min(this.tempsEtape, this.etape.duree); }
    get prochaine() { return this.etapes[this.i + 1]; }

    demarrer() {
      if (!this.enPause) return;
      Sons.debloquer();
      if (this.i === 0 && this.ecoule === 0) this.annoncer();
      this.enPause = false; this.debut = performance.now();
      this.timer ||= setInterval(() => this.tick(), 200);
      this.garderEcran();
      this.surMaj(this);
    }
    pause() {
      if (this.enPause) return;
      this.ecoule = this.tempsEtape; this.enPause = true;
      this.surMaj(this);
    }
    basculer() { this.enPause ? this.demarrer() : this.pause(); }
    aller(n) {
      if (n < 0) n = 0;
      if (n >= this.etapes.length) return this.terminer();
      this.i = n; this.ecoule = 0; this.debut = performance.now(); this.dernierEntier = null;
      this.annoncer(); this.surMaj(this);
    }
    suivant() { this.aller(this.i + 1); }
    precedent() { this.aller(this.tempsEtape > 3 ? this.i : this.i - 1); }
    arreter() {
      clearInterval(this.timer); this.timer = null; this.enPause = true;
      this.verrou?.release?.().catch(() => {}); this.verrou = null;
      speechSynthesis?.cancel?.();
    }
    terminer() {
      this.arreter(); Sons.fin(); Sons.parler("Séance terminée. Bravo !");
      this.surFin?.(this);
    }
    tick() {
      if (this.enPause) return;
      const reste = this.restantEtape;
      const entier = Math.ceil(reste);
      if (entier !== this.dernierEntier) {
        if (entier <= 3 && entier >= 1 && this.etape.duree > 5) Sons.compteARebours();
        if (this.etape.long && R.rappelCardio && entier > 5 && entier % R.rappelCardio === 0 && entier !== this.etape.duree) {
          Sons.rappel(); Sons.parler(`Encore ${Math.round(entier / 60)} minutes`);
        }
        this.dernierEntier = entier;
      }
      if (reste <= 0) {
        this.i++;
        if (this.i >= this.etapes.length) { this.i = this.etapes.length - 1; return this.terminer(); }
        this.ecoule = 0; this.debut = performance.now(); this.dernierEntier = null;
        this.annoncer();
      }
      this.surMaj(this);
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
      // Empêche l'écran de se mettre en veille pendant la séance
      try { if ("wakeLock" in navigator && !this.verrou) this.verrou = await navigator.wakeLock.request("screen"); } catch (e) { /* non supporté */ }
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && window.Chrono.actif && !window.Chrono.actif.enPause) {
      window.Chrono.actif.verrou = null; window.Chrono.actif.garderEcran();
    }
  });

  const format = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, "0")}`; };

  window.Chrono = { R, Sons, construireEtapes, etapesIntervalles, Minuteur, format, typeBloc, actif: null };
})();
