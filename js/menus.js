// =====================================================================
//  ONGLET MENUS : questionnaire de préférences, puis (étapes suivantes)
//  planning de la semaine, placard et liste de courses.
//  Les réponses sont rangées dans profils.pref_repas (un seul champ).
// =====================================================================

(function () {
  const A = () => window.AppAPI;

  // ---------------- Listes du questionnaire ----------------
  const REGIMES = [
    ["tout", "Je mange de tout"],
    ["flexi", "Peu de viande"],
    ["pesco", "Poisson mais pas de viande"],
    ["vegetarien", "Végétarien"],
    ["vegan", "Végétalien (vegan)"],
  ];
  const EXCLUSIONS = [["porc", "Sans porc"], ["alcool", "Sans alcool (même en cuisine)"], ["halal", "Viande halal"], ["boeuf", "Sans bœuf"]];
  // Les 14 allergènes à déclaration obligatoire (règlement européen INCO)
  const ALLERGIES = [
    ["gluten", "Gluten"], ["lait", "Lait / lactose"], ["oeufs", "Œufs"], ["arachides", "Arachides"],
    ["fruits_coque", "Fruits à coque"], ["soja", "Soja"], ["poissons", "Poissons"], ["crustaces", "Crustacés"],
    ["mollusques", "Mollusques"], ["celeri", "Céleri"], ["moutarde", "Moutarde"], ["sesame", "Sésame"],
    ["sulfites", "Sulfites"], ["lupin", "Lupin"],
  ];
  const DEGOUTS = [
    ["poisson", "Poisson"], ["fruits_mer", "Fruits de mer"], ["abats", "Abats"], ["champignons", "Champignons"],
    ["poivrons", "Poivrons"], ["oignons", "Oignons"], ["ail", "Ail"], ["courgettes", "Courgettes"],
    ["aubergines", "Aubergines"], ["brocolis", "Brocolis"], ["chou_fleur", "Chou-fleur"], ["choux", "Choux / choux de Bruxelles"],
    ["epinards", "Épinards"], ["betterave", "Betterave"], ["legumineuses", "Lentilles, pois chiches, haricots"],
    ["tofu", "Tofu"], ["fromage_fort", "Fromages forts"], ["olives", "Olives"], ["avocat", "Avocat"],
    ["coriandre", "Coriandre"], ["piment", "Plats épicés"], ["quinoa", "Quinoa / boulgour"],
  ];
  const CUISINES = [
    ["francaise", "Française / familiale"], ["italienne", "Italienne"], ["mediterraneenne", "Méditerranéenne"],
    ["orientale", "Orientale / maghrébine"], ["asiatique", "Asiatique"], ["indienne", "Indienne"],
    ["mexicaine", "Mexicaine"], ["americaine", "Burgers / américaine"],
  ];
  const PETIT_DEJ = [["sucre", "Sucré"], ["sale", "Salé"], ["les_deux", "Les deux"], ["aucun", "Je n'en prends pas"]];
  const DEJEUNER = [["maison", "À la maison"], ["gamelle", "Gamelle au travail"], ["dehors", "Cantine / resto (pas à prévoir)"]];
  const TEMPS = [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 h et +"]];
  const NIVEAUX = [["debutant", "Débutant"], ["alaise", "À l'aise"], ["passionne", "Passionné"]];
  const MATERIEL = [
    ["plaques", "Plaques"], ["four", "Four"], ["micro_ondes", "Micro-ondes"], ["airfryer", "Airfryer"],
    ["multicuiseur", "Multicuiseur (Cookeo…)"], ["mixeur", "Mixeur / blender"], ["barbecue", "Barbecue / plancha"],
  ];
  const PAR_DEFAUT = {
    regime: "tout", exclusions: [], allergies: [], degouts: [], degouts_autres: "", cuisines: ["francaise", "italienne"],
    aime_autres: "", petit_dej: "sucre", dejeuner: "maison", collation: true, restes: true,
    temps_semaine: 30, temps_weekend: 60, niveau: "alaise", materiel: ["plaques", "four", "micro_ondes"],
    personnes: 1, budget: null,
  };
  // Part de l'objectif du jour pour chaque repas (repères courants : 25 / 35 / 30 / 10 %)
  const PARTS = { petit_dej: 25, dejeuner: 35, diner: 30, collation: 10 };
  const NOMS_REPAS = { petit_dej: "Petit-déjeuner", dejeuner: "Déjeuner", diner: "Dîner", collation: "Collation" };

  const libelle = (liste, v) => (liste.find(([k]) => String(k) === String(v)) || [, v])[1];
  const libelles = (liste, vals) => (vals || []).map((v) => libelle(liste, v));
  const dispo = () => A().DB.modeDemo || (A().etat.profil && "pref_repas" in A().etat.profil);
  const prefs = () => A().etat.profil?.pref_repas || null;

  // ---------------- Répartition des calories ----------------
  function repasPrevus(pr) {
    const l = [];
    if (pr.petit_dej !== "aucun") l.push("petit_dej");
    l.push("dejeuner", "diner");
    if (pr.collation) l.push("collation");
    return l;
  }
  function repartition(pr) {
    const { etat, stats } = A();
    const total = window.Calories.objectif(etat.profil, stats().actuel).valeur;
    const l = repasPrevus(pr);
    const somme = l.reduce((s, r) => s + PARTS[r], 0);
    // sans petit-déj ou sans collation, leur part est redistribuée sur les autres repas
    return { total, repas: l.map((r) => ({ id: r, nom: NOMS_REPAS[r], kcal: Math.round((total * PARTS[r]) / somme / 10) * 10 })) };
  }

  // ---------------- Écran principal ----------------
  function afficher() {
    const { ecran, esc, nb } = A();
    if (!dispo()) {
      ecran.innerHTML = `<h2 class="titre-ico">${I("chef-hat", 24)} Menus</h2>
        <div class="alerte">Les menus demandent la mise à jour SQL : relance <b>installation.sql</b> dans Supabase (SQL Editor › New query › Run), puis recharge l'appli.</div>`;
      return;
    }
    const pr = prefs();
    if (!pr) {
      ecran.innerHTML = `<h2 class="titre-ico">${I("chef-hat", 24)} Menus</h2>
        <div class="carte">
          <h3 style="margin-top:0">Des menus pour toute la semaine</h3>
          <p>L'appli va te proposer chaque repas de la semaine, à la bonne quantité de calories, avec ce que tu aimes et ce que tu as déjà chez toi. Elle fera aussi la liste de courses avec un budget.</p>
          <p class="doux">Pour commencer, quelques questions sur tes goûts (2 minutes). Tout reste modifiable ensuite.</p>
          <a class="bouton" href="#menus-questionnaire">Répondre au questionnaire</a>
        </div>
        ${blocsAVenir()}`;
      return;
    }
    const rep = repartition(pr);
    const contraintes = [
      libelle(REGIMES, pr.regime),
      ...libelles(EXCLUSIONS, pr.exclusions),
      pr.allergies?.length ? "Allergies : " + libelles(ALLERGIES, pr.allergies).join(", ") : null,
    ].filter(Boolean);
    const degouts = [...libelles(DEGOUTS, pr.degouts), pr.degouts_autres].filter(Boolean);
    ecran.innerHTML = `<h2 class="titre-ico">${I("chef-hat", 24)} Menus</h2>
      <div class="carte">
        <h3 class="titre-ico" style="margin-top:0">${I("flame")} Tes calories par repas</h3>
        <p class="doux" style="margin-top:0">Objectif du jour : <b>${nb(rep.total, 0)} kcal</b> (hors sport). Les menus seront calés sur ces repères :</p>
        ${rep.repas.map((r) => `<div class="ligne" style="justify-content:space-between;margin:4px 0"><span>${r.nom}</span><b>≈ ${nb(r.kcal, 0)} kcal</b></div>`).join("")}
        ${pr.restes ? `<p class="doux" style="margin-bottom:0">Le dîner pourra être cuisiné en double pour le ${pr.dejeuner === "gamelle" ? "repas de midi au travail" : "déjeuner"} du lendemain.</p>` : ""}
      </div>
      <div class="carte">
        <div class="ligne" style="justify-content:space-between;align-items:center">
          <h3 class="titre-ico" style="margin:0">${I("settings")} Mes préférences</h3>
          <a class="bouton petit secondaire" href="#menus-questionnaire" style="flex:none">Modifier</a>
        </div>
        <p style="margin-bottom:4px"><b>Régime :</b> ${esc(contraintes.join(" · "))}</p>
        <p style="margin:4px 0"><b>J'évite :</b> ${degouts.length ? esc(degouts.join(", ")) : "rien de spécial"}</p>
        <p style="margin:4px 0"><b>J'aime :</b> ${esc([...libelles(CUISINES, pr.cuisines), pr.aime_autres].filter(Boolean).join(", ") || "—")}</p>
        <p style="margin:4px 0"><b>Cuisine :</b> ${libelle(TEMPS, pr.temps_semaine)} en semaine, ${libelle(TEMPS, pr.temps_weekend)} le week-end · ${esc(libelles(MATERIEL, pr.materiel).join(", ") || "pas de matériel")}</p>
        <p style="margin:4px 0 0"><b>Foyer :</b> ${pr.personnes} personne${pr.personnes > 1 ? "s" : ""}${pr.budget ? ` · budget ${nb(pr.budget, 0)} € par semaine` : " · pas de budget fixé"}</p>
      </div>
      ${blocsAVenir()}`;
  }

  function blocsAVenir() {
    const bloc = (ico, titre, texte) => `<div class="menu-ligne" style="opacity:.75">
        <span class="menu-icone" aria-hidden="true">${I(ico, 22)}</span>
        <span style="flex:1"><b>${titre}</b><br><span class="doux">${texte}</span></span>
        <span class="badge prochain">Bientôt</span>
      </div>`;
    return `<h3 style="margin:18px 4px 8px">Prochainement</h3>
      <nav class="menu-profil">
        ${bloc("calendar-week", "Ma semaine", "Tous les repas de la semaine, aux bonnes calories")}
        ${bloc("fridge", "Mon placard", "Ce que tu as déjà à la maison")}
        ${bloc("shopping-cart", "Mes courses", "La liste par rayon, avec le prix estimé")}
      </nav>`;
  }

  // ---------------- Questionnaire ----------------
  // depuis Menus : une question par page (Suivant / Précédent)
  // depuis Profil : tout sur une page
  function questionnaire(depuisProfil) {
    const { ecran, $, $$, esc, toast, DB, etat } = A();
    if (!dispo()) { location.hash = "#menus"; return; }
    const pr = { ...PAR_DEFAUT, ...(prefs() || {}) };
    const coche = (vals, v) => ((vals || []).map(String).includes(String(v)) ? "checked" : "");
    const puces = (nom, options, valeurs, type = "checkbox") => `<div class="puces">${options.map(([v, l]) =>
      `<label class="puce"><input type="${type}" name="${nom}" value="${v}" ${type === "radio" ? (String(valeurs) === String(v) ? "checked" : "") : coche(valeurs, v)}><span>${l}</span></label>`).join("")}</div>`;

    const etapes = [
      { ico: "chef-hat", titre: "Ton alimentation", html: `
        <label>Ce que tu manges</label>${puces("regime", REGIMES, pr.regime, "radio")}
        <label>Autres règles</label>${puces("exclusions", EXCLUSIONS, pr.exclusions)}` },
      { ico: "alert-triangle", titre: "Allergies et intolérances", html: `
        <p class="doux" style="margin-top:0">Ce que tu ne peux <b>pas</b> manger. Ces aliments ne seront jamais proposés.</p>
        ${puces("allergies", ALLERGIES, pr.allergies)}` },
      { ico: "thumb-down", titre: "Ce que tu n'aimes pas", html: `
        <p class="doux" style="margin-top:0">Ces aliments seront évités autant que possible.</p>
        ${puces("degouts", DEGOUTS, pr.degouts)}
        <label>Autre chose ?</label><input name="degouts_autres" value="${esc(pr.degouts_autres)}" placeholder="ex. : céleri, navets, petits pois">` },
      { ico: "star", titre: "Ce que tu aimes", html: `
        <label>Les cuisines que tu aimes</label>${puces("cuisines", CUISINES, pr.cuisines)}
        <label>Des plats ou aliments préférés ?</label><input name="aime_autres" value="${esc(pr.aime_autres)}" placeholder="ex. : poulet, gratins, pâtes, curry">
        <label>Au petit-déjeuner</label>${puces("petit_dej", PETIT_DEJ, pr.petit_dej, "radio")}` },
      { ico: "calendar", titre: "Ton organisation", html: `
        <label>Le midi en semaine</label>${puces("dejeuner", DEJEUNER, pr.dejeuner, "radio")}
        <label class="puce" style="margin-top:12px;display:block"><input type="checkbox" name="restes" ${pr.restes ? "checked" : ""}><span>Cuisiner le soir en double pour le lendemain midi</span></label>
        <label class="puce" style="margin-top:8px;display:block"><input type="checkbox" name="collation" ${pr.collation ? "checked" : ""}><span>Prévoir une collation dans la journée</span></label>
        <label>Temps pour cuisiner un repas, en semaine</label>${puces("temps_semaine", TEMPS, pr.temps_semaine, "radio")}
        <label>Et le week-end</label>${puces("temps_weekend", TEMPS, pr.temps_weekend, "radio")}` },
      { ico: "tool", titre: "Ta cuisine", html: `
        <label>Ton niveau</label>${puces("niveau", NIVEAUX, pr.niveau, "radio")}
        <label>Ton matériel</label>${puces("materiel", MATERIEL, pr.materiel)}` },
      { ico: "shopping-cart", titre: "Foyer et budget", html: `
        <div class="ligne">
          <div><label>Nombre de personnes</label><input type="number" name="personnes" min="1" max="10" inputmode="numeric" value="${pr.personnes}"></div>
          <div><label>Budget courses (€ / semaine)</label><input type="number" name="budget" min="0" step="5" inputmode="numeric" value="${pr.budget ?? ""}" placeholder="pas de limite"></div>
        </div>
        <p class="doux" style="margin-bottom:0">Les calories sont calculées pour toi ; les quantités des courses seront multipliées par le nombre de personnes. Le budget sert à estimer la liste de courses (prix moyens, à ajuster).</p>` },
    ];

    const n = etapes.length;
    let i = 0;
    const entete = depuisProfil
      ? `<div class="ligne" style="margin:6px 0 4px"><a class="bouton petit secondaire" href="#profil" style="flex:none">‹ Profil</a><span></span></div><h2 class="titre-ico">${I("chef-hat", 24)} Repas & goûts</h2>`
      : `<div class="ligne" style="margin:6px 0 4px"><a class="bouton petit secondaire" href="#menus" style="flex:none">‹ Menus</a><span></span></div><h2 class="titre-ico">${I("chef-hat", 24)} Mes goûts</h2>
         <div class="q-progres"><div class="ch-barre"><div id="q-barre"></div></div><span class="doux" id="q-num"></span></div>`;
    ecran.innerHTML = `${entete}
      <form id="f-menus">
        ${etapes.map((e, k) => `<div class="carte q-etape" data-k="${k}"><h3 class="titre-ico" style="margin-top:0">${I(e.ico)} ${e.titre}</h3>${e.html}</div>`).join("")}
        <div class="ligne" id="q-nav">
          ${depuisProfil ? "" : `<button type="button" class="bouton secondaire" id="q-prec">Précédent</button><button type="button" class="bouton" id="q-suiv">Suivant</button>`}
          <button class="bouton" id="q-fin">Enregistrer</button>
        </div>
      </form>`;

    function montrer() {
      if (depuisProfil) return;
      $$(".q-etape").forEach((el) => (el.hidden = Number(el.dataset.k) !== i));
      $("#q-prec").hidden = i === 0;
      $("#q-suiv").hidden = i === n - 1;
      $("#q-fin").hidden = i !== n - 1;
      $("#q-barre").style.width = ((i + 1) / n) * 100 + "%";
      $("#q-num").textContent = `${i + 1} / ${n}`;
      window.scrollTo(0, 0);
    }
    if (!depuisProfil) {
      $("#q-prec").onclick = () => { i = Math.max(0, i - 1); montrer(); };
      $("#q-suiv").onclick = () => { i = Math.min(n - 1, i + 1); montrer(); };
    }
    montrer();

    $("#f-menus").onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const d = {
        regime: f.get("regime") || "tout",
        exclusions: f.getAll("exclusions"),
        allergies: f.getAll("allergies"),
        degouts: f.getAll("degouts"),
        degouts_autres: (f.get("degouts_autres") || "").trim(),
        cuisines: f.getAll("cuisines"),
        aime_autres: (f.get("aime_autres") || "").trim(),
        petit_dej: f.get("petit_dej") || "sucre",
        dejeuner: f.get("dejeuner") || "maison",
        restes: !!f.get("restes"),
        collation: !!f.get("collation"),
        temps_semaine: Number(f.get("temps_semaine") || 30),
        temps_weekend: Number(f.get("temps_weekend") || 60),
        niveau: f.get("niveau") || "alaise",
        materiel: f.getAll("materiel"),
        personnes: Math.min(10, Math.max(1, Number(f.get("personnes")) || 1)),
        budget: Number(f.get("budget")) > 0 ? Number(f.get("budget")) : null,
        maj: new Date().toISOString(),
      };
      try {
        etat.profil = await DB.enregistrerProfil({ pref_repas: d });
        toast("Préférences enregistrées");
        location.hash = depuisProfil ? "#profil" : "#menus";
      } catch (err) { toast("Erreur : " + err.message, 5000); }
    };
  }

  // Résumé pour le menu du Profil
  function resume() {
    if (!dispo()) return "À activer (mise à jour SQL)";
    const pr = prefs();
    if (!pr) return "Questionnaire à remplir";
    return [libelle(REGIMES, pr.regime), pr.allergies?.length ? pr.allergies.length + " allergie" + (pr.allergies.length > 1 ? "s" : "") : null,
      pr.budget ? pr.budget + " €/sem." : null].filter(Boolean).join(" · ");
  }

  window.EcranMenus = { afficher, questionnaire, resume, repartition, PARTS };
})();
