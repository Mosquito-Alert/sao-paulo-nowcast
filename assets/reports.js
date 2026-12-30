/* The Mosquito Alert reports page (a region without estimates for places yet; John, 19 December 2026): the reports on a
   map (data/reports_ma.csv, written by the region's daily run: R/region_spatial_functions.R), the reports by year, and
   a line that estimates for places will come once there are enough reports. Two kinds of file: the reports of the
   region's species identified by the experts or the AI, at about 100 m (Attica), coloured by species; and every report
   of the participation page, at about 10 m (Jamaica; the file's JSON lists its types), coloured by type: adult
   mosquitoes, bites and breeding sites, with the adults' identifications. The year of the reports shown is kept in the
   address (#years=2026), as the year of the weather cells' days (#year=2026), where they have more than one. */
(function () {
  "use strict";
  const P = window.Portal, t = P.t;
  P.frame("reports.html", "reports.title");
  // one colour per species: the tiger mosquito in the portal's orange, the yellow fever mosquito in purple
  // and the albopictus/cretinus group (Attica) in mustard
  const COLOR = { albopictus: "#f47230", aegypti: "#7b3fb5", albopictus_cretinus: "#e6ab02" };
  // one colour per type of report, in a file of every report (ColorBrewer's Dark2)
  const TYPE_COLOR = { adult: "#d95f02", bite: "#7570b3", site: "#1b9e77" };

  Promise.all([P.json("data/reports_ma.json"), P.csv("data/reports_ma.csv"), P.json("data/geo/area.geojson").catch(() => null)])
    .then(([info, rows, area]) => draw(info, rows, area))
    .catch(P.fail);

  function draw(info, rows, area) {
    const $ = (id) => document.getElementById(id);
    const species = info.species;
    const name = (s) => t("species." + s);
    const plain = (s) => t("species." + s + ".plain");
    const join = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " " + t("w.and") + " " + xs[xs.length - 1]);
    // every report, by type (the JSON lists the types), or the identified reports, by species
    const types = Array.isArray(info.types) ? info.types : null;
    const key = types ? "type" : "species";
    const cats = types || species;
    const catColor = (c) => (types ? TYPE_COLOR[c] : COLOR[c]);
    const catName = (c) => (types ? t("type." + c) : name(c));
    const catOf = (c) => (types ? t("type." + c + ".of") : plain(c));
    const precision = t("precision." + (info.digits || 3));
    const nReports = (n) => t(n === 1 ? "reports.n.one" : "reports.n.many", { n: P.fmtNum(n, 0) });
    const areaName = info.area.name;
    const words = { area: areaName, species: join(species.map(name)), precision };
    // the words with the region's area and species
    document.querySelectorAll("[data-i18n-html^='reports.']").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml, words); });
    document.querySelectorAll("[data-i18n^='reports.']").forEach((el) => { el.textContent = t(el.dataset.i18n, words); });
    document.title = t("reports.title", words) + " · " + t("site.name");

    // ---- how many, from when to when, and when they were pulled ----
    const pulled = P.fmtDay(String(info.pulled).slice(0, 10));
    if (!rows.length) {
      $("status").innerHTML = types ? t("reports.types.status.none_html", { pulled })
        : t("reports.status.none_html", { species: join(species.map(name)), pulled });
    } else if (types) {
      // every report: how many of each type
      const first = d3.min(rows, (r) => r.date), last = d3.max(rows, (r) => r.date);
      const span = +first === +last ? t("reports.span.one", { day: P.fmtDay(first) })
        : t("reports.span.range", { first: P.fmtDay(first), last: P.fmtDay(last) });
      const list = types.map((c) => t("reports.types.of", { n: P.fmtNum(rows.filter((r) => r.type === c).length, 0), type: catOf(c) }));
      $("status").innerHTML = t("reports.types.status_html", { total: nReports(rows.length), list: join(list), span, pulled });
    } else {
      // one species: how many; several: how many of each, those with reports first
      const n = (s) => rows.filter((r) => r.species === s).length;
      const first = d3.min(rows, (r) => r.date), last = d3.max(rows, (r) => r.date);
      const span = +first === +last ? t("reports.span.one", { day: P.fmtDay(first) })
        : t("reports.span.range", { first: P.fmtDay(first), last: P.fmtDay(last) });
      const total = t(rows.length === 1 ? "reports.n.one" : "reports.n.many", { n: P.fmtNum(rows.length, 0) });
      const list = species.slice().sort((a, b) => d3.descending(n(a), n(b))).map((s) =>
        t("reports.of", { species: name(s), n: n(s) ? P.fmtNum(n(s), 0) : t("reports.of.none") }));
      $("status").innerHTML = species.length === 1
        ? t("reports.status.one_html", { total, species: name(species[0]), span, pulled })
        : t("reports.status_html", { total, list: list.join("; "), span, pulled });
    }

    // ---- the years shown ----
    const years = Array.from(new Set(rows.map((r) => r.date.getUTCFullYear()))).sort(d3.descending);
    let chosen = P.getState().years || "all";
    if (chosen !== "all" && !years.includes(+chosen)) chosen = "all";
    if (years.length > 1) {
      const sel = $("years");
      sel.innerHTML = `<option value="all">${t("reports.years.all")}</option>` +
        years.map((y) => `<option value="${y}">${y}</option>`).join("");
      sel.value = String(chosen);
      sel.addEventListener("change", () => { chosen = sel.value; P.setState({ years: chosen === "all" ? null : chosen }); drawPoints(); });
      $("years-control").hidden = false;
    }

    // ---- the map: the region's outline, then a circle per place (rounded) and species or type ----
    const map = P.baseMap("map", { minZoom: 6 });
    if (area) {
      // dashed, except where the weather cells are drawn: there a dashed outline marks a cell's day held (drawCells)
      const outline = L.geoJSON(area, { interactive: false,
                                        style: { fill: false, color: P.INK2, weight: 1.2, opacity: 0.8,
                                                 dashArray: P.REGION.cells ? null : "5,4" } }).addTo(map);
      map.fitBounds(outline.getBounds(), { padding: [6, 6] });
      map.attributionControl.addAttribution(t("reports.area_attribution_html"));
    } else {
      const c = info.area.centre;
      map.fitBounds(L.latLng(c.lat, c.lon).toBounds(1.6 * info.area.radius_km * 1000));
    }
    const layer = L.layerGroup().addTo(map);
    const legend = L.control({ position: "bottomright" });
    // two parts: the weather cells' colours (when the region has them) and the reports' keys
    legend.onAdd = () => {
      const d = L.DomUtil.create("div", "map-legend");
      d.innerHTML = `<div id="legend-cells" hidden></div><div id="legend-reports"></div>`;
      return d;
    };
    legend.addTo(map);
    // the legend: each species or type (with its count among the reports shown) and what a circle is
    const drawLegend = (shown) => {
      const count = (c) => (types ? ` (${P.fmtNum(shown.filter((r) => r.type === c).length, 0)})` : "");
      $("legend-reports").innerHTML = `<div class="legend-keys">` + cats.map((c) =>
        `<span><span class="dot" style="background:${catColor(c)}"></span>${catName(c)}${count(c)}</span>`).join("") + `</div>` +
        `<div class="legend-keys">${types ? t("reports.types.legend.size", words) : t("reports.legend.size")}</div>`;
    };
    const days = (g) => (+g.first === +g.last ? P.fmtDay(g.first) : t("w.range", { lo: P.fmtDay(g.first), hi: P.fmtDay(g.last) }));
    // an adult's identification: the species, else whether the experts could not say or nobody has identified it yet
    const idOf = (r) => r.species || (r.validated === true ? "unidentifiable" : "none");
    const ids = (rs) => {
      const c = d3.rollups(rs, (v) => v.length, idOf).sort((a, b) => d3.descending(a[1], b[1]));
      return c.map(([k, n]) => t("id." + k) + (rs.length > 1 ? ` (${P.fmtNum(n, 0)})` : "")).join(", ");
    };
    const tip = (g) => (types
      ? t("reports.types.tip_html", { n: nReports(g.n), type: catOf(g.cat), days: days(g), precision,
                                      ids: g.cat === "adult" ? t("reports.types.ids_html", { list: ids(g.rows) }) : "" })
      : t(g.n === 1 ? "reports.tip.one_html" : "reports.tip.many_html", { n: P.fmtNum(g.n, 0), species: name(g.cat), days: days(g) }));

    function drawPoints() {
      layer.clearLayers();
      const shown = rows.filter((r) => chosen === "all" || r.date.getUTCFullYear() === +chosen);
      const groups = d3.groups(shown, (r) => `${r.lat}|${r.lon}|${r[key]}`).map(([, rs]) => ({
        lat: rs[0].lat, lon: rs[0].lon, cat: rs[0][key], n: rs.length, rows: rs,
        first: d3.min(rs, (r) => r.date), last: d3.max(rs, (r) => r.date) }));
      // the bigger circles first, so that the smaller stay on top
      groups.sort((a, b) => d3.descending(a.n, b.n));
      for (const g of groups)
        L.circleMarker([g.lat, g.lon], { radius: 4 + 2 * Math.sqrt(g.n), color: "#ffffff", weight: 1.2,
                                         fillColor: catColor(g.cat), fillOpacity: 0.85 })
          .bindTooltip(tip(g), { sticky: false }).addTo(layer);
      drawLegend(shown);
      drawChart();
    }

    // ---- the reports by year, by species or type ----
    function drawChart() {
      const el = $("chart");
      const width = Math.max(300, Math.floor(el.clientWidth || 640));
      const now = new Date().getUTCFullYear();
      const y0 = rows.length ? d3.min(years) : now;
      const span = d3.range(Math.min(y0, now), now + 1);
      const counts = [];
      for (const y of span) for (const c of cats)
        counts.push({ year: String(y), cat: c, n: rows.filter((r) => r[key] === c && r.date.getUTCFullYear() === y).length });
      $("chart-title").textContent = t("reports.chart.title");
      $("chart-sub").textContent = t(types ? "reports.types.chart.sub" : "reports.chart.sub", words);
      $("chart-legend").innerHTML = cats.length > 1 ? cats.map((c) =>
        `<span class="key"><span class="line" style="border-color:${catColor(c)};border-top-width:8px"></span>${catName(c)}</span>`).join("") : "";
      const max = d3.max(d3.rollups(counts, (v) => d3.sum(v, (d) => d.n), (d) => d.year), (d) => d[1]) || 0;
      const chart = Plot.plot({
        width, height: 200, marginLeft: 40, marginRight: 10, marginTop: 14, marginBottom: 28,
        style: { fontFamily: "inherit", fontSize: "12px", color: P.INK2 },
        x: { label: null, domain: span.map(String), padding: 0.25 },
        y: { label: null, grid: true, domain: [0, Math.max(4, max)], nice: true, tickFormat: (x) => (Number.isInteger(x) ? P.fmtNum(x, 0) : "") },
        color: { domain: cats, range: cats.map(catColor) },
        marks: [
          Plot.ruleY([0], { stroke: "#cccccc" }),
          Plot.barY(counts, { x: "year", y: "n", fill: "cat",
                              fillOpacity: (d) => (chosen === "all" || d.year === String(chosen) ? 0.9 : 0.3),
                              title: (d) => (types ? t("reports.types.bar", { year: d.year, n: nReports(d.n), type: catOf(d.cat) })
                                : t(d.n === 1 ? "reports.bar.one" : "reports.bar.many", { n: P.fmtNum(d.n, 0), species: plain(d.cat), year: d.year })),
                              tip: { fontSize: 12 } }),
        ],
      });
      el.replaceChildren(chart);
    }

    $("note").innerHTML = t("reports.note_html", { ...words, href: P.dataUrl("data/reports_ma.csv") });
    drawPoints();
    P.onResize(() => { drawChart(); map.invalidateSize(); });
    if (P.REGION.cells) loadCells().then((c) => { if (c) drawCells(c); }).catch(P.fail);

    // ---- the weather cells under the reports (John, 20 December 2026): the region's model at each ERA5-Land cell, day
    // by day, from the cell's own weather (R/region_cells.R). The reader shows or hides each layer, picks a day, and
    // clicks a cell for its days against the site's daily estimate (as Barcelona's street level: a cell and the city).
    function loadCells() {
      return P.json("data/cells.json").then((ci) => {
        const years = [].concat(ci.years || []);
        if (!years.length) return null;
        // the reader's year (a menu, where there are more than one), else the newest
        const newest = d3.max(years);
        const asked = +P.getState().year;
        const year = years.includes(asked) ? asked : newest;
        return Promise.all([P.json("data/geo/cells.geojson"), P.csv(`data/series_cells_${year}.csv`),
                            P.csv("data/provisional_cells.csv").catch(() => []),
                            P.csv("data/series_citywide.csv").catch(() => []),
                            P.csv("data/provisional_citywide.csv").catch(() => [])])
          .then(([geo, rows, prov, city, provCity]) => ({ ci, years: years.slice().sort(d3.ascending), year, geo, rows, prov, city, provCity }));
      });
    }

    function drawCells({ ci, years: cellYears, year, geo, rows, prov, city, provCity }) {
      const m = ci.measure || "smart_trap_catch";
      const inYear = (r) => r.date.getUTCFullYear() === year;
      // the provisional days of the year; with the newest year, also those past its 31 December: in the first days of
      // January the new year has none of its own
      const provOf = (r) => inYear(r) || (year === cellYears[cellYears.length - 1] && r.date.getUTCFullYear() > year);
      prov = prov.filter(provOf); city = city.filter(inYear); provCity = provCity.filter(provOf);
      // the year menu; the other menu, of the reports' years, is then named after the reports
      if (cellYears.length > 1 && $("year-control")) {
        P.yearMenu(cellYears, year, { day: null });
        $("years-label").textContent = t("w.reports");
      }
      // the slider runs over the year's days and the provisional days (from the morning's weather forecast)
      const provDays = new Set(prov.map((r) => +r.date));
      const all = rows.concat(prov);
      const days = Array.from(new Set(all.map((r) => +r.date))).sort(d3.ascending).map((x) => new Date(x));
      if (!days.length) return;
      const key = (c, d) => c + "|" + +d;
      const byKey = new Map(all.map((r) => [key(r.cell, r.date), r]));
      const rowsByCell = d3.group(rows, (r) => r.cell), provByCell = d3.group(prov, (r) => r.cell);
      const regionByDay = new Map(city.concat(provCity).map((r) => [+r.date, r]));
      // a cell's properties: those of its own square (a square that ERA5-Land counts as sea carries the cell whose values
      // it shows, with sea true: R/region_cells.R)
      const props = new Map();
      geo.features.forEach((f) => { if (!props.has(f.properties.cell) || !f.properties.sea) props.set(f.properties.cell, f.properties); });
      // one colour scale for the whole year, as Barcelona's neighbourhoods: a colour means the same on every day
      const top = P.niceTop(all.map((r) => r[m + "_mean"]));
      const color = P.colorFn(m, top);
      const fv = P.fmtValue(m);
      // the days held at the edge of the weather the model has seen: outlined dashed, unless the region's settings
      // say otherwise (cells.json mark_held: where most days are held, the note says it once instead)
      const markHeld = ci.mark_held !== false;
      const anyHeld = markHeld && all.some((r) => r.held === true);
      const st = P.getState();
      let di = days.length - 1;
      if (st.day) { const i = days.findIndex((d) => P.iso(d) === st.day); if (i >= 0) di = i; }
      let chosen = props.has(st.cell) ? st.cell : null;
      const remember = () => P.setState({ day: P.iso(days[di]), cell: chosen });
      const at = (c) => byKey.get(key(c, days[di]));
      // a cell's place: its grid point in degrees north or south and east or west
      const deg = (x, pos, neg) => `${P.fmtNum(Math.abs(x), 1)}° ${t(x >= 0 ? pos : neg)}`;
      const placeOf = (p) => t("cells.place", { lat: deg(p.latitude, "cells.N", "cells.S"), lon: deg(p.longitude, "cells.E", "cells.W") });
      const dayText = (d) => (provDays.has(+d) ? t("cells.day.prov", { day: P.fmtDay(d) }) : P.fmtDay(d));

      // ---- the layer, in a pane of its own under the reports' circles ----
      map.createPane("cells");
      map.getPane("cells").style.zIndex = 350;
      // the reports' pane above lets the clicks through where it draws nothing (regions.css)
      map.getContainer().classList.add("with-cells");
      const renderer = L.svg({ pane: "cells" });
      const style = (f) => {
        const x = at(f.properties.cell), on = f.properties.cell === chosen, held = markHeld && !!x && x.held === true;
        return { fillColor: color(x ? x[m + "_mean"] : null), fillOpacity: 0.72, opacity: 1,
                 color: on ? P.INK : held ? P.INK2 : "#ffffff", weight: on ? 2.5 : held ? 1.2 : 0.6,
                 dashArray: held && !on ? "4,3" : null };
      };
      const tipHtml = (p) => {
        const x = at(p.cell), ref = regionByDay.get(+days[di]);
        let h = `<strong>${placeOf(p)}</strong>`;
        if (p.sea === true) h += "<br>" + t("cells.tip.sea");
        h += `<br>${dayText(days[di])}`;
        if (!x) return h + "<br>" + t("cells.tip.none");
        h += "<br>" + t("cells.tip.value_html", { value: fv(x[m + "_mean"]), lo: fv(x[m + "_q05"]), hi: fv(x[m + "_q95"]) });
        const ratio = ref && ref[m + "_mean"] > 0 ? x[m + "_mean"] / ref[m + "_mean"] : null;
        if (ratio != null) h += "<br>" + t("cells.tip.ratio_html", { ratio: P.fmtNum(ratio, ratio >= 10 ? 0 : 1) });
        if (x.held === true) h += "<br>" + t("cells.tip.held");
        return h;
      };
      const cellsLayer = L.geoJSON(geo, {
        pane: "cells", renderer, style,
        onEachFeature: (f, l) => {
          l.bindTooltip(() => tipHtml(f.properties), { sticky: true });
          l.on("click", () => choose(f.properties.cell));
        },
      }).addTo(map);

      // ---- the legend's colours, and the switch of each layer ----
      const legendCells = $("legend-cells");
      legendCells.replaceChildren(P.legend(m, top, t("cells.legend"), 230));
      if (anyHeld) {
        const k = document.createElement("div");
        k.className = "legend-keys";
        k.innerHTML = `<span><span class="held-key"></span>${t("cells.legend.held")}</span>`;
        legendCells.append(k);
      }
      legendCells.hidden = false;
      L.control.layers(null, { [t("cells.layer")]: cellsLayer, [t("reports.layer")]: layer },
                       { collapsed: false, position: "topright" }).addTo(map);
      map.on("overlayadd overlayremove", () => {
        legendCells.hidden = !map.hasLayer(cellsLayer);
        $("legend-reports").hidden = !map.hasLayer(layer);
      });

      // ---- the day ----
      $("cells-day-control").hidden = false;
      const slider = $("cells-day");
      slider.max = String(days.length - 1);
      slider.value = String(di);
      const onDay = () => {
        $("cells-day-label").textContent = dayText(days[di]);
        cellsLayer.setStyle(style);
        drawCell();
        remember();
      };
      slider.addEventListener("input", () => { di = +slider.value; onDay(); });

      // ---- a cell's days against the site's daily estimate ----
      function choose(c) {
        chosen = c;
        cellsLayer.setStyle(style);
        drawCell();
        remember();
        $("cell").scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      function drawCell() {
        $("cells-hint").hidden = !!chosen;
        $("cell").hidden = !chosen;
        if (!chosen) return;
        const p = props.get(chosen);
        $("cell-title").textContent = t("cells.chart.title", { place: placeOf(p), year });
        $("cell-sub").textContent = t("cells.chart.sub") + (prov.length ? " " + t("chart.sub.provisional") : "");
        $("cell-legend").innerHTML =
          `<span class="key"><span class="line" style="border-color:${P.COLOR[m]}"></span>${t("cells.chart.this")}</span>` +
          `<span class="key"><span class="line" style="border-color:#8c8c8c"></span>${t("cells.chart.ref")}</span>`;
        P.seriesChart($("cell-chart"), {
          rows: P.pick(rowsByCell.get(chosen) || [], m), prov: P.pick(provByCell.get(chosen) || [], m), measure: m,
          ref: P.pick(city, m), refProv: P.pick(provCity, m), day: days[di], height: 200,
          tip: (d) => P.tipText(m, d, `${t("cells.chart.ref")}: ${fv((regionByDay.get(+d.date) || {})[m + "_mean"])}`),
        });
      }

      $("cells-note").innerHTML = t("cells.note_html", { ...words, year, href: P.dataUrl(`data/series_cells_${year}.csv`) });
      $("cells-note").hidden = false;
      onDay();
      P.onResize(drawCell);
    }
  }
})();
