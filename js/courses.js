// =====================================================================
//  MANGER › COURSES : liste de courses de la semaine et placard
//  - Liste : ingrédients des menus (à partir d'aujourd'hui), × nombre de
//    personnes, moins ce qui est au placard, rangés par rayon, avec un
//    prix estimé (prix moyens de js/recettes.js) comparé au budget.
//  - Placard : ce que tu as déjà à la maison (profils.placard).
// =====================================================================

(function () {
  const A = () => window.AppAPI;
  const M = () => window.EcranMenus;
  const RC = () => window.RECETTES;
  const T = () => window.EcranTickets;
  const RAYONS = [
    ["fruits_legumes", "Fruits et légumes", "apple"],
    ["boulangerie", "Boulangerie", "bread"],
    ["boucherie", "Boucherie", "meat"],
    ["poissonnerie", "Poissonnerie", "fish"],
    ["cremerie", "Crèmerie et frais", "cheese"],
    ["epicerie", "Épicerie", "basket"],
    ["surgeles", "Surgelés", "snowflake"],
  ];
  // rayons qui se gardent : passent au placard une fois achetés
  const SE_GARDE = ["epicerie", "surgeles"];
  const euros = (v) => (v || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
  const vue = { decal: 0, lundi: null, plan: null };
  const placardDispo = () => A().DB.modeDemo || (A().etat.profil && "placard" in A().etat.profil);

  // ---------------- Calcul de la liste ----------------
  function besoins(plan, depuis, personnes) {
    const total = {}, recettes = {};
    for (const [date, j] of Object.entries(plan.jours)) {
      if (date < depuis) continue;
      for (const t of M().ORDRE) {
        const m = j[t];
        if (!m || !m.r || m.mange) continue;
        const r = M().recette(m.r);
        if (!r) continue;
        for (const [id, g] of Object.entries(r.ing)) {
          total[id] = (total[id] || 0) + g * m.f * personnes;
          (recettes[id] ||= new Set()).add(r.nom);
        }
      }
    }
    return Object.entries(total).map(([id, g]) => {
      const [nom, , rayon, prix, , unite] = RC().INGREDIENTS[id];
      return { id, nom, rayon, g, prix: (g / 1000) * prix, unite: unite || "", recettes: [...recettes[id]] };
    });
  }
  // Quantité à acheter, arrondie vers le haut
  function aAcheter(x) {
    if (x.unite.startsWith("piece:")) { const n = Math.ceil(x.g / Number(x.unite.slice(6)) - 0.15); return Math.max(1, n) + (x.id === "oeufs" ? " œuf" + (n > 1 ? "s" : "") : ""); }
    const liquide = x.unite === "ml";
    if (x.g >= 1000) return (Math.ceil(x.g / 100) / 10).toLocaleString("fr-FR") + (liquide ? " L" : " kg");
    const v = x.g >= 100 ? Math.ceil(x.g / 50) * 50 : x.g >= 20 ? Math.ceil(x.g / 10) * 10 : Math.max(1, Math.ceil(x.g));
    return v + (liquide ? " ml" : " g");
  }

  async function chargerPlan() {
    const { DB, aujourdhui, lundiDe, ajouterJours } = A();
    const lundi = ajouterJours(lundiDe(aujourdhui()), vue.decal * 7);
    vue.lundi = lundi;
    try { vue.plan = await DB.lireMenu(lundi); } catch (e) { vue.plan = null; }
  }
  async function sauverPlan() {
    try { await A().DB.enregistrerMenu(vue.lundi, vue.plan); } catch (e) { A().toast("Erreur : " + e.message, 5000); }
  }
  async function sauverPlacard(liste) {
    const { DB, etat, toast } = A();
    try { etat.profil = await DB.enregistrerProfil({ placard: liste }); }
    catch (e) { toast(/placard/.test(e.message) ? "Relance installation.sql dans Supabase pour enregistrer ton placard." : "Erreur : " + e.message, 6000); }
  }

  const segment = (actif) => `<div class="segment" style="margin-bottom:12px">
      <a href="#courses" class="${actif === "liste" ? "actif" : ""}">${I("shopping-cart", 18)} Ma liste</a>
      <a href="#placard" class="${actif === "placard" ? "actif" : ""}">${I("fridge", 18)} Mon placard</a>
    </div>`;

  // ---------------- Écran Liste ----------------
  async function afficher() {
    const { ecran, $, $$, esc, nb, aujourdhui, ajouterJours, dateFr } = A();
    const pr = M().aDesPreferences() ? A().etat.profil.pref_repas : null;
    if (!pr) {
      ecran.innerHTML = `${segment("liste")}<div class="carte"><p style="margin-top:0">La liste de courses se fait à partir de tes menus. Commence par le questionnaire de goûts.</p><a class="bouton" href="#menus-questionnaire">Répondre au questionnaire</a></div>`;
      return;
    }
    ecran.innerHTML = `${segment("liste")}<p class="doux" style="margin:20px 4px">Chargement…</p>`;
    await M().chargerCiqual();
    await chargerPlan();
    const auj = aujourdhui(), plan = vue.plan;
    const depuis = vue.decal === 0 ? auj : vue.lundi;
    const choixSemaine = `<div class="segment" style="margin-bottom:12px">
        <button data-decal="0" class="${vue.decal === 0 ? "actif" : ""}">Cette semaine</button>
        <button data-decal="1" class="${vue.decal === 1 ? "actif" : ""}">Semaine prochaine</button>
      </div>`;
    if (!plan) {
      ecran.innerHTML = `${segment("liste")}${choixSemaine}
        <div class="carte"><p style="margin-top:0">Pas encore de menus pour la semaine du <b>${dateFr(vue.lundi, { day: "numeric", month: "long" })}</b>.</p>
        <a class="bouton" href="#menus-semaine">${I("calendar-week", 18)} Préparer mes menus</a></div>`;
      brancherSemaine();
      return;
    }
    const pl = M().placard(), coches = new Set(plan.coches || []);
    const tout = besoins(plan, depuis, pr.personnes || 1);
    const aAcheterL = tout.filter((x) => !pl.has(x.id)), maison = tout.filter((x) => pl.has(x.id));
    const total = aAcheterL.reduce((s, x) => s + x.prix, 0);
    const reste = aAcheterL.filter((x) => !coches.has(x.id)).reduce((s, x) => s + x.prix, 0);
    // budget : à partir d'aujourd'hui, on compare à la part de budget des jours restants
    const jours = Object.keys(plan.jours).filter((d) => d >= depuis).length;
    const budget = pr.budget ? (pr.budget * jours) / 7 : null;
    const pc = budget ? Math.min(100, (total / budget) * 100) : 0;
    const depasse = budget && total > budget;
    const chers = [...aAcheterL].sort((a, b) => b.prix - a.prix).slice(0, 3);
    const depense = await T().depensesSemaine(vue.lundi);

    const ligne = (x) => `<label class="article ${coches.has(x.id) ? "coche" : ""}">
        <input type="checkbox" data-art="${x.id}" ${coches.has(x.id) ? "checked" : ""}>
        <span class="article-nom">${esc(x.nom)}<span class="doux">${esc(x.recettes.slice(0, 2).join(", "))}${x.recettes.length > 2 ? ` +${x.recettes.length - 2}` : ""}</span></span>
        <span class="article-qte"><b>${aAcheter(x)}</b><span class="doux">≈ ${euros(x.prix)}</span></span>
      </label>`;
    const rayons = RAYONS.map(([id, nom]) => {
      const l = aAcheterL.filter((x) => x.rayon === id).sort((a, b) => (coches.has(a.id) - coches.has(b.id)) || a.nom.localeCompare(b.nom));
      return l.length ? `<div class="carte rayon"><h3>${nom}</h3>${l.map(ligne).join("")}</div>` : "";
    }).join("");

    ecran.innerHTML = `${segment("liste")}${choixSemaine}
      <div class="carte">
        <div class="ligne-sb"><span>${vue.decal === 0 ? `Du ${dateFr(depuis, { weekday: "long", day: "numeric" })} à dimanche` : `Semaine du ${dateFr(vue.lundi, { day: "numeric", month: "long" })}`} · ${pr.personnes} pers.</span><b>${euros(total)}</b></div>
        ${budget ? `<div class="barre-budget ${depasse ? "depasse" : ""}"><div style="width:${pc}%"></div></div>
          <div class="ligne-sb doux" style="font-size:.85rem"><span>${depasse ? `${euros(total - budget)} au-dessus du budget` : `Reste ${euros(budget - total)} sur le budget`}</span><span>budget ${euros(budget)}${jours < 7 ? ` (${jours} j)` : ""}</span></div>` : `<p class="doux" style="margin:6px 0 0">Pas de budget fixé (questionnaire de goûts).</p>`}
        ${depense ? `<p style="margin:8px 0 0">${I("receipt", 16)} Tickets de la semaine : <b>${euros(depense)}</b>${pr.budget ? ` sur ${euros(pr.budget)} de budget` : ""}</p>` : ""}
        ${coches.size ? `<p class="doux" style="margin:8px 0 0">Déjà dans le chariot : ${euros(total - reste)} · reste ${euros(reste)}</p>` : ""}
      </div>
      ${depasse ? `<div class="alerte">Les plus chers : ${chers.map((x) => `<b>${esc(x.nom.toLowerCase())}</b> (${euros(x.prix)})`).join(", ")}.
        <button class="bouton petit" id="moins-cher" style="margin-top:8px;display:block">Proposer des repas moins chers</button></div>` : ""}
      ${aAcheterL.length ? rayons : `<div class="carte"><p style="margin:0">Tout est déjà au placard ou mangé. Rien à acheter !</p></div>`}
      ${maison.length ? `<details class="carte"><summary><b>Déjà à la maison (${maison.length})</b> <span class="doux">selon ton placard</span></summary>
        ${maison.map((x) => `<div class="ligne-sb" style="margin:6px 0"><span>${esc(x.nom)}</span><span class="doux">${aAcheter(x)}</span></div>`).join("")}</details>` : ""}
      <div class="ligne" style="gap:8px">
        <button class="bouton secondaire" id="partager">${I("share", 18)} Envoyer la liste</button>
        ${coches.size ? `<button class="bouton" id="fini">${I("check", 18)} Courses finies</button>` : ""}
      </div>
      ${T().bouton("Importer le ticket de caisse", "bouton secondaire")}
      <p class="doux" style="margin:8px 4px 12px">Prix estimés avec des prix moyens de supermarché, pour les quantités utilisées dans les recettes (les emballages font souvent un peu plus). Les ingrédients des repas déjà notés comme mangés ne sont pas comptés.</p>`;

    brancherSemaine();
    T().brancher("#courses");
    $$("[data-art]").forEach((c) => (c.onchange = async () => {
      const s = new Set(vue.plan.coches || []);
      c.checked ? s.add(c.dataset.art) : s.delete(c.dataset.art);
      vue.plan.coches = [...s];
      await sauverPlan(); afficher();
    }));
    $("#partager").onclick = async () => {
      const txt = "Courses Bascule\n" + RAYONS.map(([id, nom]) => {
        const l = aAcheterL.filter((x) => x.rayon === id && !coches.has(x.id));
        return l.length ? `\n${nom.toUpperCase()}\n` + l.map((x) => `- ${x.nom} : ${aAcheter(x)}`).join("\n") : "";
      }).join("") + `\n\nTotal estimé : ${euros(reste)}`;
      try {
        if (navigator.share) await navigator.share({ title: "Liste de courses", text: txt });
        else { await navigator.clipboard.writeText(txt); A().toast("Liste copiée : colle-la dans un message ou une note."); }
      } catch (e) { /* partage annulé */ }
    };
    $("#fini") && ($("#fini").onclick = async () => {
      // ce qui se garde (épicerie, surgelés) passe au placard
      const garde = aAcheterL.filter((x) => coches.has(x.id) && SE_GARDE.includes(x.rayon)).map((x) => x.id);
      if (placardDispo() && garde.length) await sauverPlacard([...new Set([...M().placard(), ...garde])]);
      vue.plan.coches = []; await sauverPlan();
      A().toast(garde.length ? `${garde.length} produit${garde.length > 1 ? "s" : ""} d'épicerie / surgelés ajouté${garde.length > 1 ? "s" : ""} au placard` : "Liste remise à zéro");
      afficher();
    });
    $("#moins-cher") && ($("#moins-cher").onclick = async () => {
      vue.plan = M().genererSemaine(vue.lundi, pr, { ...vue.plan, figer: vue.decal === 0 ? auj : null }, Math.floor(Math.random() * 1e9), 12);
      await sauverPlan();
      A().toast("Menus ajustés pour coûter moins cher");
      afficher();
    });
  }
  function brancherSemaine() {
    A().$$("[data-decal]").forEach((b) => (b.onclick = () => { vue.decal = Number(b.dataset.decal); afficher(); }));
  }

  // ---------------- Écran Placard ----------------
  function placard() {
    const { ecran, $$, esc } = A();
    if (!placardDispo()) {
      ecran.innerHTML = `${segment("placard")}<div class="alerte">Le placard demande la mise à jour SQL : relance <b>installation.sql</b> dans Supabase, puis recharge l'appli.</div>`;
      return;
    }
    const pl = M().placard();
    const ing = Object.entries(RC().INGREDIENTS);
    ecran.innerHTML = `${segment("placard")}
      <div class="carte">
        <p style="margin-top:0">Coche ce que tu as à la maison. Ce ne sera pas dans la liste de courses, et les menus utiliseront ces produits en priorité.</p>
        <p class="doux" style="margin-bottom:0"><b>${pl.size}</b> produit${pl.size > 1 ? "s" : ""} coché${pl.size > 1 ? "s" : ""}. Les achats d'épicerie et de surgelés s'ajoutent tout seuls quand tu termines tes courses.</p>
      </div>
      <div class="carte">
        <p style="margin-top:0"><b>De retour des courses ?</b> Importe ton ticket (PDF de l'appli du magasin, ou photo du ticket papier) : l'appli coche ce que tu as acheté et note la dépense.</p>
        ${T().bouton()}
      </div>
      <div id="derniers-tickets"></div>
      ${RAYONS.map(([id, nom]) => {
        const l = ing.filter(([, v]) => v[2] === id).sort((a, b) => a[1][0].localeCompare(b[1][0]));
        return l.length ? `<div class="carte"><h3 style="margin-top:0">${nom}</h3><div class="puces">${l.map(([k, v]) =>
          `<label class="puce"><input type="checkbox" data-pl="${k}" ${pl.has(k) ? "checked" : ""}><span>${esc(v[0])}</span></label>`).join("")}</div></div>` : "";
      }).join("")}
      <button class="lien" id="vider">Tout décocher</button>`;
    let minuterie = null;
    const enregistrer = () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(() => sauverPlacard($$("[data-pl]").filter((c) => c.checked).map((c) => c.dataset.pl)), 600);
    };
    $$("[data-pl]").forEach((c) => (c.onchange = enregistrer));
    A().$("#vider").onclick = () => { $$("[data-pl]").forEach((c) => (c.checked = false)); enregistrer(); };
    T().brancher("#placard");
    T().derniers(A().$("#derniers-tickets"));
  }

  window.EcranCourses = { afficher, placard, besoins };
})();
