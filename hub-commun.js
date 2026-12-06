/* hub-commun.js - VERSION 1.6 (2026-12-05)  [1.6 : liste Quiz Math Foot / Chrono Devoirs (classe/liste) alignee sur les enfants du hub, renommages repercutes ; 1.5 : resultats centralises dans Firebase (collection « resultats »), lus par l'Espace Parent ; 1.4 : Espace Parent plein ecran, onglets en bas (Resume, Enfants, Resultats, Rapport, Reglages), enregistrement automatique ; 1.3 : joueurs centralises Firebase (HubJoueur) ; 1.2 : rapport pour analyse (HubRapport) ; lien d'evitement « Aller au contenu » respecte ; 1.1 : barre « Retour aux jeux »]
   Partage entre tous les outils du hub « Mes jeux pour apprendre » :
   1. barre fixe en HAUT avec le bouton « ← Retour aux jeux » (retour au hub) ;
   2. Mode Parent partage (code) pour les outils qui n'ont pas leur propre Mode Parent ;
   3. historique des evaluations (HubHistorique), consultable dans le Mode Parent ;
   5. JOUEURS centralises (HubJoueur) : l'enfant choisi sur l'accueil est reconnu par chaque jeu,
      liste lue en direct dans Firebase (hub/joueurs), sans le recreer dans chaque jeu.
   4. RAPPORT pour analyse (onglet « Rapport » du Mode Parent, ou HubRapport.ouvrir(donnees)) :
      texte lisible + donnees JSON versionnees (schema « hub-rapport »), a copier et transmettre a Claude.
   Les donnees restent dans le navigateur (localStorage) : rien n'est envoye sur internet.
   Le code parent est un simple verrou pour les enfants, pas une protection cryptographique.

   Reglage par page (facultatif) : <meta name="hub-parent" content="propre|partage|aucun">
     propre  = l'outil a son propre Mode Parent -> pas de cadenas partage
     partage = forcer le cadenas partage
     (absent) = detection automatique (texte « Mode Parent » dans la page)          */
(function () {
  "use strict";
  if (window.HubCommun) return;
  var VERSION = "1.6";
  var K_HIST = "hub:historique", K_CODE = "hub:codeParent", K_SESS = "hub:parentActif", K_ONG = "hub:parentOnglet", K_RESTER = "hub:parentResterConnecte", K_CATA = "hub:catalogue", MAX = 500;
  var enIframe = false;
  try { enIframe = window.self !== window.top; } catch (e) { enIframe = true; }

  /* ---------- utilitaires ---------- */
  function lire(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return (v === null || v === undefined) ? def : v; } catch (e) { return def; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function supprimer(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function hacher(s) { var t = "hub-parent|" + s, h = 5381; for (var i = 0; i < t.length; i++) { h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; } return h.toString(36); }
  function z(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDate(ms) { var d = new Date(ms); return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear() + " " + z(d.getHours()) + "h" + z(d.getMinutes()); }
  function $(id) { return document.getElementById(id); }

  /* ---------- historique ---------- */
  /* v1.5 : chaque résultat est gardé sur l'appareil ET envoyé dans Firebase (collection « resultats »).
     L'Espace Parent (compte parent connecté) lit tous les résultats de tous les appareils. */
  var K_FILE = "hub:resultatsAEnvoyer", K_LIGNE = "hub:historiqueEnLigne";
  var Hist = {
    lister: function () {
      var vus = {}, l = [];
      lire(K_HIST, []).concat(lire(K_LIGNE, [])).forEach(function (e) { if (e && e.id && !vus[e.id]) { vus[e.id] = 1; l.push(e); } });
      return l.sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
    },
    enregistrer: function (e) {
      var l = lire(K_HIST, []);
      e = e || {};
      e.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      e.date = Date.now();
      e.schema = e.schema || 1;
      l.push(e);
      if (l.length > MAX) l = l.slice(l.length - MAX);
      ecrire(K_HIST, l);
      var f = lire(K_FILE, []); f.push(e.id); ecrire(K_FILE, f);
      setTimeout(function () { envoyerResultats(); }, 0);
      return e;
    },
    effacer: function () { ecrire(K_HIST, []); ecrire(K_FILE, []); },   /* cet appareil seulement */
    enAttente: function () { return lire(K_FILE, []).length; }
  };

  /* ---------- Mode Parent partage ---------- */
  function emit() { try { document.dispatchEvent(new CustomEvent("hub:parent", { detail: { actif: Parent.actif() } })); } catch (e) {} majCadenas(); }
  var Parent = {
    actif: function () { try { return sessionStorage.getItem(K_SESS) === "1"; } catch (e) { return false; } },
    ouvrir: function (vue) { construire(); var c = lire(K_CODE, null); if (vue) ecrire(K_ONG, vue); if (!c) afficher("creer"); else if (!Parent.actif()) afficher("saisir"); else afficher(dernier()); },
    verrouiller: function () { try { sessionStorage.removeItem(K_SESS); } catch (e) {} emit(); fermer(); }
  };
  function activer() { try { sessionStorage.setItem(K_SESS, "1"); } catch (e) {} emit(); }

  /* ---------- styles ---------- */
  var CSS = [
    ":root{--hubc-h:calc(46px + env(safe-area-inset-top,0px))}",
    "html.hubc-avec-barre{padding-top:var(--hubc-h);scroll-padding-top:var(--hubc-h)}",
    ".hubc-bar{position:fixed;top:0;left:0;right:0;z-index:2147483000;box-sizing:border-box;min-height:var(--hubc-h);display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(5px + env(safe-area-inset-top,0px)) calc(8px + env(safe-area-inset-right,0px)) 5px calc(8px + env(safe-area-inset-left,0px));background:linear-gradient(90deg,#4B45D6,#6C5CE7);box-shadow:0 2px 8px rgba(0,0,0,.25);font:700 15px/1.2 system-ui,'Segoe UI',Arial,sans-serif}",
    ".hubc-btn{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;border-radius:20px;border:2px solid rgba(255,255,255,.85);background:rgba(255,255,255,.18);color:#fff;font:inherit;text-decoration:none;cursor:pointer;white-space:nowrap}",
    ".hubc-btn:active{transform:scale(.97)}.hubc-retour{background:#fff;color:#4B45D6;border-color:#fff}.hubc-cadenas.on{background:#2EAD5B;border-color:#2EAD5B}",
    ".hubc-titre{color:#fff;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "@media (max-width:340px){.hubc-long{display:none}}",
    ".hubc-fond{position:fixed;inset:0;z-index:2147483600;background:#F5F6FA;display:none;flex-direction:column;font:16px/1.45 system-ui,'Segoe UI',Arial,sans-serif;color:#1F2340}",
    ".hubc-fond.on{display:flex}",
    ".hubc-tete{flex-shrink:0;display:flex;justify-content:space-between;align-items:center;gap:8px;background:#2E2790;color:#fff;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;font-size:17px}",
    ".hubc-tete b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hubc-tete .hubc-actions{display:flex;gap:6px;flex-shrink:0}",
    ".hubc-x{border:2px solid rgba(255,255,255,.7);background:rgba(255,255,255,.15);color:#fff;border-radius:12px;min-height:38px;padding:0 12px;font:700 14px system-ui;cursor:pointer}",
    ".hubc-x[hidden]{display:none}",
    ".hubc-boite{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 14px 24px}",
    ".hubc-boite>div{max-width:680px;margin:0 auto}",
    ".hubc-nav{flex-shrink:0;display:flex;background:#fff;border-top:1px solid #E4E6EE;padding-bottom:env(safe-area-inset-bottom,0px)}",
    ".hubc-nav[hidden]{display:none}",
    ".hubc-nav button{flex:1;border:none;background:none;font:700 11.5px system-ui;color:#7A8099;padding:7px 2px 9px;cursor:pointer;min-height:56px}",
    ".hubc-nav button i{display:block;font-style:normal;font-size:21px;line-height:1.2}.hubc-nav button.on{color:#2E2790}",
    ".hubc-carte{background:#fff;border:1px solid #E4E6EE;border-radius:16px;padding:14px;margin-bottom:12px}",
    ".hubc-carte h3{margin:0 0 8px;font-size:13px;color:#5B6178;text-transform:uppercase;letter-spacing:.05em}",
    ".hubc-ligne{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #F0F1F6;font-size:15px}.hubc-ligne:last-child{border-bottom:none}",
    ".hubc-enfants{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}",
    ".hubc-enf{flex:1 1 100px;min-height:46px;border-radius:14px;background:#fff;border:2px solid #DDE0EA;font:800 15px system-ui;color:#1F2340;cursor:pointer;padding:6px 10px}",
    ".hubc-enf.on{border-color:#4338CA;background:#ECEBFF;color:#2E2790}.hubc-enf.ajout{flex:0 0 auto;color:#4338CA}",
    ".hubc-jeu{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:#fff;border:1px solid #E4E6EE;border-radius:12px;padding:11px 12px;margin-bottom:6px;font:800 15px system-ui;color:#1F2340;cursor:pointer}",
    ".hubc-jeu .e{font-size:22px}.hubc-jeu .t{flex:1}",
    ".hubc-sw{width:46px;height:26px;border-radius:20px;background:#CBD0DC;position:relative;flex-shrink:0;transition:background .15s}",
    ".hubc-sw::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}",
    ".hubc-jeu[aria-checked=true] .hubc-sw{background:#1B7A38}.hubc-jeu[aria-checked=true] .hubc-sw::after{left:23px}",
    ".hubc-rub{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#7A8099;margin:14px 2px 6px;font-weight:800}",
    ".hubc-etat{border-radius:12px;padding:9px 12px;font-size:13.5px;font-weight:700;margin-bottom:12px}",
    ".hubc-etat.ok{background:#E3F7EA;color:#14532D}.hubc-etat.local{background:#FFF4E2;color:#7A4A00}",
    ".hubc-fiche{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.hubc-boite .hubc-fiche input{margin:0}.hubc-boite .hubc-fiche .hubc-emo{width:64px;text-align:center}.hubc-boite .hubc-fiche .hubc-nom{flex:1;min-width:130px;width:auto}",
    ".hubc-puces{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;font-size:13px;color:#5B6178}",
    ".hubc-puce{min-height:36px;padding:4px 12px;border-radius:20px;border:2px solid #CBD0E6;background:#fff;font:700 13.5px system-ui;color:#5B6178;cursor:pointer}.hubc-puce.on{background:#E3F7EA;border-color:#1B7A38;color:#14532D}",
    ".hubc-onglets{display:flex;gap:6px;margin:6px 0 10px}",
    ".hubc-o{flex:1;border:2px solid #cbd0e6;background:#fff;border-radius:12px;padding:8px;font:700 14px system-ui;cursor:pointer;color:#1F2340}.hubc-o.on{background:#ECEBFF;border-color:#4B45D6;color:#4B45D6}",
    ".hubc-boite input,.hubc-boite select{font:inherit;width:100%;padding:10px;border:2px solid #cbd0e6;border-radius:10px;margin:6px 0;background:#fff;color:#1F2340}",
    ".hubc-b{font:700 15px system-ui;border:none;border-radius:12px;padding:11px 16px;background:#4B45D6;color:#fff;cursor:pointer;margin:6px 6px 0 0}.hubc-b.sec{background:#fff;color:#4B45D6;border:2px solid #4B45D6}.hubc-b.danger{background:#C0501A}",
    ".hubc-msg{min-height:20px;font-weight:700;color:#C0501A;font-size:14px;margin:4px 0}",
    ".hubc-lien{background:none;border:none;color:#4B45D6;text-decoration:underline;font:inherit;cursor:pointer;padding:6px 0}",
    ".hubc-filtres{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
    ".hubc-tab{overflow-x:auto}.hubc-tab table{width:100%;border-collapse:collapse;font-size:14px}",
    ".hubc-tab th,.hubc-tab td{border:1px solid #d9dcee;padding:6px 8px;text-align:left}.hubc-tab th{background:#ECEBFF}",
    ".hubc-l{cursor:pointer}.hubc-l:hover{background:#f6f6ff}.hubc-d td{background:#fffaf0;font-size:13.5px}",
    ".hubc-note{font-size:13px;color:#5B6280}.hubc-ok{color:#1b7a3d;font-weight:700}.hubc-ko{color:#C0501A;font-weight:700}",
    ".hubc-d ul{margin:4px 0 8px;padding-left:18px}",
    ".hubc-boite textarea{width:100%;box-sizing:border-box;padding:10px;border:2px solid #cbd0e6;border-radius:10px;margin:6px 0;background:#fff;color:#1F2340;font:inherit}",
    ".hubc-boite .hubc-sortie{font:12px/1.4 ui-monospace,Consolas,monospace;height:240px;resize:vertical}.hubc-notes{height:64px}.hubc-case{display:flex;align-items:center;gap:8px;margin:6px 0;font-size:14px}.hubc-case input{width:auto;margin:0}",
    "@media print{.hubc-bar,.hubc-fond{display:none!important}html.hubc-avec-barre{padding-top:0!important}}"
  ].join("");

  /* ---------- panneau ---------- */
  var fond = null, corps = null, filtre = { outil: "", joueur: "" }, erreurs = 0, bloque = 0, minuteur = null;
  function construire() {
    if (fond) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    fond = document.createElement("div"); fond.className = "hubc-fond"; fond.setAttribute("role", "dialog"); fond.setAttribute("aria-modal", "true"); fond.setAttribute("aria-label", "Mode Parent");
    fond.innerHTML = "<div class=\"hubc-tete\"><b id=\"hubc-titre\">👨‍👩‍👧 Espace Parent</b><span class=\"hubc-actions\"><button class=\"hubc-x\" id=\"hubc-verrou\" title=\"Verrouiller l’Espace Parent\" aria-label=\"Verrouiller l’Espace Parent\" hidden>🔒</button><button class=\"hubc-x\" id=\"hubc-fermer\" aria-label=\"Fermer\">✕ Fermer</button></span></div>" +
      "<div class=\"hubc-boite\"><div id=\"hubc-corps\"></div></div>" +
      "<nav class=\"hubc-nav\" id=\"hubc-nav\" hidden>" + ONGLETS_P.map(function (o) { return "<button type=\"button\" data-v=\"" + o.v + "\"><i>" + o.i + "</i>" + o.t + "</button>"; }).join("") + "</nav>";
    document.body.appendChild(fond);
    corps = $("hubc-corps");
    $("hubc-fermer").onclick = fermer;
    $("hubc-verrou").onclick = function () { Parent.verrouiller(); };
    Array.prototype.forEach.call(fond.querySelectorAll(".hubc-nav button"), function (b) { b.onclick = function () { afficher(b.getAttribute("data-v")); }; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") fermer(); });
  }
  var ONGLETS_P = [
    { v: "resume", i: "🏠", t: "Résumé", titre: "🏠 Résumé de la semaine" },
    { v: "enfants", i: "👥", t: "Enfants", titre: "👥 Joueurs et jeux" },
    { v: "historique", i: "📊", t: "Résultats", titre: "📊 Résultats" },
    { v: "rapport", i: "📋", t: "Rapport", titre: "📋 Rapport pour Claude" },
    { v: "reglages", i: "⚙️", t: "Réglages", titre: "⚙️ Réglages" }
  ];
  function dernier() { var v = lire(K_ONG, "enfants"); return ONGLETS_P.some(function (o) { return o.v === v; }) ? v : "enfants"; }
  function entete(v) {
    var o = ONGLETS_P.filter(function (x) { return x.v === v; })[0];
    $("hubc-titre").textContent = o ? o.titre : (v === "rapport-outil" ? "📋 Rapport pour Claude" : "👨‍👩‍👧 Espace Parent");
    $("hubc-nav").hidden = !o;
    $("hubc-verrou").hidden = !o;
    Array.prototype.forEach.call(fond.querySelectorAll(".hubc-nav button"), function (b) { b.classList.toggle("on", b.getAttribute("data-v") === v); });
    var bx = fond.querySelector(".hubc-boite"); if (bx) bx.scrollTop = 0;
  }
  function fermer() { if (fond) fond.classList.remove("on"); deconnecterParentSiBesoin(); }
  function ongletsAncien(v) {
    return "<div class=\"hubc-onglets\"><button class=\"hubc-o" + (v === "historique" ? " on" : "") + "\" id=\"hubc-t1\">📊 Historique</button><button class=\"hubc-o" + (v === "rapport" ? " on" : "") + "\" id=\"hubc-t3\">📋 Rapport</button><button class=\"hubc-o" + (v === "reglages" ? " on" : "") + "\" id=\"hubc-t2\">⚙️ Réglages</button></div>";
  }
  function onglets() { return ""; }
  function brancherOnglets() {}
  function brancherOngletsAncien() { $("hubc-t1").onclick = function () { afficher("historique"); }; $("hubc-t3").onclick = function () { afficher("rapport"); }; $("hubc-t2").onclick = function () { afficher("reglages"); }; }

  function afficher(v) {
    construire(); fond.classList.add("on");
    if (v === "creer") { entete(v); return vueCreer(); }
    if (v === "saisir") { entete(v); return vueSaisir(); }
    if (v === "oubli") { entete(v); return vueOubli(); }
    if (!Parent.actif()) { entete("saisir"); return vueSaisir(); }
    if (!ONGLETS_P.some(function (o) { return o.v === v; })) v = "enfants";
    ecrire(K_ONG, v); entete(v);
    if (v === "resume") return vueResume();
    if (v === "enfants") return vueEnfants();
    if (v === "reglages") return vueReglages();
    if (v === "rapport") return vueRapport(sourceHistorique(), { onglets: true });
    return vueHistorique();
  }
  function msg(t) { var m = $("hubc-msg"); if (m) m.textContent = t; }

  function vueCreer() {
    corps.innerHTML = "<p>Choisis un <b>code parent</b> (4 chiffres ou plus). Il protège l'historique des évaluations.</p>" +
      "<input id=\"hubc-c1\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"Code\">" +
      "<input id=\"hubc-c2\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"Répète le code\">" +
      "<div class=\"hubc-msg\" id=\"hubc-msg\"></div><button class=\"hubc-b\" id=\"hubc-ok\">Créer le code</button>";
    $("hubc-c1").focus();
    $("hubc-ok").onclick = function () {
      var a = $("hubc-c1").value, b = $("hubc-c2").value;
      if (a.length < 4) return msg("Le code doit avoir au moins 4 caractères.");
      if (a !== b) return msg("Les deux codes sont différents.");
      ecrire(K_CODE, { h: hacher(a) }); activer(); afficher(dernier());
    };
  }
  function vueSaisir() {
    corps.innerHTML = "<p>Entre le code parent.</p><input id=\"hubc-c1\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"Code parent\">" +
      "<div class=\"hubc-msg\" id=\"hubc-msg\"></div><button class=\"hubc-b\" id=\"hubc-ok\">Valider</button><br><button class=\"hubc-lien\" id=\"hubc-oubli\">Code oublié ?</button>";
    $("hubc-c1").focus();
    var go = function () {
      var reste = Math.ceil((bloque - Date.now()) / 1000);
      if (reste > 0) return msg("Trop d'essais : attends " + reste + " secondes.");
      var c = lire(K_CODE, null);
      if (c && hacher($("hubc-c1").value) === c.h) { erreurs = 0; activer(); afficher(dernier()); return; }
      erreurs++;
      if (erreurs >= 3) { erreurs = 0; bloque = Date.now() + 30000; msg("3 erreurs : attends 30 secondes."); } else msg("Code incorrect.");
    };
    $("hubc-ok").onclick = go;
    $("hubc-c1").onkeydown = function (e) { if (e.key === "Enter") go(); };
    $("hubc-oubli").onclick = function () { afficher("oubli"); };
  }
  function vueOubli() {
    corps.innerHTML = "<p><b>Code oublié ?</b> La seule solution est d'<b>effacer le code ET tout l'historique</b> de cet appareil. C'est définitif.</p>" +
      "<button class=\"hubc-b danger\" id=\"hubc-oui\">Oui, tout effacer</button><button class=\"hubc-b sec\" id=\"hubc-non\">Annuler</button>";
    $("hubc-oui").onclick = function () { supprimer(K_CODE); Hist.effacer(); try { sessionStorage.removeItem(K_SESS); } catch (e) {} emit(); vueCreer(); };
    $("hubc-non").onclick = function () { vueSaisir(); };
  }
  function vueReglages() {
    corps.innerHTML = "<div class=\"hubc-carte\"><h3>Code parent</h3>" +
      "<input id=\"hubc-c1\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"Nouveau code\">" +
      "<input id=\"hubc-c2\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" placeholder=\"Répète le nouveau code\">" +
      "<div class=\"hubc-msg\" id=\"hubc-msg\"></div><button class=\"hubc-b\" id=\"hubc-ok\">Changer le code</button></div>" +
      "<div id=\"hubc-compte\"></div><p class=\"hubc-note\">Version hub-commun " + VERSION + " · enfants et résultats : Firebase (partagés entre appareils) + copie sur cet appareil.</p>";
    brancherOnglets();
    $("hubc-ok").onclick = function () {
      var a = $("hubc-c1").value, b = $("hubc-c2").value;
      if (a.length < 4) return msg("Le code doit avoir au moins 4 caractères.");
      if (a !== b) return msg("Les deux codes sont différents.");
      ecrire(K_CODE, { h: hacher(a) }); $("hubc-c1").value = ""; $("hubc-c2").value = ""; msg(""); corps.querySelector(".hubc-msg").style.color = "#1b7a3d"; msg("✅ Code modifié.");
    };
    rendreCompte($("hubc-compte"), function () { vueReglages(); });
  }
  function statut(c) { var p = c.n ? c.ok / c.n : 0; return p >= 0.75 ? "✅" : (p >= 0.5 ? "🟡" : "🌱"); }
  function vueHistorique() {
    var tout = Hist.lister().slice().reverse();
    var outils = {}, joueurs = {};
    tout.forEach(function (e) { outils[e.titre || e.outil || "?"] = 1; joueurs[e.joueur || "joueur"] = 1; });
    var liste = tout.filter(function (e) {
      return (!filtre.outil || (e.titre || e.outil) === filtre.outil) && (!filtre.joueur || (e.joueur || "joueur") === filtre.joueur);
    });
    var opt = function (obj, cur, tous) { var h = "<option value=\"\">" + tous + "</option>"; Object.keys(obj).sort().forEach(function (k) { h += "<option value=\"" + esc(k) + "\"" + (k === cur ? " selected" : "") + ">" + esc(k) + "</option>"; }); return h; };
    var h = onglets("historique");
    if (!tout.length) {
      h += "<p>Aucun résultat enregistré pour l'instant. Les évaluations terminées apparaîtront ici (date, joueur, score et points à revoir).</p>";
    } else {
      h += "<div class=\"hubc-filtres\"><select id=\"hubc-fo\">" + opt(outils, filtre.outil, "Toutes les évaluations") + "</select><select id=\"hubc-fj\">" + opt(joueurs, filtre.joueur, "Tous les joueurs") + "</select></div>";
      var somme = 0, nb = 0;
      liste.forEach(function (e) { if (e.total) { somme += e.score / e.total; nb++; } });
      h += "<p class=\"hubc-note\">" + liste.length + " passage" + (liste.length > 1 ? "s" : "") + (nb ? " · moyenne " + Math.round(100 * somme / nb) + " %" : "") + " · touche une ligne pour voir le détail</p>";
      h += "<div class=\"hubc-tab\"><table><tr><th>Date</th><th>Joueur</th><th>Évaluation</th><th>Score</th></tr>";
      liste.forEach(function (e, k) {
        h += "<tr class=\"hubc-l\" data-k=\"" + k + "\"><td>" + fmtDate(e.date) + "</td><td>" + esc(e.joueur || "joueur") + "</td><td>" + esc(e.titre || e.outil) + "</td><td><b>" + e.score + "/" + e.total + "</b></td></tr>";
        var d = "";
        if (e.competences && e.competences.length) { d += "<b>Bilan par compétence</b><ul>"; e.competences.forEach(function (c) { d += "<li>" + statut(c) + " " + esc(c.label) + " (" + c.ok + "/" + c.n + ")</li>"; }); d += "</ul>"; }
        if (e.aRevoir && e.aRevoir.length) { d += "<b>À revoir</b><ul>"; e.aRevoir.forEach(function (r) { d += "<li><b>Q" + esc(r.q) + "</b> " + esc(r.texte) + "<br><span class=\"hubc-ok\">➜ " + esc(r.correction) + "</span></li>"; }); d += "</ul>"; }
        else d += "<span class=\"hubc-ok\">Rien à revoir 🌟</span>";
        h += "<tr class=\"hubc-d\" id=\"hubc-d" + k + "\" hidden><td colspan=\"4\">" + d + "</td></tr>";
      });
      h += "</table></div><button class=\"hubc-b danger\" id=\"hubc-eff\">🧹 Effacer l'historique</button>";
    }
    corps.innerHTML = h;
    brancherOnglets();
    if ($("hubc-fo")) { $("hubc-fo").onchange = function () { filtre.outil = this.value; vueHistorique(); }; $("hubc-fj").onchange = function () { filtre.joueur = this.value; vueHistorique(); }; }
    Array.prototype.forEach.call(corps.querySelectorAll(".hubc-l"), function (tr) { tr.onclick = function () { var d = $("hubc-d" + tr.getAttribute("data-k")); d.hidden = !d.hidden; }; });
    if ($("hubc-eff")) {
      $("hubc-eff").onclick = function () {
        var b = this;
        if (b.getAttribute("data-c") === "1") { clearTimeout(minuteur); Hist.effacer(); effacerEnLigne(); filtre = { outil: "", joueur: "" }; vueHistorique(); return; }
        b.setAttribute("data-c", "1"); b.textContent = "⚠️ Confirmer : effacer définitivement";
        minuteur = setTimeout(function () { if ($("hubc-eff")) { $("hubc-eff").removeAttribute("data-c"); $("hubc-eff").textContent = "🧹 Effacer l'historique"; } }, 5000);
      };
    }
  }

  /* ---------- RAPPORT pour analyse ---------- */
  var SCHEMA = "hub-rapport", SCHEMA_V = 1, MAX_PASSAGES = 60;
  var etatRapport = { periode: "0", joueur: "", outil: 0, anonymiser: true, notes: "" };
  function pc(a, b) { return b ? Math.round(100 * a / b) : 0; }
  function cel(x, n) { var t = String(x === null || x === undefined ? "" : x).replace(/\|/g, "\\|").replace(/\r?\n/g, " "); return n && t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function tableau(entetes, lignes) {
    var h = "| " + entetes.join(" | ") + " |\n|" + entetes.map(function () { return "---"; }).join("|") + "|\n";
    lignes.forEach(function (l) { h += "| " + l.join(" | ") + " |\n"; });
    return h;
  }
  function dureeTxt(sec) { if (!sec && sec !== 0) return ""; return sec >= 60 ? Math.floor(sec / 60) + " min " + z(sec % 60) + " s" : sec + " s"; }
  function anonymiser(ps) {
    var map = {}, n = 0;
    return ps.map(function (p) {
      var c = JSON.parse(JSON.stringify(p)), nom = c.joueur || "joueur";
      if (!map[nom]) map[nom] = "Joueur " + String.fromCharCode(65 + (n++ % 26));
      c.joueur = map[nom]; return c;
    });
  }
  function construireRapport(o) {
    var ps = (o.passages || []).slice().sort(function (a, b) { return a.date - b.date; });
    var totalBrut = ps.length;
    if (ps.length > MAX_PASSAGES) ps = ps.slice(ps.length - MAX_PASSAGES);
    if (o.anonymiser) ps = anonymiser(ps);
    var ou = o.outil || {}, ver = ou.version || "", L = [];
    L.push("# RAPPORT HUB — " + (ou.titre || ou.id || "outil"));
    L.push("Généré le " + fmtDate(Date.now()) + " · format hub-rapport v" + SCHEMA_V + " · outil " + (ou.id || "?") + (ver ? " " + ver : "") + (o.anonymiser ? " · prénoms anonymisés" : ""));
    L.push("Objectif : analyser les résultats et améliorer l'outil (rapport à transmettre à Claude).");
    if (totalBrut > ps.length) L.push("Note : " + ps.length + " derniers passages sur " + totalBrut + ".");
    L.push("");
    if (o.notes && o.notes.trim()) { L.push("## Observations du parent", o.notes.trim(), ""); }
    if (!ps.length) { L.push("Aucun passage enregistré pour ces filtres."); return L.join("\n"); }

    var joueurs = {}, somme = 0, nbS = 0, cats = {}, ratees = {};
    ps.forEach(function (p) {
      joueurs[p.joueur || "joueur"] = 1;
      if (p.total) { somme += p.score / p.total; nbS++; }
      (p.questions || []).forEach(function (q) {
        var c = q.compLabel || q.comp || "(sans catégorie)";
        cats[c] = cats[c] || { ok: 0, n: 0 }; cats[c].n++; if (q.ok) cats[c].ok++;
        var k = q.ref || (q.enonce || "").slice(0, 80);
        ratees[k] = ratees[k] || { enonce: q.enonce, n: 0, ko: 0, faux: {} };
        ratees[k].n++;
        if (!q.ok) { ratees[k].ko++; var r = q.reponse || "—"; ratees[k].faux[r] = (ratees[k].faux[r] || 0) + 1; }
      });
    });
    var tag = " (" + (ou.id || "outil") + (ver ? " " + ver : "") + ")";
    L.push("## 1. Synthèse");
    L.push("- Passages : " + ps.length + " · Joueurs : " + Object.keys(joueurs).sort().join(", ") + (nbS ? " · Moyenne : " + Math.round(100 * somme / nbS) + " %" : ""));
    L.push("");
    L.push("## 2. Évolution dans le temps");
    L.push("**Tableau 1 — Résultats par passage" + tag + "**");
    L.push(tableau(["Date", "Joueur", "Score", "%", "Durée", "Aides/indices"], ps.map(function (p) {
      var aides = 0; (p.questions || []).forEach(function (q) { aides += (q.aide || 0) + (q.indice ? 1 : 0); });
      return [fmtDate(p.date), cel(p.joueur || "joueur"), p.score + "/" + p.total, pc(p.score, p.total) + " %", dureeTxt(p.dureeSec), (p.questions ? aides : "")];
    })));
    var cl = Object.keys(cats);
    if (cl.length) {
      L.push("## 3. Réussite par catégorie / compétence");
      L.push("**Tableau 2 — Cumul de tous les passages" + tag + "**");
      L.push(tableau(["Catégorie", "Réussites", "Questions", "%"], cl.sort().map(function (c) { return [cel(c), cats[c].ok, cats[c].n, pc(cats[c].ok, cats[c].n) + " %"]; })));
      var rl = Object.keys(ratees).filter(function (k) { return ratees[k].ko > 0; }).sort(function (a, b) { return ratees[b].ko / ratees[b].n - ratees[a].ko / ratees[a].n || ratees[b].ko - ratees[a].ko; }).slice(0, 8);
      L.push("## 4. Questions les plus ratées");
      if (rl.length) {
        L.push("**Tableau 3 — Top des échecs" + tag + "**");
        L.push(tableau(["Question", "Échecs", "Passages", "Réponses fausses fréquentes"], rl.map(function (k) {
          var f = ratees[k].faux, top = Object.keys(f).sort(function (a, b) { return f[b] - f[a]; }).slice(0, 3).map(function (x) { return cel(x, 50) + " (×" + f[x] + ")"; }).join(" ; ");
          return [cel(ratees[k].enonce || k, 90), ratees[k].ko, ratees[k].n, top];
        })));
      } else L.push("Aucune question ratée sur cette période. 🌟");
    }
    L.push("## 5. Détail par passage");
    ps.forEach(function (p, i) {
      L.push("### Passage " + (i + 1) + " — " + fmtDate(p.date) + " — " + cel(p.joueur || "joueur") + " — " + p.score + "/" + p.total + (p.dureeSec ? " — " + dureeTxt(p.dureeSec) : "") + (p.version ? " — outil " + p.version : ""));
      if (p.questions && p.questions.length) {
        L.push("**Tableau " + (3 + (i + 1)) + " — Réponses" + tag + "**");
        L.push(tableau(["Q", "Catégorie", "Énoncé", "Réponse donnée", "Attendu", "Résultat", "Temps", "Aide"], p.questions.map(function (q) {
          return [q.n, cel(q.compLabel || q.comp, 30), cel(q.enonce, 110), cel(q.reponse, 80), cel(q.attendu, 60), q.ok ? "✅" : "❌", q.tempsSec !== undefined ? q.tempsSec + " s" : "", (q.aide || 0) + (q.indice ? 1 : 0) || ""];
        })));
      } else if (p.aRevoir && p.aRevoir.length) {
        L.push("(détail des réponses non enregistré par cette version de l'outil)");
        p.aRevoir.forEach(function (r) { L.push("- À revoir Q" + r.q + " : " + cel(r.texte, 120) + " → " + cel(r.correction, 120)); });
      } else L.push("(aucun détail enregistré)");
      L.push("");
    });
    L.push("## 6. Données brutes (JSON, schéma hub-rapport v" + SCHEMA_V + ")");
    L.push("```json");
    L.push(JSON.stringify({ schema: SCHEMA, schemaVersion: SCHEMA_V, genere: Date.now(), outil: ou, anonymise: !!o.anonymiser, notesParent: o.notes || "", passages: ps }));
    L.push("```");
    L.push("");
    L.push("## 7. Demande d'analyse (à lire par Claude)");
    L.push("1. Quelles erreurs reviennent (par catégorie, par question, par type de réponse fausse) ?");
    L.push("2. Des questions sont-elles ambiguës, trop faciles ou trop difficiles ? Des consignes sont-elles à reformuler ?");
    L.push("3. Les temps de réponse et le recours aux aides/indices révèlent-ils des blocages ?");
    L.push("4. Propose des améliorations concrètes de l'outil (questions, indices, consignes, niveaux) et indique la version à produire.");
    L.push("Remarque : le schéma est évolutif ; des champs supplémentaires (extras) peuvent apparaître dans les versions futures.");
    return L.join("\n");
  }
  function sourceHistorique() {
    var g = {};
    Hist.lister().forEach(function (e) {
      var id = e.outil || "inconnu";
      if (!g[id]) g[id] = { id: id, titre: e.titre || id, version: e.version || "", passages: [] };
      g[id].version = e.version || g[id].version; g[id].passages.push(e);
    });
    return Object.keys(g).sort().map(function (k) { return g[k]; });
  }
  function vueRapport(outils, opt) {
    opt = opt || {};
    if (!outils.length) {
      corps.innerHTML = (opt.onglets ? onglets("rapport") : "") + "<p>Aucun résultat enregistré pour l'instant : le rapport se remplira avec les évaluations terminées.</p>" + (opt.modal ? "<button class=\"hubc-b sec\" id=\"hubc-fm\">Fermer</button>" : "");
      if (opt.onglets) brancherOnglets(); if ($("hubc-fm")) $("hubc-fm").onclick = fermer; return;
    }
    if (etatRapport.outil >= outils.length) etatRapport.outil = 0;
    var cur = outils[etatRapport.outil];
    var noms = {}; cur.passages.forEach(function (p) { noms[p.joueur || "joueur"] = 1; });
    var h = opt.onglets ? onglets("rapport") : "";
    h += "<p class=\"hubc-note\">Rapport à copier puis à transmettre à Claude pour analyser les résultats et améliorer l'outil.</p>";
    if (outils.length > 1) { h += "<select id=\"hubc-ro\">"; outils.forEach(function (o, i) { h += "<option value=\"" + i + "\"" + (i === etatRapport.outil ? " selected" : "") + ">" + esc(o.titre) + "</option>"; }); h += "</select>"; }
    h += "<div class=\"hubc-filtres\"><select id=\"hubc-rp\"><option value=\"0\">Toute la période</option><option value=\"30\">30 derniers jours</option><option value=\"7\">7 derniers jours</option></select><select id=\"hubc-rj\"><option value=\"\">Tous les joueurs</option>";
    Object.keys(noms).sort().forEach(function (n) { h += "<option value=\"" + esc(n) + "\"" + (n === etatRapport.joueur ? " selected" : "") + ">" + esc(n) + "</option>"; });
    h += "</select></div><label class=\"hubc-case\"><input type=\"checkbox\" id=\"hubc-ra\"" + (etatRapport.anonymiser ? " checked" : "") + "> Anonymiser les prénoms (Joueur A, Joueur B…)</label>";
    h += "<textarea id=\"hubc-rn\" class=\"hubc-notes\" placeholder=\"Observations du parent (facultatif) : ex. « hésite sur les retenues »\"></textarea>";
    h += "<textarea id=\"hubc-sortie\" class=\"hubc-sortie\" readonly></textarea><div class=\"hubc-msg\" id=\"hubc-msg\" style=\"color:#1b7a3d\"></div>";
    h += "<button class=\"hubc-b\" id=\"hubc-rc\">📋 Copier le rapport</button><button class=\"hubc-b sec\" id=\"hubc-rd\">💾 Télécharger (.txt)</button>" + (opt.modal ? "<button class=\"hubc-b sec\" id=\"hubc-fm\">Fermer</button>" : "");
    corps.innerHTML = h;
    $("hubc-rp").value = etatRapport.periode; $("hubc-rn").value = etatRapport.notes;
    if (opt.onglets) brancherOnglets();
    var texte = "";
    var maj = function () {
      var ps = cur.passages.filter(function (p) {
        return (!etatRapport.joueur || (p.joueur || "joueur") === etatRapport.joueur) && (etatRapport.periode === "0" || p.date >= Date.now() - Number(etatRapport.periode) * 86400000);
      });
      texte = construireRapport({ outil: { id: cur.id, titre: cur.titre, version: cur.version }, passages: ps, notes: etatRapport.notes, anonymiser: etatRapport.anonymiser });
      $("hubc-sortie").value = texte;
    };
    $("hubc-rp").onchange = function () { etatRapport.periode = this.value; maj(); };
    $("hubc-rj").onchange = function () { etatRapport.joueur = this.value; maj(); };
    $("hubc-ra").onchange = function () { etatRapport.anonymiser = this.checked; maj(); };
    $("hubc-rn").oninput = function () { etatRapport.notes = this.value; maj(); };
    if ($("hubc-ro")) $("hubc-ro").onchange = function () { etatRapport.outil = Number(this.value); etatRapport.joueur = ""; vueRapport(outils, opt); };
    $("hubc-rc").onclick = function () {
      var fin = function (ok) { $("hubc-msg").style.color = ok ? "#1b7a3d" : "#C0501A"; msg(ok ? "✅ Rapport copié : colle-le dans la conversation avec Claude." : "Copie impossible : touche le texte, sélectionne tout et copie."); };
      var repli = function () { var ta = $("hubc-sortie"); ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} fin(ok); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texte).then(function () { fin(true); }, repli); else repli();
    };
    $("hubc-rd").onclick = function () {
      try {
        var blob = new Blob([texte], { type: "text/plain;charset=utf-8" }), url = URL.createObjectURL(blob), a = document.createElement("a");
        var d = new Date();
        a.href = url; a.download = "rapport-" + (cur.id || "hub") + "-" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + ".txt";
        document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        $("hubc-msg").style.color = "#1b7a3d"; msg("Téléchargement lancé. Sinon, utilise « Copier le rapport ».");
      } catch (e) { $("hubc-msg").style.color = "#C0501A"; msg("Téléchargement impossible : utilise « Copier le rapport »."); }
    };
    if ($("hubc-fm")) $("hubc-fm").onclick = fermer;
    maj();
  }
  var Rapport = {
    /* donnees = { outil:{id,titre,version}, passages:[{date(ms),joueur,score,total,dureeSec,competences,questions:[...]}] } */
    ouvrir: function (donnees) { construire(); fond.classList.add("on"); entete("rapport-outil"); vueRapport([{ id: donnees.outil.id, titre: donnees.outil.titre, version: donnees.outil.version, passages: donnees.passages || [] }], { modal: true }); },
    construire: construireRapport,
    version: SCHEMA_V
  };

  /* ---------- barre du haut ---------- */
  var cadenas = null;
  function majCadenas() { if (cadenas) { var on = Parent.actif(); cadenas.className = "hubc-btn hubc-cadenas" + (on ? " on" : ""); cadenas.innerHTML = (on ? "🔓" : "🔒") + "<span>Parent</span>"; } }
  function decalerFixes() {
    /* elements deja fixes pres du haut de la page (ex. 14 px) : on les descend sous la barre */
    var H = document.querySelector(".hubc-bar").offsetHeight, els = document.body.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.closest(".hubc-bar") || e.closest(".hubc-fond")) continue;
      var cs = getComputedStyle(e);
      if (cs.position !== "fixed") continue;
      var t = parseFloat(cs.top);
      if (t > 0 && t < H) e.style.top = (t + H) + "px";
    }
  }
  function boutons() {
    if (enIframe) return;
    var meta = document.querySelector("meta[name=\"hub-parent\"]"), mode = meta ? meta.getAttribute("content") : "auto";
    var propre = (mode === "propre" || mode === "aucun") || (mode === "auto" && /Mode Parent/i.test(document.documentElement.textContent));
    construire();
    var estHub = /(^|\/)(index\.html)?$/.test(location.pathname);
    /* anciens liens vers le hub (ex. « 🏠 Accueil ») : remplaces par le bouton Retour de la barre */
    if (!estHub) {
      var anciens = document.querySelectorAll("a[href=\"index.html\"],a[href=\"./index.html\"]");
      for (var i = 0; i < anciens.length; i++) anciens[i].style.display = "none";
    }
    var bar = document.createElement("div"); bar.className = "hubc-bar"; bar.setAttribute("role", "navigation"); bar.setAttribute("aria-label", "Navigation du hub");
    if (estHub) {
      var t = document.createElement("span"); t.className = "hubc-titre"; t.textContent = "🚀 Mes jeux pour apprendre"; bar.appendChild(t);
    } else {
      var a = document.createElement("a"); a.className = "hubc-btn hubc-retour"; a.href = "index.html"; a.title = "Retour au hub Mes jeux pour apprendre"; a.setAttribute("aria-label", "Retour aux jeux");
      a.innerHTML = "⬅<span>Retour<span class=\"hubc-long\"> aux jeux</span></span>"; bar.appendChild(a);
    }
    if (!propre) {
      cadenas = document.createElement("button"); cadenas.type = "button"; cadenas.setAttribute("aria-label", "Mode Parent");
      cadenas.onclick = function () { Parent.ouvrir(); };
      bar.appendChild(cadenas); majCadenas();
    } else if (!estHub) {
      var vide = document.createElement("span"); bar.appendChild(vide);
    }
    var saut = document.querySelector("a.saut");
    document.body.insertBefore(bar, saut ? saut.nextSibling : document.body.firstChild);
    document.documentElement.classList.add("hubc-avec-barre");
    var cs = getComputedStyle(document.body);
    if (Math.abs(parseFloat(cs.minHeight) - window.innerHeight) < 2) document.body.style.minHeight = "calc(100vh - var(--hubc-h))";
    decalerFixes();
  }

  /* ---------- joueurs centralises (v1.3) ----------
     Source unique : Firebase, projet quizz-multiplication, document hub/joueurs
     (rempli par le parent dans l'accueil : « Joueurs et jeux »).
     Lecture seule ici, avec une application Firebase NOMMEE « hubc » : elle ne touche jamais
     a la connexion propre du jeu (ex. compte parent de Quiz Math Foot).
     Copie locale « hub:configJoueurs » (partagee avec l'accueil) : fonctionne aussi hors connexion.
     API pour les jeux :
       HubJoueur.actif()          -> {id, nom, emoji, theme} de l'enfant choisi sur l'accueil, ou null
       HubJoueur.liste()          -> tous les enfants [{id, nom, emoji, theme}]
       HubJoueur.aAcces(href)     -> vrai si l'enfant actif a ce jeu dans sa liste
       HubJoueur.surChangement(f) -> f(actif) appele quand la liste change (Firebase en direct)
       HubJoueur.etat()           -> "en-ligne" | "local" | "hors-ligne" | "chargement"            */
  var K_CFG = "hub:configJoueurs", K_ACTIF = "hub:joueurActif", FB_VER = "10.12.2";
  var FB_CONFIG = {
    apiKey: "AIzaSyAP8dleVoF3ejPe4R4Q5ef8HpY1QQSIwtg",
    authDomain: "quizz-multiplication.firebaseapp.com",
    projectId: "quizz-multiplication",
    storageBucket: "quizz-multiplication.firebasestorage.app",
    messagingSenderId: "869707235327",
    appId: "1:869707235327:web:cc122791ba8727687a71ca"
  };
  var fbEtat = "local", abonnes = [], fbAuth = null, fbDb = null, desabonner = null;
  function cfgJoueurs() {
    var c = lire(K_CFG, null) || {};
    return {
      joueurs: Array.isArray(c.joueurs) ? c.joueurs.filter(function (j) { return j && j.id && j.nom; }) : [],
      attributions: Array.isArray(c.attributions) ? c.attributions.filter(function (a) { return a && a.href && Array.isArray(a.joueurs); }) : [],
      maj: Number(c.maj) || 0, nonSync: !!c.nonSync
    };
  }
  function copieJoueur(j) { return j ? { id: j.id, nom: j.nom, emoji: j.emoji || "🙂", theme: j.theme || "classique" } : null; }
  function prevenir() {
    var a = Joueur.actif();
    abonnes.slice().forEach(function (f) { try { f(a); } catch (e) { console.warn("HubJoueur", e); } });
    try { document.dispatchEvent(new CustomEvent("hub:joueurs", { detail: { actif: a } })); } catch (e) {}
  }
  var Joueur = {
    actif: function () {
      var id = lire(K_ACTIF, null), l = cfgJoueurs().joueurs;
      for (var i = 0; i < l.length; i++) if (l[i].id === id) return copieJoueur(l[i]);
      return null;
    },
    liste: function () { return cfgJoueurs().joueurs.map(copieJoueur); },
    aAcces: function (href) {
      var j = Joueur.actif(); if (!j) return true;
      var att = cfgJoueurs().attributions.filter(function (a) { return a.href === href; })[0];
      return !att || att.joueurs.indexOf(j.id) >= 0;
    },
    surChangement: function (f) { if (typeof f === "function") abonnes.push(f); },
    etat: function () { return fbEtat; }
  };
  /* l'accueil (ou un autre onglet) a modifie la copie locale */
  window.addEventListener("storage", function (e) { if (e.key === K_CFG || e.key === K_ACTIF) prevenir(); });

  function chargerScript(src) {
    return new Promise(function (ok, ko) {
      var s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = ok; s.onerror = function () { ko(new Error("chargement impossible : " + src)); };
      document.head.appendChild(s);
    });
  }
  function chargerFirebase() {
    var base = "https://www.gstatic.com/firebasejs/" + FB_VER + "/";
    var p = (window.firebase && window.firebase.initializeApp) ? Promise.resolve() : chargerScript(base + "firebase-app-compat.js");
    return p.then(function () {
      var l = [];
      if (!window.firebase.auth) l.push(chargerScript(base + "firebase-auth-compat.js"));
      if (!window.firebase.firestore) l.push(chargerScript(base + "firebase-firestore-compat.js"));
      return Promise.all(l);
    });
  }
  function demarrerJoueurs() {
    if (location.protocol === "file:" || !window.Promise) { fbEtat = "local"; return; }
    fbEtat = "chargement";
    chargerFirebase().then(function () {
      var fb = window.firebase, app = null;
      for (var i = 0; i < fb.apps.length; i++) if (fb.apps[i].name === "hubc") app = fb.apps[i];
      if (!app) app = fb.initializeApp(FB_CONFIG, "hubc");
      var auth = app.auth(), db = app.firestore();
      fbAuth = auth; fbDb = db;
      ecouterJoueurs = function () {
        if (desabonner) { try { desabonner(); } catch (e) {} }
        desabonner = db.collection("hub").doc("joueurs").onSnapshot(function (doc) {
          fbEtat = "en-ligne";
          if (!doc.exists) return;
          var d = doc.data() || {}, local = cfgJoueurs();
          if (local.nonSync && local.maj >= (Number(d.maj) || 0)) return;   /* reglage local plus recent, pas encore envoye */
          var avant = JSON.stringify(lire(K_CFG, null));
          var nouv = { joueurs: d.joueurs || [], attributions: d.attributions || [], maj: Number(d.maj) || 0 };
          if (JSON.stringify(nouv) !== avant) { ecrire(K_CFG, nouv); prevenir(); majEspace(); }
        }, function (e) { fbEtat = (e && e.code === "permission-denied") ? "refus" : "hors-ligne"; console.warn("HubJoueur : lecture hub/joueurs impossible", e); majEspace(); });
      };
      var stop = auth.onAuthStateChanged(function (u) {
        stop();
        if (u) { ecouterJoueurs(); ecouterResultats(); envoyerResultats(); synchroClasse(); }
        else auth.signInAnonymously().then(function () { ecouterJoueurs(); envoyerResultats(); }).catch(function (e) { fbEtat = "hors-ligne"; console.warn("HubJoueur : connexion impossible", e); });
      });
    }).catch(function (e) { fbEtat = "hors-ligne"; console.warn("HubJoueur", e); });
  }


  /* ---------- Espace Parent : Résumé, Enfants (enregistrement automatique), compte parent (v1.4) ---------- */
  var ecouterJoueurs = function () {};
  var enfantSel = null, minuteurEnvoi = null, dernierEnvoi = "", confirmSuppr = null;
  function estParentFb() { var u = fbAuth && fbAuth.currentUser; return !!(u && !u.isAnonymous); }
  function catalogue() {
    var c = lire(K_CATA, null);
    return (c && Array.isArray(c.tools)) ? c : null;
  }
  function majEspace() {
    if (!fond || !fond.classList.contains("on") || !Parent.actif()) return;
    var v = lire(K_ONG, "");
    if (v === "enfants" && !document.activeElement.closest(".hubc-fiche")) vueEnfants();
    if (v === "resume") vueResume();
  }
  function texteEtat() {
    if (location.protocol === "file:") return { c: "local", t: "⚪ Fichier ouvert sur l’appareil : les réglages restent sur cet appareil." };
    if (cfgJoueurs().nonSync) {
      if (!estParentFb()) return { c: "local", t: "💾 Enregistré sur cet appareil. Connecte-toi (bouton ci-dessous) pour le partager avec tous les appareils." };
      return { c: "local", t: "⏳ Envoi vers tous les appareils…" };
    }
    if (fbEtat === "refus") return { c: "local", t: "🟠 Firebase refuse l’accès : la règle « hub » manque dans Firestore." };
    if (fbEtat === "hors-ligne") return { c: "local", t: "🔴 Hors connexion : les changements restent sur cet appareil." };
    return { c: "ok", t: "✅ Enregistré automatiquement pour tous les appareils." };
  }
  /* enregistre tout de suite sur l'appareil, puis envoie à Firebase (si compte parent connecté) */
  function sauver(cfg) {
    cfg.maj = Date.now(); cfg.nonSync = true;
    ecrire(K_CFG, cfg); prevenir();
    clearTimeout(minuteurEnvoi);
    minuteurEnvoi = setTimeout(envoyer, 700);
  }
  function envoyer() {
    var cfg = cfgJoueurs();
    if (fbDb && estParentFb()) synchroClasse();
    if (!cfg.nonSync || !fbDb || !estParentFb()) { majEtatEnfants(); return; }
    var aEcrire = { joueurs: cfg.joueurs, attributions: cfg.attributions, maj: cfg.maj };
    fbDb.collection("hub").doc("joueurs").set(aEcrire).then(function () {
      var c2 = cfgJoueurs();
      if (c2.maj === aEcrire.maj) { ecrire(K_CFG, aEcrire); }
      majEtatEnfants();
    }).catch(function (e) {
      console.warn("Écriture hub/joueurs impossible", e);
      if (e && e.code === "permission-denied") fbEtat = "refus";
      majEtatEnfants();
    });
  }
  /* ---------- v1.6 : Quiz Math Foot et Chrono Devoirs utilisent la liste Firebase « classe/liste ».
     Avec le compte parent connecté, on y recopie les enfants du hub, et on répercute les renommages
     (profil Quiz « eleves/{nom} » et données Chrono « chrono/{nom} » déplacés sous le nouveau prénom). */
  var K_RENOMS = "hub:renommagesAFaire", classeEnCours = false;
  function docNom(n) { return String(n).replace(/\//g, "_").trim(); }
  function deplacerSousCollection(source, cible, nom) {
    return source.collection(nom).get().then(function (q) {
      var p = []; q.forEach(function (d) { p.push(cible.collection(nom).doc(d.id).set(d.data()).then(function () { return d.ref.delete(); })); });
      return Promise.all(p);
    });
  }
  function renommerAilleurs(ancien, nouveau) {
    var FV = window.firebase.firestore.FieldValue, liste = fbDb.collection("classe").doc("liste");
    var eA = fbDb.collection("eleves").doc(docNom(ancien)), eN = fbDb.collection("eleves").doc(docNom(nouveau));
    var cA = fbDb.collection("chrono").doc(docNom(ancien)), cN = fbDb.collection("chrono").doc(docNom(nouveau));
    return liste.set({ noms: FV.arrayUnion(nouveau) }, { merge: true })
      .then(function () { return Promise.all([eA.get(), eN.get()]); })
      .then(function (r) { if (r[0].exists && !r[1].exists) return eN.set(r[0].data()).then(function () { return eA.delete(); }); })
      .then(function () { return cA.get(); })
      .then(function (d) {
        return (d.exists ? cN.set(d.data(), { merge: true }) : Promise.resolve())
          .then(function () { return deplacerSousCollection(cA, cN, "seances"); })
          .then(function () { return deplacerSousCollection(cA, cN, "jeux"); })
          .then(function () { return d.exists ? cA.delete() : null; });
      })
      .then(function () { return liste.set({ noms: FV.arrayRemove(ancien) }, { merge: true }); });
  }
  function synchroClasse() {
    if (classeEnCours || !fbDb || !estParentFb() || !window.firebase || !window.firebase.firestore) return;
    var noms = cfgJoueurs().joueurs.map(function (j) { return j.nom; });
    var rn = lire(K_RENOMS, []);
    classeEnCours = true;
    var suite = Promise.resolve();
    rn.forEach(function (r) {
      suite = suite.then(function () { return renommerAilleurs(r.ancien, r.nouveau); }).then(function () {
        ecrire(K_RENOMS, lire(K_RENOMS, []).filter(function (x) { return !(x.ancien === r.ancien && x.nouveau === r.nouveau); }));
      });
    });
    suite.then(function () {
      if (noms.length) return fbDb.collection("classe").doc("liste").set({ noms: window.firebase.firestore.FieldValue.arrayUnion.apply(null, noms) }, { merge: true });
    }).catch(function (e) { console.warn("Mise à jour de la liste Quiz / Chrono impossible", e); })
      .then(function () { classeEnCours = false; });
  }
  function majEtatEnfants() { var z = $("hubc-etat"); if (!z) return; var e = texteEtat(); z.className = "hubc-etat " + e.c; z.textContent = e.t; var cx = $("hubc-cx-enf"); if (cx) cx.hidden = estParentFb() || location.protocol === "file:"; }
  function aLeJeu(cfg, href, id) {
    var a = cfg.attributions.filter(function (x) { return x.href === href; })[0];
    return !a || a.joueurs.indexOf(id) >= 0;
  }
  var THEMES = [{ id: "classique", nom: "Classique" }, { id: "manga", nom: "Manga" }, { id: "foot", nom: "Football" }];

  function vueEnfants() {
    var cfg = cfgJoueurs(), cat = catalogue();
    if (!cfg.joueurs.some(function (j) { return j.id === enfantSel; })) {
      var act = Joueur.actif(); enfantSel = act ? act.id : (cfg.joueurs[0] ? cfg.joueurs[0].id : null);
    }
    var j = cfg.joueurs.filter(function (x) { return x.id === enfantSel; })[0];
    var h = "<div class=\"hubc-etat\" id=\"hubc-etat\"></div><div id=\"hubc-cx-enf\" hidden></div>";
    h += "<div class=\"hubc-enfants\">";
    cfg.joueurs.forEach(function (x) { h += "<button type=\"button\" class=\"hubc-enf" + (x.id === enfantSel ? " on" : "") + "\" data-enf=\"" + esc(x.id) + "\">" + esc((x.emoji || "🙂") + " " + x.nom) + "</button>"; });
    h += "<button type=\"button\" class=\"hubc-enf ajout\" id=\"hubc-ajout\">➕ Ajouter</button></div>";
    if (!j) {
      h += "<p class=\"hubc-note\">Aucun enfant pour l’instant : tout le monde voit tous les jeux. Touche « ➕ Ajouter » pour créer le premier.</p>";
    } else {
      h += "<div class=\"hubc-carte\"><div class=\"hubc-fiche\"><input class=\"hubc-emo\" id=\"hubc-emo\" maxlength=\"4\" aria-label=\"Emoji\" value=\"" + esc(j.emoji || "🙂") + "\">" +
        "<input class=\"hubc-nom\" id=\"hubc-nom\" maxlength=\"20\" aria-label=\"Prénom\" value=\"" + esc(j.nom) + "\"></div>" +
        "<div class=\"hubc-puces\">Couleur de sa page :" + THEMES.map(function (t) {
          var on = (j.theme || "classique") === t.id;
          return "<button type=\"button\" class=\"hubc-puce" + (on ? " on" : "") + "\" data-theme=\"" + t.id + "\">" + (on ? "✅ " : "") + t.nom + "</button>";
        }).join("") + "</div><div class=\"hubc-msg\" id=\"hubc-msg\"></div></div>";
      if (!cat) {
        h += "<p class=\"hubc-note\">Ouvre une fois l’accueil du hub sur cet appareil pour afficher la liste des jeux ici.</p>";
      } else {
        var tools = cat.tools.filter(function (t) { return t.esp === "e"; }), n = 0;
        tools.forEach(function (t) { if (aLeJeu(cfg, t.href, j.id)) n++; });
        h += "<p class=\"hubc-note\" style=\"text-align:right;color:#1B7A38;font-weight:800;margin:0 2px 4px\">" + n + " jeu" + (n > 1 ? "x" : "") + " sur " + tools.length + " pour " + esc(j.nom) + "</p>";
        (cat.onglets || [{ id: "*", titre: "Jeux" }]).forEach(function (o) {
          var jeux = tools.filter(function (t) { return o.id === "*" || (cat.ongletDe && cat.ongletDe[t.sec] ? cat.ongletDe[t.sec] : "m") === o.id; });
          if (!jeux.length) return;
          h += "<div class=\"hubc-rub\">" + esc(o.titre) + "</div>";
          jeux.forEach(function (t) {
            var on = aLeJeu(cfg, t.href, j.id);
            h += "<button type=\"button\" class=\"hubc-jeu\" role=\"switch\" aria-checked=\"" + on + "\" data-href=\"" + esc(t.href) + "\"><span class=\"e\" aria-hidden=\"true\">" + esc(t.emoji) + "</span><span class=\"t\">" + esc(t.titre) + "</span><span class=\"hubc-sw\"></span></button>";
          });
        });
      }
      h += "<button class=\"hubc-b danger\" id=\"hubc-suppr\" style=\"margin-top:16px\">🗑️ Supprimer " + esc(j.nom) + "</button>";
    }
    corps.innerHTML = h;
    majEtatEnfants();
    var zcx = $("hubc-cx-enf");
    if (zcx && !estParentFb() && location.protocol !== "file:") rendreCompte(zcx, vueEnfants, true);
    Array.prototype.forEach.call(corps.querySelectorAll("[data-enf]"), function (b) { b.onclick = function () { enfantSel = b.getAttribute("data-enf"); confirmSuppr = null; vueEnfants(); }; });
    $("hubc-ajout").onclick = function () {
      var c = cfgJoueurs(), k = c.joueurs.length + 1, nom = "Enfant " + k;
      while (c.joueurs.some(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); })) { k++; nom = "Enfant " + k; }
      var nv = { id: "j" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nom: nom, emoji: "🙂", theme: "classique" };
      c.joueurs.push(nv);
      c.attributions.forEach(function (a) { if (a.joueurs.indexOf(nv.id) < 0) a.joueurs.push(nv.id); });   /* il reçoit tous les jeux */
      enfantSel = nv.id; sauver(c); vueEnfants();
      var ch = $("hubc-nom"); if (ch) { ch.focus(); ch.select(); }
    };
    if (!j) return;
    var majFiche = function () {
      var c = cfgJoueurs(), x = c.joueurs.filter(function (y) { return y.id === j.id; })[0]; if (!x) return;
      var nom = $("hubc-nom").value.trim(), emo = $("hubc-emo").value.trim() || "🙂";
      if (!nom) { msg("Le prénom ne peut pas être vide."); return; }
      if (c.joueurs.some(function (y) { return y.id !== x.id && y.nom.toLowerCase() === nom.toLowerCase(); })) { msg("Un autre enfant s’appelle déjà « " + nom + " »."); return; }
      msg("");
      if (x.nom === nom && x.emoji === emo) return;
      if (x.nom !== nom) { var rn = lire(K_RENOMS, []); rn.push({ ancien: x.nom, nouveau: nom }); ecrire(K_RENOMS, rn); }   /* v1.6 : à répercuter dans Quiz Math Foot et Chrono */
      x.nom = nom; x.emoji = emo; sauver(c);
      var b = corps.querySelector(".hubc-enf.on"); if (b) b.textContent = emo + " " + nom;
    };
    $("hubc-nom").onchange = majFiche; $("hubc-emo").onchange = majFiche;
    $("hubc-nom").onkeydown = function (e) { if (e.key === "Enter") this.blur(); };
    Array.prototype.forEach.call(corps.querySelectorAll("[data-theme]"), function (b) {
      b.onclick = function () { var c = cfgJoueurs(); c.joueurs.forEach(function (y) { if (y.id === j.id) y.theme = b.getAttribute("data-theme"); }); sauver(c); vueEnfants(); };
    });
    Array.prototype.forEach.call(corps.querySelectorAll(".hubc-jeu"), function (b) {
      b.onclick = function () {
        var c = cfgJoueurs(), href = b.getAttribute("data-href");
        var a = c.attributions.filter(function (x) { return x.href === href; })[0];
        if (!a) { a = { href: href, joueurs: c.joueurs.map(function (y) { return y.id; }) }; c.attributions.push(a); }   /* 1er réglage : on part de « tous » */
        var k = a.joueurs.indexOf(j.id); if (k >= 0) a.joueurs.splice(k, 1); else a.joueurs.push(j.id);
        sauver(c);
        var on = a.joueurs.indexOf(j.id) >= 0; b.setAttribute("aria-checked", on ? "true" : "false");
        var cat2 = catalogue(), n = 0, tot = 0;
        if (cat2) cat2.tools.forEach(function (t) { if (t.esp === "e") { tot++; if (aLeJeu(c, t.href, j.id)) n++; } });
        var p = corps.querySelector(".hubc-note[style]"); if (p) p.textContent = n + " jeu" + (n > 1 ? "x" : "") + " sur " + tot + " pour " + j.nom;
      };
    });
    $("hubc-suppr").onclick = function () {
      if (confirmSuppr !== j.id) { confirmSuppr = j.id; this.textContent = "⚠️ Confirmer : supprimer " + j.nom; return; }
      confirmSuppr = null;
      var c = cfgJoueurs();
      c.joueurs = c.joueurs.filter(function (y) { return y.id !== j.id; });
      c.attributions.forEach(function (a) { a.joueurs = a.joueurs.filter(function (x) { return x !== j.id; }); });
      if (lire(K_ACTIF, null) === j.id) ecrire(K_ACTIF, null);
      enfantSel = null; sauver(c); vueEnfants();
    };
  }

  function vueResume() {
    var cfg = cfgJoueurs(), cat = catalogue(), semaine = Date.now() - 7 * 86400000;
    var l = Hist.lister().filter(function (e) { return e.date >= semaine; });
    var h = "<div class=\"hubc-carte\"><h3>Cette semaine " + (estParentFb() ? "(tous les appareils)" : "(sur cet appareil — connecte-toi pour tout voir)") + "</h3>";
    var noms = cfg.joueurs.map(function (j) { return j.nom; });
    l.forEach(function (e) { var n = e.joueur || "joueur"; if (noms.indexOf(n) < 0) noms.push(n); });
    if (!noms.length) h += "<p class=\"hubc-note\">Aucun enfant ni résultat pour l’instant.</p>";
    noms.forEach(function (n) {
      var le = l.filter(function (e) { return (e.joueur || "joueur") === n; }), s = 0, k = 0;
      le.forEach(function (e) { if (e.total) { s += e.score / e.total; k++; } });
      var j = cfg.joueurs.filter(function (x) { return x.nom === n; })[0];
      h += "<div class=\"hubc-ligne\"><span>" + esc((j && j.emoji ? j.emoji + " " : "") + n) + "</span><b style=\"color:" + (!k ? "#7A8099" : (s / k >= 0.75 ? "#1B7A38" : "#B45309")) + "\">" +
        (le.length ? le.length + " partie" + (le.length > 1 ? "s" : "") + (k ? " · " + Math.round(100 * s / k) + " %" : "") : "aucune partie") + "</b></span></div>";
    });
    h += "</div>";
    var comp = {};
    l.forEach(function (e) { (e.competences || []).forEach(function (c) { var key = (e.joueur || "joueur") + " · " + c.label; comp[key] = comp[key] || { ok: 0, n: 0 }; comp[key].ok += c.ok; comp[key].n += c.n; }); });
    var faibles = Object.keys(comp).filter(function (k) { return comp[k].n >= 2 && comp[k].ok / comp[k].n < 0.75; }).sort(function (a, b) { return comp[a].ok / comp[a].n - comp[b].ok / comp[b].n; }).slice(0, 4);
    h += "<div class=\"hubc-carte\"><h3>À revoir en priorité</h3>" + (faibles.length ? faibles.map(function (k) { return "<div class=\"hubc-ligne\"><span>" + esc(k) + "</span><b style=\"color:#B45309\">" + Math.round(100 * comp[k].ok / comp[k].n) + " %</b></div>"; }).join("") : "<p class=\"hubc-note\">Rien de particulier cette semaine. 🌟</p>") + "</div>";
    if (cat && cfg.joueurs.length) {
      var tools = cat.tools.filter(function (t) { return t.esp === "e"; });
      h += "<div class=\"hubc-carte\"><h3>Jeux de chacun</h3>" + cfg.joueurs.map(function (j) {
        var n = tools.filter(function (t) { return aLeJeu(cfg, t.href, j.id); }).length;
        return "<div class=\"hubc-ligne\"><span>" + esc((j.emoji || "🙂") + " " + j.nom) + "</span><b>" + n + " / " + tools.length + "</b></div>";
      }).join("") + "</div>";
    }
    corps.innerHTML = h;
  }

  /* ---------- résultats dans Firebase (v1.5) ---------- */
  var desabResultats = null, envoiEnCours = false;
  function nettoyer(e) { return JSON.parse(JSON.stringify(e)); }   /* Firestore refuse les valeurs undefined */
  function envoyerResultats() {
    if (envoiEnCours || !fbDb || !fbAuth || !fbAuth.currentUser) return;
    var file = lire(K_FILE, []); if (!file.length) return;
    var loc = lire(K_HIST, []);
    envoiEnCours = true;
    var envois = file.map(function (id) {
      var e = loc.filter(function (x) { return x.id === id; })[0];
      if (!e) return Promise.resolve(id);
      return fbDb.collection("resultats").doc(id).set(nettoyer(e)).then(function () { return id; }, function (err) { console.warn("Envoi d'un résultat impossible", err); return null; });
    });
    Promise.all(envois).then(function (ok) {
      var reste = lire(K_FILE, []).filter(function (id) { return ok.indexOf(id) < 0; });
      ecrire(K_FILE, reste); envoiEnCours = false; majEspace();
    });
  }
  function ecouterResultats() {
    if (desabResultats) { try { desabResultats(); } catch (e) {} desabResultats = null; }
    if (!fbDb || !estParentFb()) return;
    desabResultats = fbDb.collection("resultats").orderBy("date", "desc").limit(MAX).onSnapshot(function (q) {
      var l = []; q.forEach(function (d) { l.push(d.data()); });
      ecrire(K_LIGNE, l); majEspace();
    }, function (e) { console.warn("Lecture des résultats impossible", e); });
  }
  function effacerEnLigne() {
    var l = lire(K_LIGNE, []); ecrire(K_LIGNE, []);
    if (!fbDb || !estParentFb()) return;
    l.forEach(function (e) { if (e && e.id) fbDb.collection("resultats").doc(e.id).delete().catch(function (err) { console.warn(err); }); });
  }

  /* compte parent Firebase (dans l'application « hubc ») : nécessaire pour partager la liste des enfants */
  function rendreCompte(zone, apres, compact) {
    if (!zone) return;
    if (location.protocol === "file:") { zone.innerHTML = ""; return; }
    var u = fbAuth && fbAuth.currentUser, rester = !!lire(K_RESTER, false);
    if (estParentFb()) {
      zone.innerHTML = "<div class=\"hubc-carte\"><h3>Compte parent</h3><p class=\"hubc-ok\">✅ Connecté : les changements sont partagés et tu vois les résultats de tous les appareils.</p>" + (Hist.enAttente() ? "<p class=\"hubc-note\">⏳ " + Hist.enAttente() + " résultat(s) de cet appareil en attente d’envoi.</p>" : "") + "" +
        "<label class=\"hubc-case\"><input type=\"checkbox\" id=\"hubc-rester\"" + (rester ? " checked" : "") + "> Rester connecté sur cet appareil (à cocher seulement sur <b>ton</b> téléphone)</label>" +
        "<button class=\"hubc-b sec\" id=\"hubc-deco\">Se déconnecter</button></div>";
      $("hubc-rester").onchange = function () { ecrire(K_RESTER, this.checked); };
      $("hubc-deco").onclick = function () { deconnecterParent().then(apres); };
      return;
    }
    zone.innerHTML = "<div class=\"hubc-carte\"><h3>Compte parent</h3>" + (compact ? "" : "<p class=\"hubc-note\">Pour partager la liste des enfants avec tous les appareils.</p>") +
      "<input type=\"email\" id=\"hubc-mail\" placeholder=\"parent@exemple.fr\" autocomplete=\"username\">" +
      "<input type=\"password\" id=\"hubc-mdp\" placeholder=\"Mot de passe\" autocomplete=\"current-password\">" +
      "<label class=\"hubc-case\"><input type=\"checkbox\" id=\"hubc-rester\"" + (rester ? " checked" : "") + "> Rester connecté sur cet appareil (seulement sur <b>ton</b> téléphone)</label>" +
      "<div class=\"hubc-msg\" id=\"hubc-cxmsg\"></div><button class=\"hubc-b\" id=\"hubc-cx\">Se connecter</button></div>";
    if (!fbAuth) { $("hubc-cxmsg").textContent = "Connexion à Firebase en cours… réessaie dans quelques secondes."; }
    $("hubc-cx").onclick = function () {
      var m = $("hubc-cxmsg"), mail = $("hubc-mail").value.trim(), mdp = $("hubc-mdp").value, garder = $("hubc-rester").checked;
      if (!fbAuth) { m.textContent = "Firebase n’est pas encore prêt : réessaie dans quelques secondes."; return; }
      if (!mail || !mdp) { m.textContent = "Renseigne l’email et le mot de passe du compte parent."; return; }
      m.textContent = "Connexion…"; ecrire(K_RESTER, garder);
      var P = window.firebase.auth.Auth.Persistence;
      fbAuth.setPersistence(garder ? P.LOCAL : P.SESSION).then(function () { return fbAuth.signInWithEmailAndPassword(mail, mdp); }).then(function () {
        ecouterJoueurs(); ecouterResultats(); envoyer(); envoyerResultats(); apres();
      }).catch(function (e) {
        var c = e && e.code;
        m.textContent = (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found") ? "Email ou mot de passe incorrect." : "Connexion impossible (" + c + ").";
      });
    };
  }
  function deconnecterParent() {
    if (!fbAuth) return Promise.resolve();
    if (desabResultats) { try { desabResultats(); } catch (e) {} desabResultats = null; }
    ecrire(K_LIGNE, []);
    return fbAuth.signOut().then(function () { return fbAuth.signInAnonymously(); }).then(function () { ecouterJoueurs(); envoyerResultats(); }).catch(function (e) { console.warn(e); });
  }
  /* en quittant l'Espace Parent : on ne laisse pas la session parent ouverte, sauf « Rester connecté » */
  function deconnecterParentSiBesoin() { if (estParentFb() && !lire(K_RESTER, false)) deconnecterParent(); }

  window.HubJoueur = Joueur;
  window.HubHistorique = Hist;
  window.HubParent = Parent;
  window.HubRapport = Rapport;
  window.HubCommun = { version: VERSION, aCadenas: function () { return !!cadenas; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boutons); else boutons();
  if (document.readyState === "complete") demarrerJoueurs(); else window.addEventListener("load", demarrerJoueurs);
})();
