/* Armadio: ricerche Vinted pronte.
   Dati: data.js (CATALOGO), prezzi.js (PREZZI), marche_id.js (MARCHE_ID), immagini.js (IMMAGINI). */
(function () {
  const C = window.CATALOGO;
  const IMG = window.IMMAGINI || {};
  const PREZZI = window.PREZZI || {};
  const MID = window.MARCHE_ID || {};
  const BASE = "https://www.vinted.it/catalog";
  const LIVELLI = [["top", "Marche top"], ["nicchia", "Nicchia e sartoriali"], ["commerciali", "Commerciali"]];
  const ORDINI = { newest_first: "Più recenti", relevance: "Rilevanza", price_low_to_high: "Prezzo crescente" };
  // quale parte del look sta bene con quale (per il "gancio" degli abbinamenti)
  const COMPLEMENTI = { scarpe: ["sotto"], sotto: ["scarpe", "sopra"], sopra: ["sotto"], capospalla: ["sopra", "sotto"] };

  const salvato = leggi();
  const stato = {
    cat: salvato.cat || C.categorie[0].id,
    condizioni: salvato.condizioni || ["Nuovo con cartellino", "Nuovo senza cartellino", "Ottime"],
    ordine: salvato.ordine || "newest_first",
    prezzo: salvato.prezzo || "",
    larga: !!salvato.larga,
    filtro: "",
  };

  function leggi() { try { return JSON.parse(localStorage.getItem("armadio-filtri") || "{}"); } catch (e) { return {}; } }
  function salva() {
    try {
      const { filtro, ...resto } = stato;
      localStorage.setItem("armadio-filtri", JSON.stringify(resto));
    } catch (e) { /* storage non disponibile: pazienza */ }
  }

  const taglieDi = (cat, m) => C.taglie[m.taglia || cat.taglia];
  const prezzoNuovo = (cat, marca) => (PREZZI[cat.id] || {})[marca];
  const euro = n => "~€" + (n >= 1000 ? (n / 1000).toLocaleString("it-IT", { maximumFractionDigits: 1 }) + "k" : n);

  // --- link Vinted -----------------------------------------------------------
  // f: { testo, marcheId[], taglie[] (id), condizioni[] (nomi), colori[] (id), da, a, ordine, catalogo[] }
  function url(f) {
    const q = new URLSearchParams();
    if (f.testo) q.append("search_text", f.testo);
    f.catalogo.forEach(id => q.append("catalog[]", id));
    (f.marcheId || []).forEach(id => q.append("brand_ids[]", id));
    f.taglie.forEach(id => q.append("size_ids[]", id));
    f.condizioni.forEach(c => q.append("status_ids[]", C.condizioni[c]));
    (f.colori || []).forEach(id => q.append("color_ids[]", id));
    if (f.da) q.append("price_from", f.da);
    if (f.a) q.append("price_to", f.a);
    q.append("order", f.ordine);
    return BASE + "?" + q.toString();
  }
  // link rapido dalla card: marca come testo (funziona anche per le marche senza id)
  function urlRapido(cat, m, marca, testo) {
    const t = taglieDi(cat, m);
    const opz = t.opzioni.filter(o => o.mia || stato.larga);
    return url({
      testo: [marca, testo ?? m.cerca].filter(Boolean).join(" "), catalogo: m.catalogo || cat.catalogo,
      taglie: opz.flatMap(o => o.ids), condizioni: stato.condizioni, a: stato.prezzo, ordine: stato.ordine,
    });
  }

  // --- gancio: formalità + stile -------------------------------------------
  const tutti = C.categorie.flatMap(cat => cat.modelli.map(m => ({ ...m, cat })));
  function abbinamenti(m, cat) {
    const parti = COMPLEMENTI[cat.parte] || [];
    return tutti.filter(x => parti.includes(x.cat.parte)
      && Math.abs(x.formalita - m.formalita) <= 1
      && x.stile.some(s => m.stile.includes(s)))
      .map(x => x.nome);
  }

  // --- dom -------------------------------------------------------------------
  const el = id => document.getElementById(id);
  function h(tag, attrs = {}, ...figli) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    figli.flat().forEach(f => f !== "" && n.append(f instanceof Node ? f : document.createTextNode(f)));
    return n;
  }
  const toggle = (lista, x) => lista.includes(x) ? lista.filter(y => y !== x) : [...lista, x];

  function foto(cat, m, classe = "foto") {
    const img = IMG[cat.id + "/" + m.id];
    return h("div", { class: classe },
      img ? h("img", { src: img, alt: m.nome + (m.rif ? " (" + m.rif + ")" : ""), loading: "lazy",
        referrerpolicy: "no-referrer", onerror: e => e.target.replaceWith(h("div", { class: "segnaposto" }, m.nome)) })
        : h("div", { class: "segnaposto" }, m.nome));
  }
  function chipMarca(cat, marca) {
    const p = prezzoNuovo(cat, marca);
    return [marca, p ? h("span", { class: "prezzo" }, euro(p)) : ""];
  }

  // --- filtri globali e categorie -------------------------------------------
  function renderFiltri() {
    el("condizioni").replaceChildren(...Object.keys(C.condizioni).map(c => h("button", {
      class: "chip", "aria-pressed": String(stato.condizioni.includes(c)),
      onclick: () => { stato.condizioni = toggle(stato.condizioni, c); salva(); renderFiltri(); renderGriglia(); },
    }, c)));
    el("ordine").value = stato.ordine;
    el("prezzo").value = stato.prezzo;
    el("taglia-larga").checked = stato.larga;
  }

  function renderCategorie() {
    el("categorie").replaceChildren(...C.categorie.map(cat => h("button", {
      class: "chip", "aria-pressed": String(cat.id === stato.cat),
      onclick: () => { stato.cat = cat.id; salva(); renderCategorie(); renderGriglia(); },
    }, cat.nome)));
  }

  // --- card ------------------------------------------------------------------
  function card(cat, m) {
    const marche = m.marche || cat.marche;
    const tiers = LIVELLI.filter(([k]) => (marche[k] || []).length).map(([k, nome], i) =>
      h("details", { class: "tier t-" + k, open: i === 0 ? true : undefined },
        h("summary", {}, h("span", { class: "pallino" }), nome + " (" + marche[k].length + ")"),
        h("div", { class: "chips" }, marche[k].map(b =>
          h("a", { class: "chip", href: urlRapido(cat, m, b), target: "_blank", rel: "noopener" }, chipMarca(cat, b))))));
    const ab = abbinamenti(m, cat);
    return h("article", { class: "card" },
      h("button", { class: "apri-scheda", "aria-label": "Personalizza la ricerca: " + m.nome, onclick: () => apriScheda(cat, m) },
        foto(cat, m)),
      h("div", { class: "corpo" },
        h("h3", {}, m.nome),
        m.rif ? h("p", { class: "rif" }, "Riferimento: ",
          h("a", { href: urlRapido(cat, m, "", m.rif), target: "_blank", rel: "noopener" }, m.rif)) : "",
        h("div", { class: "meta" },
          h("span", { title: "Formalità 1-5" }, "Formalità ", h("span", { class: "formalita" },
            "●".repeat(m.formalita) + "○".repeat(5 - m.formalita))),
          h("span", {}, m.stile.join(" · "))),
        m.nota ? h("p", { class: "abbina" }, m.nota) : "",
        ab.length ? h("p", { class: "abbina" }, h("b", {}, "Sta bene con: "), ab.slice(0, 6).join(", ")) : "",
        h("div", { class: "azioni" },
          h("button", { class: "bottone", onclick: () => apriScheda(cat, m) }, "Personalizza ricerca"),
          h("a", { class: "tutte", href: urlRapido(cat, m, ""), target: "_blank", rel: "noopener" },
            m.cerca ? "\"" + m.cerca + "\", tutte le marche →" : "Tutta la categoria →")),
        tiers));
  }

  function renderGriglia() {
    const f = stato.filtro.trim().toLowerCase();
    const cats = f ? C.categorie : C.categorie.filter(c => c.id === stato.cat);
    const carte = [];
    cats.forEach(cat => cat.modelli.forEach(m => {
      const testo = [m.nome, m.cerca, m.rif, cat.nome, ...m.stile].join(" ").toLowerCase();
      if (!f || testo.includes(f)) carte.push(card(cat, m));
    }));
    el("griglia").replaceChildren(...(carte.length ? carte : [h("p", { class: "vuoto" }, "Nessun modello trovato.")]));
    const cat = C.categorie.find(c => c.id === stato.cat);
    const t = C.taglie[cat.taglia];
    const vicine = t.opzioni.filter(o => !o.mia).map(o => o.nome).join(", ");
    el("nota-taglia").textContent = f ? "Risultati in tutte le categorie."
      : "Taglia: " + t.nome + (stato.larga ? " + " + vicine : "") + (cat.nota ? " · " + cat.nota : "")
        + " · prezzo accanto alla marca = nuovo, indicativo";
  }

  // --- scheda di ricerca -----------------------------------------------------
  const etichettaApri = n => "Apri su Vinted" + (n === 1 ? " (1 marca)" : n ? " (" + n + " marche insieme)" : "");
  function apriScheda(cat, m) {
    const t = taglieDi(cat, m);
    const marche = m.marche || cat.marche;
    const s = {
      testo: m.cerca,
      marche: [],                                   // vuoto = tutte le marche
      taglie: t.opzioni.filter(o => o.mia || stato.larga).map(o => o.nome),
      condizioni: [...stato.condizioni],
      colori: [],
      da: "", a: stato.prezzo,
      ordine: stato.ordine,
    };
    const dlg = el("scheda");
    const corpo = h("div", { class: "scheda-corpo" });

    function sezione(titolo, ...figli) { return h("section", { class: "blocco" }, h("h4", {}, titolo), ...figli); }
    function chips(voci, scelte, onclick, etichetta = x => x) {
      return h("div", { class: "chips" }, voci.map(v => h("button", {
        class: "chip", "aria-pressed": String(scelte.includes(v)), onclick: () => onclick(v),
      }, etichetta(v))));
    }

    function render() {
      const base = {
        testo: s.testo.trim(), catalogo: m.catalogo || cat.catalogo,
        taglie: t.opzioni.filter(o => s.taglie.includes(o.nome)).flatMap(o => o.ids),
        condizioni: s.condizioni, colori: s.colori.map(c => C.colori[c]), da: s.da, a: s.a, ordine: s.ordine,
      };
      const riep = [
        cat.nome + (s.testo.trim() ? " · \"" + s.testo.trim() + "\"" : ""),
        s.marche.length ? "Marche: " + s.marche.join(", ") : "Tutte le marche",
        "Taglia: " + (s.taglie.join(", ") || "qualsiasi"),
        "Condizioni: " + (s.condizioni.join(", ") || "qualsiasi"),
        s.colori.length ? "Colori: " + s.colori.join(", ") : "Tutti i colori",
        (s.da || s.a) ? "Prezzo: " + (s.da ? "da €" + s.da + " " : "") + (s.a ? "fino a €" + s.a : "") : "Qualsiasi prezzo",
        "Ordine: " + ORDINI[s.ordine],
      ];

      corpo.replaceChildren(
        h("div", { class: "scheda-testa" }, foto(cat, m, "foto mini"),
          h("div", {}, h("h3", {}, m.nome), m.rif ? h("p", { class: "rif" }, "Riferimento: " + m.rif) : "",
            m.nota ? h("p", { class: "abbina" }, m.nota) : "")),
        sezione("Cosa cerchi",
          h("input", { type: "search", value: s.testo, placeholder: "parole da cercare (vuoto = tutta la categoria)",
            oninput: e => { s.testo = e.target.value; aggiornaUscita(); } })),
        sezione("Marche " + (s.marche.length ? "(" + s.marche.length + " scelte)" : "(nessuna scelta = tutte)"),
          h("div", { class: "chips" }, h("button", { class: "chip", "aria-pressed": String(!s.marche.length),
            onclick: () => { s.marche = []; render(); } }, "Tutte le marche")),
          ...LIVELLI.filter(([k]) => (marche[k] || []).length).map(([k, nome]) => {
            const tuttiTier = marche[k].every(b => s.marche.includes(b));
            return h("div", { class: "tier-scheda t-" + k },
              h("div", { class: "tier-testa" }, h("span", { class: "pallino" }), h("b", {}, nome),
                h("button", { class: "link", onclick: () => {
                  s.marche = tuttiTier ? s.marche.filter(b => !marche[k].includes(b))
                    : [...new Set([...s.marche, ...marche[k]])];
                  render();
                } }, tuttiTier ? "togli tutte" : "seleziona tutte")),
              chips(marche[k], s.marche, b => { s.marche = toggle(s.marche, b); render(); }, b => chipMarca(cat, b)));
          })),
        sezione("Taglia", chips(t.opzioni.map(o => o.nome), s.taglie, x => { s.taglie = toggle(s.taglie, x); render(); },
          x => x + (t.opzioni.find(o => o.nome === x).mia ? " ★" : ""))),
        sezione("Condizioni", chips(Object.keys(C.condizioni), s.condizioni, x => { s.condizioni = toggle(s.condizioni, x); render(); })),
        sezione("Colore", chips(Object.keys(C.colori), s.colori, x => { s.colori = toggle(s.colori, x); render(); })),
        sezione("Prezzo e ordine",
          h("div", { class: "riga" },
            h("label", { class: "etichetta" }, "da €"),
            h("input", { type: "number", min: 0, step: 10, value: s.da, inputmode: "numeric",
              oninput: e => { s.da = e.target.value; aggiornaUscita(); } }),
            h("label", { class: "etichetta" }, "a €"),
            h("input", { type: "number", min: 0, step: 10, value: s.a, inputmode: "numeric",
              oninput: e => { s.a = e.target.value; aggiornaUscita(); } }),
            h("select", { onchange: e => { s.ordine = e.target.value; aggiornaUscita(); } },
              Object.entries(ORDINI).map(([v, n]) => h("option", { value: v, selected: v === s.ordine ? true : undefined }, n))))),
        h("section", { class: "blocco uscita", id: "uscita" }));
      aggiornaUscita();

      function aggiornaUscita() {
        const conId2 = s.marche.filter(b => MID[b]);
        const senza2 = s.marche.filter(b => !MID[b]);
        const b2 = { ...base, testo: s.testo.trim(), da: s.da, a: s.a, ordine: s.ordine };
        const link = senza2.length && !conId2.length ? null : url({ ...b2, marcheId: conId2.map(b => MID[b]) });
        riep[0] = cat.nome + (s.testo.trim() ? " · \"" + s.testo.trim() + "\"" : "");
        riep[5] = (s.da || s.a) ? "Prezzo: " + (s.da ? "da €" + s.da + " " : "") + (s.a ? "fino a €" + s.a : "") : "Qualsiasi prezzo";
        riep[6] = "Ordine: " + ORDINI[s.ordine];
        corpo.querySelector("#uscita").replaceChildren(
          h("h4", {}, "Cosa vedrai su Vinted"),
          h("ul", { class: "riepilogo" }, riep.map(r => h("li", {}, r))),
          link ? h("a", { class: "bottone grande", href: link, target: "_blank", rel: "noopener" }, etichettaApri(conId2.length)) : "",
          senza2.length ? h("div", { class: "senza-id" },
            h("p", { class: "abbina" }, (link ? "Queste marche Vinted non le filtra insieme alle altre: " : "")
              + "si aprono una per volta, cercate per nome."),
            h("div", { class: "chips" }, senza2.map(b => h("a", { class: "chip", target: "_blank", rel: "noopener",
              href: url({ ...b2, testo: [b, s.testo.trim()].filter(Boolean).join(" ") }) }, b + " →")))) : "");
        // pulsante fisso in fondo alla scheda (comodo su telefono)
        const piede = dlg.querySelector(".scheda-piede");
        const primo = link || (senza2.length ? url({ ...b2, testo: [senza2[0], s.testo.trim()].filter(Boolean).join(" ") }) : null);
        piede.replaceChildren(h("a", { class: "bottone grande", href: primo, target: "_blank", rel: "noopener" },
          link ? etichettaApri(conId2.length) : "Apri " + senza2[0] + " su Vinted"));
      }
    }

    dlg.replaceChildren(
      h("div", { class: "scheda-barra" }, h("b", {}, "Personalizza ricerca"),
        h("button", { class: "chiudi", "aria-label": "Chiudi", onclick: () => dlg.close() }, "✕")),
      corpo, h("div", { class: "scheda-piede" }));
    render();
    dlg.showModal();
    corpo.scrollTop = 0;
  }

  // --- eventi ----------------------------------------------------------------
  el("ordine").addEventListener("change", e => { stato.ordine = e.target.value; salva(); renderGriglia(); });
  el("prezzo").addEventListener("input", e => { stato.prezzo = e.target.value; salva(); renderGriglia(); });
  el("taglia-larga").addEventListener("change", e => { stato.larga = e.target.checked; salva(); renderGriglia(); });
  el("filtro").addEventListener("input", e => { stato.filtro = e.target.value; renderGriglia(); });
  el("scheda").addEventListener("click", e => { if (e.target === el("scheda")) el("scheda").close(); });
  document.querySelectorAll(".sez").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".sez").forEach(x => x.classList.toggle("attivo", x === b));
    el("cerca").hidden = b.dataset.sez !== "cerca";
    el("armadio").hidden = b.dataset.sez !== "armadio";
  }));

  renderFiltri(); renderCategorie(); renderGriglia();
})();
