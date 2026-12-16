// =====================================================================
//  GESTES EN CAPTURE DE MOUVEMENT (Mixamo, mannequin X Bot)
//  Chargé à la demande par animations.js (module ES).
//  - Le fichier 3D n'est pas dans le dépôt public : il vit dans le stockage
//    Supabase (bucket privé « gestes »), lisible seulement par les comptes connectés.
//    Une copie est gardée sur le téléphone (Cache Storage) après le 1er chargement.
//  - Un seul moteur WebGL pour toute la page : chaque animation visible est
//    rendue puis recopiée dans son propre <canvas> (2D).
// =====================================================================
import * as THREE from "./vendor/three/three.module.min.js";
import { GLTFLoader } from "./vendor/three/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/three/meshopt_decoder.module.js";

const CLE_CACHE = "/__gestes3d/gestes-v1.glb";

async function octets(source) {
  try {
    const c = await caches.open("gestes3d");
    const r = await c.match(CLE_CACHE);
    if (r) return await r.arrayBuffer();
    const buf = await source();
    if (buf) await c.put(CLE_CACHE, new Response(buf.slice(0), { headers: { "Content-Type": "model/gltf-binary" } }));
    return buf;
  } catch (e) {
    return source();
  }
}

export async function charger(source) {
  const buf = await octets(source);
  if (!buf) return null;
  const gltf = await new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, "", ok, ko));

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7d8794, 2.4));
  const soleil = new THREE.DirectionalLight(0xffffff, 2.6);
  soleil.position.set(120, 320, 220);
  soleil.castShadow = true;
  Object.assign(soleil.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 800 });
  soleil.shadow.mapSize.set(1024, 1024);
  soleil.shadow.radius = 4;
  scene.add(soleil);
  const sol = new THREE.Mesh(new THREE.CircleGeometry(150, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  scene.add(sol);
  const disque = new THREE.Mesh(new THREE.CircleGeometry(95, 64), new THREE.MeshBasicMaterial({ color: 0x0e3b66, transparent: true, opacity: 0.06 }));
  disque.rotation.x = -Math.PI / 2;
  disque.position.y = 0.2;
  scene.add(disque);

  // couleurs Bascule : corps gris clair, articulations corail
  const modele = gltf.scene;
  modele.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const articulations = /joint/i.test(o.material?.name || "") || /joint/i.test(o.name);
    o.material = new THREE.MeshStandardMaterial({ color: articulations ? 0xff6b5a : 0xd5dbe3, roughness: articulations ? 0.45 : 0.6, metalness: 0.05 });
  });
  scene.add(modele);

  const mixer = new THREE.AnimationMixer(modele);
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));

  // cadrage de chaque mouvement sur toute sa durée (le mannequin ne sort jamais de l'image)
  const cadres = {};
  function cadre(nom) {
    if (cadres[nom]) return cadres[nom];
    const c = clips[nom], a = mixer.clipAction(c), b = new THREE.Box3(), t = new THREE.Box3();
    mixer.stopAllAction(); a.play();
    for (let i = 0; i <= 12; i++) { mixer.setTime((c.duration * i) / 12); modele.updateMatrixWorld(true); t.setFromObject(modele); b.union(t); }
    const centre = b.getCenter(new THREE.Vector3()), taille = b.getSize(new THREE.Vector3());
    return (cadres[nom] = { centre, rayon: Math.max(taille.x, taille.y, taille.z) * 0.5 + 6 });
  }

  const moteur = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  moteur.shadowMap.enabled = true;
  moteur.shadowMap.type = THREE.PCFSoftShadowMap;
  moteur.outputColorSpace = THREE.SRGBColorSpace;
  moteur.toneMapping = THREE.ACESFilmicToneMapping;
  moteur.toneMappingExposure = 1.05;
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 3000);

  function dessiner(toile, nom, ms) {
    const c = clips[nom]; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const l = Math.round((toile.clientWidth || toile.width) * dpr), h = Math.round((toile.clientHeight || toile.height) * dpr);
    if (!l || !h) return;
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
    moteur.setPixelRatio(1);
    const tl = moteur.getSize(new THREE.Vector2());
    if (tl.x !== l || tl.y !== h) moteur.setSize(l, h, false);

    const { centre, rayon } = cadre(nom);
    const a = mixer.clipAction(c);
    mixer.stopAllAction(); a.play();
    mixer.setTime(((ms / 1000) % c.duration));

    const vue = ((Number(toile.dataset.vue) || 30) * Math.PI) / 180;
    camera.aspect = l / h;
    const dist = rayon / Math.sin((camera.fov * Math.PI) / 360) * (camera.aspect < 1 ? 1 / camera.aspect : 1);
    camera.position.set(centre.x + dist * Math.sin(vue), centre.y + dist * 0.32, centre.z + dist * Math.cos(vue));
    camera.lookAt(centre.x, centre.y * 0.92, centre.z);
    camera.updateProjectionMatrix();
    moteur.render(scene, camera);

    const ctx = toile.getContext("2d");
    ctx.clearRect(0, 0, l, h);
    ctx.drawImage(moteur.domElement, 0, 0, l, h);
  }

  return { dessiner, clips: Object.keys(clips) };
}
