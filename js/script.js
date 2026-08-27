/* =========================================================================
   Académie éducative Les Lutins Joyeux — démo Vaelor Design
   1. apparitions au défilement
   2. compteurs (60 · 5,0 · 13) — la décimale ne doit JAMAIS disparaître
   3. LE FIL DU LUTIN : tracé aux dimensions réelles de la page, il avance
      au défilement, allume un nœud sur chacune des quatre activités et
      porte le petit chapeau à sa pointe.
   Tout mouvement est coupé si l'appareil demande « moins d'animations ».
   ========================================================================= */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.setAttribute('data-pret', '1');   /* coupe le filet de sécurité du <head> */

  var reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var aIO = ('IntersectionObserver' in window);

  function tous(sel, racine) {
    return [].slice.call((racine || document).querySelectorAll(sel));
  }
  function borne(v, min, max) { return v < min ? min : (v > max ? max : v); }

  /* ------------------------------------------------------------------ 1 */
  var blocs = tous('.reveal');

  if (reduit || !aIO) {
    doc.className = doc.className.replace(/\banim-on\b/, 'anim-off');
  } else {
    tous('.ecran-in').forEach(function (grp) {
      tous('.reveal', grp).forEach(function (el, i) {
        el.style.animationDelay = Math.min(i, 6) * 95 + 'ms';
      });
    });
    var vu = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) { return; }
        e.target.classList.add('est-vu');
        vu.unobserve(e.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    blocs.forEach(function (el) { vu.observe(el); });
  }

  /* ------------------------------------------------------------------ 2
     Les compteurs. Piège connu : un compteur naïf fait « 5,0 » → « 5 »,
     et un arrondi de fin fait « 13 » → « 12 ». On écrit donc toujours
     avec le bon nombre de décimales, et on repose la valeur exacte
     au dernier tour de boucle. */
  function compter(el) {
    var fin = parseFloat(el.getAttribute('data-fin'));
    var dec = parseInt(el.getAttribute('data-dec'), 10) || 0;
    if (isNaN(fin)) { return; }

    function ecrire(v) { el.textContent = v.toFixed(dec).replace('.', ','); }

    if (reduit) { ecrire(fin); return; }

    var t0 = null, duree = 1300;
    function pas(t) {
      if (t0 === null) { t0 = t; }
      var p = Math.min((t - t0) / duree, 1);
      var e = 1 - Math.pow(1 - p, 3);
      if (p < 1) { ecrire(fin * e); requestAnimationFrame(pas); }
      else { ecrire(fin); }
    }
    ecrire(0);
    requestAnimationFrame(pas);
  }

  var chiffres = tous('.stat-nb');
  if (chiffres.length) {
    if (reduit || !aIO) {
      chiffres.forEach(function (el) { compter(el); });
    } else {
      var ioC = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          if (!e.isIntersecting) { return; }
          ioC.unobserve(e.target);
          compter(e.target);
        });
      }, { threshold: 0.5 });
      chiffres.forEach(function (el) { ioC.observe(el); });
    }
  }

  /* ------------------------------------------------------------------ 3 */
  var zone  = document.getElementById('fil');
  var svg   = document.getElementById('filSvg');
  var gaine = document.getElementById('filGaine');
  var trait = document.getElementById('filTrait');
  var tete  = document.getElementById('filTete');
  if (!zone || !svg || !trait || !trait.getTotalLength) { return; }

  var L = 0, H = 0, hautFil = 0, ECH = 400, table = null, noeuds = [];

  /* Les quatre activités reçoivent un nœud sur le fil. */
  tous('[data-ancre]').forEach(function (sec) {
    var d = document.createElement('span');
    d.className = 'fil-noeud';
    zone.appendChild(d);
    noeuds.push({ el: d, sec: sec, len: 0 });
  });

  function longueurPourY(y) {
    if (!table) { return 0; }
    if (y <= table[0]) { return 0; }
    if (y >= table[ECH]) { return L; }
    var bas = 0, haut = ECH;
    while (haut - bas > 1) {
      var m = (bas + haut) >> 1;
      if (table[m] <= y) { bas = m; } else { haut = m; }
    }
    var y0 = table[bas], y1 = table[haut];
    var f = (y1 - y0) > 0 ? (y - y0) / (y1 - y0) : 0;
    return L * (bas + f) / ECH;
  }

  function construire() {
    var W = zone.clientWidth;
    H = zone.clientHeight;
    if (!W || !H) { return; }

    /* L'écart réel d'une courbe « c amp,.3h -amp,.7h 0,h » vaut ~0,29 × amp :
       pour que le fil serpente vraiment de 30 % de la gouttière, il faut donc
       une poignée de contrôle de la largeur entière. Mesuré le 26 août 2026 —
       avec amp = 0,34 × W le fil ressemblait à un trait droit. */
    var cx = W / 2;
    var amp = W * 1.05;
    var n = Math.max(6, Math.min(22, Math.round(H / 620)));
    var h = H / n;
    var d = 'M ' + cx.toFixed(1) + ' 0';
    for (var i = 0; i < n; i++) {
      var s = (i % 2 === 0) ? 1 : -1;
      d += ' c ' + (amp * s).toFixed(1) + ' ' + (h * 0.30).toFixed(1) +
           ' ' + (-amp * s).toFixed(1) + ' ' + (h * 0.70).toFixed(1) +
           ' 0 ' + h.toFixed(1);
    }

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gaine.setAttribute('d', d);
    trait.setAttribute('d', d);

    L = trait.getTotalLength();
    if (!L) { return; }

    table = new Float64Array(ECH + 1);
    for (var k = 0; k <= ECH; k++) { table[k] = trait.getPointAtLength(L * k / ECH).y; }

    hautFil = zone.getBoundingClientRect().top + (window.pageYOffset || 0);

    noeuds.forEach(function (nd) {
      var y = nd.sec.offsetTop + nd.sec.offsetHeight / 2;
      nd.len = longueurPourY(borne(y, 0, H));
      var p = trait.getPointAtLength(nd.len);
      nd.el.style.left = p.x + 'px';
      nd.el.style.top = p.y + 'px';
    });

    if (reduit) {
      /* Aucune animation : le fil est simplement là, entier. */
      gaine.style.strokeDasharray = 'none';
      trait.style.strokeDasharray = 'none';
      gaine.style.strokeDashoffset = '0';
      trait.style.strokeDashoffset = '0';
      if (tete) { tete.style.opacity = '0'; }
      noeuds.forEach(function (nd) { nd.el.classList.add('allume'); });
    } else {
      dessiner();
    }
  }

  function dessiner() {
    if (!L || reduit) { return; }
    var y = (window.pageYOffset || 0) + window.innerHeight * 0.72 - hautFil;
    var len = longueurPourY(borne(y, 0, H));

    gaine.style.strokeDasharray = L;
    trait.style.strokeDasharray = L;
    gaine.style.strokeDashoffset = (L - len);
    trait.style.strokeDashoffset = (L - len);

    if (tete) {
      var p = trait.getPointAtLength(len);
      tete.style.left = p.x + 'px';
      tete.style.top = p.y + 'px';
      tete.style.opacity = (len > 8 && len < L - 4) ? '1' : '0';
    }
    noeuds.forEach(function (nd) {
      nd.el.classList.toggle('allume', len >= nd.len);
    });
  }

  var enAttente = false;
  function auDefilement() {
    if (enAttente) { return; }
    enAttente = true;
    requestAnimationFrame(function () { enAttente = false; dessiner(); });
  }

  var minuterie = null;
  function replanifier() {
    clearTimeout(minuterie);
    minuterie = setTimeout(construire, 180);
  }

  construire();
  if (!reduit) { window.addEventListener('scroll', auDefilement, { passive: true }); }
  window.addEventListener('resize', replanifier);
  window.addEventListener('load', replanifier);
  if (window.ResizeObserver) { new ResizeObserver(replanifier).observe(zone); }
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(replanifier); }

})();
