// =====================================================================
//  INTERFACE DE L'APPLICATION (écrans, formulaires, graphiques)
// =====================================================================

(function () {
  const C = window.APP_CONFIG, P = window.Programme, DB = window.DB;
  const ecran = document.getElementById("ecran");
  const etat = { user: null, profil: null, pesees: [], seances: [], dateSport: null, lieuSport: null, graphes: [] };

  const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const JOURS_COURTS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
  const LIMITATIONS = { genoux: "Genoux", dos: "Dos", epaules: "Épaules", poignets: "Poignets" };
  const NIVEAUX = {
    sedentaire: "Sédentaire — je ne fais pas de sport",
    debutant: "Débutant — je marche / bouge un peu",
    intermediaire: "Intermédiaire — sport 1-2 fois/semaine",
    confirme: "Confirmé — sport régulier",
  };

  // ---------------- Petits outils ----------------
  const $ = (s) => ecran.querySelector(s);
  const $$ = (s) => [...ecran.querySelectorAll(s)];
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nb = (v, d = 1) => (v == null || isNaN(v) ? "—" : Number(v).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const signe = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + nb(Math.abs(v), d);
  const aujourdhui = () => P.iso(new Date());
  const dateFr = (s, opts = { day: "numeric", month: "short", year: "numeric" }) => new Date(s + "T12:00:00").toLocaleDateString("fr-FR", opts);
  const ajouterJours = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return P.iso(d); };
  const joursEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

  function toast(msg, ms = 2800) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
  }
  function detruireGraphes() { etat.graphes.forEach((g) => g.destroy()); etat.graphes = []; }

  // ---------------- Données calculées ----------------
  function points() {
    const p = etat.profil;
    const liste = [{ date: p.date_depart, poids: Number(p.poids_depart), depart: true }];
    etat.pesees.forEach((x) => { if (x.date !== p.date_depart) liste.push({ ...x, poids: Number(x.poids) }); });
    return liste.sort((a, b) => a.date.localeCompare(b.date));
  }
  function stats() {
    const p = etat.profil, pts = points();
    const dernier = pts[pts.length - 1];
    const depart = Number(p.poids_depart), objectif = Number(p.poids_objectif), actuel = dernier.poids;
    const perdu = depart - actuel;
    const semaines = Math.max(joursEntre(p.date_depart, dernier.date) / 7, 0);
    const rythme = semaines >= 1 ? perdu / semaines : null;
    const reste = actuel - objectif;
    const progression = depart > objectif ? Math.min(100, Math.max(0, (perdu / (depart - objectif)) * 100)) : 0;
    let dateObjectif = null;
    if (rythme > 0.05 && reste > 0) dateObjectif = ajouterJours(dernier.date, Math.round((reste / rythme) * 7));
    const imc = P.imc(actuel, p.taille_cm);
    return { pts, dernier, depart, objectif, actuel, perdu, pourcent: (perdu / depart) * 100, semaines, rythme, reste, progression, dateObjectif, imc, imcDepart: P.imc(depart, p.taille_cm) };
  }
  function prochainePesee() {
    const j = Number(etat.profil.jour_pesee ?? 1), auj = aujourdhui();
    const deja = etat.pesees.some((x) => x.date === auj);
    let d = auj;
    for (let i = 0; i < 8; i++) {
      const cand = ajouterJours(auj, i);
      if (new Date(cand + "T12:00:00").getDay() === j && !(i === 0 && deja)) { d = cand; break; }
    }
    return d;
  }
  function badges(s) {
    const liste = [];
    [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50].forEach((k) => { if (s.depart - k > s.objectif - 0.01) liste.push({ nom: `−${nb(k, k % 1 ? 1 : 0)} kg`, ok: s.perdu >= k }); });
    [5, 10, 15, 20].forEach((pc) => liste.push({ nom: `−${pc} % du poids`, ok: s.pourcent >= pc }));
    [40, 35, 30, 25].forEach((seuil) => { if (s.imcDepart >= seuil) liste.push({ nom: `IMC sous ${seuil}`, ok: s.imc < seuil }); });
    liste.push({ nom: "Objectif atteint 🏆", ok: s.reste <= 0 });
    return liste;
  }

  // ---------------- Navigation ----------------
  async function router() {
    detruireGraphes();
    if (!etat.user) return ecranConnexion();
    if (!etat.profil) return ecranProfil(true);
    const page = (location.hash || "#accueil").slice(1);
    document.querySelectorAll(".onglets a").forEach((a) => a.classList.toggle("actif", a.dataset.onglet === page));
    document.getElementById("onglets").hidden = false;
    window.scrollTo(0, 0);
    ({ accueil: ecranAccueil, poids: ecranPoids, sport: ecranSport, profil: () => ecranProfil(false) }[page] || ecranAccueil)();
  }
  window.addEventListener("hashchange", router);

  async function chargerDonnees() {
    etat.profil = await DB.lireProfil();
    if (etat.profil) [etat.pesees, etat.seances] = await Promise.all([DB.listerPesees(), DB.listerSeances()]);
  }

  // ================================================================
  //  CONNEXION
  // ================================================================
  function ecranConnexion(mode = "connexion") {
    document.getElementById("onglets").hidden = true;
    const peutCreer = C.inscriptionOuverte || DB.modeDemo;
    ecran.innerHTML = `
      <div class="connexion">
        <div class="centre"><div style="font-size:3rem">💪</div><h2>${esc(C.nomAppli)}</h2>
        <p class="doux">${mode === "inscription" ? "Crée ton compte" : "Connecte-toi pour suivre ta progression"}</p></div>
        ${DB.modeDemo ? `<div class="alerte">Mode démo : les données restent uniquement sur cet appareil. Renseigne Supabase dans <b>js/config.js</b> pour la vraie version en ligne.</div>` : ""}
        <form class="carte" id="f-cnx">
          <label>Adresse e-mail (identifiant)</label>
          <input type="email" name="email" autocomplete="username" required>
          <label>Mot de passe</label>
          <input type="password" name="mdp" autocomplete="${mode === "inscription" ? "new-password" : "current-password"}" minlength="6" required>
          <button class="bouton">${mode === "inscription" ? "Créer mon compte" : "Se connecter"}</button>
          <p class="rouge" id="err"></p>
        </form>
        <div class="centre">
          ${peutCreer ? `<button class="lien" id="bascule">${mode === "inscription" ? "J'ai déjà un compte" : "Créer un compte"}</button><br>` : ""}
          ${!DB.modeDemo && mode === "connexion" ? `<button class="lien" id="oubli">Mot de passe oublié ?</button>` : ""}
        </div>
      </div>`;
    $("#f-cnx").onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      try {
        etat.user = mode === "inscription" ? await DB.inscription(f.get("email"), f.get("mdp")) : await DB.connexion(f.get("email"), f.get("mdp"));
        await chargerDonnees();
        location.hash = "#accueil"; router();
      } catch (err) { $("#err").textContent = traduireErreur(err.message); }
    };
    $("#bascule") && ($("#bascule").onclick = () => ecranConnexion(mode === "inscription" ? "connexion" : "inscription"));
    $("#oubli") && ($("#oubli").onclick = async () => {
      const email = $("[name=email]").value;
      if (!email) return ($("#err").textContent = "Saisis d'abord ton adresse e-mail.");
      try { await DB.motDePasseOublie(email); toast("E-mail de réinitialisation envoyé."); } catch (err) { $("#err").textContent = err.message; }
    });
  }
  function traduireErreur(m) {
    if (/Invalid login/i.test(m)) return "Identifiant ou mot de passe incorrect.";
    if (/Email not confirmed/i.test(m)) return "Adresse e-mail pas encore confirmée (regarde tes e-mails).";
    if (/Signups not allowed/i.test(m)) return "Les inscriptions sont fermées : demande un compte à l'administrateur.";
    return m;
  }

  // ================================================================
  //  ACCUEIL
  // ================================================================
  function ecranAccueil() {
    const p = etat.profil, s = stats();
    const pesee = prochainePesee(), auj = aujourdhui();
    const seance = P.seanceDuJour(p, auj, s.actuel, etat.lieuSport || p.lieu);
    const faite = etat.seances.find((x) => x.date === auj && x.terminee);
    const bg = badges(s), gagnes = bg.filter((b) => b.ok), prochain = bg.find((b) => !b.ok);
    const rapide = s.rythme && s.rythme > C.rythmeMaxConseille;

    ecran.innerHTML = `
      <h2>Bonjour ${esc(p.prenom || "")} 👋</h2>
      <div class="carte mise-en-avant">
        <div class="doux">Perdu depuis le ${dateFr(p.date_depart)}</div>
        <div class="grand">${s.perdu >= 0 ? "−" : "+"}${nb(Math.abs(s.perdu))} kg</div>
        <div>${nb(s.pourcent)} % de ton poids de départ · ${Math.floor(s.semaines)} semaines</div>
        <div class="barre"><div style="width:${s.progression}%"></div></div>
        <div class="doux">${nb(s.progression, 0)} % du chemin vers ${nb(s.objectif)} kg · encore ${nb(Math.max(s.reste, 0))} kg</div>
      </div>

      <div class="grille">
        <div class="carte"><div class="doux">Poids actuel</div><div class="moyen">${nb(s.actuel)} kg</div><div class="doux">${dateFr(s.dernier.date, { day: "numeric", month: "short" })}</div></div>
        <div class="carte"><div class="doux">IMC</div><div class="moyen">${nb(s.imc)}</div><div class="doux">${P.classeImc(s.imc)}</div></div>
        <div class="carte"><div class="doux">Rythme moyen</div><div class="moyen">${s.rythme == null ? "—" : signe(-s.rythme, 2)} kg</div><div class="doux">par semaine</div></div>
        <div class="carte"><div class="doux">Objectif estimé</div><div class="moyen">${s.dateObjectif ? dateFr(s.dateObjectif, { month: "short", year: "numeric" }) : "—"}</div><div class="doux">au rythme actuel</div></div>
      </div>
      ${rapide ? `<div class="alerte" style="margin-top:12px">Ta perte moyenne dépasse ${nb(C.rythmeMaxConseille)} kg/semaine. C'est motivant, mais pense à en parler à ton médecin pour préserver ta masse musculaire.</div>` : ""}

      <div class="carte" style="margin-top:12px">
        ${pesee === auj && !etat.pesees.some((x) => x.date === auj)
          ? `<h3>⚖️ C'est le jour de la pesée !</h3><a class="bouton" href="#poids">Saisir mon poids</a>`
          : `<h3>⚖️ Prochaine pesée</h3><div>${dateFr(pesee, { weekday: "long", day: "numeric", month: "long" })}</div>`}
      </div>

      <div class="carte">
        <h3>💪 Aujourd'hui : ${esc(seance.titre)}</h3>
        <div class="doux">${seance.type === "repos" ? "Récupération" : `≈ ${seance.dureeEstimee} min · ${seance.lieu === "salle" ? "en salle" : "à la maison"} · niveau ${seance.nomNiveau}`}</div>
        ${faite ? `<p class="vert"><b>✓ Séance terminée, bravo !</b></p>` : `<a class="bouton" href="#sport">Voir la séance</a>`}
      </div>

      <div class="carte"><h3>📈 Évolution</h3><div class="graphe mini"><canvas id="g-mini"></canvas></div></div>

      <div class="carte">
        <h3>🏅 Étapes franchies (${gagnes.length})</h3>
        <div class="badges">${gagnes.map((b) => `<span class="badge gagne">${b.nom}</span>`).join("") || `<span class="doux">La première arrive vite !</span>`}</div>
        ${prochain ? `<p class="doux" style="margin-bottom:0">Prochaine étape : <b>${prochain.nom}</b></p>` : ""}
      </div>`;
    dessinerGraphe("g-mini", s, true);
  }

  // ================================================================
  //  POIDS
  // ================================================================
  function ecranPoids() {
    const p = etat.profil, s = stats();
    const lignes = s.pts.map((pt, i) => {
      const prec = s.pts[i - 1];
      const sem = Math.floor(joursEntre(p.date_depart, pt.date) / 7);
      const dSem = prec ? pt.poids - prec.poids : 0;
      const dDep = pt.poids - s.depart;
      return `<tr>
        <td>${pt.depart ? "Départ" : "S" + sem}<br><span class="doux">${dateFr(pt.date, { day: "2-digit", month: "2-digit", year: "2-digit" })}</span></td>
        <td><b>${nb(pt.poids)}</b>${pt.tour_taille ? `<br><span class="doux">${nb(pt.tour_taille, 0)} cm</span>` : ""}</td>
        <td class="${dSem < 0 ? "vert" : dSem > 0 ? "rouge" : ""}">${prec ? signe(dSem) : "—"}</td>
        <td class="${dDep < 0 ? "vert" : dDep > 0 ? "rouge" : ""}">${pt.depart ? "—" : signe(dDep) + `<br><span class="doux">${signe((dDep / s.depart) * 100)} %</span>`}</td>
        <td>${nb(P.imc(pt.poids, p.taille_cm))}</td>
        <td>${pt.depart ? "" : `<button class="lien" data-suppr="${pt.id}" aria-label="Supprimer">🗑</button>`}</td>
      </tr>`;
    }).reverse().join("");

    ecran.innerHTML = `
      <h2>Nouvelle pesée</h2>
      <form class="carte" id="f-pesee">
        <div class="ligne">
          <div><label>Date</label><input type="date" name="date" value="${aujourdhui()}" max="${aujourdhui()}" required></div>
          <div><label>Poids (kg)</label><input type="number" name="poids" step="0.1" min="30" max="400" inputmode="decimal" required placeholder="${nb(s.actuel)}"></div>
        </div>
        <label>Tour de taille (cm) — facultatif</label>
        <input type="number" name="tour_taille" step="0.5" min="40" max="250" inputmode="decimal">
        <button class="bouton">Enregistrer</button>
        <p class="doux" style="margin-bottom:0">Jour de pesée : <b>${JOURS[p.jour_pesee ?? 1].toLowerCase()}</b>, le matin à jeun après être passé aux toilettes, pour comparer ce qui est comparable. Modifiable dans Profil.</p>
      </form>

      <h2>Courbe</h2>
      <div class="carte"><div class="graphe"><canvas id="g-poids"></canvas></div></div>

      <h2>Historique semaine par semaine</h2>
      <div class="carte tableau">
        <table>
          <thead><tr><th>Sem.</th><th>Poids</th><th>vs sem.<br>préc.</th><th>vs<br>départ</th><th>IMC</th><th></th></tr></thead>
          <tbody>${lignes}</tbody>
        </table>
      </div>`;
    dessinerGraphe("g-poids", s, false);

    $("#f-pesee").onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const d = { date: f.get("date"), poids: Number(f.get("poids")) };
      if (f.get("tour_taille")) d.tour_taille = Number(f.get("tour_taille"));
      try {
        await DB.ajouterPesee(d);
        etat.pesees = await DB.listerPesees();
        const ecart = s.actuel - d.poids;
        toast(ecart > 0 ? `Bravo ! −${nb(ecart)} kg depuis la dernière pesée 🎉` : ecart < 0 ? "Pesée enregistrée. Une semaine ne fait pas la tendance, on continue 💪" : "Pesée enregistrée.");
        router();
      } catch (err) { toast("Erreur : " + err.message); }
    };
    $$("[data-suppr]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Supprimer cette pesée ?")) return;
      await DB.supprimerPesee(b.dataset.suppr);
      etat.pesees = await DB.listerPesees(); router();
    }));
  }

  function dessinerGraphe(id, s, mini) {
    if (!window.Chart) return;
    const css = getComputedStyle(document.documentElement);
    const coul = css.getPropertyValue("--principal").trim(), doux = css.getPropertyValue("--doux").trim(), bord = css.getPropertyValue("--bord").trim();
    const data = s.pts.map((p) => ({ x: new Date(p.date + "T12:00:00").getTime(), y: p.poids }));
    const debut = data[0].x, fin = Math.max(data[data.length - 1].x, s.dateObjectif && !mini ? Math.min(new Date(s.dateObjectif).getTime(), data[data.length - 1].x + 120 * 864e5) : 0);
    const datasets = [{ label: "Poids", data, borderColor: coul, backgroundColor: coul + "22", fill: true, tension: 0.25, pointRadius: mini ? 0 : 4, borderWidth: 3 }];
    if (!mini) {
      datasets.push({ label: "Objectif", data: [{ x: debut, y: s.objectif }, { x: fin, y: s.objectif }], borderColor: "#f59e0b", borderDash: [6, 6], pointRadius: 0, borderWidth: 2 });
      if (s.rythme > 0.05 && fin > data[data.length - 1].x) {
        const der = data[data.length - 1];
        datasets.push({ label: "Tendance", data: [der, { x: fin, y: der.y - s.rythme * ((fin - der.x) / (7 * 864e5)) }], borderColor: doux, borderDash: [3, 4], pointRadius: 0, borderWidth: 1.5 });
      }
    }
    const g = new Chart(document.getElementById(id), {
      type: "line",
      data: { datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 600 },
        plugins: { legend: { display: !mini, labels: { color: doux, boxWidth: 12 } }, tooltip: { callbacks: { title: (it) => new Date(it[0].parsed.x).toLocaleDateString("fr-FR"), label: (it) => `${it.dataset.label} : ${nb(it.parsed.y)} kg` } } },
        scales: {
          x: { type: "linear", min: debut, max: fin, grid: { color: bord }, ticks: { color: doux, maxTicksLimit: mini ? 4 : 6, callback: (v) => new Date(v).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) } },
          y: { grid: { color: bord }, ticks: { color: doux, callback: (v) => v + " kg" }, suggestedMin: mini ? undefined : s.objectif - 2 },
        },
      },
    });
    etat.graphes.push(g);
  }

  // ================================================================
  //  SPORT
  // ================================================================
  function ecranSport() {
    const p = etat.profil, s = stats();
    etat.dateSport ||= aujourdhui();
    etat.lieuSport ||= sessionStorage.getItem("lieuSport") || p.lieu || "maison";
    const date = etat.dateSport, auj = aujourdhui();
    const enreg = etat.seances.find((x) => x.date === date);
    const seance = enreg?.terminee && enreg.contenu ? enreg.contenu : P.seanceDuJour(p, date, s.actuel, etat.lieuSport);

    // Semaine (lundi -> dimanche) contenant la date choisie
    const d = new Date(date + "T12:00:00"), decal = (d.getDay() + 6) % 7;
    const lundi = ajouterJours(date, -decal);
    const jours = [...Array(7)].map((_, i) => ajouterJours(lundi, i));
    const joursSport = p.jours_sport || [1, 3, 5];
    const faitesSemaine = etat.seances.filter((x) => x.terminee && x.date >= lundi && x.date <= jours[6]);
    const minutesSemaine = faitesSemaine.reduce((t, x) => t + (x.duree_min || 0), 0);
    const cocheKey = "coches_" + date;
    const coches = new Set(JSON.parse(localStorage.getItem(cocheKey) || "[]"));
    let n = 0;

    ecran.innerHTML = `
      <div class="segment" style="margin-top:6px">
        <button data-lieu="maison" class="${etat.lieuSport === "maison" ? "actif" : ""}">🏠 Maison</button>
        <button data-lieu="salle" class="${etat.lieuSport === "salle" ? "actif" : ""}">🏋️ Salle</button>
      </div>

      <div class="ligne" style="margin:12px 0 6px">
        <button class="bouton petit secondaire" data-sem="-7" style="flex:none">‹</button>
        <div class="centre doux">Semaine du ${dateFr(lundi, { day: "numeric", month: "long" })}</div>
        <button class="bouton petit secondaire" data-sem="7" style="flex:none">›</button>
      </div>
      <div class="semaine">${jours.map((j) => {
        const jd = new Date(j + "T12:00:00").getDay();
        const fait = etat.seances.some((x) => x.date === j && x.terminee);
        return `<div class="jour ${j === auj ? "aujourdhui" : ""} ${j === date ? "choisi" : ""} ${fait ? "fait" : ""}" data-jour="${j}">
          ${JOURS_COURTS[jd]}<b>${joursSport.includes(jd) ? "💪" : "·"}</b></div>`;
      }).join("")}</div>
      <p class="doux centre">${faitesSemaine.length}/${joursSport.length} séances · ${minutesSemaine} min cette semaine</p>

      <div class="carte">
        <h3>${esc(seance.titre)} — ${dateFr(date, { weekday: "long", day: "numeric", month: "long" })}</h3>
        <div class="doux">${seance.type === "repos" ? "Jour de récupération" : `≈ ${seance.dureeEstimee} min · niveau ${seance.nomNiveau} · semaine ${seance.semaine}`}</div>
        ${(seance.conseils || []).map((c) => `<div class="info" style="margin:10px 0 0">${esc(c)}</div>`).join("")}
      </div>

      ${seance.blocs.map((b) => `
        <div class="carte">
          <h3>${esc(b.titre)}</h3>
          ${b.items.map((it) => { const k = "e" + n++; return `
            <div class="exo ${coches.has(k) ? "coche" : ""}">
              ${seance.type !== "repos" ? `<input type="checkbox" data-k="${k}" ${coches.has(k) ? "checked" : ""}>` : ""}
              <div><div class="nom">${esc(it.nom)}</div><div class="detail">${esc(it.detail)}</div><div class="consigne">${esc(it.consigne)}</div></div>
            </div>`; }).join("")}
          ${b.note ? `<p class="doux" style="margin-bottom:0">💡 ${esc(b.note)}</p>` : ""}
        </div>`).join("")}

      ${seance.type === "repos" ? "" : enreg?.terminee ? `
        <div class="carte centre"><p class="vert"><b>✓ Séance validée</b></p>
        <p class="doux">Ressenti : ${["", "😴 trop facile", "🙂 facile", "😊 bien", "😅 dur", "🥵 trop dur"][enreg.ressenti] || "—"} · ${enreg.duree_min || "?"} min</p>
        <button class="lien" id="refaire">Modifier</button></div>` : date > auj ? "" : `
        <form class="carte" id="f-fin">
          <h3>Terminer la séance</h3>
          <label>Comment c'était ?</label>
          <div class="ressenti">${["😴", "🙂", "😊", "😅", "🥵"].map((e, i) => `<button type="button" data-r="${i + 1}">${e}</button>`).join("")}</div>
          <div class="ressenti-legende"><span>Trop facile</span><span>Parfait</span><span>Trop dur</span></div>
          <label class="puce" style="margin-top:12px"><input type="checkbox" name="douleur"><span>⚠️ J'ai ressenti une douleur articulaire</span></label>
          <div class="ligne">
            <div><label>Durée réelle (min)</label><input type="number" name="duree" value="${seance.dureeEstimee}" min="1" max="300" inputmode="numeric"></div>
          </div>
          <label>Note (facultatif)</label><input name="note" placeholder="Ex : 12 kg à la presse">
          <button class="bouton">Valider la séance</button>
        </form>`}

      <div class="alerte">
        <b>Sécurité :</b> arrête immédiatement et consulte en cas de douleur dans la poitrine, malaise, vertige, palpitations ou essoufflement inhabituel.
        Avec un IMC ≥ 35, la HAS conseille un avis médical avant les efforts intenses.
      </div>`;

    $$("[data-lieu]").forEach((b) => (b.onclick = () => { etat.lieuSport = b.dataset.lieu; sessionStorage.setItem("lieuSport", b.dataset.lieu); router(); }));
    $$("[data-jour]").forEach((b) => (b.onclick = () => { etat.dateSport = b.dataset.jour; router(); }));
    $$("[data-sem]").forEach((b) => (b.onclick = () => { etat.dateSport = ajouterJours(date, Number(b.dataset.sem)); router(); }));
    $$("[data-k]").forEach((c) => (c.onchange = () => {
      c.checked ? coches.add(c.dataset.k) : coches.delete(c.dataset.k);
      localStorage.setItem(cocheKey, JSON.stringify([...coches]));
      c.closest(".exo").classList.toggle("coche", c.checked);
    }));
    $("#refaire") && ($("#refaire").onclick = async () => {
      await DB.enregistrerSeance({ ...enreg, terminee: false });
      etat.seances = await DB.listerSeances(); router();
    });

    const f = $("#f-fin");
    if (f) {
      let ressenti = null;
      $$("[data-r]").forEach((b) => (b.onclick = () => { ressenti = Number(b.dataset.r); $$("[data-r]").forEach((x) => x.classList.toggle("actif", x === b)); }));
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (!ressenti) return toast("Choisis ton ressenti 🙂");
        const fd = new FormData(f);
        const { id, user_id, ...base } = enreg || {};
        await DB.enregistrerSeance({ ...base, date, lieu: etat.lieuSport, type: seance.type, contenu: seance, terminee: true, ressenti, douleur: !!fd.get("douleur"), duree_min: Number(fd.get("duree")) || null, note: fd.get("note") || null });
        etat.seances = await DB.listerSeances();
        localStorage.removeItem(cocheKey);
        await ajusterNiveau(date, !!fd.get("douleur"));
        router();
      };
    }
  }

  async function ajusterNiveau(date, douleur) {
    const p = etat.profil;
    const delta = P.ajustementPalier(etat.seances, p);
    const avant = P.niveauEffectif(p);
    if (delta) {
      const nouveau = { ...p, palier: (p.palier || 0) + delta, palier_maj: date };
      if (P.niveauEffectif(nouveau) !== avant) {
        etat.profil = await DB.enregistrerProfil({ palier: nouveau.palier, palier_maj: date });
        return toast(delta > 0 ? `🚀 Tu progresses ! Passage au niveau « ${P.NOMS_NIVEAU[avant + 1]} ».` : `On lève le pied : niveau « ${P.NOMS_NIVEAU[avant - 1]} » pour récupérer.`, 4500);
      }
    }
    toast(douleur ? "Séance enregistrée. Si la douleur persiste, parles-en à un médecin ou kiné." : "Séance enregistrée, bravo ! 💪");
  }

  // ================================================================
  //  PROFIL (sert aussi de 1re connexion)
  // ================================================================
  function ecranProfil(premiere) {
    const p = etat.profil || { jour_pesee: 1, niveau: "sedentaire", lieu: "maison", jours_sport: [1, 3, 5], duree_seance: 45, limitations: [], materiel_maison: ["chaise", "exterieur"], materiel_salle: ["velo", "tapis_course", "elliptique", "presse", "chest_press", "tirage_vertical", "rowing_machine", "halteres", "exterieur"] };
    document.getElementById("onglets").hidden = premiere;
    const coche = (liste, v) => ((liste || []).includes(v) ? "checked" : "");
    const puces = (nom, options, valeurs, type = "checkbox") => `<div class="puces">${options.map(([v, l]) =>
      `<label class="puce"><input type="${type}" name="${nom}" value="${v}" ${type === "radio" ? (String(valeurs) === String(v) ? "checked" : "") : coche(valeurs, v)}><span>${l}</span></label>`).join("")}</div>`;
    const matos = (lieu, valeurs) => puces("materiel_" + lieu, window.MATERIEL.filter((m) => m.lieux.includes(lieu)).map((m) => [m.id, m.nom]), valeurs);
    const ordreJours = [1, 2, 3, 4, 5, 6, 0];

    ecran.innerHTML = `
      ${premiere ? `<h2>Bienvenue ! 👋</h2><p class="doux" style="margin:0 4px 12px">Quelques informations pour personnaliser ton suivi et ton programme. Tout reste modifiable ensuite.</p>` : `<h2>Mon profil</h2>`}
      <form id="f-profil">
        <div class="carte">
          <h3>Moi</h3>
          <label>Prénom</label><input name="prenom" value="${esc(p.prenom)}" required>
          <div class="ligne">
            <div><label>Sexe</label><select name="sexe"><option value="homme" ${p.sexe === "homme" ? "selected" : ""}>Homme</option><option value="femme" ${p.sexe === "femme" ? "selected" : ""}>Femme</option></select></div>
            <div><label>Date de naissance</label><input type="date" name="date_naissance" value="${p.date_naissance || ""}"></div>
          </div>
          <label>Taille (cm)</label><input type="number" name="taille_cm" min="100" max="250" value="${p.taille_cm || ""}" inputmode="numeric" required>
        </div>

        <div class="carte">
          <h3>Poids</h3>
          <div class="ligne">
            <div><label>Poids au départ (kg)</label><input type="number" name="poids_depart" step="0.1" value="${p.poids_depart || ""}" inputmode="decimal" required></div>
            <div><label>Date de départ</label><input type="date" name="date_depart" value="${p.date_depart || aujourdhui()}" max="${aujourdhui()}" required></div>
          </div>
          ${premiere ? `<label>Poids actuel (kg) — si tu as déjà commencé</label><input type="number" name="poids_actuel" step="0.1" inputmode="decimal">` : ""}
          <label>Objectif de poids (kg)</label><input type="number" name="poids_objectif" step="0.1" value="${p.poids_objectif || ""}" inputmode="decimal" required>
          <p class="doux" id="aide-objectif"></p>
          <label>Jour de pesée</label>
          ${puces("jour_pesee", ordreJours.map((j) => [j, JOURS_COURTS[j]]), p.jour_pesee, "radio")}
        </div>

        <div class="carte">
          <h3>Condition physique</h3>
          <label>Niveau actuel</label>
          <select name="niveau">${Object.entries(NIVEAUX).map(([v, l]) => `<option value="${v}" ${p.niveau === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <label>Zones sensibles / douleurs (le programme les ménage)</label>
          ${puces("limitations", Object.entries(LIMITATIONS), p.limitations)}
        </div>

        <div class="carte">
          <h3>Programme sportif</h3>
          <label>Lieu habituel</label>
          ${puces("lieu", [["maison", "🏠 Maison"], ["salle", "🏋️ Salle"]], p.lieu, "radio")}
          <label>Jours de sport</label>
          ${puces("jours_sport", ordreJours.map((j) => [j, JOURS_COURTS[j]]), p.jours_sport)}
          <label>Durée maximale d'une séance</label>
          ${puces("duree_seance", [[30, "30 min"], [45, "45 min"], [60, "60 min"], [75, "75 min"]], p.duree_seance, "radio")}
        </div>

        <div class="carte"><h3>🏠 Matériel à la maison</h3>${matos("maison", p.materiel_maison)}</div>
        <div class="carte"><h3>🏋️ Matériel en salle</h3>${matos("salle", p.materiel_salle)}</div>

        <button class="bouton">${premiere ? "C'est parti !" : "Enregistrer"}</button>
      </form>

      ${premiere ? `<button class="lien" id="deco">Se déconnecter</button>` : `
        <h2>Compte</h2>
        <div class="carte">
          <div class="doux">Connecté : <b>${esc(etat.user.email)}</b>${DB.modeDemo ? " (mode démo)" : ""}</div>
          <div class="doux">Niveau du programme : <b>${P.NOMS_NIVEAU[P.niveauEffectif(p)]}</b> (s'ajuste à ton ressenti)</div>
          <label>Nouveau mot de passe</label><input type="password" id="nv-mdp" minlength="6" autocomplete="new-password">
          <button class="bouton secondaire" id="chg-mdp">Changer le mot de passe</button>
          <button class="bouton secondaire" id="export">Exporter mes pesées (CSV)</button>
          <button class="bouton danger" id="deco">Se déconnecter</button>
        </div>`}`;

    const majAide = () => {
      const t = Number($("[name=taille_cm]").value), d = Number($("[name=poids_depart]").value);
      if (!t || !d) return ($("#aide-objectif").textContent = "");
      const pour = (imc) => nb(imc * (t / 100) ** 2);
      $("#aide-objectif").innerHTML = `Repères : −10 % du départ = <b>${nb(d * 0.9)} kg</b> (1re étape conseillée) · IMC 30 = <b>${pour(30)} kg</b> · IMC 25 = <b>${pour(25)} kg</b>`;
    };
    ["taille_cm", "poids_depart"].forEach((n) => $(`[name=${n}]`).addEventListener("input", majAide));
    majAide();

    $("#f-profil").onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const liste = (n) => f.getAll(n);
      const d = {
        prenom: f.get("prenom").trim(), sexe: f.get("sexe"), date_naissance: f.get("date_naissance") || null,
        taille_cm: Number(f.get("taille_cm")), poids_depart: Number(f.get("poids_depart")), date_depart: f.get("date_depart"),
        poids_objectif: Number(f.get("poids_objectif")), jour_pesee: Number(f.get("jour_pesee") ?? 1),
        niveau: f.get("niveau"), limitations: liste("limitations"), lieu: f.get("lieu") || "maison",
        jours_sport: liste("jours_sport").map(Number), duree_seance: Number(f.get("duree_seance") || 45),
        materiel_maison: liste("materiel_maison"), materiel_salle: liste("materiel_salle"),
      };
      if (!d.jours_sport.length) return toast("Choisis au moins un jour de sport.");
      if (d.poids_objectif >= d.poids_depart) return toast("L'objectif doit être inférieur au poids de départ.");
      if (premiere) { d.programme_debut = aujourdhui(); d.palier = 0; }
      try {
        etat.profil = await DB.enregistrerProfil(d);
        const actuel = Number(f.get("poids_actuel"));
        if (premiere && actuel && d.date_depart !== aujourdhui()) await DB.ajouterPesee({ date: aujourdhui(), poids: actuel });
        await chargerDonnees();
        toast(premiere ? "Profil créé, c'est parti ! 🚀" : "Profil enregistré ✓");
        location.hash = "#accueil"; router();
      } catch (err) { toast("Erreur : " + err.message); }
    };
    $("#deco").onclick = async () => { await DB.deconnexion(); Object.assign(etat, { user: null, profil: null, pesees: [], seances: [] }); location.hash = ""; router(); };
    $("#chg-mdp") && ($("#chg-mdp").onclick = async () => {
      const v = $("#nv-mdp").value;
      if (v.length < 6) return toast("6 caractères minimum.");
      try { await DB.changerMotDePasse(v); $("#nv-mdp").value = ""; toast("Mot de passe modifié ✓"); } catch (err) { toast(err.message); }
    });
    $("#export") && ($("#export").onclick = () => {
      const csv = "date;poids;tour_taille\n" + points().map((x) => `${x.date};${String(x.poids).replace(".", ",")};${x.tour_taille ?? ""}`).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
      a.download = "mes-pesees.csv"; a.click();
    });
  }

  // ---------------- Démarrage ----------------
  async function demarrer() {
    document.getElementById("titre-appli").textContent = C.nomAppli;
    document.title = C.nomAppli;
    document.getElementById("badge-demo").hidden = !DB.modeDemo;
    DB.surChangementAuth((evt) => {
      if (evt === "PASSWORD_RECOVERY") { location.hash = "#profil"; setTimeout(() => toast("Choisis ton nouveau mot de passe dans la section Compte.", 5000), 500); }
    });
    try {
      etat.user = await DB.utilisateur();
      if (etat.user) await chargerDonnees();
    } catch (err) { console.error(err); toast("Connexion impossible : " + err.message, 5000); }
    if (/access_token|type=recovery/.test(location.hash)) history.replaceState(null, "", location.pathname + "#profil");
    router();
  }
  demarrer();
})();
