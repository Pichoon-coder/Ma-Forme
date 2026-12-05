// =====================================================================
//  ACCÈS AUX DONNÉES
//  - Mode Supabase : comptes + données en ligne (partage possible)
//  - Mode démo     : tout reste dans ce navigateur (localStorage)
//  Tu n'as normalement pas besoin de modifier ce fichier.
// =====================================================================

(function () {
  const C = window.APP_CONFIG;
  const modeDemo = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;

  // ------------------------------------------------------------------
  //  MODE SUPABASE
  // ------------------------------------------------------------------
  function creerSupabase() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    let user = null;
    const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

    return {
      modeDemo: false,
      async utilisateur() {
        const { data } = await sb.auth.getSession();
        user = data.session?.user || null;
        return user;
      },
      async connexion(email, mdp) {
        const d = ok(await sb.auth.signInWithPassword({ email, password: mdp }));
        user = d.user; return user;
      },
      async inscription(email, mdp, infos = {}) {
        const d = ok(await sb.auth.signUp({ email, password: mdp, options: { data: infos } }));
        if (!d.session) throw new Error("Compte créé : confirme ton adresse via l'e-mail reçu, puis connecte-toi.");
        user = d.user; return user;
      },
      async deconnexion() { await sb.auth.signOut(); user = null; },
      async motDePasseOublie(email) {
        ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] }));
      },
      async changerMotDePasse(mdp) { ok(await sb.auth.updateUser({ password: mdp })); },
      surChangementAuth(cb) { sb.auth.onAuthStateChange((evt) => cb(evt)); },

      async lireProfil() {
        const d = ok(await sb.from("profils").select("*").eq("id", user.id).maybeSingle());
        return d;
      },
      async enregistrerProfil(p) {
        const d = ok(await sb.from("profils").upsert({ ...p, id: user.id }).select().single());
        return d;
      },
      async listerPesees() {
        return ok(await sb.from("pesees").select("*").eq("user_id", user.id).order("date"));
      },
      async ajouterPesee(p) {
        return ok(await sb.from("pesees").upsert({ ...p, user_id: user.id }, { onConflict: "user_id,date" }).select().single());
      },
      async supprimerPesee(id) { ok(await sb.from("pesees").delete().eq("id", id)); },
      async listerSeances() {
        return ok(await sb.from("seances").select("*").eq("user_id", user.id).order("date"));
      },
      // --- Notifications
      async clePush() {
        const r = await fetch(`${C.SUPABASE_URL}/functions/v1/rappels?action=cle`, { headers: { apikey: C.SUPABASE_ANON_KEY } });
        if (!r.ok) throw new Error("La fonction « rappels » ne répond pas (est-elle déployée ?)");
        return (await r.json()).cle;
      },
      async enregistrerAbonnement(abo, appareil) {
        const k = abo.keys || {};
        ok(await sb.from("abonnements_push").upsert({ endpoint: abo.endpoint, p256dh: k.p256dh, auth: k.auth, appareil, user_id: user.id }, { onConflict: "endpoint" }));
      },
      async compterAbonnements() {
        const { count } = await sb.from("abonnements_push").select("id", { count: "exact", head: true }).eq("user_id", user.id);
        return count || 0;
      },
      async notificationTest() {
        const { data, error } = await sb.functions.invoke("rappels", { body: { action: "test" } });
        if (error) {
          let detail = error.message;
          try { detail = (await error.context.json()).erreur || detail; } catch (e) {}
          throw new Error(detail);
        }
        return data;
      },
      async enregistrerSeance(s) {
        return ok(await sb.from("seances").upsert({ ...s, user_id: user.id }, { onConflict: "user_id,date" }).select().single());
      },
    };
  }

  // ------------------------------------------------------------------
  //  MODE DÉMO (localStorage)
  // ------------------------------------------------------------------
  function creerDemo() {
    const K = "maforme_demo";
    const lire = () => JSON.parse(localStorage.getItem(K) || '{"comptes":{},"donnees":{}}');
    const ecrire = (x) => localStorage.setItem(K, JSON.stringify(x));
    const sessionKey = K + "_session";
    let user = null;
    async function hash(t) {
      if (window.crypto?.subtle) {
        const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
        return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
      }
      return btoa(unescape(encodeURIComponent(t)));
    }
    const donnees = () => { const db = lire(); db.donnees[user.id] ||= { profil: null, pesees: [], seances: [] }; return db; };
    const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

    return {
      modeDemo: true,
      async utilisateur() {
        const email = localStorage.getItem(sessionKey);
        user = email ? { id: email, email } : null;
        return user;
      },
      async connexion(email, mdp) {
        email = email.trim().toLowerCase();
        const db = lire();
        if (!db.comptes[email] || db.comptes[email] !== (await hash(mdp))) throw new Error("Identifiant ou mot de passe incorrect.");
        localStorage.setItem(sessionKey, email);
        user = { id: email, email }; return user;
      },
      async inscription(email, mdp) {
        email = email.trim().toLowerCase();
        const db = lire();
        if (db.comptes[email]) throw new Error("Ce compte existe déjà.");
        db.comptes[email] = await hash(mdp); ecrire(db);
        localStorage.setItem(sessionKey, email);
        user = { id: email, email }; return user;
      },
      async deconnexion() { localStorage.removeItem(sessionKey); user = null; },
      async motDePasseOublie() { throw new Error("Indisponible en mode démo."); },
      async changerMotDePasse(mdp) { const db = lire(); db.comptes[user.id] = await hash(mdp); ecrire(db); },
      surChangementAuth() {},

      async lireProfil() { return donnees().donnees[user.id].profil; },
      async enregistrerProfil(p) { const db = donnees(); db.donnees[user.id].profil = { ...db.donnees[user.id].profil, ...p, id: user.id }; ecrire(db); return db.donnees[user.id].profil; },
      async listerPesees() { return donnees().donnees[user.id].pesees.slice().sort((a, b) => a.date.localeCompare(b.date)); },
      async ajouterPesee(p) {
        const db = donnees(); const l = db.donnees[user.id].pesees;
        const i = l.findIndex((x) => x.date === p.date);
        const e = { ...(i >= 0 ? l[i] : { id: uid() }), ...p };
        if (i >= 0) l[i] = e; else l.push(e);
        ecrire(db); return e;
      },
      async supprimerPesee(id) { const db = donnees(); db.donnees[user.id].pesees = db.donnees[user.id].pesees.filter((x) => x.id !== id); ecrire(db); },
      async listerSeances() { return donnees().donnees[user.id].seances.slice().sort((a, b) => a.date.localeCompare(b.date)); },
      async clePush() { throw new Error("Notifications indisponibles en mode démo."); },
      async enregistrerAbonnement() {},
      async compterAbonnements() { return 0; },
      async notificationTest() { throw new Error("Indisponible en mode démo."); },
      async enregistrerSeance(s) {
        const db = donnees(); const l = db.donnees[user.id].seances;
        const i = l.findIndex((x) => x.date === s.date);
        const e = { ...(i >= 0 ? l[i] : { id: uid() }), ...s };
        if (i >= 0) l[i] = e; else l.push(e);
        ecrire(db); return e;
      },
    };
  }

  window.DB = modeDemo ? creerDemo() : creerSupabase();
})();
