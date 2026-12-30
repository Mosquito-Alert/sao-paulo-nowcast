/* Shared by the pages of the regions other than Barcelona (regions/pages), after portal.js: the presence model's
   index (its format, colours and legend), the part of a municipality its value is taken over, and a municipality's
   panel (the municipalities page and the fine map: John, 20 December 2026, a click on the map shows the place there,
   as on Barcelona's pages). */
(function () {
  "use strict";
  const P = window.Portal;
  // The index from 0 to 1: two decimals from 0.1, three below, four below 0.01.
  P.fmtIndex = (x) => (x == null || isNaN(x) ? "–" : x >= 0.095 ? P.fmtNum(x, 2) : x >= 0.0095 ? P.fmtNum(x, 3) : P.fmtNum(x, 4));
  // its colours: the portal's ramp of the probability of presence, from 0 to the top of the scale
  P.indexColor = (top) => P.colorFn("presence", top);
  P.indexLegend = (top, label, width = 240) => Plot.legend({
    color: { type: "linear", domain: P.rampDomain(top), range: P.RAMP.presence, interpolate: "rgb", clamp: true, label,
             tickFormat: (x) => (x === 0 ? "0" : P.fmtNum(x, x >= 0.01 ? 2 : 3)) },
    width, ticks: 5, style: { fontFamily: "inherit", fontSize: "11px" } });
  // The part of each municipality its value is taken over: its built-up areas or all of it.
  P.partCols = (part) => (part === "all" ? ["index_all_mean", "index_all_q05", "index_all_q95"] : ["index_mean", "index_q05", "index_q95"]);

  // The year menu (#year-control, #year), as Barcelona's: the years given, oldest first, the chosen one selected; a
  // change reloads the page with the year in the address and the choices in `reset` cleared.
  P.yearMenu = (years, year, reset) => {
    if (years.length < 2) return;
    const sel = document.getElementById("year");
    sel.innerHTML = years.map((y) => `<option value="${y}"${y === year ? " selected" : ""}>${y}</option>`).join("");
    sel.addEventListener("change", () => { P.setState({ year: sel.value, ...(reset || {}) }); location.reload(); });
    document.getElementById("year-control").hidden = false;
  };

  // ---- a municipality's panel: its value with its 90% interval and its rank, its reports, how the tiger mosquito is
  // recorded there; and where it stands among the others (a strip of every municipality's value) ----
  // The panel's HTML. o: part ("built" or "all"), rank (Map muni -> rank), n (municipalities with a value), year.
  P.muniPanelHtml = (r, o) => {
    const t = P.t;
    if (!r.in_range) return `<p>${t("muni.place.none_html", { name: r.name })}</p>`;
    const [m, lo, hi] = P.partCols(o.part);
    return `<div class="value">${P.fmtIndex(r[m])}</div>` +
      `<p>${t("muni.place.value_html", { part: t("part." + o.part + ".of"), lo: P.fmtIndex(r[lo]), hi: P.fmtIndex(r[hi]),
                                          rank: o.rank.get(r.muni), n: o.n, year: o.year })}</p>` +
      `<p>${t(!r.reports ? "muni.place.n.none_html" : r.reports === 1 ? "muni.place.n.one_html" : "muni.place.n_html",
              { reports: P.fmtNum(r.reports, 0) })}</p>` +
      `<p>${P.muniRecorded(r)}</p>`;
  };
  // how the tiger mosquito is recorded there: its first confirmed report (by the experts, else by the experts or the
  // AI) and its status in the status map of the species
  P.muniRecorded = (r) => {
    const t = P.t, out = [];
    if (r.first_year) out.push(t("muni.place.first_html", { first: r.first_year }));
    else if (r.first_year_reports) out.push(t("muni.place.first_reports_html", { first: r.first_year_reports }));
    if (r.status) out.push(t("muni.place.status_html", { status: t("species.status." + r.status) }));
    return out.join(" ");
  };
  // The ranks among the municipalities with a value, highest first: Map muni -> rank.
  P.muniRanks = (inRange, part) => {
    const [m] = P.partCols(part);
    return new Map(inRange.slice().sort((a, b) => d3.descending(a[m], b[m])).map((r, i) => [r.muni, i + 1]));
  };
  // Where it stands: every municipality's value as a tick, the chosen one's interval and value over them. els: the
  // title, subtitle and chart elements; top: the colour scale's top.
  P.muniStrip = (els, r, inRange, part, top) => {
    const t = P.t;
    if (!r.in_range) { els.title.textContent = ""; els.sub.textContent = ""; els.chart.replaceChildren(); return; }
    const width = Math.max(280, Math.floor(els.chart.clientWidth || 480));
    const [m, lo, hi] = P.partCols(part);
    els.title.textContent = t("muni.strip.title");
    els.sub.textContent = t("muni.strip.sub", { n: inRange.length });
    const xmax = Math.max(top, d3.max(inRange, (d) => d[m]) || 0, r[hi] || 0);
    els.chart.replaceChildren(Plot.plot({
      width, height: 74, marginLeft: 10, marginRight: 16, marginTop: 6, marginBottom: 30,
      style: { fontFamily: "inherit", fontSize: "11px", color: P.INK2, overflow: "visible" },
      x: { domain: [0, xmax], label: null, tickFormat: (x) => (x === 0 ? "0" : P.fmtIndex(x)), ticks: 5 },
      y: { domain: [0, 1], axis: null },
      marks: [
        Plot.tickX(inRange, { x: m, y1: 0.15, y2: 0.85, stroke: "#bdbdbd", strokeWidth: 1 }),
        Plot.rect([r], { x1: lo, x2: hi, y1: 0.32, y2: 0.68, fill: P.COLOR.presence, fillOpacity: 0.35 }),
        Plot.dot([r], { x: m, y: 0.5, r: 5, fill: P.COLOR.presence, stroke: "#ffffff", strokeWidth: 1.5 }),
      ],
    }));
  };
})();
