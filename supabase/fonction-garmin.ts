// =====================================================================
//  FONCTION SUPABASE « garmin »  (Edge Functions > nom : garmin)
//  Importe les données de Garmin Connect (voie NON officielle : on se
//  connecte comme l'appli Garmin Connect du téléphone).
//  - action « connecter »  : e-mail + mot de passe Garmin → jetons
//    (le mot de passe n'est JAMAIS enregistré, seuls les jetons le sont,
//    dans la table protégée garmin_comptes, illisible depuis l'appli)
//  - action « code »        : code de vérification (si double authentification)
//  - action « synchroniser »: importe les derniers jours
//  - action « deconnecter » : efface les jetons
//  - appel du planificateur (en-tête x-cron-secret) : synchro de tout le
//    monde, une fois par jour à 23 h 59 heure locale
//  Verify JWT : désactivé (la fonction vérifie elle-même qui appelle).
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SB_SECRET_KEY")!,
);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info, x-cron-secret",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Erreur à montrer telle quelle à la personne
class Message extends Error {}

// ---------------------------------------------------------------------
//  Constantes Garmin (reprises de la bibliothèque python-garminconnect)
// ---------------------------------------------------------------------
const SSO = "https://sso.garmin.com";
const SERVICE_IOS = "https://mobile.integration.garmin.com/gcm/ios";
const CLIENT_IOS = "GCM_IOS_DARK";
const UA_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const API = "https://connectapi.garmin.com";
const DI_TOKEN = "https://diauth.garmin.com/di-oauth2-service/oauth/token";
const DI_GRANT = "https://connectapi.garmin.com/di-oauth2-service/oauth/grant/service_ticket";
const DI_CLIENTS = [
  "GARMIN_CONNECT_MOBILE_ANDROID_DI_2025Q2",
  "GARMIN_CONNECT_MOBILE_ANDROID_DI_2024Q4",
  "GARMIN_CONNECT_MOBILE_ANDROID_DI",
  "GARMIN_CONNECT_MOBILE_IOS_DI",
];
const ENTETES_APPLI = {
  "User-Agent": "GCM-Android-5.23",
  "X-Garmin-User-Agent": "com.garmin.android.apps.connectmobile/5.23; ; Google/sdk_gphone64_arm64/google; Android/33; Dalvik/2.1.0",
  "X-Garmin-Paired-App-Version": "10861",
  "X-Garmin-Client-Platform": "Android",
  "X-App-Ver": "10861",
  "X-Lang": "en",
  "X-GCExperience": "GC5",
  "Accept-Language": "en-US,en;q=0.9",
};
const signinParams = new URLSearchParams({ clientId: CLIENT_IOS, service: SERVICE_IOS });
const SIGNIN = `${SSO}/mobile/sso/en_US/sign-in?${signinParams}`;
const loginParams = new URLSearchParams({ clientId: CLIENT_IOS, locale: "en-US", service: SERVICE_IOS });
const ENTETES_LOGIN = {
  "User-Agent": UA_IOS,
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  "Content-Type": "application/json",
  Origin: SSO,
  Referer: SIGNIN,
};

// Petit pot à cookies (la page de connexion pose des cookies à renvoyer)
type Pot = Record<string, string>;
function garderCookies(pot: Pot, r: Response) {
  for (const c of r.headers.getSetCookie?.() || []) {
    const [nv] = c.split(";");
    const i = nv.indexOf("=");
    if (i > 0) pot[nv.slice(0, i).trim()] = nv.slice(i + 1).trim();
  }
}
const enteteCookies = (pot: Pot) => Object.entries(pot).map(([k, v]) => `${k}=${v}`).join("; ");

const BLOQUE = "Garmin refuse pour l'instant les connexions depuis le serveur (protection anti-robots). Réessaie dans une heure ; si ça persiste, dis-le pour qu'on passe par une autre solution.";

// ---------------------------------------------------------------------
//  1) CONNEXION (identique à l'appli Garmin Connect de l'iPhone)
// ---------------------------------------------------------------------
async function reponseLogin(r: Response) {
  if (r.status === 429 || r.status === 427 || r.status === 403) throw new Message(BLOQUE);
  const t = await r.text();
  let res: Record<string, any>;
  try { res = JSON.parse(t); } catch { throw new Message(`Réponse inattendue de Garmin (HTTP ${r.status}). ${BLOQUE}`); }
  if (res?.error?.["status-code"] === "429") throw new Message(BLOQUE);
  return res;
}

async function connexionGarmin(email: string, mdp: string) {
  const pot: Pot = {};
  const r1 = await fetch(SIGNIN, { headers: { "User-Agent": UA_IOS, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9" } });
  garderCookies(pot, r1);
  await r1.text();
  if (r1.status === 429 || r1.status === 403) throw new Message(BLOQUE);
  await dormir(2000 + Math.random() * 2000); // comme une vraie personne qui tape
  const r2 = await fetch(`${SSO}/mobile/api/login?${loginParams}`, {
    method: "POST",
    headers: { ...ENTETES_LOGIN, Cookie: enteteCookies(pot) },
    body: JSON.stringify({ username: email, password: mdp, rememberMe: true, captchaToken: "" }),
  });
  garderCookies(pot, r2);
  const res = await reponseLogin(r2);
  const type = res?.responseStatus?.type;
  if (type === "SUCCESSFUL") return { jetons: await echangerTicket(res.serviceTicketId) };
  if (type === "MFA_REQUIRED") return { mfa: { pot, methode: res?.customerMfaInfo?.mfaLastMethodUsed || "email" } };
  if (type === "INVALID_USERNAME_PASSWORD") throw new Message("Adresse e-mail ou mot de passe Garmin incorrect.");
  if (type === "CAPTCHA_REQUIRED") throw new Message("Garmin demande un captcha (test anti-robot) : connecte-toi une fois sur connect.garmin.com depuis ton téléphone, puis réessaie dans quelques minutes.");
  if (/LOCK/i.test(String(type))) throw new Message("Ton compte Garmin est temporairement verrouillé : attends un peu avant de réessayer.");
  throw new Message(`Connexion Garmin refusée (${type || "HTTP " + r2.status}).`);
}

async function validerCode(mfa: { pot: Pot; methode: string }, code: string) {
  const corps = JSON.stringify({ mfaMethod: mfa.methode || "email", mfaVerificationCode: code, rememberMyBrowser: true, reconsentList: [], mfaSetup: false });
  const r = await fetch(`${SSO}/mobile/api/mfa/verifyCode?${loginParams}`, {
    method: "POST", headers: { ...ENTETES_LOGIN, Cookie: enteteCookies(mfa.pot) }, body: corps,
  });
  const res = await reponseLogin(r);
  if (res?.responseStatus?.type === "SUCCESSFUL") return await echangerTicket(res.serviceTicketId);
  throw new Message("Code refusé par Garmin : vérifie-le (ou redemande un code en te reconnectant).");
}

type Jetons = { acces: string; renouv: string | null; client: string };

const chargeJwt = (t: string) => {
  try { return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return {}; }
};

async function postDi(client: string, corps: Record<string, string>) {
  return await fetch(DI_TOKEN, {
    method: "POST",
    headers: { ...ENTETES_APPLI, Authorization: "Basic " + btoa(client + ":"), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams(corps),
  });
}

async function echangerTicket(ticket: string): Promise<Jetons> {
  for (const client of DI_CLIENTS) {
    const r = await postDi(client, { client_id: client, service_ticket: ticket, grant_type: DI_GRANT, service_url: SERVICE_IOS });
    if (r.status === 429) throw new Message(BLOQUE);
    if (!r.ok) { await r.text(); continue; }
    const d = await r.json().catch(() => null);
    if (d?.access_token) return { acces: d.access_token, renouv: d.refresh_token || null, client: chargeJwt(d.access_token).client_id || client };
  }
  throw new Message("Connexion acceptée par Garmin, mais l'obtention de l'accès a échoué. Réessaie plus tard.");
}

async function renouveler(j: Jetons): Promise<Jetons> {
  if (!j.renouv) throw new Message("RECONNECTER");
  const r = await postDi(j.client, { grant_type: "refresh_token", client_id: j.client, refresh_token: j.renouv });
  if (!r.ok) { await r.text(); throw new Message("RECONNECTER"); }
  const d = await r.json();
  return { acces: d.access_token, renouv: d.refresh_token || j.renouv, client: chargeJwt(d.access_token).client_id || j.client };
}

// ---------------------------------------------------------------------
//  2) LECTURE DES DONNÉES GARMIN
// ---------------------------------------------------------------------
class ClientGarmin {
  constructor(public j: Jetons, public change = false) {}
  async get(chemin: string, params: Record<string, string> = {}): Promise<any> {
    const exp = Number(chargeJwt(this.j.acces).exp || 0);
    if (exp && Date.now() / 1000 > exp - 900) { this.j = await renouveler(this.j); this.change = true; }
    const url = `${API}${chemin}${Object.keys(params).length ? "?" + new URLSearchParams(params) : ""}`;
    let r = await fetch(url, { headers: { ...ENTETES_APPLI, Authorization: `Bearer ${this.j.acces}`, Accept: "application/json" } });
    if (r.status === 401) {
      await r.text();
      this.j = await renouveler(this.j); this.change = true;
      r = await fetch(url, { headers: { ...ENTETES_APPLI, Authorization: `Bearer ${this.j.acces}`, Accept: "application/json" } });
    }
    if (r.status === 204) return null;
    if (r.status === 401) { await r.text(); throw new Message("RECONNECTER"); }
    if (r.status === 429) { await r.text(); throw new Message("Garmin limite les demandes pour le moment : réessaie dans quelques minutes."); }
    if (!r.ok) { await r.text(); throw new Message(`Garmin a répondu une erreur (HTTP ${r.status}) sur ${chemin.split("/")[1]}.`); }
    return await r.json();
  }
}

// Type d'activité Garmin → activité de Bascule (même liste que js/calories.js)
const MET: Record<string, number> = {
  marche_rapide: 4.3, randonnee: 6.0, course_lente: 7.0, course: 9.0, velo_balade: 5.8, velo_sport: 8.0,
  velo_appart: 4.8, elliptique: 5.0, rameur: 4.8, natation: 5.8, danse: 5.0, foot: 7.0, escaliers: 8.0,
  musculation: 3.5, circuit_training: 8.0, yoga: 2.8, marche_lente: 2.8, autre: 4.0,
};
function typeBascule(a: Record<string, any>) {
  const k = String(a.activityType?.typeKey || "").toLowerCase();
  const kmh = Number(a.averageSpeed || 0) * 3.6;
  if (/hik/.test(k)) return "randonnee";
  if (/walk/.test(k)) return kmh && kmh < 4 ? "marche_lente" : "marche_rapide";
  if (/run/.test(k)) return kmh && kmh < 8.5 ? "course_lente" : "course";
  if (/indoor_cycling|virtual_ride|spinning/.test(k)) return "velo_appart";
  if (/cycl|bik|ride/.test(k)) return kmh > 20 ? "velo_sport" : "velo_balade";
  if (/elliptical/.test(k)) return "elliptique";
  if (/row/.test(k)) return "rameur";
  if (/swim/.test(k)) return "natation";
  if (/strength/.test(k)) return "musculation";
  if (/hiit|indoor_cardio|cardio|boxing|crossfit|bootcamp/.test(k)) return "circuit_training";
  if (/yoga|pilates|breath|stretch|mobility/.test(k)) return "yoga";
  if (/stair|floor_climb/.test(k)) return "escaliers";
  if (/soccer|football/.test(k)) return "foot";
  if (/danc/.test(k)) return "danse";
  return "autre";
}
const entier = (v: unknown) => (v == null || !isFinite(Number(v)) ? null : Math.round(Number(v)));

function dateLocale(fuseau: string, decalageJours = 0) {
  const d = new Date(Date.now() + decalageJours * 86400000);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: fuseau || "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: Number(p.minute) };
}

// ---------------------------------------------------------------------
//  3) SYNCHRONISATION D'UNE PERSONNE
// ---------------------------------------------------------------------
async function lireCompte(userId: string) {
  const { data, error } = await sb.from("garmin_comptes").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Lecture du compte Garmin impossible : " + error.message);
  return data;
}
async function etatProfil(userId: string, champs: Record<string, unknown>) {
  await sb.from("profils").update(champs).eq("id", userId);
}

async function synchroniser(userId: string, nbJours: number) {
  const compte = await lireCompte(userId);
  if (!compte?.jeton_acces) throw new Message("Garmin n'est pas relié : connecte-toi d'abord dans Profil › Garmin Connect.");
  const { data: profil } = await sb.from("profils").select("fuseau").eq("id", userId).maybeSingle();
  const fuseau = profil?.fuseau || "Europe/Paris";
  const g = new ClientGarmin({ acces: compte.jeton_acces, renouv: compte.jeton_renouv, client: compte.client_id });
  try {
    let nom = compte.nom_garmin as string | null;
    if (!nom) {
      const prof = await g.get("/userprofile-service/socialProfile");
      nom = prof?.displayName || null;
      if (!nom) throw new Message("Profil Garmin illisible.");
    }
    const jours = Array.from({ length: nbJours }, (_, i) => dateLocale(fuseau, -i).date).reverse();
    const debut = jours[0], fin = jours[jours.length - 1];

    // a) Totaux du jour : pas, calories actives, minutes intensives
    let nbJ = 0;
    for (const date of jours) {
      const s = await g.get(`/usersummary-service/usersummary/daily/${encodeURIComponent(nom)}`, { calendarDate: date });
      if (!s || (s.totalSteps == null && s.activeKilocalories == null)) continue;
      const minutes = (entier(s.moderateIntensityMinutes) || 0) + (entier(s.vigorousIntensityMinutes) || 0);
      const { error } = await sb.from("sante_jour").upsert({
        user_id: userId, date, pas: entier(s.totalSteps), kcal_actives: entier(s.activeKilocalories),
        minutes_exercice: minutes, source: "garmin", maj: new Date().toISOString(),
      }, { onConflict: "user_id,date" });
      if (error) throw new Error("Enregistrement des totaux impossible : " + error.message);
      // minutes d'exercice de la montre (même principe que le raccourci Santé : la séance
      // et les séances libres sont déduites dans l'appli pour ne pas compter deux fois)
      const ext = "montre:" + date;
      await sb.from("activites").delete().eq("user_id", userId).eq("ext_id", ext);
      if (minutes > 0) {
        const { error: e2 } = await sb.from("activites").insert({ user_id: userId, date, type: "montre", nom: "Montre Garmin (minutes intensives)", minutes, met: 4.0, source: "garmin", ext_id: ext });
        if (e2) throw new Error("Minutes de la montre non enregistrées : " + e2.message);
      }
      nbJ++;
    }

    // b) Activités (séances enregistrées sur la montre)
    const liste = (await g.get("/activitylist-service/activities/search/activities", { startDate: debut, endDate: fin, start: "0", limit: "100" })) || [];
    const lignes = (Array.isArray(liste) ? liste : []).map((a: Record<string, any>) => {
      const type = typeBascule(a);
      const debutLocal = String(a.startTimeLocal || "");
      return {
        user_id: userId, date: debutLocal.slice(0, 10), type, nom: String(a.activityName || "Activité Garmin").slice(0, 80),
        minutes: Math.max(1, Math.round(Number(a.duration || a.movingDuration || 0) / 60)), met: MET[type],
        source: "garmin", ext_id: "garmin:" + a.activityId,
        kcal: entier(a.calories), distance_m: entier(a.distance), fc_moy: entier(a.averageHR), fc_max: entier(a.maxHR),
        heure: debutLocal.slice(11, 16) || null,
      };
    }).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.date >= debut && x.date <= fin);
    // on remplace les activités Garmin de la période (une activité supprimée dans Garmin disparaît aussi)
    const { error: e3 } = await sb.from("activites").delete().eq("user_id", userId).eq("source", "garmin").like("ext_id", "garmin:%").gte("date", debut).lte("date", fin);
    if (e3) throw new Error("Mise à jour des activités impossible : " + e3.message);
    if (lignes.length) {
      const { error: e4 } = await sb.from("activites").insert(lignes);
      if (e4) throw new Error("Activités non enregistrées : " + e4.message);
    }

    const maj: Record<string, unknown> = { nom_garmin: nom, derniere_synchro: new Date().toISOString(), erreur: null };
    if (g.change) Object.assign(maj, { jeton_acces: g.j.acces, jeton_renouv: g.j.renouv, client_id: g.j.client });
    await sb.from("garmin_comptes").update(maj).eq("user_id", userId);
    const message = `${lignes.length} activité${lignes.length > 1 ? "s" : ""} et ${nbJ} jour${nbJ > 1 ? "s" : ""} importés depuis Garmin.`;
    await etatProfil(userId, { garmin_relie: true, garmin_synchro: new Date().toISOString(), garmin_message: message });
    return { ok: true, message, activites: lignes.length, jours: nbJ };
  } catch (e) {
    if (g.change) await sb.from("garmin_comptes").update({ jeton_acces: g.j.acces, jeton_renouv: g.j.renouv, client_id: g.j.client }).eq("user_id", userId);
    if (e instanceof Message && e.message === "RECONNECTER") {
      const m = "Garmin demande de te reconnecter (Profil › Garmin Connect).";
      await sb.from("garmin_comptes").update({ erreur: m }).eq("user_id", userId);
      await etatProfil(userId, { garmin_message: m });
      throw new Message(m);
    }
    await sb.from("garmin_comptes").update({ erreur: (e as Error).message }).eq("user_id", userId);
    await etatProfil(userId, { garmin_message: "Dernier essai raté : " + (e as Error).message });
    throw e;
  }
}

async function enregistrerJetons(userId: string, j: Jetons) {
  const { error } = await sb.from("garmin_comptes").upsert({
    user_id: userId, jeton_acces: j.acces, jeton_renouv: j.renouv, client_id: j.client,
    mfa_etat: null, nom_garmin: null, erreur: null, relie_le: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw new Error("Enregistrement de l'accès Garmin impossible : " + error.message);
  await etatProfil(userId, { garmin_relie: true, garmin_message: "Garmin relié." });
}

// ---------------------------------------------------------------------
//  4) PLANIFICATEUR : 23 h 59 heure locale (appelé à 21 h 59 et 22 h 59 UTC,
//  seul l'appel qui tombe à 23 h à Paris fait quelque chose : heure d'été/d'hiver)
// ---------------------------------------------------------------------
async function tournee(forcer: boolean) {
  const { data: comptes, error } = await sb.from("garmin_comptes").select("user_id").not("jeton_acces", "is", null);
  if (error) throw new Error(error.message);
  const bilan: string[] = [];
  for (const c of comptes || []) {
    const { data: p } = await sb.from("profils").select("fuseau").eq("id", c.user_id).maybeSingle();
    if (!forcer && dateLocale(p?.fuseau || "Europe/Paris").heure !== 23) continue;
    try { const r = await synchroniser(c.user_id, 2); bilan.push(`${c.user_id.slice(0, 8)} : ${r.message}`); }
    catch (e) { bilan.push(`${c.user_id.slice(0, 8)} : ${(e as Error).message}`); }
  }
  return bilan;
}

// ---------------------------------------------------------------------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const corps = req.method === "POST" ? await req.json().catch(() => ({})) : {};

    // Planificateur
    const secret = req.headers.get("x-cron-secret");
    if (secret) {
      const { data } = await sb.from("reglages_prives").select("valeur").eq("cle", "cron_secret").maybeSingle();
      if (!data?.valeur || secret !== data.valeur) return json({ erreur: "secret invalide" }, 401);
      return json({ bilan: await tournee(!!corps?.forcer) });
    }

    // Personne connectée à Bascule
    const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await sb.auth.getUser(jeton);
    const userId = u?.user?.id;
    if (!userId) return json({ ok: false, message: "Connecte-toi à Bascule d'abord." }, 401);

    switch (corps?.action) {
      case "connecter": {
        const email = String(corps.email || "").trim(), mdp = String(corps.mdp || "");
        if (!email || !mdp) return json({ ok: false, message: "Indique ton e-mail et ton mot de passe Garmin." }, 400);
        const r = await connexionGarmin(email, mdp);
        if (r.mfa) {
          await sb.from("garmin_comptes").upsert({ user_id: userId, mfa_etat: { ...r.mfa, le: Date.now() } }, { onConflict: "user_id" });
          return json({ ok: true, mfa: true, message: r.mfa.methode === "email" ? "Garmin t'a envoyé un code par e-mail." : "Garmin t'a envoyé un code de vérification." });
        }
        await enregistrerJetons(userId, r.jetons!);
        const s = await synchroniser(userId, 14).catch((e) => ({ ok: false, message: (e as Error).message }));
        return json({ ok: true, relie: true, message: "Garmin relié ! " + s.message });
      }
      case "code": {
        const compte = await lireCompte(userId);
        const mfa = compte?.mfa_etat;
        if (!mfa?.pot || Date.now() - Number(mfa.le || 0) > 15 * 60000) return json({ ok: false, message: "Code expiré : recommence la connexion." }, 400);
        const code = String(corps.code || "").replace(/\s/g, "");
        if (!/^\d{4,8}$/.test(code)) return json({ ok: false, message: "Le code contient des chiffres seulement." }, 400);
        const j = await validerCode(mfa, code);
        await enregistrerJetons(userId, j);
        const s = await synchroniser(userId, 14).catch((e) => ({ ok: false, message: (e as Error).message }));
        return json({ ok: true, relie: true, message: "Garmin relié ! " + s.message });
      }
      case "synchroniser": {
        const n = Math.min(31, Math.max(1, Number(corps.jours) || 7));
        return json(await synchroniser(userId, n));
      }
      case "deconnecter": {
        await sb.from("garmin_comptes").delete().eq("user_id", userId);
        await etatProfil(userId, { garmin_relie: false, garmin_message: null });
        return json({ ok: true, message: "Garmin déconnecté. Tes données déjà importées sont gardées." });
      }
      default:
        return json({ ok: false, message: "Action inconnue." }, 400);
    }
  } catch (e) {
    if (e instanceof Message) return json({ ok: false, message: e.message });
    console.error(e);
    return json({ ok: false, message: "Erreur : " + (e as Error).message }, 500);
  }
});
