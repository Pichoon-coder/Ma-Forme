// =====================================================================
//  LIVRE DE RECETTES de l'onglet Menus
//
//  INGREDIENTS : un ingrédient = [nom, code Ciqual, rayon, prix moyen €/kg,
//                étiquettes, unité d'affichage (facultatif)]
//    - le code Ciqual donne les calories (table data/ciqual.json)
//    - les prix sont des moyennes de supermarché (marque distributeur),
//      ils serviront à estimer la liste de courses
//    - étiquettes : allergènes (gluten, lait, oeufs, arachides, fruits_coque,
//      soja, poissons, crustaces, mollusques, celeri, moutarde, sesame,
//      sulfites, lupin), familles (viande, porc, boeuf, volaille, poisson,
//      fruits_mer, miel) et aliments « que je n'aime pas » du questionnaire
//      (champignons, poivrons, oignons, ail, courgettes…)
//    - unité : "ml" pour les liquides, "piece:60" = une pièce pèse 60 g
//
//  RECETTES : quantités CRUES pour UNE portion. L'appli les agrandit ou
//  les réduit pour tomber sur les calories visées.
//    repas    : petit_dej | dejeuner | diner | collation  (dej + diner = "plat")
//    temps    : minutes, de la préparation à l'assiette
//    niveau   : 1 facile, 2 moyen, 3 élaboré
//    cuisine  : francaise, italienne, mediterraneenne, orientale, asiatique,
//               indienne, mexicaine, americaine
//    materiel : ce qu'il faut absolument (plaques, four, mixeur…)
//    gamelle  : se transporte et se mange au travail (froid ou micro-ondes)
//    reste    : se garde 2 jours au frigo (dîner cuisiné en double)
//    style    : pour le petit-déjeuner, sucre ou sale
//    tags     : étiquettes en plus de celles des ingrédients (ex. piment)
//    etapes   : étapes séparées par |
// =====================================================================

window.RECETTES = (function () {
  const INGREDIENTS = {
    // ---------- Épicerie ----------
    pates: ["Pâtes", 9810, "epicerie", 1.6, "gluten"],
    pates_completes: ["Pâtes complètes", 9870, "epicerie", 2.2, "gluten"],
    riz: ["Riz", 9100, "epicerie", 2.0, ""],
    semoule: ["Semoule", 9610, "epicerie", 2.0, "gluten"],
    quinoa: ["Quinoa", 9340, "epicerie", 7, "quinoa"],
    boulgour: ["Boulgour", 9690, "epicerie", 3, "gluten quinoa"],
    lentilles: ["Lentilles vertes", 20585, "epicerie", 3.5, "legumineuses"],
    lentilles_corail: ["Lentilles corail", 20535, "epicerie", 4, "legumineuses"],
    pois_chiches: ["Pois chiches (boîte, égouttés)", 20532, "epicerie", 3.5, "legumineuses"],
    haricots_rouges: ["Haricots rouges (boîte, égouttés)", 20524, "epicerie", 3.5, "legumineuses"],
    flocons_avoine: ["Flocons d'avoine", 32140, "epicerie", 2.2, "gluten"],
    farine: ["Farine", 9435, "epicerie", 1.0, "gluten"],
    muesli: ["Muesli", 32004, "epicerie", 5, "gluten fruits_coque"],
    petales_mais: ["Pétales de maïs", 32005, "epicerie", 4, ""],
    galette_riz: ["Galettes de riz soufflé", 7352, "epicerie", 8, ""],
    biscottes: ["Biscottes au blé complet", 7340, "epicerie", 6, "gluten"],
    vermicelles_riz: ["Vermicelles de riz", 9900, "epicerie", 6, ""],
    gnocchi: ["Gnocchis", 26264, "epicerie", 4, "gluten"],
    tortilla: ["Tortillas de blé", 7815, "epicerie", 6, "gluten", "piece:60"],
    galette_sarrasin: ["Galettes de sarrasin", 23801, "cremerie", 8, "gluten", "piece:60"],
    pate_pizza: ["Pâte à pizza", 37001, "cremerie", 5, "gluten"],
    pate_brisee: ["Pâte brisée", 23414, "cremerie", 6, "gluten lait"],
    sucre: ["Sucre", 31016, "epicerie", 1.2, ""],
    miel: ["Miel", 31008, "epicerie", 10, "miel"],
    confiture: ["Confiture", 30993, "epicerie", 5, ""],
    chocolat_noir: ["Chocolat noir", 31005, "epicerie", 12, "lait soja"],
    beurre_cacahuete: ["Beurre de cacahuète", 15202, "epicerie", 9, "arachides"],
    huile_olive: ["Huile d'olive", 17270, "epicerie", 10, "", "ml"],
    huile_colza: ["Huile de colza", 17130, "epicerie", 3, "", "ml"],
    vinaigre: ["Vinaigre", 11018, "epicerie", 2, "sulfites", "ml"],
    moutarde: ["Moutarde", 11013, "epicerie", 5, "moutarde"],
    sauce_soja: ["Sauce soja", 11104, "epicerie", 8, "soja gluten", "ml"],
    concentre_tomate: ["Concentré de tomate", 20268, "epicerie", 5, ""],
    tomates_concassees: ["Tomates pelées / concassées (boîte)", 20137, "epicerie", 2.5, ""],
    coulis_tomate: ["Coulis / sauce tomate", 25525, "epicerie", 3, ""],
    lait_coco: ["Lait de coco", 18041, "epicerie", 5, "", "ml"],
    bouillon: ["Bouillon cube", 11041, "epicerie", 20, "celeri"],
    curry: ["Curry en poudre", 11005, "epicerie", 25, ""],
    paprika: ["Paprika", 11049, "epicerie", 25, ""],
    cumin: ["Cumin", 11042, "epicerie", 25, ""],
    thon: ["Thon au naturel (boîte)", 26039, "epicerie", 12, "poisson poissons"],
    sardines: ["Sardines à l'huile (boîte)", 26034, "epicerie", 12, "poisson poissons"],
    mais: ["Maïs (boîte)", 20066, "epicerie", 4, ""],
    olives: ["Olives noires", 13032, "epicerie", 10, "olives"],
    pesto: ["Pesto", 11179, "epicerie", 12, "lait fruits_coque"],
    amandes: ["Amandes", 15041, "epicerie", 18, "fruits_coque"],
    noix: ["Cerneaux de noix", 15005, "epicerie", 20, "fruits_coque"],
    noix_cajou: ["Noix de cajou", 15054, "epicerie", 20, "fruits_coque"],
    compote: ["Compote sans sucre ajouté", 13038, "epicerie", 3, ""],
    // ---------- Boulangerie ----------
    pain: ["Pain (baguette)", 7001, "boulangerie", 3.5, "gluten"],
    pain_complet: ["Pain complet", 7110, "boulangerie", 5, "gluten"],
    pain_mie_complet: ["Pain de mie complet", 7111, "boulangerie", 4.5, "gluten"],
    pain_burger: ["Pains à burger", 7259, "boulangerie", 5, "gluten sesame", "piece:80"],
    pain_pita: ["Pains pita", 7180, "boulangerie", 6, "gluten", "piece:70"],
    // ---------- Crèmerie ----------
    oeufs: ["Œufs", 22000, "cremerie", 5, "oeufs", "piece:60"],
    lait: ["Lait demi-écrémé", 19041, "cremerie", 1.0, "lait", "ml"],
    yaourt: ["Yaourt nature", 19593, "cremerie", 2.0, "lait", "piece:125"],
    yaourt_grec: ["Yaourt à la grecque", 19860, "cremerie", 4, "lait"],
    fromage_blanc: ["Fromage blanc 0 %", 19644, "cremerie", 2.5, "lait"],
    // pas de skyr dans Ciqual : valeurs du fromage blanc 0 % (très proches)
    skyr: ["Skyr nature", 19644, "cremerie", 5, "lait"],
    petit_suisse: ["Petits-suisses nature", 19664, "cremerie", 4, "lait", "piece:60"],
    camembert: ["Camembert", 12001, "cremerie", 10, "lait"],
    emmental: ["Emmental râpé", 12118, "cremerie", 10, "lait"],
    mozzarella: ["Mozzarella", 19590, "cremerie", 9, "lait"],
    feta: ["Feta", 12066, "cremerie", 14, "lait"],
    chevre: ["Chèvre (bûche)", 12812, "cremerie", 14, "lait"],
    parmesan: ["Parmesan", 12120, "cremerie", 25, "lait"],
    raclette: ["Fromage à raclette ou reblochon", 12749, "cremerie", 14, "lait fromage_fort"],
    ricotta: ["Ricotta", 19585, "cremerie", 9, "lait"],
    fromage_tartiner: ["Fromage frais à tartiner léger", 12069, "cremerie", 9, "lait"],
    creme_legere: ["Crème fraîche légère", 19431, "cremerie", 5, "lait"],
    beurre: ["Beurre", 16400, "cremerie", 10, "lait"],
    jambon: ["Jambon blanc", 28900, "cremerie", 13, "viande porc"],
    blanc_dinde: ["Blanc de dinde (tranches)", 28964, "cremerie", 15, "viande volaille"],
    lardons: ["Lardons", 28720, "cremerie", 11, "viande porc"],
    tofu: ["Tofu nature", 20904, "cremerie", 9, "soja tofu"],
    houmous: ["Houmous", 25621, "cremerie", 10, "sesame legumineuses"],
    // ---------- Boucherie / poissonnerie ----------
    poulet: ["Filet de poulet", 36017, "boucherie", 13, "viande volaille"],
    poulet_cuisse: ["Cuisses de poulet (sans peau)", 36024, "boucherie", 7, "viande volaille"],
    dinde: ["Escalope de dinde", 36304, "boucherie", 12, "viande volaille"],
    boeuf_hache: ["Steak haché 5 %", 6250, "boucherie", 13, "viande boeuf"],
    boeuf_braiser: ["Bœuf à bourguignon", 6231, "boucherie", 15, "viande boeuf"],
    porc_filet: ["Filet mignon de porc", 28204, "boucherie", 15, "viande porc"],
    saucisse: ["Saucisses de Toulouse", 30110, "boucherie", 9, "viande porc", "piece:100"],
    saumon: ["Pavé de saumon", 26036, "poissonnerie", 25, "poisson poissons"],
    cabillaud: ["Dos de cabillaud (surgelé)", 26043, "surgeles", 16, "poisson poissons"],
    merlu: ["Filet de merlu (surgelé)", 26048, "surgeles", 12, "poisson poissons"],
    crevettes: ["Crevettes cuites", 10007, "poissonnerie", 18, "fruits_mer crustaces"],
    // ---------- Fruits et légumes ----------
    tomate: ["Tomates", 20276, "fruits_legumes", 3.5, ""],
    tomate_cerise: ["Tomates cerises", 20172, "fruits_legumes", 7, ""],
    concombre: ["Concombre", 20019, "fruits_legumes", 2.5, ""],
    carotte: ["Carottes", 20009, "fruits_legumes", 1.5, ""],
    courgette: ["Courgettes", 20020, "fruits_legumes", 2.5, "courgettes"],
    poivron: ["Poivrons", 20087, "fruits_legumes", 4.5, "poivrons"],
    aubergine: ["Aubergines", 20053, "fruits_legumes", 3.5, "aubergines"],
    oignon: ["Oignons", 20034, "fruits_legumes", 2, "oignons"],
    ail: ["Ail", 11000, "fruits_legumes", 8, "ail"],
    champignons: ["Champignons de Paris", 20056, "fruits_legumes", 5, "champignons"],
    brocoli: ["Brocoli (surgelé)", 20204, "surgeles", 3, "brocolis"],
    chou_fleur: ["Chou-fleur", 20016, "fruits_legumes", 3, "chou_fleur choux"],
    epinards: ["Épinards (surgelés)", 20083, "surgeles", 3, "epinards"],
    haricots_verts: ["Haricots verts (surgelés)", 20070, "surgeles", 3.5, ""],
    petits_pois: ["Petits pois (surgelés)", 20084, "surgeles", 3.5, ""],
    poireau: ["Poireaux", 20039, "fruits_legumes", 3, ""],
    pdt: ["Pommes de terre", 4008, "fruits_legumes", 1.5, ""],
    patate_douce: ["Patates douces", 4101, "fruits_legumes", 3, ""],
    courge: ["Courge butternut", 20128, "fruits_legumes", 2.5, ""],
    salade: ["Salade verte", 20031, "fruits_legumes", 5, ""],
    avocat: ["Avocats", 13004, "fruits_legumes", 8, "avocat", "piece:140"],
    citron: ["Citrons", 13009, "fruits_legumes", 4, ""],
    persil: ["Persil frais", 11014, "fruits_legumes", 20, ""],
    basilic: ["Basilic frais", 11033, "fruits_legumes", 30, ""],
    gingembre: ["Gingembre frais", 11074, "fruits_legumes", 10, ""],
    pomme: ["Pommes", 13039, "fruits_legumes", 2.5, "", "piece:150"],
    banane: ["Bananes", 13005, "fruits_legumes", 2, "", "piece:120"],
    orange: ["Oranges", 13034, "fruits_legumes", 2.5, "", "piece:150"],
    kiwi: ["Kiwis", 13021, "fruits_legumes", 4, "", "piece:75"],
    poire: ["Poires", 13037, "fruits_legumes", 3, "", "piece:170"],
    clementine: ["Clémentines", 13024, "fruits_legumes", 3, "", "piece:60"],
    fruits_rouges: ["Fruits rouges (surgelés)", 13997, "surgeles", 9, ""],
  };

  // raccourci d'écriture : R(id, nom, repas, temps, niveau, cuisine, materiel, ingrédients, options, étapes)
  const PLAT = ["dejeuner", "diner"];
  function R(id, nom, repas, temps, niveau, cuisine, materiel, ing, opt, etapes) {
    return { id, nom, repas: repas === "plat" ? PLAT : [repas], temps, niveau, cuisine, materiel: materiel ? materiel.split(" ") : [], ing, ...opt, etapes };
  }
  const G = { gamelle: true, reste: true }, Re = { reste: true }, Ga = { gamelle: true };

  const RECETTES = [
    // =================== PETITS-DÉJEUNERS ===================
    R("porridge_banane", "Porridge à la banane", "petit_dej", 10, 1, "francaise", "plaques",
      { flocons_avoine: 50, lait: 200, banane: 100, miel: 10 }, { style: "sucre" },
      "Chauffer le lait avec les flocons 4-5 min en remuant.|Ajouter la banane en rondelles et le miel."),
    R("fromage_blanc_muesli", "Fromage blanc, muesli et fruits rouges", "petit_dej", 3, 1, "francaise", "",
      { fromage_blanc: 200, muesli: 40, fruits_rouges: 80 }, { style: "sucre" },
      "Décongeler les fruits rouges la veille au frigo (ou 1 min au micro-ondes).|Mélanger le tout."),
    R("tartines_confiture", "Tartines beurre-confiture et lait", "petit_dej", 5, 1, "francaise", "",
      { pain: 80, beurre: 10, confiture: 25, lait: 200 }, { style: "sucre" },
      "Tartiner le pain de beurre et de confiture.|Accompagner d'un bol de lait (avec café ou chocolat sans sucre)."),
    R("yaourt_grec_pomme", "Yaourt grec, flocons, pomme et noix", "petit_dej", 5, 1, "mediterraneenne", "",
      { yaourt_grec: 150, flocons_avoine: 30, pomme: 120, noix: 10 }, { style: "sucre" },
      "Couper la pomme en dés.|Mélanger avec le yaourt, les flocons et les noix concassées."),
    R("tartine_cacahuete_banane", "Tartines beurre de cacahuète et banane", "petit_dej", 5, 1, "americaine", "",
      { pain_complet: 70, beurre_cacahuete: 15, banane: 100 }, { style: "sucre" },
      "Tartiner le beurre de cacahuète.|Ajouter la banane en rondelles."),
    R("cereales_lait_kiwi", "Céréales, lait et kiwi", "petit_dej", 3, 1, "francaise", "",
      { petales_mais: 40, lait: 250, kiwi: 75 }, { style: "sucre" },
      "Verser le lait sur les céréales.|Manger le kiwi à côté."),
    R("pancakes_avoine", "Pancakes avoine-banane", "petit_dej", 20, 1, "americaine", "plaques mixeur",
      { flocons_avoine: 50, oeufs: 60, banane: 100, lait: 50, huile_colza: 3 }, { style: "sucre" },
      "Mixer flocons, œuf, banane et lait.|Cuire des petites crêpes épaisses à la poêle huilée, 2 min par face."),
    R("overnight_oats", "Overnight oats aux fruits rouges", "petit_dej", 5, 1, "americaine", "",
      { flocons_avoine: 50, yaourt: 125, lait: 80, fruits_rouges: 80, miel: 8 }, { style: "sucre" },
      "La veille : mélanger flocons, yaourt, lait et miel dans un bocal.|Ajouter les fruits rouges et laisser au frigo toute la nuit."),
    R("skyr_fruits_rouges_noix", "Skyr, fruits rouges, miel et noix", "petit_dej", 3, 1, "francaise", "",
      { skyr: 170, fruits_rouges: 100, miel: 8, noix: 12 }, { style: "sucre" },
      "Décongeler les fruits rouges la veille au frigo (ou 1 min au micro-ondes).|Verser sur le skyr, ajouter le miel et les noix concassées."),
    R("tartines_confiture_skyr", "Tartines complètes, confiture et skyr", "petit_dej", 5, 1, "francaise", "",
      { pain_complet: 70, beurre: 6, confiture: 20, skyr: 150 }, { style: "sucre" },
      "Griller le pain, beurrer légèrement, ajouter la confiture.|Le skyr à côté, nature ou avec un peu de confiture."),
    R("biscottes_fromage_blanc", "Biscottes, confiture et fromage blanc", "petit_dej", 3, 1, "francaise", "",
      { biscottes: 30, confiture: 20, fromage_blanc: 170, fruits_rouges: 60 }, { style: "sucre" },
      "Tartiner les biscottes de confiture.|Fromage blanc avec les fruits rouges."),
    R("skyr_kiwi_amandes", "Bol skyr, kiwi et amandes", "petit_dej", 4, 1, "francaise", "",
      { skyr: 170, kiwi: 150, amandes: 15, miel: 6 }, { style: "sucre" },
      "Peler et couper les kiwis.|Mélanger avec le skyr, le miel et les amandes concassées."),
    R("tartines_ricotta_miel", "Tartines ricotta, miel et fruits rouges", "petit_dej", 5, 1, "italienne", "",
      { pain_complet: 70, ricotta: 50, miel: 10, fruits_rouges: 80 }, { style: "sucre" },
      "Griller le pain, tartiner la ricotta.|Ajouter le miel et les fruits rouges écrasés."),
    R("galettes_skyr_clementines", "Galettes de riz, skyr et clémentines", "petit_dej", 3, 1, "francaise", "",
      { galette_riz: 25, confiture: 15, skyr: 150, clementine: 120 }, { style: "sucre" },
      "Tartiner les galettes de confiture.|Skyr et clémentines à côté."),
    R("petits_suisses_fruits", "Petits-suisses, fruits rouges et tartine", "petit_dej", 4, 1, "francaise", "",
      { petit_suisse: 120, fruits_rouges: 80, amandes: 10, pain_complet: 40, confiture: 10 }, { style: "sucre" },
      "Petits-suisses avec les fruits rouges et les amandes.|Une tartine de confiture à côté."),
    R("smoothie_skyr", "Smoothie skyr, fruits rouges et orange", "petit_dej", 5, 1, "francaise", "mixeur",
      { skyr: 150, fruits_rouges: 100, orange: 150, miel: 6, biscottes: 20 }, { style: "sucre" },
      "Presser l'orange.|Mixer avec le skyr, les fruits rouges et le miel. Biscottes à côté."),
    R("oeufs_brouilles", "Œufs brouillés, tartines et tomate", "petit_dej", 10, 1, "francaise", "plaques",
      { oeufs: 120, pain_complet: 70, beurre: 5, tomate: 100 }, { style: "sale" },
      "Battre les œufs, les cuire à feu doux dans le beurre en remuant.|Servir avec le pain grillé et la tomate en tranches."),
    R("tartine_avocat_oeuf", "Tartines avocat et œuf", "petit_dej", 12, 1, "americaine", "plaques",
      { pain_complet: 70, avocat: 70, oeufs: 60, citron: 5 }, { style: "sale" },
      "Cuire l'œuf 9 min (dur) ou au plat.|Écraser l'avocat avec le citron sur le pain grillé, ajouter l'œuf."),
    R("omelette_jambon", "Omelette jambon-fromage et pain", "petit_dej", 10, 1, "francaise", "plaques",
      { oeufs: 120, jambon: 40, emmental: 15, pain: 50, beurre: 5 }, { style: "sale" },
      "Battre les œufs, ajouter jambon en dés et fromage.|Cuire à la poêle beurrée 3-4 min."),
    R("tartine_fromage_dinde", "Tartines fromage frais, dinde et concombre", "petit_dej", 5, 1, "francaise", "",
      { pain_complet: 70, fromage_tartiner: 30, blanc_dinde: 40, concombre: 80 }, { style: "sale" },
      "Tartiner le fromage frais.|Ajouter la dinde et le concombre en fines tranches."),
    R("tartine_ricotta_tomate", "Tartines ricotta, tomate et huile d'olive", "petit_dej", 5, 1, "italienne", "",
      { pain_complet: 70, ricotta: 60, tomate: 100, huile_olive: 3 }, { style: "sale" },
      "Tartiner la ricotta sur le pain grillé.|Ajouter la tomate, un filet d'huile, sel et poivre."),

    // =================== COLLATIONS ===================
    R("pomme_amandes", "Pomme et amandes", "collation", 1, 1, "francaise", "", { pomme: 150, amandes: 15 }, {}, "À emporter facilement."),
    R("yaourt_miel", "Yaourt nature et miel", "collation", 1, 1, "francaise", "", { yaourt: 125, miel: 10 }, {}, "Mélanger."),
    R("fromage_blanc_fruits", "Fromage blanc et fruits rouges", "collation", 2, 1, "francaise", "", { fromage_blanc: 150, fruits_rouges: 80 }, {}, "Mélanger."),
    R("banane", "Une banane", "collation", 1, 1, "francaise", "", { banane: 120 }, {}, "Rien à faire !"),
    R("galettes_cacahuete", "Galettes de riz et beurre de cacahuète", "collation", 2, 1, "americaine", "", { galette_riz: 20, beurre_cacahuete: 15 }, {}, "Tartiner les galettes."),
    R("carottes_houmous", "Bâtonnets de carotte et houmous", "collation", 5, 1, "mediterraneenne", "", { carotte: 120, houmous: 40 }, {}, "Couper les carottes en bâtonnets, tremper dans le houmous."),
    R("compote_noix", "Compote et quelques noix", "collation", 1, 1, "francaise", "", { compote: 100, noix: 10 }, {}, "À emporter facilement."),
    R("pain_chocolat_noir", "Pain et carré de chocolat noir", "collation", 1, 1, "francaise", "", { pain: 40, chocolat_noir: 15 }, {}, "Le goûter d'enfance."),
    R("orange_cajou", "Orange et noix de cajou", "collation", 2, 1, "francaise", "", { orange: 150, noix_cajou: 15 }, {}, "À emporter facilement."),
    R("oeuf_dur_tomates", "Œuf dur et tomates cerises", "collation", 10, 1, "francaise", "plaques", { oeufs: 60, tomate_cerise: 100 }, {}, "Cuire l'œuf 9 min, refroidir à l'eau froide."),

    // =================== PLATS : FRANÇAIS ===================
    R("poulet_four_pdt", "Cuisses de poulet au four, pommes de terre et haricots verts", "plat", 45, 1, "francaise", "four plaques",
      { poulet_cuisse: 150, pdt: 250, haricots_verts: 150, huile_olive: 8 }, G,
      "Four à 200 °C.|Pommes de terre en quartiers + poulet dans un plat, huile, sel, poivre, herbes.|Cuire 40 min en retournant à mi-cuisson.|Cuire les haricots verts 10 min à l'eau bouillante."),
    R("steak_puree_carottes", "Steak haché, purée maison et carottes", "plat", 30, 1, "francaise", "plaques",
      { boeuf_hache: 125, pdt: 250, lait: 50, beurre: 5, carotte: 150 }, {},
      "Cuire pommes de terre et carottes en morceaux 20 min à l'eau.|Écraser les pommes de terre avec le lait et le beurre.|Cuire le steak 2-3 min par face."),
    R("gratin_pates_jambon", "Gratin de pâtes jambon-brocoli", "plat", 35, 1, "francaise", "four plaques",
      { pates: 80, jambon: 60, brocoli: 150, creme_legere: 40, emmental: 25 }, G,
      "Cuire pâtes et brocoli ensemble à l'eau.|Mélanger avec le jambon en dés et la crème dans un plat.|Parsemer de fromage, 15 min au four à 200 °C."),
    R("quiche_lorraine", "Quiche lorraine légère et salade", "plat", 50, 2, "francaise", "four",
      { pate_brisee: 50, oeufs: 60, lait: 60, creme_legere: 20, lardons: 40, emmental: 15, salade: 60 }, G,
      "Four à 180 °C. Étaler la pâte dans un moule.|Battre œufs, lait, crème ; ajouter lardons et fromage.|Verser sur la pâte, cuire 35 min. Servir avec la salade."),
    R("papillote_cabillaud", "Cabillaud en papillote, riz et courgettes", "plat", 30, 1, "francaise", "four plaques",
      { cabillaud: 150, riz: 70, courgette: 200, citron: 10, huile_olive: 8 }, {},
      "Four à 200 °C.|Poisson + courgettes en fines tranches dans du papier cuisson, citron, huile, sel.|Fermer, cuire 20 min. Cuire le riz à côté."),
    R("saumon_haricots_pdt", "Saumon, pommes de terre vapeur et haricots verts", "plat", 25, 1, "francaise", "plaques",
      { saumon: 130, pdt: 250, haricots_verts: 150, citron: 10 }, {},
      "Cuire pommes de terre (20 min) et haricots verts (10 min) à l'eau ou à la vapeur.|Cuire le saumon côté peau à la poêle 6-8 min. Citron."),
    R("hachis_parmentier", "Hachis parmentier", "plat", 50, 2, "francaise", "four plaques",
      { boeuf_hache: 110, pdt: 250, lait: 60, oignon: 50, emmental: 20, beurre: 5 }, G,
      "Cuire les pommes de terre et faire une purée avec lait et beurre.|Faire revenir oignon et viande hachée.|Viande au fond du plat, purée dessus, fromage, 20 min au four à 200 °C."),
    R("boeuf_carottes", "Bœuf mijoté aux carottes et champignons", "plat", 150, 2, "francaise", "plaques",
      { boeuf_braiser: 160, carotte: 100, oignon: 50, champignons: 80, pdt: 200, farine: 5, huile_colza: 5, bouillon: 3 }, G,
      "Dorer la viande dans l'huile, ajouter l'oignon et la farine.|Couvrir de bouillon, ajouter les carottes, mijoter 2 h à couvert (40 min au multicuiseur).|Ajouter champignons et pommes de terre 30 min avant la fin."),
    R("dinde_creme_champignons", "Escalope de dinde à la crème, champignons et pâtes", "plat", 25, 1, "francaise", "plaques",
      { dinde: 130, champignons: 120, creme_legere: 30, pates: 80, oignon: 30 }, Re,
      "Cuire les pâtes.|Dorer la dinde en lanières, ajouter oignon et champignons émincés.|Ajouter la crème, laisser réduire 3 min."),
    R("omelette_champignons", "Omelette aux champignons, salade et pain", "plat", 15, 1, "francaise", "plaques",
      { oeufs: 180, champignons: 120, salade: 80, pain: 60, huile_olive: 5 }, {},
      "Faire revenir les champignons émincés.|Verser les œufs battus, cuire 3-4 min.|Servir avec la salade et le pain."),
    R("soupe_legumes_chevre", "Soupe de légumes maison et tartine de chèvre", "plat", 35, 1, "francaise", "plaques mixeur",
      { poireau: 150, pdt: 150, carotte: 120, bouillon: 3, pain: 60, chevre: 30 }, G,
      "Couper les légumes, les couvrir d'eau + bouillon, cuire 25 min.|Mixer.|Tartine de pain grillé avec le chèvre."),
    R("lentilles_saucisse", "Lentilles aux saucisses et carottes", "plat", 40, 1, "francaise", "plaques",
      { lentilles: 70, saucisse: 100, carotte: 100, oignon: 40 }, G,
      "Cuire lentilles, carottes et oignon dans 3 fois leur volume d'eau, 30 min.|Dorer les saucisses à la poêle puis les ajouter aux lentilles 10 min."),
    R("croque_monsieur", "Croque-monsieur et salade", "plat", 15, 1, "francaise", "four",
      { pain_mie_complet: 90, jambon: 50, emmental: 30, beurre: 8, salade: 80 }, {},
      "Beurrer le pain, garnir de jambon et fromage.|10 min au four à 220 °C (ou appareil à croque).|Servir avec la salade."),
    R("tartiflette_legere", "Tartiflette allégée et salade", "plat", 50, 2, "francaise", "four plaques",
      { pdt: 300, lardons: 50, oignon: 50, raclette: 40, creme_legere: 20, salade: 60 }, Re,
      "Cuire les pommes de terre 15 min à l'eau, les couper en rondelles.|Faire revenir oignon et lardons.|Tout dans un plat avec la crème, fromage dessus, 25 min à 200 °C."),
    R("galettes_completes", "Galettes de sarrasin complètes", "plat", 15, 1, "francaise", "plaques",
      { galette_sarrasin: 120, jambon: 50, oeufs: 60, emmental: 25, salade: 60 }, {},
      "Chauffer une galette à la poêle, casser l'œuf au centre.|Ajouter jambon et fromage, replier les bords, 3 min.|Servir avec la salade."),
    R("ratatouille_oeuf", "Ratatouille, œufs au plat et semoule", "plat", 45, 1, "mediterraneenne", "plaques",
      { courgette: 150, aubergine: 150, poivron: 100, tomates_concassees: 150, oignon: 50, huile_olive: 10, oeufs: 120, semoule: 60 }, G,
      "Faire revenir oignon, poivron, aubergine et courgette en dés dans l'huile.|Ajouter les tomates, mijoter 30 min.|Préparer la semoule, cuire les œufs au plat."),
    R("filet_mignon_moutarde", "Filet mignon à la moutarde, pommes de terre et haricots verts", "plat", 40, 2, "francaise", "four plaques",
      { porc_filet: 140, moutarde: 10, creme_legere: 20, pdt: 250, haricots_verts: 150 }, Re,
      "Badigeonner le filet de moutarde, 30 min au four à 190 °C avec les pommes de terre en quartiers.|Cuire les haricots verts.|Déglacer le jus avec la crème."),
    R("salade_nicoise", "Salade niçoise", "plat", 25, 1, "mediterraneenne", "plaques",
      { thon: 80, oeufs: 60, tomate: 150, haricots_verts: 100, pdt: 150, olives: 15, salade: 60, huile_olive: 10, vinaigre: 5 }, Ga,
      "Cuire pommes de terre (20 min), haricots verts (10 min) et œuf (9 min).|Laisser refroidir, assembler avec le reste.|Vinaigrette huile + vinaigre."),
    R("salade_lentilles_feta", "Salade de lentilles, feta et crudités", "plat", 30, 1, "mediterraneenne", "plaques",
      { lentilles: 70, feta: 40, tomate: 150, concombre: 100, oignon: 20, huile_olive: 10, vinaigre: 5 }, Ga,
      "Cuire les lentilles 25 min, refroidir.|Ajouter tomate, concombre, oignon en dés et feta.|Vinaigrette."),
    R("salade_pates_pesto", "Salade de pâtes au poulet et pesto", "plat", 20, 1, "italienne", "plaques",
      { pates: 80, poulet: 100, tomate_cerise: 100, mozzarella: 40, pesto: 15 }, Ga,
      "Cuire les pâtes et le poulet en dés à la poêle.|Refroidir, mélanger avec tomates, mozzarella et pesto."),
    R("taboule_poulet", "Taboulé au poulet", "plat", 20, 1, "orientale", "plaques",
      { semoule: 70, poulet: 100, tomate: 120, concombre: 100, persil: 10, citron: 15, huile_olive: 10 }, Ga,
      "Verser autant d'eau bouillante que de semoule, couvrir 5 min.|Cuire le poulet en dés.|Mélanger avec les légumes en dés, persil, citron et huile."),
    R("wrap_poulet", "Wraps poulet-crudités", "plat", 15, 1, "americaine", "plaques",
      { tortilla: 70, poulet: 100, salade: 30, tomate: 80, fromage_blanc: 30, carotte: 50 }, Ga,
      "Cuire le poulet en lanières.|Tartiner la tortilla de fromage blanc (sel, poivre, herbes).|Garnir de poulet, salade, tomate et carotte râpée, rouler."),
    R("wrap_thon_mais", "Wraps thon-maïs", "plat", 10, 1, "americaine", "",
      { tortilla: 70, thon: 80, mais: 50, salade: 30, fromage_blanc: 30, tomate: 60 }, Ga,
      "Mélanger thon, maïs et fromage blanc.|Garnir la tortilla avec la salade et la tomate, rouler."),
    R("gratin_chou_fleur", "Gratin de chou-fleur au jambon", "plat", 40, 2, "francaise", "four plaques",
      { chou_fleur: 300, lait: 100, farine: 10, beurre: 8, emmental: 30, jambon: 50, pain: 50 }, G,
      "Cuire le chou-fleur 10 min à l'eau.|Béchamel : beurre fondu + farine, puis lait en remuant jusqu'à épaissir.|Chou-fleur + jambon + béchamel + fromage, 20 min au four à 200 °C."),
    R("poelee_pdt_oeufs", "Poêlée pommes de terre-courgettes et œufs", "plat", 30, 1, "francaise", "plaques",
      { pdt: 250, courgette: 150, oignon: 40, oeufs: 120, huile_olive: 10 }, {},
      "Dorer les pommes de terre en dés 15 min à la poêle couverte.|Ajouter oignon et courgette 10 min.|Faire des trous, casser les œufs, couvrir 4 min."),
    R("veloute_butternut", "Velouté de butternut et tartine de chèvre", "plat", 35, 1, "francaise", "plaques mixeur",
      { courge: 350, oignon: 40, pdt: 100, creme_legere: 20, bouillon: 3, pain: 60, chevre: 30 }, G,
      "Couper courge et pomme de terre, cuire 25 min dans l'eau + bouillon avec l'oignon.|Mixer avec la crème.|Tartine de chèvre grillée."),
    R("merlu_patate_douce", "Merlu au citron, purée de patate douce et épinards", "plat", 25, 1, "francaise", "plaques",
      { merlu: 150, patate_douce: 250, epinards: 150, citron: 10, beurre: 5 }, {},
      "Cuire la patate douce en morceaux 15 min, écraser avec le beurre.|Chauffer les épinards.|Cuire le merlu 5 min à la poêle, citron."),
    R("sardines_salade_pdt", "Salade de pommes de terre aux sardines", "plat", 25, 1, "francaise", "plaques",
      { sardines: 90, pdt: 250, salade: 60, oignon: 20, huile_olive: 5, vinaigre: 5, moutarde: 5 }, Ga,
      "Cuire les pommes de terre 20 min, couper en rondelles.|Vinaigrette moutarde.|Mélanger avec oignon émincé, salade et sardines."),

    // =================== PLATS : ITALIENS ===================
    R("bolognaise", "Spaghetti bolognaise", "plat", 30, 1, "italienne", "plaques",
      { pates: 90, boeuf_hache: 100, coulis_tomate: 150, oignon: 40, carotte: 50, parmesan: 10, huile_olive: 5 }, G,
      "Faire revenir oignon et carotte râpée, puis la viande.|Ajouter le coulis, mijoter 15 min.|Cuire les pâtes, servir avec le parmesan."),
    R("carbonara", "Pâtes carbonara", "plat", 20, 2, "italienne", "plaques",
      { pates: 90, lardons: 50, oeufs: 60, parmesan: 15 }, {},
      "Cuire les pâtes. Dorer les lardons.|Battre l'œuf avec le parmesan.|Hors du feu, mélanger pâtes chaudes, lardons et œuf (+ un peu d'eau de cuisson)."),
    R("risotto_champignons", "Risotto aux champignons", "plat", 35, 2, "italienne", "plaques",
      { riz: 80, champignons: 150, oignon: 40, parmesan: 15, bouillon: 4, beurre: 8 }, Re,
      "Faire revenir oignon et riz dans le beurre 2 min.|Ajouter le bouillon chaud louche par louche en remuant, 18 min.|Ajouter les champignons poêlés et le parmesan."),
    R("pizza_maison", "Pizza maison jambon-champignons", "plat", 30, 1, "italienne", "four",
      { pate_pizza: 120, coulis_tomate: 60, jambon: 50, champignons: 60, mozzarella: 50 }, {},
      "Four à 240 °C. Étaler la pâte.|Coulis, jambon, champignons émincés, mozzarella.|Cuire 12-15 min."),
    R("gnocchis_tomate", "Gnocchis tomate-mozzarella", "plat", 20, 1, "italienne", "plaques",
      { gnocchi: 200, coulis_tomate: 120, mozzarella: 50, basilic: 3 }, Re,
      "Dorer les gnocchis à la poêle 5 min.|Ajouter le coulis, puis la mozzarella en morceaux, couvrir 3 min.|Basilic."),
    R("pates_saumon_epinards", "Pâtes au saumon et épinards", "plat", 25, 1, "italienne", "plaques",
      { pates: 85, saumon: 100, epinards: 150, creme_legere: 30, ail: 5 }, Re,
      "Cuire les pâtes.|Faire revenir ail et épinards, ajouter le saumon en dés 5 min.|Ajouter la crème, mélanger aux pâtes."),
    R("minestrone", "Minestrone", "plat", 40, 1, "italienne", "plaques",
      { haricots_rouges: 80, pates: 40, courgette: 100, carotte: 80, tomates_concassees: 150, oignon: 40, bouillon: 3, parmesan: 10 }, G,
      "Faire revenir oignon, carotte et courgette en dés.|Ajouter tomates, bouillon et 500 ml d'eau, cuire 20 min.|Ajouter haricots et petites pâtes 10 min. Parmesan."),
    R("pates_thon_olives", "Pâtes complètes tomate, thon et olives", "plat", 20, 1, "italienne", "plaques",
      { pates_completes: 90, thon: 80, coulis_tomate: 150, olives: 15, oignon: 30 }, G,
      "Cuire les pâtes.|Faire revenir l'oignon, ajouter coulis, thon émietté et olives 5 min.|Mélanger."),

    // =================== PLATS : MÉDITERRANÉENS / ORIENTAUX ===================
    R("poulet_citron_semoule", "Poulet au citron, semoule et légumes rôtis", "plat", 40, 1, "mediterraneenne", "four plaques",
      { poulet: 140, semoule: 70, courgette: 150, poivron: 100, citron: 15, huile_olive: 10 }, G,
      "Four à 200 °C : poulet, courgette et poivron en morceaux, huile, citron, sel, 30 min.|Préparer la semoule à l'eau bouillante."),
    R("saumon_quinoa_brocoli", "Saumon, quinoa et brocoli", "plat", 25, 1, "mediterraneenne", "plaques",
      { saumon: 130, quinoa: 60, brocoli: 200, citron: 10 }, Ga,
      "Cuire le quinoa 15 min et le brocoli 8 min.|Saumon à la poêle 6-8 min.|Citron."),
    R("bowl_pois_chiches", "Bowl pois chiches, feta et crudités", "plat", 20, 1, "mediterraneenne", "plaques",
      { pois_chiches: 150, feta: 40, concombre: 100, tomate_cerise: 100, oignon: 20, huile_olive: 10, citron: 10, boulgour: 50 }, Ga,
      "Cuire le boulgour 12 min.|Assembler avec pois chiches rincés, légumes, feta.|Arroser d'huile et de citron."),
    R("dinde_pita", "Brochettes de dinde, pita et sauce yaourt", "plat", 25, 1, "mediterraneenne", "plaques",
      { dinde: 140, pain_pita: 70, yaourt_grec: 60, concombre: 80, ail: 3, tomate: 100 }, Ga,
      "Cuire la dinde en cubes à la poêle (paprika, cumin).|Sauce : yaourt + concombre râpé + ail.|Garnir la pita avec dinde, tomate et sauce."),
    R("shakshuka", "Shakshuka (œufs à la tomate) et pain", "plat", 25, 1, "orientale", "plaques",
      { oeufs: 120, tomates_concassees: 250, poivron: 100, oignon: 50, cumin: 1, paprika: 1, pain: 60, huile_olive: 5 }, {},
      "Faire revenir oignon et poivron, ajouter tomates et épices, 10 min.|Casser les œufs dans la sauce, couvrir 6 min.|Servir avec le pain."),
    R("couscous_poulet", "Couscous poulet-légumes", "plat", 60, 2, "orientale", "plaques",
      { poulet_cuisse: 150, semoule: 70, courgette: 120, carotte: 120, pois_chiches: 60, oignon: 40, concentre_tomate: 10, bouillon: 3, cumin: 2 }, G,
      "Dorer le poulet et l'oignon.|Ajouter carottes, concentré, épices, bouillon et eau à hauteur, 30 min.|Ajouter courgettes et pois chiches 15 min. Préparer la semoule."),
    R("tajine_poulet", "Tajine de poulet aux carottes et citron", "plat", 50, 2, "orientale", "plaques",
      { poulet_cuisse: 150, carotte: 150, oignon: 60, olives: 15, citron: 20, semoule: 60, cumin: 1, huile_olive: 5 }, G,
      "Dorer poulet et oignon dans l'huile avec le cumin.|Ajouter carottes en rondelles, citron, un verre d'eau, mijoter 35 min à couvert.|Olives 5 min avant la fin. Semoule à côté."),

    // =================== PLATS : MEXICAINS / AMÉRICAINS ===================
    R("chili_sin_carne", "Chili sin carne (végétarien)", "plat", 35, 1, "mexicaine", "plaques",
      { haricots_rouges: 150, mais: 60, tomates_concassees: 200, poivron: 100, oignon: 50, riz: 60, paprika: 2, cumin: 1 }, { ...G, tags: "piment" },
      "Faire revenir oignon et poivron.|Ajouter tomates, haricots, maïs et épices, mijoter 20 min.|Servir avec le riz."),
    R("chili_con_carne", "Chili con carne", "plat", 35, 1, "mexicaine", "plaques",
      { boeuf_hache: 100, haricots_rouges: 120, tomates_concassees: 200, oignon: 50, riz: 60, paprika: 2 }, { ...G, tags: "piment" },
      "Faire revenir oignon et viande.|Ajouter tomates, haricots et épices, mijoter 20 min.|Servir avec le riz."),
    R("fajitas_poulet", "Fajitas au poulet", "plat", 25, 1, "mexicaine", "plaques",
      { tortilla: 120, poulet: 120, poivron: 150, oignon: 50, fromage_blanc: 30, paprika: 2, huile_colza: 5 }, {},
      "Faire sauter poulet, poivron et oignon en lanières avec le paprika.|Garnir les tortillas chaudes, ajouter le fromage blanc."),
    R("burger_maison", "Burger maison et potatoes au four", "plat", 35, 1, "americaine", "four plaques",
      { pain_burger: 80, boeuf_hache: 125, emmental: 20, tomate: 50, salade: 20, oignon: 20, pdt: 200, huile_olive: 8 }, {},
      "Potatoes : quartiers de pommes de terre + huile + paprika, 30 min à 210 °C.|Cuire le steak, fromage dessus en fin de cuisson.|Monter le burger."),
    R("patate_douce_farcie", "Patate douce au four, poulet et maïs", "plat", 50, 1, "americaine", "four plaques",
      { patate_douce: 300, poulet: 100, fromage_blanc: 50, mais: 50 }, Ga,
      "Cuire la patate douce entière 45 min à 200 °C (ou 10 min au micro-ondes).|Ouvrir, garnir de poulet poêlé, maïs et fromage blanc."),
    R("salade_cesar", "Salade César au poulet", "plat", 20, 1, "americaine", "plaques",
      { poulet: 120, salade: 120, pain: 30, parmesan: 15, yaourt: 40, huile_olive: 5, moutarde: 5, citron: 5 }, Ga,
      "Cuire le poulet, griller le pain en croûtons.|Sauce : yaourt + moutarde + citron + huile + parmesan.|Mélanger avec la salade."),

    // =================== PLATS : ASIATIQUES / INDIENS ===================
    R("poulet_saute_legumes", "Poulet sauté aux légumes et riz", "plat", 25, 1, "asiatique", "plaques",
      { poulet: 130, brocoli: 100, carotte: 80, poivron: 80, sauce_soja: 15, gingembre: 5, ail: 3, riz: 70, huile_colza: 8 }, G,
      "Cuire le riz.|Saisir le poulet en lanières à feu vif, puis les légumes 5 min.|Ajouter soja, ail et gingembre râpés."),
    R("riz_cantonais", "Riz cantonais maison", "plat", 20, 1, "asiatique", "plaques",
      { riz: 75, oeufs: 60, jambon: 50, petits_pois: 80, oignon: 30, sauce_soja: 10, huile_colza: 8 }, G,
      "Cuire le riz (idéalement la veille).|Omelette fine coupée en lanières.|Faire sauter riz, petits pois, oignon et jambon, ajouter omelette et soja."),
    R("nouilles_crevettes", "Nouilles de riz sautées aux crevettes", "plat", 20, 1, "asiatique", "plaques",
      { vermicelles_riz: 70, crevettes: 120, carotte: 80, poivron: 80, oignon: 30, sauce_soja: 15, huile_colza: 8, citron: 5 }, Ga,
      "Tremper les vermicelles 5 min dans l'eau chaude.|Faire sauter les légumes en lanières, puis crevettes et vermicelles.|Soja et citron."),
    R("curry_pois_chiches", "Curry de pois chiches, épinards et coco", "plat", 30, 1, "indienne", "plaques",
      { pois_chiches: 150, epinards: 120, tomates_concassees: 150, lait_coco: 60, oignon: 50, curry: 3, riz: 60 }, G,
      "Faire revenir oignon et curry.|Ajouter tomates, lait de coco, pois chiches, épinards, 15 min.|Servir avec le riz."),
    R("dahl_lentilles", "Dahl de lentilles corail", "plat", 30, 1, "indienne", "plaques",
      { lentilles_corail: 80, lait_coco: 50, tomates_concassees: 150, oignon: 50, curry: 3, gingembre: 5, riz: 50, epinards: 80 }, G,
      "Faire revenir oignon, gingembre et curry.|Ajouter lentilles, tomates, lait de coco et 300 ml d'eau, 20 min.|Ajouter les épinards. Servir avec le riz."),
    R("poulet_tikka", "Poulet façon tikka masala et riz", "plat", 35, 1, "indienne", "plaques",
      { poulet: 140, yaourt: 60, curry: 4, tomates_concassees: 150, oignon: 50, riz: 70, huile_colza: 5 }, G,
      "Mariner le poulet en cubes dans le yaourt et la moitié du curry (10 min ou la veille).|Faire revenir oignon et curry, ajouter tomates puis poulet, 15 min.|Servir avec le riz."),
    R("tofu_brocoli", "Tofu sauté au brocoli et riz", "plat", 20, 1, "asiatique", "plaques",
      { tofu: 150, brocoli: 200, sauce_soja: 15, gingembre: 5, ail: 3, riz: 70, huile_colza: 8 }, G,
      "Cuire le riz.|Dorer le tofu en cubes, ajouter le brocoli 6 min.|Soja, ail et gingembre."),
    R("saumon_soja_miel", "Saumon laqué soja-miel, riz et haricots verts", "plat", 20, 1, "asiatique", "plaques",
      { saumon: 130, sauce_soja: 15, miel: 8, riz: 70, haricots_verts: 150 }, {},
      "Cuire riz et haricots verts.|Cuire le saumon à la poêle, ajouter soja + miel en fin de cuisson pour laquer."),
    R("poulet_curry_coco", "Poulet au curry et lait de coco, riz", "plat", 30, 1, "asiatique", "plaques",
      { poulet: 130, lait_coco: 50, curry: 3, courgette: 150, oignon: 40, riz: 70 }, G,
      "Faire revenir oignon et poulet avec le curry.|Ajouter courgette en dés et lait de coco, 15 min.|Servir avec le riz."),
  ];

  // =================================================================
  //  PAIN PRÉFÉRÉ (questionnaire « Ce que tu aimes » → pref_repas.pain)
  //  Le pain des recettes (pain, pain_complet, pain_mie_complet) est
  //  remplacé par le pain choisi : calories Ciqual, prix et courses suivent.
  //  Pains à burger et pita ne changent pas.
  // =================================================================
  // sorte : [libellé, Ciqual pain, Ciqual pain de mie, €/kg pain, €/kg pain de mie, adjectif]
  const SORTES_PAIN = {
    blanc: ["Blanc", 7001, 7200, 4, 3.5, "blanc"],
    tradition: ["Tradition / levain", 7007, 7200, 5.5, 3.5, "tradition"],
    campagne: ["Campagne", 7100, 7200, 5, 3.5, "de campagne"],
    complet: ["Complet", 7110, 7111, 5.5, 4.5, "complet"],
    cereales: ["Céréales / graines", 7255, 7113, 7, 5, "aux céréales"],
    seigle: ["Seigle", 7125, 7111, 6, 4.5, "de seigle"],
    sans_gluten: ["Sans gluten", 7130, 7116, 12, 10, "sans gluten"],
  };
  // forme : [libellé, poids d'un achat en g, nom à l'achat (1, plusieurs)]
  const FORMES_PAIN = {
    baguette: ["Baguette", 250, "baguette", "baguettes"],
    boule: ["Boule / miche", 400, "boule", "boules"],
    tranche: ["Pain tranché (boule ou pavé déjà coupé)", 400, "pain", "pains"],
    mie: ["Pain de mie (en sachet)", 500, "paquet", "paquets"],
  };
  const PAINS_RECETTES = ["pain", "pain_complet", "pain_mie_complet"];

  function nomPain(sorte, forme) {
    const a = SORTES_PAIN[sorte][5];
    if (forme === "baguette") {
      if (sorte === "blanc") return "Baguette";
      return "Baguette " + ({ complet: "complète", tradition: "tradition" }[sorte] || a);
    }
    if (forme === "mie") return "Pain de mie" + (sorte === "blanc" ? "" : " " + a);
    return "Pain " + a + (forme === "boule" ? " (boule)" : " (en tranches)");
  }
  // id de l'ingrédient pour une sorte et une forme (créé à la demande)
  function idPain(sorte, forme) {
    // pas de pain de mie tradition, de campagne ou de seigle en rayon : le plus proche
    if (forme === "mie") sorte = { tradition: "blanc", campagne: "blanc", seigle: "complet" }[sorte] || sorte;
    const id = "pain_" + sorte + "_" + forme;
    if (!INGREDIENTS[id]) {
      const s = SORTES_PAIN[sorte], f = FORMES_PAIN[forme], mie = forme === "mie";
      INGREDIENTS[id] = [nomPain(sorte, forme), mie ? s[2] : s[1], "boulangerie", mie ? s[4] : s[3],
        sorte === "sans_gluten" ? "" : "gluten", "", f[1] + ":" + f[2] + ":" + f[3]];
    }
    return id;
  }
  // pain qui remplace celui d'une recette (null = garder celui de la recette)
  function painChoisi(idRecette, p) {
    const sorte = SORTES_PAIN[p?.sorte] ? p.sorte : null, forme = FORMES_PAIN[p?.forme] ? p.forme : null;
    if (!sorte && !forme) return null;
    // la recette demande du pain de mie (croque-monsieur…) : on garde un pain de mie
    const mie = idRecette === "pain_mie_complet";
    const s = sorte || (idRecette === "pain" ? "blanc" : "complet");
    const f = mie && forme !== "tranche" ? "mie" : forme || (mie ? "mie" : "baguette");
    return idPain(s, f);
  }
  const prefPain = () => window.AppAPI?.etat?.profil?.pref_repas?.pain || null;
  RECETTES.forEach((r) => {
    if (!Object.keys(r.ing).some((id) => PAINS_RECETTES.includes(id))) return;
    const base = r.ing;
    let cle = "", cache = base;
    Object.defineProperty(r, "ing", {
      enumerable: true,
      get() {
        const p = prefPain(), k = p ? p.sorte + "/" + p.forme : "";
        if (k !== cle) {
          cle = k; cache = {};
          for (const [id, g] of Object.entries(base)) {
            const n = PAINS_RECETTES.includes(id) ? painChoisi(id, p) || id : id;
            cache[n] = (cache[n] || 0) + g;
          }
        }
        return cache;
      },
    });
  });

  // Plats dont le féculent (riz, pâtes, pommes de terre, pain…) est un accompagnement :
  // le soir, pour perdre du poids, on peut le servir sans, avec plus de légumes.
  // Les autres plats avec féculent (pâtes bolognaise, pizza, lentilles…) ne sont pas proposés le soir.
  // id → nom du plat servi le soir, sans féculent
  const SOIR_SANS_FECULENT = new Map([
    ["poulet_four_pdt", "Cuisses de poulet au four et haricots verts"],
    ["steak_puree_carottes", "Steak haché et carottes"],
    ["gratin_pates_jambon", "Gratin de brocoli au jambon"],
    ["quiche_lorraine", "Quiche lorraine sans pâte et salade"],
    ["papillote_cabillaud", "Cabillaud en papillote et courgettes"],
    ["saumon_haricots_pdt", "Saumon et haricots verts"],
    ["boeuf_carottes", "Bœuf mijoté aux carottes et champignons, sans pommes de terre"],
    ["dinde_creme_champignons", "Escalope de dinde à la crème et champignons"],
    ["omelette_champignons", "Omelette aux champignons et salade"],
    ["soupe_legumes_chevre", "Soupe de légumes au chèvre, sans pain"],
    ["ratatouille_oeuf", "Ratatouille et œufs au plat"],
    ["filet_mignon_moutarde", "Filet mignon à la moutarde et haricots verts"],
    ["salade_nicoise", "Salade niçoise sans pommes de terre"],
    ["gratin_chou_fleur", "Gratin de chou-fleur au jambon, sans chapelure"],
    ["veloute_butternut", "Velouté de butternut au chèvre, sans tartine"],
    ["merlu_patate_douce", "Merlu au citron et épinards"],
    ["sardines_salade_pdt", "Salade composée aux sardines"],
    ["shakshuka", "Shakshuka (œufs à la tomate), sans pain"],
    ["couscous_poulet", "Poulet et légumes façon couscous, sans semoule"],
    ["tajine_poulet", "Tajine de poulet aux carottes et citron, sans semoule"],
    ["chili_con_carne", "Chili con carne sans riz ni haricots"],
    ["fajitas_poulet", "Poêlée de poulet et poivrons façon fajitas"],
    ["salade_cesar", "Salade César au poulet, sans croûtons"],
    ["poulet_saute_legumes", "Poulet sauté aux légumes"],
    ["poulet_tikka", "Poulet façon tikka masala"],
    ["tofu_brocoli", "Tofu sauté au brocoli"],
    ["saumon_soja_miel", "Saumon laqué soja-miel et haricots verts"],
    ["poulet_curry_coco", "Poulet au curry et lait de coco"],
    ["saumon_quinoa_brocoli", "Saumon et brocoli"],
    ["poulet_citron_semoule", "Poulet au citron et légumes rôtis"],
    ["dinde_pita", "Brochettes de dinde, crudités et sauce yaourt"],
    ["pates_saumon_epinards", "Saumon à la crème et aux épinards"],
  ]);

  return { INGREDIENTS, RECETTES, SORTES_PAIN, FORMES_PAIN, nomPain, SOIR_SANS_FECULENT };
})();
