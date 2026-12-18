// =====================================================================
//  FONCTION SUPABASE « rappels »  (Edge Functions > nom : rappels)
//  - appelée toutes les 5 minutes par le planificateur (cron)
//  - envoie les notifications (sport, pesée, repas)
//  - reçoit les données de l'app Santé envoyées par le raccourci iPhone
//  - génère et garde elle-même ses clés de notification (rien à copier)
//  À copier tel quel dans l'éditeur Supabase.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SB_SECRET_KEY")!,
);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-secret",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function reglage(cle: string) {
  const { data, error } = await sb.from("reglages_prives").select("valeur").eq("cle", cle).maybeSingle();
  if (error) throw new Error("Lecture des réglages impossible : " + error.message);
  return data?.valeur as string | undefined;
}
async function clesVapid() {
  let pub = await reglage("vapid_public"), priv = await reglage("vapid_prive");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    pub = k.publicKey; priv = k.privateKey;
    const { error } = await sb.from("reglages_prives").upsert([{ cle: "vapid_public", valeur: pub }, { cle: "vapid_prive", valeur: priv }]);
    if (error) throw new Error("Enregistrement des clés impossible : " + error.message);
  }
  webpush.setVapidDetails("mailto:rappels@ma-forme.app", pub, priv);
  return pub;
}

// Date / jour / minutes dans le fuseau de la personne
function maintenantLocal(fuseau: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: fuseau || "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const jours: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { date: `${p.year}-${p.month}-${p.day}`, jour: jours[p.weekday], minutes: Number(p.hour) * 60 + Number(p.minute) };
}
const enMinutes = (h?: string) => { const [a, b] = (h || "").split(":").map(Number); return isNaN(a) ? null : a * 60 + (b || 0); };
// on envoie dans les 3 heures qui suivent l'heure choisie (si le cron a eu un raté)
const dansLaFenetre = (now: number, h: number | null) => h != null && now >= h && now < h + 180;

async function envoyer(userId: string, message: Record<string, string>, erreurs: string[] = []) {
  const { data: abos, error } = await sb.from("abonnements_push").select("*").eq("user_id", userId);
  if (error) throw new Error("Lecture des abonnements impossible : " + error.message);
  let ok = 0;
  for (const a of abos || []) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(message), { TTL: 3600 });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from("abonnements_push").delete().eq("id", a.id); // appareil désabonné
      else { console.error("Échec d'envoi", code, (e as Error).message, (e as { body?: string }).body); erreurs.push(`${code} ${(e as { body?: string }).body || (e as Error).message}`); }
    }
  }
  return ok;
}

const REPAS: [string, string, { icone: string; titre: string; texte: string }][] = [
  ["pdj", "petit_dej", { icone: "☕", titre: "Petit-déjeuner", texte: "ton petit-déjeuner" }],
  ["dej", "dejeuner", { icone: "🍽️", titre: "Déjeuner", texte: "ton déjeuner" }],
  ["din", "diner", { icone: "🌙", titre: "Dîner", texte: "ton dîner" }],
];

async function tournee() {
  let { data: profils, error } = await sb.from("profils").select("*").or("rappel_sport.eq.true,rappel_pesee.eq.true,rappel_pdj.eq.true,rappel_dej.eq.true,rappel_din.eq.true");
  if (error) {
    // colonnes des rappels de repas absentes (installation.sql pas relancé) : on garde sport + pesée
    ({ data: profils, error } = await sb.from("profils").select("*").or("rappel_sport.eq.true,rappel_pesee.eq.true"));
    if (error) throw new Error("Lecture des profils impossible : " + error.message);
  }
  const bilan: string[] = [];
  for (const p of profils || []) {
    const t = maintenantLocal(p.fuseau);
    const weekend = t.jour === 0 || t.jour === 6;

    // --- Séance de sport
    if (p.rappel_sport && (p.jours_sport || []).includes(t.jour) && p.rappel_sport_envoye !== t.date
        && dansLaFenetre(t.minutes, enMinutes(weekend ? p.rappel_sport_weekend : p.rappel_sport_semaine))) {
      const { data: faite } = await sb.from("seances").select("id").eq("user_id", p.id).eq("date", t.date).eq("terminee", true).maybeSingle();
      if (!faite) {
        await envoyer(p.id, { titre: "💪 C'est l'heure du sport !", corps: `${p.prenom || "Hey"}, ta séance du jour t'attend. Chaque séance compte !`, url: "./#sport", tag: "sport" });
        bilan.push(`sport → ${p.prenom}`);
      }
      await sb.from("profils").update({ rappel_sport_envoye: t.date }).eq("id", p.id);
    }

    // --- Pesée : tous les jours, à l'heure choisie pour ce jour-là (vide = pas de rappel ce jour)
    const hp = p.rappel_pesee_heures && String(t.jour) in p.rappel_pesee_heures ? p.rappel_pesee_heures[String(t.jour)] : p.rappel_pesee_heure;
    if (p.rappel_pesee && hp && p.rappel_pesee_envoye !== t.date
        && dansLaFenetre(t.minutes, enMinutes(hp))) {
      const { data: pesee } = await sb.from("pesees").select("id").eq("user_id", p.id).eq("date", t.date).maybeSingle();
      if (!pesee) {
        await envoyer(p.id, { titre: "⚖️ Pesée du matin", corps: "À jeun, après être passé aux toilettes. Note ton poids : c'est la moyenne de la semaine qui compte !", url: "./#poids", tag: "pesee" });
        bilan.push(`pesée → ${p.prenom}`);
      }
      await sb.from("profils").update({ rappel_pesee_envoye: t.date }).eq("id", p.id);
    }

    // --- Repas (seulement si le repas n'est pas encore noté)
    for (const [cle, repas, nom] of REPAS) {
      if (!p[`rappel_${cle}`] || p[`rappel_${cle}_envoye`] === t.date) continue;
      const h = enMinutes(p[`rappel_${cle}_heure`]);
      if (h == null || t.minutes < h || t.minutes >= h + 120) continue;
      const { data: note } = await sb.from("repas_entrees").select("id").eq("user_id", p.id).eq("date", t.date).eq("repas", repas).limit(1);
      if (!note?.length) {
        await envoyer(p.id, { titre: `${nom.icone} ${nom.titre}`, corps: `Pense à noter ${nom.texte} dans l'appli.`, url: "./#repas", tag: "repas-" + cle });
        bilan.push(`${repas} → ${p.prenom}`);
      }
      await sb.from("profils").update({ [`rappel_${cle}_envoye`]: t.date }).eq("id", p.id);
    }
  }
  return bilan;
}

// ---------------------------------------------------------------------
//  IMPORT SANTÉ : le raccourci iPhone « Bascule Santé » envoie les
//  totaux du jour (pas, minutes d'exercice, calories actives)
// ---------------------------------------------------------------------
const nombre = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return isFinite(n) && n >= 0 ? Math.round(n) : null;
};
async function importSante(c: Record<string, unknown>) {
  const cle = String(c.cle || "").trim();
  if (cle.length < 20) return json({ ok: false, message: "Clé Bascule manquante ou incomplète." }, 400);
  const { data: p, error } = await sb.from("profils").select("id, prenom, fuseau").eq("cle_sante", cle).maybeSingle();
  if (error) throw new Error("Lecture du profil impossible : " + error.message);
  if (!p) return json({ ok: false, message: "Clé Bascule inconnue : copie-la à nouveau depuis le profil." }, 401);
  // raccourci désactivé dans Profil › Montre & app Santé (ex. Garmin Connect relié à la place)
  const { data: r } = await sb.from("profils").select("raccourci_sante").eq("id", p.id).maybeSingle();
  if (r?.raccourci_sante === false) return json({ ok: false, message: "Bascule : le raccourci Santé est désactivé (Profil › Montre & app Santé). Supprime ses automatisations dans l'app Raccourcis." });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(c.date || "")) ? String(c.date) : maintenantLocal(p.fuseau).date;
  // le raccourci iPhone envoie 2 sommes de pas (montre et iPhone) : on garde la plus grande
  const pas = c.pas != null && c.pas !== "" ? nombre(c.pas) : Math.max(nombre(c.pas_montre) ?? 0, nombre(c.pas_iphone) ?? 0);
  const kcal = nombre(c.kcal), minutes = nombre(c.minutes);
  // Garmin Connect l'emporte : si la synchro Garmin a déjà rempli ce jour, Santé ne remplace rien
  const { data: deja } = await sb.from("sante_jour").select("source").eq("user_id", p.id).eq("date", date).maybeSingle();
  if (deja?.source === "garmin") {
    return json({ ok: true, message: `Bascule : le ${date.split("-").reverse().join("/")} est déjà synchronisé par Garmin Connect, rien de remplacé.` });
  }
  const { error: e1 } = await sb.from("sante_jour").upsert({ user_id: p.id, date, pas, kcal_actives: kcal, minutes_exercice: minutes, source: "sante", maj: new Date().toISOString() });
  if (e1) throw new Error("Enregistrement impossible : " + e1.message);
  // une seule activité "montre" par jour, remplacée à chaque envoi
  const ext = "montre:" + date;
  await sb.from("activites").delete().eq("user_id", p.id).eq("ext_id", ext);
  if (minutes && minutes > 0) {
    const { error: e2 } = await sb.from("activites").insert({ user_id: p.id, date, type: "montre", nom: "Montre (minutes d'exercice)", minutes, met: 4.0, source: "montre", ext_id: ext });
    if (e2) throw new Error("Activité non enregistrée : " + e2.message);
  }
  return json({ ok: true, message: `Bascule : ${pas ?? 0} pas, ${minutes ?? 0} min d'exercice, ${kcal ?? 0} kcal actives enregistrés pour le ${date.split("-").reverse().join("/")}.` });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = new URL(req.url);
    const corps = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    if (corps?.action === "sante") return await importSante(corps);
    const cle = await clesVapid();

    // 1) L'appli demande la clé publique pour s'abonner
    if (url.searchParams.get("action") === "cle") return json({ cle });

    // 2) Appel du planificateur (toutes les 5 min)
    const secret = req.headers.get("x-cron-secret");
    if (secret) {
      if (secret !== (await reglage("cron_secret"))) return json({ erreur: "secret invalide" }, 401);
      return json({ envoyes: await tournee() });
    }

    // 3) Notification de test demandée depuis l'appli par une personne connectée
    const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data } = await sb.auth.getUser(jeton);
    if (!data?.user) return json({ erreur: "non connecté" }, 401);
    const erreurs: string[] = [];
    const n = await envoyer(data.user.id, { titre: "🔔 Test réussi", corps: "Les rappels de Ma Forme arriveront ici.", url: "./#profil", tag: "test" }, erreurs);
    return json({ appareils: n, erreurs });
  } catch (e) {
    console.error(e);
    return json({ erreur: (e as Error).message }, 500);
  }
});
