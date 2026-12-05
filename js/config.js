// =====================================================================
//  CONFIGURATION DE L'APPLICATION  —  c'est le fichier à modifier en 1er
// =====================================================================

window.APP_CONFIG = {
  // Nom affiché en haut de l'appli
  nomAppli: "Ma Forme",

  // --- Connexion Supabase (base de données + comptes) -----------------
  // Laisse vide ("") pour utiliser le MODE DÉMO : les données restent
  // seulement dans ce navigateur (pratique pour tester).
  // Une fois ton projet Supabase créé (voir README.md), colle ici :
  //   Project Settings > API > "Project URL" et "anon public key"
  SUPABASE_URL: "https://maebasyyfdueqtzkonie.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_OX63_dGLDH4g2XEG0rSAxw_zo4T0ro-",

  // true  = n'importe qui ayant le lien peut créer un compte
  // false = seuls les comptes que TU crées dans Supabase peuvent se connecter
  inscriptionOuverte: false,

  // --- Réglages du programme sportif ----------------------------------
  // Minutes d'endurance par SEMAINE selon les recommandations
  // (OMS / HAS : 150 min minimum, 200-300 min pour une perte de poids durable)
  cardioMinutesDepart: { sedentaire: 60, debutant: 90, intermediaire: 150, confirme: 180 },
  cardioMinutesObjectif: 250,      // plafond visé
  cardioProgressionHebdo: 10,      // + X minutes par semaine
  imcFaibleImpact: 35,             // au-dessus : pas de sauts ni de course

  // Rythme de perte considéré comme "sain" (kg/semaine) pour les messages
  rythmeMaxConseille: 1.0,
};
