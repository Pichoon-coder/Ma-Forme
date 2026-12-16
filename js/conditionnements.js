// =====================================================================
//  CONDITIONNEMENTS : comment chaque ingrédient se vend en magasin
//
//  La liste de courses ne montre plus « 140 g de tomates concassées à
//  0,35 € » mais « 1 boîte de 400 g · 0,95 € » : on achète des boîtes,
//  des paquets, des pots entiers, et c'est ce prix-là qui compte pour le
//  budget. Le reste de l'emballage entamé passe au placard.
//
//  Un format = [contenu, nom (1), nom (plusieurs), prix €, taille affichée]
//    - contenu : en g (ou en ml pour les liquides), égoutté pour les conserves
//      quand la recette compte le poids égoutté
//    - taille affichée : facultative ; par défaut le contenu (« 500 g »,
//      « 1 L »). "" = rien (fruits et légumes à la pièce)
//  Plusieurs formats séparés : l'appli prend le moins cher pour la quantité
//  voulue (ex. 1 boîte de 12 œufs plutôt que 2 boîtes de 6).
//  « vrac » : fruits et légumes vendus à la pièce, prix = poids × prix au kg
//  du livre de recettes.
//
//  PRIX : prix indicatifs relevés en supermarché (marque du magasin),
//  fin 2026. Ce ne sont PAS les prix exacts de ton magasin.
// =====================================================================

window.CONDITIONNEMENTS = (function () {
  const v = (poids, un, plusieurs) => ["vrac", poids, un, plusieurs];
  const F = {
    // ---------- Épicerie ----------
    pates: [[500, "paquet", "paquets", 0.85], [1000, "paquet", "paquets", 1.55]],
    pates_completes: [[500, "paquet", "paquets", 1.15]],
    riz: [[500, "paquet", "paquets", 1.05], [1000, "paquet", "paquets", 1.85]],
    semoule: [[500, "paquet", "paquets", 1.0], [1000, "paquet", "paquets", 1.75]],
    quinoa: [[400, "paquet", "paquets", 2.7]],
    boulgour: [[500, "paquet", "paquets", 1.55]],
    lentilles: [[500, "paquet", "paquets", 1.65]],
    lentilles_corail: [[500, "paquet", "paquets", 1.95]],
    pois_chiches: [[265, "boîte", "boîtes", 0.85, "400 g"]],
    haricots_rouges: [[250, "boîte", "boîtes", 0.85, "400 g"]],
    flocons_avoine: [[500, "paquet", "paquets", 1.15]],
    farine: [[1000, "paquet", "paquets", 0.85]],
    muesli: [[750, "paquet", "paquets", 2.6]],
    petales_mais: [[500, "paquet", "paquets", 1.55]],
    galette_riz: [[130, "paquet", "paquets", 1.15]],
    biscottes: [[290, "paquet", "paquets", 1.7]],
    vermicelles_riz: [[250, "paquet", "paquets", 1.45]],
    gnocchi: [[500, "paquet", "paquets", 1.4]],
    tortilla: [[480, "paquet", "paquets", 1.75, "8 tortillas"]],
    galette_sarrasin: [[360, "paquet", "paquets", 2.2, "6 galettes"]],
    pate_pizza: [[260, "rouleau", "rouleaux", 1.35]],
    pate_brisee: [[230, "rouleau", "rouleaux", 0.95]],
    sucre: [[1000, "paquet", "paquets", 1.15]],
    miel: [[500, "pot", "pots", 4.5]],
    confiture: [[370, "pot", "pots", 1.85]],
    chocolat_noir: [[100, "tablette", "tablettes", 1.4]],
    beurre_cacahuete: [[350, "pot", "pots", 2.9]],
    huile_olive: [[750, "bouteille", "bouteilles", 6.9, "75 cl"], [1000, "bouteille", "bouteilles", 8.9]],
    huile_colza: [[1000, "bouteille", "bouteilles", 2.6]],
    vinaigre: [[500, "bouteille", "bouteilles", 0.9]],
    moutarde: [[370, "pot", "pots", 1.35]],
    sauce_soja: [[250, "bouteille", "bouteilles", 2.1, "25 cl"]],
    concentre_tomate: [[140, "boîte", "boîtes", 0.8]],
    tomates_concassees: [[400, "boîte", "boîtes", 0.95]],
    coulis_tomate: [[500, "bocal", "bocaux", 1.1]],
    lait_coco: [[400, "boîte", "boîtes", 1.65, "40 cl"]],
    bouillon: [[100, "boîte", "boîtes", 1.3, "10 cubes"]],
    curry: [[45, "pot", "pots", 1.6]],
    paprika: [[45, "pot", "pots", 1.6]],
    cumin: [[40, "pot", "pots", 1.6]],
    thon: [[112, "boîte", "boîtes", 2.1, "140 g"]],
    sardines: [[100, "boîte", "boîtes", 1.45, "135 g"]],
    mais: [[285, "boîte", "boîtes", 0.95, "300 g"]],
    olives: [[150, "bocal", "bocaux", 1.6]],
    pesto: [[190, "pot", "pots", 1.95]],
    amandes: [[200, "sachet", "sachets", 3.2]],
    noix: [[200, "sachet", "sachets", 3.9]],
    noix_cajou: [[200, "sachet", "sachets", 3.6]],
    compote: [[400, "lot", "lots", 1.55, "4 pots"]],
    // ---------- Boulangerie ----------
    pain: [[250, "baguette", "baguettes", 0.95, ""]],
    pain_complet: [[400, "pain", "pains", 2.2]],
    pain_mie_complet: [[500, "paquet", "paquets", 1.95]],
    pain_burger: [[320, "paquet", "paquets", 1.65, "4 pains"]],
    pain_pita: [[420, "paquet", "paquets", 1.65, "6 pains"]],
    // ---------- Crèmerie ----------
    oeufs: [[360, "boîte", "boîtes", 2.2, "6 œufs"], [720, "boîte", "boîtes", 4.1, "12 œufs"]],
    lait: [[1000, "bouteille", "bouteilles", 1.05]],
    yaourt: [[500, "pack", "packs", 0.95, "4 yaourts"], [1500, "pack", "packs", 2.3, "12 yaourts"]],
    yaourt_grec: [[600, "pack", "packs", 2.1, "4 pots"]],
    fromage_blanc: [[500, "pot", "pots", 1.45], [1000, "pot", "pots", 2.6]],
    skyr: [[450, "pot", "pots", 2.3]],
    petit_suisse: [[360, "pack", "packs", 1.6, "6 pots"]],
    camembert: [[250, "camembert", "camemberts", 1.8]],
    emmental: [[200, "sachet", "sachets", 2.05]],
    mozzarella: [[125, "boule", "boules", 0.95]],
    feta: [[200, "paquet", "paquets", 2.5]],
    chevre: [[180, "bûche", "bûches", 2.15]],
    parmesan: [[100, "sachet", "sachets", 2.8]],
    raclette: [[400, "barquette", "barquettes", 5.2]],
    ricotta: [[250, "pot", "pots", 1.95]],
    fromage_tartiner: [[150, "boîte", "boîtes", 1.5]],
    creme_legere: [[200, "pot", "pots", 0.95, "20 cl"], [400, "pot", "pots", 1.65, "40 cl"]],
    beurre: [[250, "plaquette", "plaquettes", 2.4]],
    jambon: [[160, "paquet", "paquets", 2.1, "4 tranches"], [320, "paquet", "paquets", 3.9, "8 tranches"]],
    blanc_dinde: [[160, "paquet", "paquets", 2.3, "4 tranches"]],
    lardons: [[200, "paquet", "paquets", 1.95, "2 × 100 g"]],
    tofu: [[250, "bloc", "blocs", 2.2]],
    houmous: [[200, "pot", "pots", 1.85]],
    // ---------- Boucherie / poissonnerie ----------
    poulet: [[300, "barquette", "barquettes", 3.9, "2 filets"], [1000, "barquette", "barquettes", 11.9, "1 kg"]],
    poulet_cuisse: [[500, "barquette", "barquettes", 3.7]],
    dinde: [[250, "barquette", "barquettes", 3.2, "2 escalopes"]],
    boeuf_hache: [[200, "boîte", "boîtes", 2.8, "2 steaks"], [400, "boîte", "boîtes", 5.2, "4 steaks"]],
    boeuf_braiser: [[500, "barquette", "barquettes", 7.5], [1000, "barquette", "barquettes", 13.9]],
    porc_filet: [[500, "filet", "filets", 7.5, "≈ 500 g"]],
    saucisse: [[400, "barquette", "barquettes", 3.6, "4 saucisses"]],
    saumon: [[250, "barquette", "barquettes", 5.9, "2 pavés"], [500, "barquette", "barquettes", 10.9, "4 pavés"]],
    cabillaud: [[400, "sachet", "sachets", 6.5]],
    merlu: [[400, "sachet", "sachets", 4.8]],
    crevettes: [[200, "barquette", "barquettes", 3.7]],
    // ---------- Fruits et légumes ----------
    tomate: [v(120, "tomate", "tomates")],
    tomate_cerise: [[250, "barquette", "barquettes", 1.85]],
    concombre: [[400, "concombre", "concombres", 0.95, ""]],
    carotte: [v(100, "carotte", "carottes"), [1000, "sachet", "sachets", 1.45]],
    courgette: [v(250, "courgette", "courgettes")],
    poivron: [v(200, "poivron", "poivrons")],
    aubergine: [v(300, "aubergine", "aubergines")],
    oignon: [v(100, "oignon", "oignons"), [1000, "filet", "filets", 1.65]],
    ail: [[50, "tête", "têtes", 0.6, ""]],
    champignons: [[250, "barquette", "barquettes", 1.45], [500, "barquette", "barquettes", 2.5]],
    brocoli: [[1000, "sachet", "sachets", 2.3]],
    chou_fleur: [[600, "chou-fleur", "choux-fleurs", 2.2, ""]],
    epinards: [[450, "sachet", "sachets", 1.25], [1000, "sachet", "sachets", 2.2]],
    haricots_verts: [[1000, "sachet", "sachets", 2.7]],
    petits_pois: [[1000, "sachet", "sachets", 2.4]],
    poireau: [v(250, "poireau", "poireaux")],
    pdt: [[1000, "sac", "sacs", 1.55], [2500, "sac", "sacs", 2.95, "2,5 kg"]],
    patate_douce: [v(350, "patate douce", "patates douces")],
    courge: [[1000, "butternut", "butternuts", 2.5, ""]],
    salade: [[300, "salade", "salades", 1.1, ""]],
    avocat: [v(140, "avocat", "avocats")],
    citron: [v(100, "citron", "citrons")],
    persil: [[30, "bouquet", "bouquets", 0.99, ""]],
    basilic: [[20, "barquette", "barquettes", 1.3]],
    gingembre: [v(50, "morceau", "morceaux")],
    pomme: [v(150, "pomme", "pommes")],
    banane: [v(120, "banane", "bananes")],
    orange: [v(150, "orange", "oranges")],
    kiwi: [v(75, "kiwi", "kiwis")],
    poire: [v(170, "poire", "poires")],
    clementine: [v(60, "clémentine", "clémentines")],
    fruits_rouges: [[450, "sachet", "sachets", 3.6]],
  };

  const nb = (x) => x.toLocaleString("fr-FR");
  function taille(q, ml) {
    if (ml) return q >= 1000 ? nb(q / 1000) + " L" : q >= 100 && q % 10 === 0 ? nb(q / 10) + " cl" : q + " ml";
    return q >= 1000 ? nb(q / 1000) + " kg" : q + " g";
  }

  // formats d'un ingrédient (avec les prix), ou null si inconnu
  function formats(id) {
    const ing = window.RECETTES.INGREDIENTS[id];
    if (!ing) return null;
    const [, , , prixKg, , unite = "", achat = ""] = ing, ml = unite === "ml";
    let l = F[id];
    // pain préféré (« 250:baguette:baguettes ») : prix = poids × prix au kg
    if (!l && achat) { const [p, un, pl] = achat.split(":"); l = [[Number(p), un, pl, (Number(p) / 1000) * prixKg, ""]]; }
    // à la pièce, sans fiche : prix de la pièce
    if (!l && unite.startsWith("piece:")) l = [v(Number(unite.slice(6)), "pièce", "pièces")];
    if (!l) return null;
    return l.map((f) => f[0] === "vrac"
      ? { q: f[1], un: f[2], pl: f[3], prix: (f[1] / 1000) * prixKg, taille: "", vrac: true }
      : { q: f[0], un: f[1], pl: f[2], prix: f[3], taille: f[4] ?? taille(f[0], ml), vrac: false });
  }

  // Ce qu'il faut acheter pour g grammes (ou ml) : le format le moins cher
  // { n, texte: "2 boîtes de 400 g", prix, reste (g), q, vrac } ou null
  function acheter(id, g) {
    const l = formats(id);
    if (!l || !(g > 0)) return null;
    let mieux = null;
    for (const f of l) {
      // un emballage n'est pas entamé pour quelques grammes de trop ; un fruit ou
      // légume à la pièce non plus pour un quart de pièce
      const n = Math.max(1, Math.ceil(g / f.q - (f.vrac ? 0.25 : 0.08)));
      const prix = n * f.prix, reste = Math.max(0, n * f.q - g);
      if (!mieux || prix < mieux.prix - 0.005 || (Math.abs(prix - mieux.prix) <= 0.005 && reste < mieux.reste))
        mieux = { n, prix, reste, q: f.q, vrac: f.vrac, texte: n + " " + (n > 1 ? f.pl : f.un) + (f.taille ? " de " + f.taille : "") };
    }
    return mieux;
  }

  return { acheter, formats, LISTE: F };
})();
