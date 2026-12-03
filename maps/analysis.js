// Further cartographic views: change since the previous election, swing arrows, seat and tile cartograms, a
// contiguous cartogram, a three-party blend and winners faded by their number of votes. Each view takes the context
// prepared by app.js and returns { mapType, layers, setup(map) }, with an optional tooltip.

/** Stacked lines of a name, centred on x, the block's middle at y. `kind` sets the size of the letters. */
// on a phone the cells of cartograms are too small for full names: one short line there
const onPhone = () => document.documentElement.classList.contains("narrow");
const nameLines = (id) => (onPhone() ? 1 : provinceName(id).length);

/** A province name cut to fit a width in pixels, in the small type of phone cartograms. */
function shortenedName(id, width) {
  measuring ||= document.createElement("canvas").getContext("2d");
  measuring.font = `bold 8px ${FONT}`;
  const name = provinceName(id).join(" ").replace("- ", "");
  return (
    fittedName(name, (text) => measuring.measureText(text).width <= width) ||
    name.slice(0, 3)
  );
}

const nameLabels = (id, x, y, lineHeight, kind = "", room = 31) =>
  (onPhone() ? [shortenedName(id, room)] : provinceName(id)).map(
    (text, i, lines) => ({
      text,
      x,
      y,
      class: `cell ${kind}`.trim(),
      dy: 4 + (i - (lines.length - 1) / 2) * lineHeight,
    }),
  );

let measuring;
/** Width in pixels of a name written in a square. */
function squareTextWidth(text) {
  measuring ||= document.createElement("canvas").getContext("2d");
  measuring.font = `bold 12px ${FONT}`;
  return measuring.measureText(text).width;
}

const signed = (v) =>
  (v > 0 ? "+" : v < 0 ? "−" : "") + formatNumber(Math.abs(v), 1);

/** The share of valid votes of a set of parties, in percent. */
const shareOf = (record, ids) =>
  (100 * d3.sum(ids, (id) => record.votes[id] || 0)) / record.valid;
const turnoutOf = (record) =>
  record.census ? (100 * record.voters) / record.census : undefined;

/** What can be compared between two elections: turnout, groups of parties, and the parties outside any group. */
function changeMeasures({ parties, comparison, results, previous }) {
  const groups = comparison.groups.map((g) => ({
    ...g,
    label: t(g.label, g.labelEs || g.label),
  }));
  const grouped = new Set(groups.flatMap((g) => g.parties));
  const hasVotes = (ids, records) =>
    [...records.values()].some((r) => ids.some((id) => r.votes[id] > 0));
  const both = [
    ...parties
      .filter((p) => p.id !== "other" && !grouped.has(p.id))
      .map((p) => ({ ...p, parties: [p.id] })),
    ...groups,
  ].filter(
    (m) =>
      hasVotes(m.parties, results) || hasVotes(m.parties, previous.results),
  );
  // the biggest first: by their votes now, then (for those no longer standing) before
  const votes = (ids, records) =>
    d3.sum([...records.values()], (r) => d3.sum(ids, (id) => r.votes[id] || 0));
  both.sort(
    (a, b) =>
      votes(b.parties, results) - votes(a.parties, results) ||
      votes(b.parties, previous.results) - votes(a.parties, previous.results),
  );
  return [
    ...both,
    { id: "turnout", label: t("Turnout", "Participación"), color: "#5e3c99" },
  ];
}

/** The measure's change in percentage points in one region, or ':' without figures for both elections. */
function changeIn(measure, now, before) {
  if (!now || !before) return ":";
  if (measure.id === "turnout") {
    const a = turnoutOf(now);
    const b = turnoutOf(before);
    return a === undefined || b === undefined ? ":" : a - b;
  }
  return shareOf(now, measure.parties) - shareOf(before, measure.parties);
}

/** Two-sided (Butler) swing in points, positive towards the right-hand side. */
function swingIn(swing, now, before) {
  if (!now || !before) return ":";
  const move = (ids) => shareOf(now, ids) - shareOf(before, ids);
  return (move(swing.right) - move(swing.left)) / 2;
}

function swingMeasures(context) {
  const swings = context.comparison.swings.map((s) => ({
    ...s,
    label: t(s.label, s.labelEs || s.label),
    leftLabel: t(s.leftLabel, s.leftLabelEs || s.leftLabel),
    rightLabel: t(s.rightLabel, s.rightLabelEs || s.rightLabel),
  }));
  return [
    ...swings,
    ...changeMeasures(context).map((m) => ({
      ...m,
      label: `${m.label}: ${t("gain or loss", "subida o bajada")}`,
    })),
  ];
}

const points = (v) =>
  `${signed(v)} ${t("percentage points", "puntos porcentuales")}`;

const SWING_MEANING = () =>
  t(
    "Swing: half of the change in the gap between the two, in % of valid votes",
    "Trasvase: la mitad del cambio en la diferencia entre los dos, en % de votos válidos",
  );

const comparisonTooltip =
  (context, label, value, describe = points, explain = "") =>
  (region) => {
    const id = region.properties.id;
    const name = context.results.get(id)?.name || region.properties.na;
    const v = value(id);
    return `<div class="em-tooltip-bar">${escapeHtml(name)}</div><div class="em-tooltip-text">${escapeHtml(label)}<br>
        <b>${v === ":" ? t("No data", "Sin datos") : describe(v)}</b> ${t("since", "desde")} ${context.previous.election}
        ${context.results.has(id) ? context.resultsOf(context.results.get(id)) : ""}${explain ? `<div class="summary">${explain}</div>` : ""}</div>`;
  };

function changeView(context) {
  const { measure, values, results, previous, legend, backgroundLayers } =
    context;
  const value = (id) =>
    changeIn(measure, results.get(id), previous.results.get(id));
  // turnout moves further than a party's share, and mostly one way at a time: wider steps
  const all =
    measure.id === "turnout"
      ? [-15, -10, -5, -1, 1, 5, 10, 15]
      : [-10, -5, -2, -0.5, 0.5, 2, 5, 10];
  const gain = d3.rgb(measure.color).darker(1.2).formatHex();
  const ramp = d3.piecewise(d3.interpolateLab, [
    "#5c3a1e",
    "#b9936c",
    "#f4f4f4",
    measure.color,
    gain,
  ]);
  // the legend stops where the changes do: classes beyond them have nothing on the map. Each class keeps its colour
  const changes = [...results.values()]
    .map((r) => value(r.code))
    .filter((v) => v !== ":");
  const [least, most] = d3.extent(changes);
  const first = Math.min(all.filter((v) => v <= least).length, 4);
  const last = Math.max(all.length - all.filter((v) => v > most).length, 4);
  const thresholds = all.slice(first, last);
  const colors = d3.range(first, last + 1).map((i) => ramp(i / all.length));
  return {
    mapType: "choropleth",
    layers: backgroundLayers(),
    subtitle: `${measure.label}: ${t("change since", "cambio desde")} ${previous.election} (${t("percentage points", "puntos porcentuales")})`,
    setup(map) {
      map
        .classificationMethod("threshold")
        .thresholds(thresholds)
        .colors(colors);
      map.statData().setData(values((r) => value(r.code)));
      map.legend({
        ...legend,
        title: t("Change (percentage points)", "Cambio (puntos porcentuales)"),
        decimals: 1,
        divergenceValue: 0,
        pointOfDivergenceLabelsAtExtremes: context.scale === 1,
        pointOfDivergenceLabel: `${t("Increase", "Subida")}|${t("Decrease", "Bajada")}`,
        ...(LANG !== "en" ? { labelFormatter: (v) => formatNumber(v, 1) } : {}),
      });
    },
    tooltip: comparisonTooltip(context, measure.label, value),
  };
}

function swingView(context) {
  const { measure, values, results, previous, legend, level, symbolLayers } =
    context;
  const twoSided = !!measure.left;
  const value = (id) =>
    (twoSided ? swingIn : changeIn)(
      measure,
      results.get(id),
      previous.results.get(id),
    );
  const colorOf = (ids) => context.parties.find((p) => p.id === ids[0])?.color;
  // on a phone the arrows keep most of their size, or the small ones could not be seen
  const size =
    { municipalities: 24, provinces: 52, ccaa: 70 }[level] *
    (onPhone() ? 1.15 : Math.max(0.6, context.scale));
  const all = [...results.keys()].map(value).filter((v) => v !== ":");
  const sizes = all.map(Math.abs);
  // one place far beyond the rest would leave the other arrows too short to see: it is drawn no longer than this
  const furthest = d3.max(sizes) || 1;
  const cap = Math.ceil(1.5 * (d3.quantile(sizes, 0.95) || furthest));
  const capped = furthest > cap;
  const largest = Math.max(1, capped ? cap : furthest);
  const drawn = (v) =>
    v === ":" ? v : Math.max(-largest, Math.min(largest, v));
  // (an arrow of a few pixels is only a head, too small to read in the key)
  const legendValues = [
    ...new Set([
      Math.ceil(largest),
      Math.ceil(largest / 2),
      Math.ceil(largest / 5),
    ]),
  ].filter((v) => (v / largest) * size >= 7);
  // on asking, the width of each arrow shows how many votes were cast where it stands: its area then grows with the
  // number of votes which the swing moved. The widths grow with the square root of the votes, or beside the largest
  // city every other arrow would be a hair
  const [narrowest, widest] = {
    municipalities: [0.6, 11],
    provinces: [1.5, 17],
    ccaa: [2, 23],
  }[level].map((w) => w * (onPhone() ? 0.7 : 1));
  const mostVotes = d3.max([...results.values()], (r) => r.valid);
  // a round number of votes, and about a tenth of it
  const rounded = (v) => {
    const magnitude = 10 ** Math.floor(Math.log10(v));
    return Math.max(1, Math.floor(v / magnitude) * magnitude);
  };
  return {
    mapType: "ps",
    layers: symbolLayers(),
    subtitle: twoSided
      ? `${t("Swing", "Trasvase")} ${measure.label.charAt(0).toLowerCase()}${measure.label.slice(1)} ${t("since", "desde")} ${previous.election}`
      : `${measure.label} ${t("since", "desde")} ${previous.election}`,
    setup(map) {
      map.statData("size").setData(values((r) => drawn(value(r.code))));
      if (context.weighted)
        map.statData("width").setData(values((r) => r.valid));
      map.psSettings({
        shape: "arrow",
        // wide arrows overlap: what is under one shows through
        fillOpacity: context.weighted ? 0.85 : 1,
        // (the shortest arrow still has a head to point with)
        minSize: level === "municipalities" ? 0 : onPhone() ? 16 : 10,
        maxSize: size,
        positiveFill: twoSided ? colorOf(measure.right) : measure.color,
        negativeFill: twoSided ? colorOf(measure.left) : "#6b4a2f",
        stroke: "#ffffff",
        strokeWidth: level === "municipalities" ? 0.1 : 0.5,
      });
      // leaning right or left for a swing between two sides; up or down for a gain or loss
      const width = {
        municipalities: 1,
        provinces: onPhone() ? 5.5 : 4,
        ccaa: 6,
      }[level];
      map.psArrowSettings({
        positiveAngle: twoSided ? 50 : 0,
        negativeAngle: twoSided ? -50 : 180,
        width,
        headWidth: width * 3,
        headLength: width * 2.5,
        ...(context.weighted
          ? { widthStat: "width", minWidth: narrowest, maxWidth: widest }
          : {}),
      });
      map.psSettings({ hoverRing: true });
      map.legend({
        ...legend,
        sizeLegend: {
          // the key's arrows thicker and darker than the thinnest of the map, to be read
          shaftWidth: 3,
          // zoomed in, the arrows grow: the key says what they stand for at their new size
          followZoom: true,
          shapeFill: "#6f6f6f",
          title: twoSided
            ? t("Swing (%)", "Trasvase (%)")
            : t("Change (percentage points)", "Cambio (puntos porcentuales)"),
          values: legendValues,
          labelFormatter: (v) =>
            `${formatNumber(v)}${capped && v === legendValues[0] ? "+" : ""}`,
          positiveText: twoSided
            ? `${t("Towards", "Hacia")} ${measure.rightLabel.split(" (")[0]}`
            : t("Gain", "Subida"),
          negativeText: twoSided
            ? `${t("Towards", "Hacia")} ${measure.leftLabel.split(" (")[0]}`
            : t("Loss", "Bajada"),
          ...(context.weighted
            ? {
                widthTitle: t("Width: valid votes", "Anchura: votos válidos"),
                widthValues: [
                  ...new Set([rounded(mostVotes), rounded(mostVotes / 10)]),
                ],
                widthLabelFormatter: compactNumber,
              }
            : {}),
          noData: false,
        },
        colorLegend: false,
      });
    },
    // an arrow starts at its place and runs from there. In the small boxes of the cities it is moved to the
    // middle, below the title, or a long one would run out of its box
    built() {
      const path = d3.geoPath();
      for (const region of context.geometry.regions) {
        const index = insetOf(region.id, level);
        const anchor =
          index > 0 &&
          document.querySelector(`#map g.em-centroid[id="ps${region.id}"]`);
        const arrow = anchor?.firstElementChild?.getBoundingClientRect();
        if (!arrow?.width) continue;
        const [[x0, y0], [x1, y1]] = path.bounds(context.geometry.frame[index]);
        const toScreen = anchor.parentNode.getScreenCTM();
        const wanted = new DOMPoint(
          (x0 + x1) / 2,
          (y0 + CITY_TITLE + y1) / 2,
        ).matrixTransform(toScreen);
        const dx = (wanted.x - arrow.x - arrow.width / 2) / toScreen.a;
        const dy = (wanted.y - arrow.y - arrow.height / 2) / toScreen.d;
        anchor.setAttribute(
          "transform",
          `translate(${dx}, ${dy}) ${anchor.getAttribute("transform") || ""}`,
        );
      }
    },
    tooltip: comparisonTooltip(
      context,
      measure.label,
      value,
      twoSided
        ? (v) =>
            `${formatNumber(Math.abs(v), 1)}${t("% swing to", " % de trasvase hacia")} ${(v < 0 ? measure.leftLabel : measure.rightLabel).split(" (")[0]}`
        : points,
      twoSided ? SWING_MEANING() : "",
    ),
  };
}

/** The largest polygon of a region: its name belongs there, not between its islands. */
function largestPart(feature) {
  const { geometry } = feature;
  if (geometry.type !== "MultiPolygon") return geometry;
  const path = d3.geoPath();
  return geometry.coordinates
    .map((c) => ({ type: "Polygon", coordinates: c }))
    .sort((a, b) => path.area(b) - path.area(a))[0];
}

/** Where cell cartograms start from: the middle of each province, with the room each part of the map has. */
function cellLayout(context, count, size, shape, gap) {
  // on some screens (tablets, whose boxes are low, and the smallest phones) there is not room for every cell at the
  // size wanted: they are made smaller, a step at a time, until each part of the country holds its own
  for (let k = 1; ; k *= 0.94) {
    try {
      return {
        ...layoutCells(context, count, size * k, shape, gap && gap * k),
        size: size * k,
      };
    } catch (error) {
      if (k < 0.35 || !String(error.message).includes("not enough room"))
        throw error;
    }
  }
}

function layoutCells(context, count, size, shape, gap) {
  const { geometry, width, height } = context;
  const path = d3.geoPath();
  const regions = geometry.regions.map((f) => {
    const [x, y] = path.centroid(largestPart(f));
    return { id: f.id, x, y, count: count(f.id) };
  });
  const half = size / 2;
  const groups = [-1, ...INSETS.keys()].map((index) => {
    const members = regions.filter((r) => insetOf(r.id, "provinces") === index);
    const top = document.documentElement.classList.contains("key-above")
      ? 6
      : 70;
    // (on a phone the zoom buttons stand at the right)
    let extent = [
      [context.left + half, top + half],
      [width - half - 4, height - half - 4],
    ];
    if (index >= 0) {
      const [[x0, y0], [x1, y1]] = path.bounds(geometry.frame[index]);
      // a city has one region: its cells are made apart and put in the middle of its box, under the title
      if (index > 0) {
        // a cell no larger than the room under the title
        const fits = Math.min(size, x1 - x0 - 8, y1 - y0 - CITY_TITLE - 6);
        const made = eurostatmap.cellCartogram(
          members.map((r) => ({ ...r, x: 0, y: 0 })),
          { size: fits, shape, gap },
        );
        return moveCells(made, (x0 + x1) / 2, (y0 + CITY_TITLE + y1) / 2);
      }
      extent = [
        [x0 + half + 3, y0 + (onPhone() ? CITY_TITLE - 2 : 0) + half + 3],
        [x1 - half - 3, y1 - half - 3],
      ];
    }
    return eurostatmap.cellCartogram(members, { size, shape, gap, extent });
  });
  return {
    cells: groups.flatMap((g) => g.cells),
    outlines: groups.map((g) => g.outlines),
    centers: new Map(groups.flatMap((g) => [...g.centers])),
  };
}

/** A cell cartogram made around the origin, moved so that the middle of its cells is at (x, y). */
function moveCells({ cells, outlines, centers }, x, y) {
  const [[cx, cy]] = [...centers.values()];
  const move = (c) =>
    typeof c[0] === "number" ? [c[0] + x - cx, c[1] + y - cy] : c.map(move);
  const moved = (f) => ({
    ...f,
    geometry: {
      type: f.geometry.type,
      coordinates: move(f.geometry.coordinates),
    },
  });
  return {
    cells: cells.map(moved),
    outlines: moved(outlines),
    centers: new Map([...centers].map(([id, c]) => [id, move(c)])),
  };
}

function seatView(context) {
  const { results, parties, legend, geometry, names } = context;
  const total = (id) => d3.sum(Object.values(results.get(id)?.seats || {}));
  // a gap between the provinces, so that neighbouring groups of the same colour stay apart
  const { cells, outlines, centers } = cellLayout(
    context,
    total,
    26 * context.scale,
    "hexagon",
    5 * context.scale,
  );

  // within a province the seats run from left to right in the order of the parties
  const winnerOfCell = {};
  for (const [id, group] of d3.group(cells, (c) => c.properties.region)) {
    const seats = parties.flatMap((p) =>
      Array(results.get(id).seats[p.id] || 0).fill(p.id),
    );
    group
      .map((c) => ({ id: c.properties.id, at: d3.geoPath().centroid(c) }))
      .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
      .forEach((c, i) => (winnerOfCell[c.id] = seats[i]));
  }
  cells.forEach((c) => (c.properties.na = names.get(c.properties.region)));
  const seatsOf = Object.fromEntries(
    parties.map((p) => [
      p.id,
      d3.sum([...results.values()], (r) => r.seats?.[p.id] || 0),
    ]),
  );
  const present = parties.filter((p) => seatsOf[p.id] > 0);

  return {
    mapType: "categorical",
    layers: [
      { id: "inset-box", class: "inset-box", features: geometry.frame },
      {
        id: "seats",
        class: "regions seats",
        statisticalRegions: true,
        features: cells,
      },
      {
        id: "province-outlines",
        class: "borders seat-outlines",
        features: outlines,
      },
    ],
    subtitle: `${t("One hexagon per seat", "Un hexágono por escaño")} (${d3.sum(Object.values(seatsOf))} ${t("seats", "escaños")}), ${t("grouped by province", "agrupados por provincia")}`,
    setup(map) {
      map.classToFillStyle(
        Object.fromEntries(present.map((p) => [p.id, p.color])),
      );
      map.classToText(
        Object.fromEntries(
          present.map((p) => [p.id, `${p.label} ${seatsOf[p.id]}`]),
        ),
      );
      map.statData().setData(winnerOfCell);
      context.mapLabels.push(
        ...[...centers]
          .filter(([id]) => insetOf(id, "provinces") < 1)
          .flatMap(([id, [x, y]]) => nameLabels(id, x, y, 13.5, "seat"))
          .map((l) => ({ ...l, background: true })),
      );
      map.legend({
        ...legend,
        title: t("Seats", "Escaños"),
        order: [...present]
          .sort((a, b) => seatsOf[b.id] - seatsOf[a.id])
          .map((p) => p.id),
        noData: false,
      });
    },
    tooltip: (cell) => {
      const r = results.get(cell.properties.region);
      return `<div class="em-tooltip-bar">${escapeHtml(r.name)}</div><div class="em-tooltip-text">
                ${context.resultsOf(r)}<div class="summary">${total(r.code)} ${t("seats", "escaños")}</div></div>`;
    },
  };
}

function tileView(context) {
  const { results, parties, legend, geometry, names, values } = context;
  let size = Math.round(70 * context.scale);
  const {
    cells,
    centers,
    size: fitted,
  } = cellLayout(context, () => 1, size, "square");
  size = fitted;
  const codes = parties.map((p) => p.id);
  // each name sits right above its circle, and the two are centred in the tile together. So the circles' radii are
  // needed here: eurostat-map sizes them by area between the smallest and the largest total
  // without names (a phone) the circles can take more of their tiles
  const range = context.scale < 1 ? [2.5, size * 0.3] : [6, 26];
  const lineHeight = onPhone() ? 9 : 12;
  const total = (id) =>
    d3.sum(codes, (code) => results.get(id)?.votes[code] || 0);
  const radius = d3
    .scaleSqrt()
    .domain(d3.extent(cells, (c) => total(c.properties.region)))
    .range(range);
  const nameAt = [];
  // how far each circle moves up to the middle of its tile when the names are switched off
  const symbolShifts = new Map();
  // the circles are drawn on small squares, whose middles are where the circles go
  const tiles = cells.map((c) => {
    const id = c.properties.region;
    const [x, y] = centers.get(id);
    const nameHeight = nameLines(id) * lineHeight;
    const r = radius(total(id));
    const top =
      insetOf(id, "provinces") < 1
        ? y - (nameHeight + 2 + 2 * r) / 2
        : y - nameHeight - 2 - r;
    // Ceuta and Melilla are named by their boxes
    if (insetOf(id, "provinces") < 1) {
      nameAt.push([id, x, top + nameHeight / 2]);
      symbolShifts.set(id, (nameHeight + 2) / 2);
    }
    const middle = top + nameHeight + 2 + r;
    const half = 6;
    const ring = [
      [x - half, middle - half],
      [x + half, middle - half],
      [x + half, middle + half],
      [x - half, middle + half],
      [x - half, middle - half],
    ];
    return {
      type: "Feature",
      id,
      properties: { id, na: names.get(id) },
      geometry: { type: "Polygon", coordinates: [ring] },
    };
  });
  return {
    symbolShifts,
    mapType: "pie",
    layers: [
      { id: "inset-box", class: "inset-box", features: geometry.frame },
      { id: "tiles", class: "tiles", features: cells },
      {
        id: "anchors",
        class: "regions anchors",
        statisticalRegions: true,
        features: tiles,
      },
    ],
    subtitle: t(
      "One tile per province; circle area shows votes, stripes show party shares",
      "Una tesela por provincia: la superficie del círculo indica los votos y las franjas, su reparto",
    ),
    setup(map) {
      for (const code of codes)
        map
          .statData(code)
          .setData(
            Object.fromEntries(
              tiles.map((t) => [t.id, results.get(t.id)?.votes[code] ?? ":"]),
            ),
          );
      map
        .statCodes(codes)
        .catColors(
          context.inKeyOrder(
            Object.fromEntries(parties.map((p) => [p.id, p.color])),
          ),
        )
        .catLabels(Object.fromEntries(parties.map((p) => [p.id, p.label])));
      map.compositionSettings({
        type: "stripedCircle",
        order: codes,
        minSize: range[0],
        maxSize: range[1],
        strokeFill: "#333333",
        strokeWidth: 0.5,
        hoverOutline: false,
        hoverRing: true,
      });
      context.mapLabels.push(
        ...nameAt.flatMap(([id, x, y]) =>
          nameLabels(id, x, y, lineHeight, "tile"),
        ),
      );
      map.legend({
        ...legend,
        colorLegend: {
          ...legend.colorLegend,
          order: context
            .byVotes(codes)
            .filter((id) => context.visibleShares("stripes", range).has(id)),
          title: t("Party", "Partido"),
          noData: false,
        },
        sizeLegend: {
          ...context.sizeLegend,
          title: t("Votes for candidacies", "Votos a candidaturas"),
          noDataText: t("No data", "Sin datos"),
        },
      });
    },
  };
}

function contiguousView(context) {
  const { results, parties, legend, geometry, values } = context;
  const value = (f) => results.get(f.id)?.valid || 0;
  const path = d3.geoPath();
  const mainland = geometry.regions.filter(
    (f) => insetOf(f.id, context.level) < 0,
  );

  // joined: the mainland is stretched. Apart: each area keeps its shape and place, and is scaled. A few of the very
  // dense ones grow beyond their outlines, or the rest of the country would be specks
  const apart = !context.joined;
  const stretched = apart
    ? eurostatmap.nonContiguousCartogram(mainland, value, { reference: 0.9 })
    : eurostatmap.contiguousCartogram(mainland, value, { iterations: 8 });
  const { k, tx, ty } = context.obstacles
    ? fitAround(
        outlinePoints(apart ? mainland : stretched, (p) => p),
        { x0: 10, y0: 62, x1: context.width - 10, y1: context.height - 10 },
        context.obstacles,
      )
    : { k: 1, tx: 0, ty: 0 };
  const fit = ([x, y]) => [k * x + tx, k * y + ty];
  const transform = (features, fn) => {
    const walk = (coords) =>
      typeof coords[0] === "number" ? fn(coords) : coords.map(walk);
    return features.map((f) => ({
      ...f,
      geometry: {
        type: f.geometry.type,
        coordinates: walk(f.geometry.coordinates),
      },
    }));
  };
  const fitted = transform(stretched, fit);

  // the territories apart from the rest are resized to the same area per vote as the mainland, and set side by side
  // in their boxes. Where they would not fit, those of one box are reduced alike
  const areaPerVote =
    d3.sum(fitted, (f) => path.area(f)) / d3.sum(fitted, value);
  const resized = geometry.frame.flatMap((frame, index) => {
    const members = geometry.regions.filter(
      (f) => insetOf(f.id, context.level) === index,
    );
    const [[fx0, fy0], [fx1, fy1]] = path.bounds(frame);
    const top0 = fy0 + (index || onPhone() ? CITY_TITLE : 0);
    const slot = (fx1 - fx0) / (members.length || 1);
    const wanted = members.map((f) => {
      const factor = Math.sqrt((areaPerVote * value(f)) / path.area(f)) || 1;
      const [[left, top], [right, bottom]] = path.bounds(f);
      return { f, factor, left, top, right, bottom };
    });
    const reduction = Math.min(
      1,
      ...wanted.map((w) =>
        Math.min(
          (slot - 10) / (w.factor * (w.right - w.left)),
          (fy1 - top0 - 10) / (w.factor * (w.bottom - w.top)),
        ),
      ),
    );
    // west to east, as on the map
    return wanted
      .sort((p, q) => p.left - q.left)
      .flatMap(({ f, factor, left, top, right, bottom }, i) => {
        const k = factor * reduction;
        return transform([f], ([x, y]) => [
          fx0 + slot * (i + 0.5) + k * (x - (left + right) / 2),
          (top0 + fy1) / 2 + k * (y - (top + bottom) / 2),
        ]);
      });
  });
  const categories = [...parties.map((p) => p.id), "tie"].filter((id) =>
    [...results.values()].some((r) => r.winner === id),
  );
  // names go where the regions have moved to
  const nameAt = [...fitted, ...resized].map((f) => [
    f.id,
    path.centroid(largestPart(f)),
  ]);
  const subtitle = apart
    ? t(
        "Each area keeps its shape, sized by its valid votes; colour shows the winner",
        "Cada zona conserva su forma, con tamaño según sus votos válidos; el color indica el ganador",
      )
    : t(
        "Each area sized by its valid votes; colour shows the winner",
        "Cada zona según sus votos válidos; el color indica el ganador",
      );
  const subtitleFor = (shaded) =>
    subtitle +
    (shaded
      ? t(", shaded by vote share", ", sombreado según el porcentaje de voto")
      : "");
  return {
    mapType: "categorical",
    subtitleFor,
    // the winner's share of the vote as the lightness of its colour, as on the map of winners
    shading(map) {
      const apply = (on) =>
        map.categoryShading(
          on
            ? {
                thresholds: SHARE_THRESHOLDS,
                compact: true,
                title: t("% of valid votes", "% de votos válidos"),
              }
            : false,
        );
      map.statData("shade").setData(values((r) => r.winnerShare));
      apply(context.shaded);
      return apply;
    },
    layers: [
      { id: "inset-box", class: "inset-box", features: geometry.frame },
      // behind shrunken areas, their true outlines
      ...(apart
        ? [
            {
              id: "outlines",
              class: "regions ghost",
              features: transform(mainland, fit),
            },
          ]
        : []),
      {
        id: "regions",
        class: "regions cartogram",
        statisticalRegions: true,
        features: [...fitted, ...resized],
      },
    ],
    subtitle: subtitleFor(context.shaded),
    setup(map) {
      map.classToFillStyle({
        ...Object.fromEntries(parties.map((p) => [p.id, p.color])),
        tie: "#6b4f2a",
      });
      map.classToText({
        ...Object.fromEntries(parties.map((p) => [p.id, p.label])),
        tie: t("Tie", "Empate"),
      });
      map.statData().setData(values((r) => r.winner));
      if (context.level === "provinces") {
        context.mapLabels.push(
          ...nameAt
            .filter(([id]) => insetOf(id, context.level) < 1)
            .map(([id, [x, y]]) => ({
              text: provinceName(id).join(" ").replace("- ", ""),
              x,
              y,
              class: "cell",
              dy: 4,
              background: true,
            })),
        );
      } else {
        context.mapLabels.push(
          ...nameAt
            .filter(([id]) => insetOf(id, context.level) < 0)
            .map(([id, [x, y]]) => ({
              text: shortName(context.names.get(id)),
              x,
              y,
              class: "cell",
              dy: 3.5,
              background: true,
            })),
        );
      }
      const seen = context.visibleWinners(
        new Map(
          [...fitted, ...resized].map((f) => [f.properties.id ?? f.id, f]),
        ),
      );
      map.legend({
        ...legend,
        title: t("Winner", "Ganador"),
        order: context.byVotes(categories).filter((id) => seen.has(id)),
        noData: false,
      });
    },
  };
}

/** What a colour of the three-party triangle means: how the places of that colour differ from the average. */
function blendColourTooltip(level, labels) {
  const [one, many] = {
    municipalities: [
      t("municipality", "municipio"),
      t("municipalities", "municipios"),
    ],
    provinces: [t("province", "provincia"), t("provinces", "provincias")],
    ccaa: [t("community", "comunidad"), t("communities", "comunidades")],
  }[level];
  const list = (names) => names.join(t(" and ", " y "));
  // party names, rather than the axis titles of the triangle
  return ({ color, count, shares, average }) => {
    const title = `<div class="em-tooltip-bar"><span class="swatch" style="background:${color};border:1px solid #ffffff"></span>${
      count
        ? `${formatNumber(count)} ${count === 1 ? one : many}`
        : t("No place", "Ningún lugar")
    } ${t("in this colour", "con este color")}</div>`;
    if (!shares)
      return (
        title +
        `<div class="em-tooltip-text">${t("No place has this mix of votes.", "Ningún lugar tiene esta combinación de voto.")}</div>`
      );
    // parties at least three points above or below their average among the three
    const apart = (sign) =>
      labels.filter((_, i) => sign * (shares[i] - average[i]) >= 0.03);
    const more = apart(1);
    const less = apart(-1);
    const meaning = [
      more.length ? `${t("more", "más")} ${list(more)}` : "",
      less.length ? `${t("less", "menos")} ${list(less)}` : "",
    ].filter(Boolean);
    const sentence = meaning.length
      ? `${t("Here there is", "Aquí hay")} <b>${meaning.join(t(", and ", " y "))}</b> ${t("than average.", "que la media.")}`
      : t(
          "Close to the average balance of the three.",
          "Cerca del equilibrio medio entre los tres.",
        );
    const percent = (v) => formatNumber(100 * v, 0) + "%";
    const rows = labels
      .map(
        (label, i) =>
          `<tr><td>${escapeHtml(label)}</td><td>${percent(shares[i])}</td><td>${percent(average[i])}</td></tr>`,
      )
      .join("");
    return `${title}<div class="em-tooltip-text">${sentence}
            <table class="results"><thead><tr><th></th><th>${t("Here", "Aquí")}</th><th>${t("Average", "Media")}</th></tr></thead><tbody>${rows}</tbody></table>
            <div class="summary">${t("Votes for these three parties = 100%", "Votos a estos tres partidos = 100%")}</div></div>`;
  };
}

function blendView(context) {
  const { values, legend, backgroundLayers, parties, level } = context;
  const trio = ["psoe", "vox", "pp"]
    .map((id) => parties.find((p) => p.id === id))
    .filter(Boolean);
  const named = context
    .byVotes(trio.map((p) => p.id))
    .map((id) => trio.find((p) => p.id === id));
  return {
    mapType: "trivariateChoropleth",
    layers: backgroundLayers(),
    // (a phone has no room for the long explanation: the legend gives it)
    subtitle: onPhone()
      ? t("Which of the three stands out", "Cuál de los tres destaca")
      : `${t("Blend of", "Mezcla de")} ${named.map((p) => p.label).join(", ")}: ${
          {
            municipalities: t(
              "colour shows their balance compared with the average municipality",
              "el color indica su equilibrio frente al municipio medio",
            ),
            provinces: t(
              "colour shows their balance compared with the average province",
              "el color indica su equilibrio frente a la provincia media",
            ),
            ccaa: t(
              "colour shows their balance compared with the average community",
              "el color indica su equilibrio frente a la comunidad media",
            ),
          }[level]
        }`,
    setup(map) {
      for (const p of trio)
        map
          .statData(p.id)
          .setData(values((r) => (100 * r.votes[p.id]) / r.valid));
      map.ternaryCodes(trio.map((p) => p.id));
      // each corner of the triangle is the party's own colour, as on the other maps
      map.ternarySettings({
        colors: trio.map((p) => p.color),
        neutralColor: "#e2e2e2",
        spread: 1.4,
        breaks: 5,
      });
      // on a phone, the same said in two lines
      const phone = document.documentElement.classList.contains("narrow");
      const square = (p) =>
        `<tspan fill="${p.color}" font-weight="bold">■</tspan> ${p.label}`;
      // (eurostat-map leaves what is marked as a control out of downloaded pictures)
      const onScreen = (text) =>
        `<tspan class="em-button" style="cursor: auto">${text}</tspan>`;
      const short = [
        `${named.map(square).join("  ")}${t(": more than average", ": más que la media")}`,
        `${t("Greyer: nearer the average (●).", "Más gris: cerca de la media (●).")} ${onScreen(t("Tap a triangle.", "Toque un triángulo."))}`,
      ];
      const lines = phone
        ? short
        : [
            ...named.map(
              (p) =>
                `<tspan fill="${p.color}" font-weight="bold">■</tspan> ${t(`more ${p.label} than average`, `más ${p.label} que la media`)}`,
            ),
            t(
              "Greyer: closer to the average",
              "Más gris: más cerca de la media",
            ),
            `<tspan fill="#000000">●</tspan> ${t("The black dot: the average", "El punto negro: la media")}`,
            onScreen(
              matchMedia("(hover: none)").matches
                ? t("Tap a small triangle to see", "Toque un triángulo pequeño")
                : t(
                    "Hover a small triangle to see",
                    "Pase el ratón por un triángulo",
                  ),
            ),
            onScreen(
              t(
                "what its colour means, and where",
                "para ver qué significa su color",
              ),
            ),
          ];
      map.legend({
        ...legend,
        title: t("Which party stands out?", "¿Qué partido destaca?"),
        subtitle: lines
          .map(
            (line, i) =>
              `<tspan x="10" dy="${i ? "1.35em" : "0.4em"}">${line}</tspan>`,
          )
          .join(""),
        width: 272,
        height: phone ? 250 : 330,
        padding: { top: phone ? 40 : 120, right: 44, bottom: 40, left: 44 },
        labels: trio.map((p, i) =>
          i
            ? `${t(`${p.label} share`, `% ${p.label}`)} →`
            : `← ${t(`${p.label} share`, `% ${p.label}`)}`,
        ),
        labelPosition: "edge",
        showLines: true,
        showCenter: true,
        // the dot is explained above: a label and its line would cross the percentages
        centerLabel: false,
        showData: false,
        colorTarget: "triangles",
        triangleTooltipFunction: blendColourTooltip(
          level,
          trio.map((p) => p.label),
        ),
      });
    },
  };
}

function fadedView(context) {
  const {
    values,
    results,
    parties,
    geometry,
    legend,
    level,
    backgroundLayers,
  } = context;
  const thresholds = {
    municipalities: [3, 10, 50, 400],
    provinces: [15, 30, 60, 130],
    ccaa: [20, 60, 80, 170],
  }[level];
  // voters to the square kilometre: unlike a number of votes, it does not favour places for being large, which on a
  // map of areas are already the most seen
  const area = new Map(geometry.regions.map((f) => [f.id, f.properties.km2]));
  const density = (r) =>
    area.get(r.code) > 0 ? r.valid / area.get(r.code) : ":";
  const categories = [...parties.map((p) => p.id), "tie"].filter((id) =>
    [...results.values()].some((r) => r.winner === id),
  );
  return {
    mapType: "categorical",
    layers: backgroundLayers(),
    subtitle: t(
      "Winning party, faded where few voters live in each square kilometre",
      "Partido ganador, atenuado donde hay pocos votantes por kilómetro cuadrado",
    ),
    setup(map) {
      map.classToFillStyle({
        ...Object.fromEntries(parties.map((p) => [p.id, p.color])),
        tie: "#6b4f2a",
      });
      map.classToText({
        ...Object.fromEntries(parties.map((p) => [p.id, p.label])),
        tie: t("Tie", "Empate"),
      });
      map.categoryShading({
        thresholds,
        title: t("Valid votes per km²", "Votos válidos por km²"),
        labelFormatter: d3.format("~s"),
        compact: true,
        // "value by alpha": the party colour, increasingly opaque over white
        shades: (color, count) =>
          d3
            .range(count)
            .map((i) =>
              d3.interpolateRgb(
                "#ffffff",
                color,
              )(0.15 + (0.85 * i) / (count - 1)),
            ),
      });
      map.statData().setData(values((r) => r.winner));
      map.statData("shade").setData(values(density));
      const seen = context.visibleWinners();
      map.legend({
        ...legend,
        title: t("Winner", "Ganador"),
        order: context.byVotes(categories).filter((id) => seen.has(id)),
      });
    },
  };
}

// parties to the left of the political centre, for maps which set the two sides apart
const LEFT_WING = new Set([
  "psoe",
  "sumar",
  "fa",
  "podemos",
  "compromis",
  "upc",
  "adelante",
  "erc",
  "bildu",
  "erc_bildu",
  "bng",
]);

/**
 * Party strongholds as small multiples: for each of the largest parties, the same Demers cartogram (a square per
 * area, sized by its votes, near where it is) shaded by that party's share. Shows where each party's votes come from.
 */
function multiplesView(context) {
  const { results, parties, geometry, names, level, width, height, scale } =
    context;
  const total = (id) =>
    d3.sum(parties, (p) => results.get(id)?.votes[p.id] || 0);
  const largestFour = parties
    .filter((p) => p.id !== "other")
    .map((p) => ({
      ...p,
      votes: d3.sum([...results.values()], (r) => r.votes[p.id] || 0),
    }))
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 4);
  // two columns: the parties of the left in the left one and those of the right in the right one, the larger above.
  // In one column (a phone), simply the largest first
  const [left, right] = [true, false].map((side) =>
    largestFour.filter((p) => LEFT_WING.has(p.id) === side),
  );
  const shown =
    scale < 1 || left.length !== right.length
      ? largestFour
      : left.flatMap((p, i) => [p, right[i]]);

  // where each area is on the mainland's projection. The territories drawn in boxes elsewhere are put south-west
  // (the Canary Islands) and south (Ceuta and Melilla) of the peninsula
  const path = d3.geoPath();
  const anchors = geometry.regions
    .filter((f) => results.has(f.id))
    .map((f) => ({
      f,
      inset: insetOf(f.id, level),
      at: path.centroid(largestPart(f)),
    }));
  const mainland = anchors.filter((a) => a.inset < 0);
  const [x0, x1] = d3.extent(mainland, (a) => a.at[0]);
  const [y0, y1] = d3.extent(mainland, (a) => a.at[1]);
  const placed = anchors.map(({ f, inset, at }) => {
    let [x, y] = at;
    if (inset === 0)
      [x, y] = [
        x0 - 0.04 * (x1 - x0) + (f.id === "38" ? 0 : 0.09 * (x1 - x0)),
        y1 + 0.02 * (y1 - y0),
      ];
    if (inset > 0)
      [x, y] = [
        x0 + (inset === 1 ? 0.3 : 0.62) * (x1 - x0),
        y1 + 0.08 * (y1 - y0),
      ];
    return { id: f.id, x, y };
  });
  // Barcelona's large square would push Girona out to its side: started above it, Girona stays to the north
  const barcelona = placed.find((r) => r.id === "08");
  const girona = placed.find((r) => r.id === "17");
  if (level === "provinces" && barcelona && girona)
    Object.assign(girona, {
      x: barcelona.x + 0.015 * (x1 - x0),
      y: barcelona.y - 0.16 * (y1 - y0),
    });

  // panels, two by two, or one under another on a narrow picture
  const columns = scale < 1 ? 1 : 2;
  // below the titles, which take more lines on a phone
  const top = onPhone() ? 92 : 70;
  const header = 40;
  const panel = {
    width: width / columns,
    height: (height - top - 24) / Math.ceil(shown.length / columns),
  };
  const area = { width: panel.width - 40, height: panel.height - header - 14 };
  const [ax0, ax1] = d3.extent(placed, (r) => r.x);
  const [ay0, ay1] = d3.extent(placed, (r) => r.y);
  const fit =
    Math.min(area.width / (ax1 - ax0), area.height / (ay1 - ay0)) * 0.9;
  const sum = d3.sum(placed, (r) => total(r.id));
  const largest = Math.sqrt(
    (0.36 * area.width * area.height * d3.max(placed, (r) => total(r.id))) /
      sum,
  );
  const layout = eurostatmap.demersCartogram(
    placed.map((r) => ({
      id: r.id,
      x: area.width / 2 + fit * (r.x - (ax0 + ax1) / 2),
      y: area.height / 2 + fit * (r.y - (ay0 + ay1) / 2),
      value: total(r.id),
    })),
    {
      largest,
      padding: 1.5,
      extent: [
        [0, 0],
        [area.width, area.height],
      ],
    },
  );

  const features = [];
  const fills = {};
  const classOf = {};
  const keys = new Map(); // key swatch id -> what its colour means
  const panels = shown.map((party, index) => {
    const left = (index % columns) * panel.width + 20;
    const upper = top + Math.floor(index / columns) * panel.height;
    // six classes spanning most of the party's shares, in steps of whole fives
    const shares = placed
      .map(
        (r) =>
          (100 * (results.get(r.id).votes[party.id] || 0)) /
          results.get(r.id).valid,
      )
      .sort(d3.ascending);
    const low = 5 * Math.floor(d3.quantileSorted(shares, 0.04) / 5);
    const high = Math.max(
      low + 6,
      5 * Math.ceil(d3.quantileSorted(shares, 0.96) / 5),
    );
    const thresholds = d3.range(1, 6).map((i) => low + (i * (high - low)) / 6);
    // from a pale tint to the party's own colour, and for the highest class one step deeper in the same hue: mixed
    // with black, a light colour such as coral would turn brown
    const { h, c, l } = d3.hcl(party.color);
    const ramp = d3.piecewise(d3.interpolateLab, [
      d3.interpolateLab("#ffffff", party.color)(0.12),
      party.color,
      d3.hcl(h, c, l - 14).formatHex(),
    ]);
    // (the colour itself is the fifth of the six classes)
    for (let i = 0; i < 6; i++)
      fills[`${party.id}-${i}`] = ramp(i < 5 ? i / 8 : 1);

    const move = (c) =>
      typeof c[0] === "number"
        ? [c[0] + left, c[1] + upper + header]
        : c.map(move);
    for (const square of layout.squares) {
      const region = square.properties.id;
      const id = `${region}-${party.id}`;
      const record = results.get(region);
      const share = (100 * (record.votes[party.id] || 0)) / record.valid;
      classOf[id] =
        `${party.id}-${thresholds.filter((v) => share >= v).length}`;
      features.push({
        type: "Feature",
        properties: { id, region, party: party.id, na: names.get(region) },
        geometry: {
          type: "Polygon",
          coordinates: move(square.geometry.coordinates),
        },
      });
    }
    // the key: six small squares between the lowest and highest share
    for (let i = 0; i < 6; i++) {
      const id = `key-${party.id}-${i}`;
      const x = left + 34 + i * 14;
      const y = upper + 24;
      classOf[id] = `${party.id}-${i}`;
      const from = i ? formatNumber(thresholds[i - 1], 0) : null;
      const to = i < 5 ? formatNumber(thresholds[i], 0) : null;
      keys.set(
        id,
        `${party.label}: ${from === null ? `${t("under", "menos de")} ${to}%` : to === null ? `${from}% ${t("or more", "o más")}` : `${from}–${to}%`}`,
      );
      features.push({
        type: "Feature",
        properties: { id, na: party.label },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [x + 11, y],
              [x + 11, y + 11],
              [x, y + 11],
              [x, y],
              [x + 11, y],
            ],
          ],
        },
      });
    }
    return { party, left, upper, low, high };
  });

  return {
    mapType: "categorical",
    noBoxes: true,
    hoverColor: false,
    layers: [
      {
        id: "demers",
        class: "regions demers",
        statisticalRegions: true,
        features,
      },
    ],
    subtitle: onPhone()
      ? t("Size: votes cast. Shade: share", "Tamaño: votos. Tono: porcentaje")
      : t(
          "Square area shows the votes cast; shade shows the share of each party",
          "La superficie de cada cuadrado indica los votos emitidos y el tono, el porcentaje de cada partido",
        ),
    setup(map) {
      map.classToFillStyle(fills);
      map.statData().setData(classOf);
      for (const { party, left, upper, low, high } of panels) {
        context.mapLabels.push(
          {
            text: party.label,
            x: left,
            y: upper + 16,
            class: "panel-title",
            dy: 0,
          },
          {
            text: `${formatNumber(low, 0)}%`,
            x: left + 29,
            y: upper + 34,
            class: "panel-low",
            dy: 0,
          },
          {
            text: `${formatNumber(high, 0)}%`,
            x: left + 123,
            y: upper + 34,
            class: "panel-high",
            dy: 0,
          },
        );
        // names in the squares with room for them, cut short where need be
        for (const [region, [x, y]] of layout.centers) {
          const full =
            level === "provinces"
              ? provinceName(region).join(" ").replace("- ", "")
              : shortName(names.get(region));
          const side = layout.sides.get(region);
          const name =
            side >= 17 &&
            fittedName(full, (text) => squareTextWidth(text) <= side - 3);
          // no halo: white letters on the dark shades, dark ones on the pale
          const dark = d3.lab(fills[classOf[`${region}-${party.id}`]]).l < 62;
          if (name)
            context.mapLabels.push({
              text: name,
              x: left + x,
              y: upper + header + y,
              class: `square ${dark ? "on-dark" : "on-light"}`,
              dy: 4,
            });
        }
      }
    },
    tooltip: (square) => {
      const { id, region, party } = square.properties;
      if (!region)
        return `<div class="em-tooltip-bar">${escapeHtml(keys.get(id))}</div>`;
      const record = results.get(region);
      const label = shown.find((p) => p.id === party).label;
      return `<div class="em-tooltip-bar">${escapeHtml(record.name)}</div><div class="em-tooltip-text">
                <b>${escapeHtml(label)}: ${percent(record.votes[party] || 0, record.valid)}</b>${context.resultsOf(record)}</div>`;
    },
    // pointing at a square outlines the same area in every panel
    built() {
      const squares = [
        ...document.querySelectorAll("#map .regions.demers path"),
      ];
      const twins = d3.group(
        squares.filter((e) => e.__data__.properties.region),
        (e) => e.__data__.properties.region,
      );
      for (const element of squares) {
        const same = twins.get(element.__data__.properties.region) || [];
        element.addEventListener("pointerenter", () =>
          same.forEach((e) => e.classList.add("twin")),
        );
        element.addEventListener("pointerleave", () =>
          same.forEach((e) => e.classList.remove("twin")),
        );
      }
    },
  };
}

/**
 * One tile per province, with a dot for each of its seats in the colours of the parties which won them: how the
 * seats of Congress are shared out, place by place.
 */
function tileSeatsView(context) {
  const { results, parties, legend, geometry, names } = context;
  let size = Math.round(70 * context.scale);
  const {
    cells,
    centers,
    size: fitted,
  } = cellLayout(context, () => 1, size, "square");
  size = fitted;
  const seatsOf = (id) =>
    parties.flatMap((p) =>
      Array(results.get(id)?.seats?.[p.id] || 0).fill(p.id),
    );
  const most = d3.max(cells, (c) => seatsOf(c.properties.region).length);
  // the same dot everywhere, so that the area of dots follows the number of seats
  const lineHeight = onPhone() ? 9 : 12;
  // as many columns as leave the largest dots which still fit under a one-line name
  const fitting = (columns) =>
    Math.min(
      9.5 * context.scale,
      (size - 6) / columns,
      (size - 6 - lineHeight - 3) / Math.ceil(most / columns),
    );
  const columns = d3
    .range(4, 12)
    .reduce((best, c) => (fitting(c) > fitting(best) ? c : best), 4);
  const step = fitting(columns);
  const radius = step * 0.42;
  const dots = [];
  const partyOf = {};
  const nameAt = [];
  for (const cell of cells) {
    const id = cell.properties.region;
    const seats = seatsOf(id);
    const [x, y] = centers.get(id);
    const named = insetOf(id, "provinces") < 1;
    const nameHeight = named ? nameLines(id) * lineHeight : 0;
    const rows = Math.ceil(seats.length / columns);
    const top = y - (nameHeight + 3 + rows * step) / 2;
    if (named) nameAt.push([id, x, top + nameHeight / 2]);
    seats.forEach((party, i) => {
      const row = Math.floor(i / columns);
      // the last row centred
      const inRow = Math.min(columns, seats.length - row * columns);
      const cx = x + ((i % columns) - (inRow - 1) / 2) * step;
      const cy = top + nameHeight + 3 + (row + 0.5) * step;
      const ring = d3
        .range(0, 361, 30)
        .map((a) => [
          cx + radius * Math.cos((a * Math.PI) / 180),
          cy + radius * Math.sin((a * Math.PI) / 180),
        ]);
      const dotId = `${id}-${i}`;
      partyOf[dotId] = party;
      dots.push({
        type: "Feature",
        properties: { id: dotId, region: id, na: names.get(id) },
        geometry: { type: "Polygon", coordinates: [ring] },
      });
    });
  }
  const total = Object.fromEntries(
    parties.map((p) => [
      p.id,
      d3.sum([...results.values()], (r) => r.seats?.[p.id] || 0),
    ]),
  );
  const present = parties
    .filter((p) => total[p.id] > 0)
    .sort((a, b) => total[b.id] - total[a.id]);
  return {
    mapType: "categorical",
    layers: [
      { id: "inset-box", class: "inset-box", features: geometry.frame },
      { id: "tiles", class: "tiles", features: cells },
      {
        id: "seat-dots",
        class: "regions dots",
        statisticalRegions: true,
        features: dots,
      },
    ],
    subtitle: `${t("One tile per province, one dot per seat", "Una tesela por provincia, un punto por escaño")} (${d3.sum(Object.values(total))} ${t("seats", "escaños")})`,
    setup(map) {
      map.classToFillStyle(
        Object.fromEntries(present.map((p) => [p.id, p.color])),
      );
      map.classToText(
        Object.fromEntries(
          present.map((p) => [p.id, `${p.label} ${total[p.id]}`]),
        ),
      );
      map.statData().setData(partyOf);
      context.mapLabels.push(
        ...nameAt.flatMap(([id, x, y]) =>
          nameLabels(id, x, y, lineHeight, "tile"),
        ),
      );
      map.legend({
        ...legend,
        title: t("Seats", "Escaños"),
        order: present.map((p) => p.id),
        noData: false,
      });
    },
    tooltip: (dot) => {
      const r = results.get(dot.properties.region);
      const seats = d3.sum(Object.values(r.seats || {}));
      return `<div class="em-tooltip-bar">${escapeHtml(r.name)}</div><div class="em-tooltip-text">
                ${context.resultsOf(r)}<div class="summary">${seats} ${t("seats", "escaños")}</div></div>`;
    },
  };
}

// the colours a reader can tell apart in dots of a couple of pixels: the national parties which win seats, one colour
// for all the parties of a region, and grey for the rest
const DOT_GROUPS = [
  { id: "pp", parties: ["pp", "upn"] },
  { id: "psoe", parties: ["psoe"] },
  { id: "vox", parties: ["vox"] },
  { id: "fa", parties: ["fa", "sumar"] },
  {
    id: "regional",
    color: "#6a2c91",
    label: [
      "Regional and nationalist parties",
      "Partidos territoriales y nacionalistas",
    ],
    parties: [
      "erc",
      "bildu",
      "erc_bildu",
      "junts",
      "pnv",
      "bng",
      "compromis",
      "adelante",
      "cca",
      "upc",
      "gbai",
    ],
  },
  { id: "rest", color: "#9a9a9a", label: ["Others", "Otros"] },
];

/**
 * A dot density map: one dot for so many votes, in the colour of the party, scattered inside its municipality. Where
 * people vote and for whom, without the weight a map of areas gives to empty land. Zoomed in, each dot stands for
 * fewer votes, so that the countryside does not thin away.
 */
function dotsView(context) {
  const { results, parties, geometry, legend, symbolLayers } = context;
  const phone = onPhone();
  // far: the whole country; near: from three times the size, where there is room for several times as many dots
  // spread: how far from its kilometre cell a dot may fall, in cells. From afar a town of a few cells would be one
  // blot, with its dots on one another: they are given more room, which closer in they no longer need
  const far = {
    perDot: phone ? 2000 : 1000,
    size: phone ? 1.7 : 2.4,
    spread: 5,
  };
  const near = {
    perDot: phone ? 500 : 250,
    size: far.size,
    from: 3,
    spread: 1.6,
  };
  const grouped = new Set(DOT_GROUPS.flatMap((g) => g.parties || []));
  const groups = DOT_GROUPS.map((g) => {
    const own = parties.filter((p) =>
      g.parties ? g.parties.includes(p.id) : !grouped.has(p.id),
    );
    const first = own.find((p) => p.id === g.id) || own[0];
    return {
      id: g.id,
      parties: own.map((p) => p.id),
      color: g.color || first?.color,
      label: g.label ? t(...g.label) : first?.label,
    };
  }).filter((g) => g.parties.length);
  const colors = Object.fromEntries(groups.map((g) => [g.id, g.color]));
  const areas = [...geometry.regions]
    .filter((f) => results.has(f.id))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  // dots go where people live: to the cells of a 1 km grid of the census, in proportion to their inhabitants
  const places = (spread) => (f) => {
    // (a municipality drawn within the one it was divided from brings its cells with it)
    const codes = [
      f.id,
      ...context.merged.filter((code) => SPLITS[code] === f.id),
    ];
    return codes.flatMap((code) => {
      const cells = context.population[code] || [];
      return d3.range(0, cells.length, 3).map((i) => {
        const lon = cells[i] / 1000;
        const lat = cells[i + 1] / 1000;
        const [x, y] = geometry.project([lon, lat]);
        // a kilometre in the picture there (the boxes have their own scales)
        const [east] = geometry.project([
          lon + 1 / (111.32 * Math.cos((lat * Math.PI) / 180)),
          lat,
        ]);
        return {
          x,
          y,
          size: spread * Math.abs(east - x),
          weight: cells[i + 2],
        };
      });
    });
  };
  const votesOf = (f) =>
    Object.fromEntries(
      groups.map((g) => [
        g.id,
        d3.sum(g.parties, (id) => results.get(f.id).votes[id] || 0),
      ]),
    );
  const scatter = ({ perDot, spread }) =>
    eurostatmap.dotDensity(areas, votesOf, {
      perDot,
      batches: 16,
      places: places(spread),
    }).features;
  const features = scatter(far);
  const land = symbolLayers().find((l) => l.id === "regions");
  const layers = symbolLayers().flatMap((l) =>
    l.id !== "regions"
      ? [l]
      : [
          // no outlines of municipalities: they would be taken for dots
          { id: "land", class: "regions dot-land", features: land.features },
          {
            id: "vote-dots",
            class: "regions vote-dots",
            statisticalRegions: true,
            features,
          },
        ],
  );
  const amount = (perDot) => formatNumber(perDot);
  const subtitle = (perDot) =>
    t(
      `One dot for every ${amount(perDot)} votes, placed where people live in its municipality`,
      `Un punto por cada ${amount(perDot)} votos, colocado donde vive la gente de su municipio`,
    );
  const legendTitle = (perDot) =>
    t(`One dot: ${amount(perDot)} votes`, `Un punto: ${amount(perDot)} votos`);

  let map;
  let nearDots; // drawn the first time the map is zoomed far enough
  let shown = far;
  /** The dots for a zoom factor: their value and size, and the words which state them. */
  const dotsAt = (k) => {
    const level = k >= near.from ? near : far;
    if (level === near && !nearDots) {
      const layer = d3.select(
        document.querySelector("#map .regions.vote-dots"),
      );
      nearDots = layer.append("g").attr("class", "near");
      nearDots
        .selectAll("path")
        .data(scatter(near))
        .join("path")
        // a line of no length for each dot
        .attr("d", (f) =>
          f.geometry.coordinates
            .map(([[x, y]]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`)
            .join(""),
        )
        .style("stroke", (f) => colors[f.properties.category]);
    }
    const all = d3.selectAll("#map .regions.vote-dots path");
    all
      .filter(function () {
        return !this.parentNode.classList.contains("near");
      })
      .style("display", level === far ? null : "none");
    nearDots?.style("display", level === near ? null : "none");
    // a little larger as the map grows, within each set
    all.style(
      "stroke-width",
      `${level.size * Math.min(1.6, Math.sqrt(Math.max(1, k / (level.from || 1))))}px`,
    );
    if (level === shown) return;
    // (the numbers are written again where they are, which keeps the lines the library broke the words into)
    for (const element of document.querySelectorAll(
      "#map .em-subtitle, #map .em-legend-title",
    )) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        node.textContent = node.textContent.replace(
          amount(shown.perDot),
          amount(level.perDot),
        );
    }
    shown = level;
  };

  return {
    mapType: "categorical",
    // on top, the municipalities again, unseen: they answer the pointer, where dots would be too small to
    layers: [
      ...layers,
      { id: "places", class: "regions places", features: land.features },
    ],
    subtitle: subtitle(far.perDot),
    setup(built) {
      map = built;
      map.classToFillStyle(colors);
      map.classToText(Object.fromEntries(groups.map((g) => [g.id, g.label])));
      map
        .statData()
        .setData(
          Object.fromEntries(
            features.map((f) => [f.id, f.properties.category]),
          ),
        );
      map.legend({
        ...legend,
        title: legendTitle(far.perDot),
        order: groups.map((g) => g.id),
        noData: false,
        shapeWidth: 12,
        shapeHeight: 12,
        shapePadding: 6,
      });
    },
    built() {
      const svg = document.getElementById("map");
      svg.classList.add("dot-map");
      // the legend shows dots, as the map does
      d3.selectAll("#map .em-legend .em-legend-rect")
        .attr("rx", 6)
        .attr("ry", 6);
      d3.selectAll("#map .regions.vote-dots path").style(
        "stroke",
        (f) => colors[f.properties.category],
      );
      dotsAt(1);
      addEventListener(
        "estatmap:zoomend-map",
        (event) => dotsAt(event.detail.__lastTransform?.k || 1),
        { signal: context.signal },
      );
      d3.selectAll("#map .regions.places path")
        .on("mouseover", (event, f) => {
          const r = results.get(f.properties.id);
          if (!r) return;
          map._tooltip?.mouseover(
            `<div class="em-tooltip-bar">${escapeHtml(r.name)}</div><div class="em-tooltip-text">${context.resultsOf(r)}</div>`,
            event,
          );
        })
        .on("mousemove", (event) => map._tooltip?.mousemove(event))
        .on("mouseout", () => map._tooltip?.mouseout());
    },
    // (the dots themselves say nothing)
    tooltip: () => "",
  };
}

/** The areas where the first place passed from the PSOE to the PP, or from the PP to the PSOE: the rest left blank. */
function flippedView(context) {
  const {
    results,
    previous,
    comparison,
    parties,
    legend,
    backgroundLayers,
    values,
  } = context;
  // a winner of before which now stands within another's list, as UPN did with the PP, is that one
  const asNow = (id) =>
    parties.some((p) => p.id === id)
      ? id
      : comparison?.groups
          .find((g) => g.parties.includes(id))
          ?.parties.find((other) => parties.some((p) => p.id === other)) || id;
  const flip = (r) => {
    const before = previous.results.get(r.code);
    if (!before) return ":";
    const was = asNow(before.winner);
    return r.winner === "pp" && was === "psoe"
      ? "to_pp"
      : r.winner === "psoe" && was === "pp"
        ? "to_psoe"
        : "same";
  };
  const count = d3.rollup([...results.values()], (g) => g.length, flip);
  const colour = (id) => parties.find((p) => p.id === id)?.color;
  return {
    mapType: "categorical",
    layers: backgroundLayers(),
    subtitle: `${t("Where first place passed between PSOE and PP since", "Dónde cambió el primer puesto entre PSOE y PP desde")} ${previous.election}`,
    setup(map) {
      map.classToFillStyle({
        to_pp: colour("pp"),
        to_psoe: colour("psoe"),
        same: "#ffffff",
      });
      map.classToText({
        to_pp: `PSOE → PP (${formatNumber(count.get("to_pp") || 0)})`,
        to_psoe: `PP → PSOE (${formatNumber(count.get("to_psoe") || 0)})`,
        same: t("Not flipped between them", "Sin cambio entre ambos"),
      });
      map.statData().setData(values(flip));
      map.legend({
        ...legend,
        title: t("First place", "Primer puesto"),
        order: ["to_pp", "to_psoe", "same"],
      });
    },
  };
}

// classes of the share of blank votes (%), and their colours
const BLANK_THRESHOLDS = [0.5, 1, 1.5, 2, 3];
const BLANK_COLOURS = [
  "#f6f2f7",
  "#dfd2e6",
  "#c3abd1",
  "#a27fb8",
  "#7c549a",
  "#522d73",
];

/** Blank votes (en blanco): a vote cast for no candidacy, as if for nobody. */
function nobodyView(context) {
  const { results, parties, legend, backgroundLayers, values } = context;
  const share = (r) => (100 * r.blank) / r.valid;
  const labels = d3.range(BLANK_THRESHOLDS.length + 1).map((i) => {
    const [from, to] = [BLANK_THRESHOLDS[i - 1], BLANK_THRESHOLDS[i]].map(
      (v) => v && formatNumber(v),
    );
    return from === undefined
      ? `<${to}%`
      : to === undefined
        ? `≥${from}%`
        : `${from}–${to}%`;
  });
  const total = d3.sum([...results.values()], (r) => r.blank);
  const valid = d3.sum([...results.values()], (r) => r.valid);
  const behind = parties.filter(
    (p) =>
      p.id !== "other" &&
      d3.sum([...results.values()], (r) => r.votes[p.id] || 0) < total,
  ).length;
  const at = formatNumber((100 * total) / valid, 1);
  return {
    mapType: "choropleth",
    layers: backgroundLayers(),
    // the election before, in the same classes, for the swipe
    earlierColour: (r) =>
      r?.valid
        ? d3.scaleThreshold(BLANK_THRESHOLDS, BLANK_COLOURS)(share(r))
        : "#adadad",
    subtitle: t(
      `Blank votes, ‘nobody’: ${at}% of valid votes, more than ${behind} of the parties shown on these maps`,
      `Votos en blanco, ‘nadie’: ${at} % de los votos válidos, más que ${behind} de los partidos de estos mapas`,
    ),
    setup(map) {
      map
        .classificationMethod("threshold")
        .thresholds(BLANK_THRESHOLDS)
        .colors(BLANK_COLOURS);
      map.statData().setData(values(share));
      // the key says where the top is, by the highest share and, if its name is short enough for the key, the place
      const highest = d3.greatest([...results.values()], (r) =>
        r.valid ? share(r) : -1,
      );
      const named = highest && highest.name.length <= 16;
      map.legend({
        ...legend,
        title: t("Blank votes (% of valid)", "Votos en blanco (% de válidos)"),
        labelType: "thresholds",
        labels: BLANK_THRESHOLDS.map((v) => `${formatNumber(v)}%`).reverse(),
        labelFormatter: (v) => formatNumber(v, Number.isInteger(v) ? 0 : 1),
        maxMin: "max",
        maxMinLabels: ["", "%"],
        maxMinRegionLabels: !!named,
      });
    },
    tooltip: (region) => {
      const r = results.get(region.properties.id);
      const title = `<div class="em-tooltip-bar">${escapeHtml(r?.name || region.properties.na)}</div>`;
      if (!r)
        return `${title}<div class="em-tooltip-text">${t("No data", "Sin datos")}</div>`;
      // 'nobody' as a bar among the parties, where its votes would have put it
      return `${title}<div class="em-tooltip-text">${context.resultsOf(r, { blank: true })}</div>`;
    },
  };
}

/** Blank votes as circles: the area of each shows how many people voted for nobody there. */
function nobodySizeView(context) {
  const { results, legend, level, values, symbolLayers } = context;
  const sizes = {
    municipalities: [0.6, 24],
    provinces: [5, 36],
    ccaa: [8, 46],
  }[level].map((v) => v * (onPhone() ? 0.8 : 1));
  const total = d3.sum([...results.values()], (r) => r.blank);
  const most = d3.max([...results.values()], (r) => r.blank);
  const rounded = (v) => {
    const magnitude = 10 ** Math.floor(Math.log10(v));
    return Math.max(1, Math.floor(v / magnitude) * magnitude);
  };
  const keyed = [rounded(most), rounded(most / 4)];
  // compared with the election before: circles coloured by the change in blank votes' share, in points
  const { previous, swiping } = context;
  const comparing = !!(swiping && previous);
  const share = (r) => (100 * r.blank) / r.valid;
  const change = (r) => {
    const before = previous.results.get(r.code);
    return before?.valid && r.valid ? share(r) - share(before) : ":";
  };
  const CHANGE_THRESHOLDS = [-1, -0.25, 0.25, 1];
  const CHANGE_COLOURS = ["#2c8a5a", "#9fd3b4", "#e6e6e6", "#c3abd1", "#6b3f91"];
  return {
    mapType: "ps",
    layers: symbolLayers(),
    subtitle: comparing
      ? t(
          `Blank votes, ‘nobody’: area shows the votes, colour the change in their share since ${previous.election}`,
          `Votos en blanco, ‘nadie’: la superficie muestra los votos, el color el cambio de su porcentaje desde ${previous.election}`,
        )
      : t(
      `Blank votes, ‘nobody’: ${formatNumber(total)} in all; the area of each circle shows how many were cast there`,
      `Votos en blanco, ‘nadie’: ${formatNumber(total)} en total; la superficie de cada círculo indica cuántos hubo allí`,
    ),
    setup(map) {
      map.statData("size").setData(values((r) => r.blank));
      if (comparing) map.statData("color").setData(values(change));
      map.psSettings({
        shape: "circle",
        minSize: sizes[0],
        maxSize: sizes[1],
        ...(comparing
          ? { thresholds: CHANGE_THRESHOLDS, colors: CHANGE_COLOURS }
          : { fill: BLANK_COLOURS[4] }),
        fillOpacity: 0.8,
        stroke: "#ffffff",
        strokeWidth: level === "municipalities" ? 0.15 : 0.8,
        hoverRing: true,
      });
      map.legend({
        ...legend,
        sizeLegend: {
          title: t("Blank votes", "Votos en blanco"),
          titlePadding: 12,
          values: keyed,
          ...(LANG !== "en"
            ? { labels: keyed.map((v) => formatNumber(v)) }
            : {}),
        },
        colorLegend: comparing
          ? {
              title: t(
                `Change in share since ${previous.election} (points)`,
                `Cambio del porcentaje desde ${previous.election} (puntos)`,
              ),
              labelType: "thresholds",
              labels: ["+1", "+0.25", "−0.25", "−1"],
            }
          : false,
      });
    },
    tooltip: (region) => {
      const r = results.get(region.properties.id);
      const title = `<div class="em-tooltip-bar">${escapeHtml(r?.name || region.properties.na)}</div>`;
      if (!r)
        return `${title}<div class="em-tooltip-text">${t("No data", "Sin datos")}</div>`;
      return `${title}<div class="em-tooltip-text">${context.resultsOf(r, { blank: true })}</div>`;
    },
  };
}

/**
 * A mushroom map: at each place two half circles on one scale, the PP's votes in the upper and the PSOE's in the
 * lower. Which half is larger says who is ahead there, and their sizes how many votes are at stake.
 */
function mushroomView(context) {
  const { results, parties, legend, level, values, symbolLayers } = context;
  const pair = ["pp", "psoe"].map((id) => parties.find((p) => p.id === id));
  const sizes = { provinces: [1, 44], ccaa: [2, 54] }[level].map(
    (v) => v * (onPhone() ? 0.75 : 1),
  );
  const most = d3.max([...results.values()], (r) =>
    Math.max(r.votes.pp, r.votes.psoe),
  );
  const rounded = (v) => {
    const magnitude = 10 ** Math.floor(Math.log10(v));
    return Math.max(1, Math.floor(v / magnitude) * magnitude);
  };
  // two sizes for the key, far enough apart for their figures not to touch: further on a phone, whose circles are smaller
  const keyed = [rounded(most), rounded(most / (onPhone() ? 25 : 5))];
  return {
    mapType: "mushroom",
    layers: symbolLayers(),
    subtitle: t(
      "PP (upper half) and PSOE (lower half): area shows each party’s votes",
      "PP (mitad superior) y PSOE (inferior): la superficie indica los votos de cada partido",
    ),
    setup(map) {
      for (const p of pair)
        map.statData(p.id).setData(values((r) => r.votes[p.id]));
      map.mushroomSettings({
        codes: pair.map((p) => p.id),
        colors: pair.map((p) => p.color),
        minSize: sizes[0],
        maxSize: sizes[1],
        orientation: "vertical",
      });
      map.legend({
        ...legend,
        sizeLegend: {
          title: t("Votes", "Votos"),
          titlePadding: 12,
          values: keyed,
          ...(LANG !== "en"
            ? { labels: keyed.map((v) => formatNumber(v)) }
            : {}),
        },
        colorLegend: {
          title: t("Party", "Partido"),
          marginTop: 22,
          labels: [
            `${pair[0].label} (${t("upper", "arriba")})`,
            `${pair[1].label} (${t("lower", "abajo")})`,
          ],
        },
      });
    },
    tooltip: (region) => {
      const r = results.get(region.properties.id);
      const title = `<div class="em-tooltip-bar">${escapeHtml(r?.name || region.properties.na)}</div>`;
      return (
        title +
        `<div class="em-tooltip-text">${r ? context.resultsOf(r) : t("No data", "Sin datos")}</div>`
      );
    },
  };
}

/**
 * A swingometer: at each place an arrow hanging down, turned towards the side the swing between PSOE and PP went, the
 * further the larger it was, and sized by the votes cast. The places whose first place passed from one to the other
 * are painted in the colour of the one which took it.
 */
// The left and the right, as the swing-o-meter of the blocs counts them: the parties of each side, whichever of them stood in
// either election (the others, EAJ-PNV and Coalición Canaria, are on neither side)
const BLOCS = {
  left: ["psoe", "sumar", "fa", "podemos", "compromis", "upc", "adelante", "bildu", "erc", "erc_bildu", "bng", "gbai"],
  right: ["pp", "vox", "upn", "salf", "junts"],
};

function swingometerView(context, blocs = false) {
  const {
    results,
    previous,
    comparison,
    parties,
    legend,
    level,
    values,
    symbolLayers,
  } = context;
  // the two sides: the PSOE (left) and the PP (right), or the blocs of the left and of the right
  const swing = blocs ? BLOCS : comparison.swings.find((s) => s.id === "pp-psoe");
  const [pp, psoe] = ["pp", "psoe"].map((id) =>
    parties.find((p) => p.id === id),
  );
  const value = (r) => swingIn(swing, r, previous.results.get(r.code));
  const asNow = (id) => (id === "upn" ? "pp" : id);
  // who is ahead in a place: "pp" (the right), "psoe" (the left) or "other"
  const sideOf = (r) => {
    if (!r) return "other";
    if (!blocs) return ["pp", "psoe"].includes(asNow(r.winner)) ? asNow(r.winner) : "other";
    const share = (ids) => shareOf(r, ids);
    const outside = Math.max(0, ...Object.keys(r.votes).filter((id) => !["other", "blank"].includes(id) && !swing.left.includes(id) && !swing.right.includes(id)).map((id) => shareOf(r, [id])));
    const [left, right] = [share(swing.left), share(swing.right)];
    return outside > Math.max(left, right) ? "other" : right > left ? "pp" : "psoe";
  };
  // whether the lead passed from one side to the other since the last election
  const flipped = (r) => {
    const [was, now] = [sideOf(previous.results.get(r.code)), sideOf(r)];
    return ["pp", "psoe"].includes(was) && ["pp", "psoe"].includes(now) && was !== now;
  };
  // a side by name: "PP" or "the right", and as the place swung towards it ("hacia el PP", "hacia la derecha")
  const named = (side) => (blocs ? (side === "pp" ? t("the right", "la derecha") : t("the left", "la izquierda")) : (side === "pp" ? pp : psoe).label);
  const asSubject = (side) => (blocs ? (side === "pp" ? t("The right", "La derecha") : t("The left", "La izquierda")) : named(side));
  const towards = (side) =>
    blocs
      ? side === "pp"
        ? t("towards the right", "hacia la derecha")
        : t("towards the left", "hacia la izquierda")
      : `${t("towards", "hacia")} ${LANG === "es" ? "el " : ""}${named(side)}`;
  const all = [...results.values()]
    .map(value)
    .filter((v) => v !== ":")
    .map(Math.abs);
  // a round number a little beyond all but the most unusual swing
  const furthest = Math.max(
    2,
    2 * Math.ceil((d3.quantile(all.sort(d3.ascending), 0.98) || 1) / 2),
  );
  const size =
    { municipalities: 120, provinces: 130, ccaa: 125 }[level] *
    (onPhone() ? 0.7 : 1);
  const municipal = level === "municipalities";
  let drawn;
  // The swing of the whole country, from the votes of every place added up: which side the arrows lean towards on the whole
  const overall = () => {
    const whole = (records) => ({
      valid: d3.sum(records, (r) => r.valid),
      votes: Object.fromEntries([...swing.left, ...swing.right].map((id) => [id, d3.sum(records, (r) => r.votes[id] || 0)])),
    });
    const national = swingIn(swing, whole([...results.values()]), whole([...previous.results.values()]));
    if (national === ":" || Math.abs(national) < 0.05) return "";
    return ` · ${formatNumber(Math.abs(national), 1)}% ${towards(national > 0 ? "pp" : "psoe")} ${t("across Spain", "en toda España")}`;
  };
  // The biggest arrow whose colour and lean disagree (a PSOE stronghold where the swing went to PP, or the other way) looks
  // like a mistake: a note says why it is not, with the place and its swing
  const explainOddArrow = () => {
    if (!drawn) return;
    const leaders = { pp: 1, psoe: -1 };
    const odd = [...results.values()]
      .filter((r) => {
        const v = value(r);
        return v !== ":" && leaders[sideOf(r)] === -Math.sign(v) && Math.abs(v) >= 1 && !flipped(r);
      })
      .sort((a, b) => b.valid - a.valid)[0];
    // where its arrow starts, in the coordinates of the map
    const tail = (record) => {
      const place = [...document.querySelectorAll("#map g.em-centroid")].find((g) => g.__data__?.properties?.id === record.code);
      const at = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(place?.getAttribute("transform") || "");
      return at && { x: Number(at[1]), y: Number(at[2]) };
    };
    // the name as the maps write it ("Valencia", where the data has "València/Valencia")
    const placeName = (record) => (level === "provinces" && PROVINCES[+record.code - 1] ? PROVINCES[+record.code - 1].replace(/-/g, "") : shortName(record.name));
    const notes = [];
    // a line which bows, to be told by the eye from the straight arrows of the data: through a point to the side of the
    // middle of the way from the arrow to its note
    const bowed = (dx, dy) => ({
      end: "dot",
      type: "curve",
      // (a gentle arc: points along the way, each a little to the side, most at the middle)
      points: [0.2, 0.4, 0.6, 0.8].map((t) => [dx * t + dy * 0.1 * Math.sin(Math.PI * t), dy * t - dx * 0.1 * Math.sin(Math.PI * t)]),
    });
    const oddAt = odd && tail(odd);
    if (oddAt) {
      const holder = sideOf(odd);
      const gainer = holder === "pp" ? "psoe" : "pp";
      notes.push({
        note: {
          title: placeName(odd),
          label: `${asSubject(holder)} ${blocs ? t("is still ahead, but the vote swung", "sigue por delante, pero el voto se movió") : t("still won, but the vote swung", "sigue ganando, pero el voto se movió")} ${formatNumber(Math.abs(value(odd)), 1)}% ${towards(gainer)}`,
          wrap: 160,
          align: "left",
        },
        connector: bowed(-30, -85),
        ...oddAt,
        // up into the sea north-east of the place, which is empty
        dx: -30,
        dy: -85,
      });
    }
    // the biggest place whose lead passed from one side to the other (orange arrows are otherwise left unexplained)
    const passed = blocs && [...results.values()].filter((r) => flipped(r) && value(r) !== ":").sort((a, b) => b.valid - a.valid)[0];
    const passedAt = passed && tail(passed);
    if (passedAt) {
      const to = sideOf(passed);
      notes.push({
        note: {
          title: placeName(passed),
          label: `${to === "pp" ? t("The lead passed from the left to the right", "El liderazgo pasó de la izquierda a la derecha") : t("The lead passed from the right to the left", "El liderazgo pasó de la derecha a la izquierda")}, ${t("with a swing of", "con un trasvase de")} ${formatNumber(Math.abs(value(passed)), 1)}%`,
          wrap: 160,
          align: "left",
        },
        connector: bowed(110, 85),
        ...passedAt,
        // out to the sea, east of the place
        dx: 110,
        dy: 85,
      });
    }
    if (notes.length) drawn.annotations({ editMode: false, annotations: notes });
  };
  // how the sizes of the arrows are read
  const scaleNote = () => t("Arrow length and width follow the square root of valid votes.", "La longitud y la anchura de las flechas siguen la raíz cuadrada de los votos válidos.");
  // the parties of each side in this election, and those on neither, a line to each (which a picture of the map keeps beside
  // the source)
  const sidesNote = () => {
    const present = parties.filter((p) => p.id !== "other");
    // (the largest parties first)
    const votesOf = (p) => d3.sum(results.values(), (r) => r.votes[p.id] || 0);
    const list = (ids) => present.filter((p) => ids.includes(p.id)).sort((a, b) => votesOf(b) - votesOf(a)).map((p) => p.label).join(", ");
    const neither = present.filter((p) => !swing.left.includes(p.id) && !swing.right.includes(p.id));
    return [
      `${t("The left", "La izquierda")}: ${list(swing.left)}.`,
      `${t("The right", "La derecha")}: ${list(swing.right)}.`,
      `${t("On neither side", "En ninguno de los dos lados")}: ${neither.map((p) => p.label).join(", ")}.`,
      scaleNote(),
    ].join("<br>");
  };
  return {
    mapType: "ps",
    layers: symbolLayers(),
    // each arrow hangs from an anchor at the middle of its region, like a pendulum from its fulcrum: a circle in the
    // colour of the arrow, at its end, a little wider than the shaft
    built() {
      // the small places are drawn first, under the large ones, so the arrows of the cities are never hidden by those of the
      // villages; and where there are thousands the smallest are fainter, so that the eye goes where the votes are
      const votes = (g) => results.get(g.__data__?.properties?.id)?.valid || 0;
      d3.selectAll("#map g.em-centroid").sort((a, b) => votes(a) - votes(b));
      if (municipal) {
        const fade = d3
          .scaleLog()
          .domain([150, 15000])
          .range([0.5, 1])
          .clamp(true);
        d3.selectAll("#map g.em-centroid").each(function () {
          // (fill and stroke opacity, not opacity: that one makes the browser draw each of the thousands of arrows as a layer of its own,
          // which slows the panning and zooming)
          const a = fade(Math.max(1, votes(this)));
          d3.select(this)
            .select("path")
            .style("fill-opacity", a)
            .style("stroke-opacity", a);
        });
      }
      d3.selectAll("#map g.em-centroid").each(function () {
        const arrow = this.querySelector("path");
        if (!arrow?.getAttribute("d") || this.querySelector("circle.anchor")) return;
        const half =
          Math.abs(
            parseFloat(
              /^M(-?[\d.]+),/.exec(arrow.getAttribute("d") || "")?.[1],
            ),
          ) || 0;
        // half the width of the head: the furthest the outline of the arrow goes from its axis
        const head = Math.max(
          half,
          ...[...(arrow.getAttribute("d") || "").matchAll(/[ML](-?[\d.]+),/g)].map((m) => Math.abs(parseFloat(m[1]))),
        );
        d3.select(this)
          .append("circle")
          .attr("class", "anchor")
          .attr(
            "r",
            // a little wider than the shaft, and always narrower than the head, whatever the width of the arrow
            Math.min(
              Math.max(municipal ? 0.9 : 1.6, half + (municipal ? 0.4 : 0.9)),
              0.6 * head,
            ),
          )
          .style("fill", getComputedStyle(arrow).fill)
          .style("stroke", "#ffffff")
          .style("stroke-width", municipal ? "0.15px" : "0.7px")
          .style("fill-opacity", arrow.style.fillOpacity || null)
          .style("stroke-opacity", arrow.style.strokeOpacity || null)
          .style("pointer-events", "none");
      });
      if (!municipal) explainOddArrow();
    },
    // what is shown and since when: the key says how to read the arrows and the shading
    subtitle: `${blocs ? t("Swing between the left and the right since", "Trasvase entre la izquierda y la derecha desde") : t("Swing between PSOE and PP since", "Trasvase entre PSOE y PP desde")} ${previous.election}${overall()}`,
    // which parties are on each side, under the map
    footnote: blocs ? sidesNote() : scaleNote(),
    setup(map) {
      drawn = map;
      map.statData("size").setData(values((r) => r.valid));
      map.statData("swing").setData(values(value));
      // the colour of an arrow says who is ahead there (the lean says who gained): the PP's or the PSOE's, grey for any other
      // party, and orange, which is told from blue and (being light) from the dark red by every kind of colour vision,
      // where the winner changed between the two
      const holder = {};
      for (const r of results.values())
        holder[r.code] = flipped(r) ? "changed" : sideOf(r);
      map.statData("holder").setData(holder);
      // only the kinds of place there are in the key (no grey where no other party leads)
      const present = new Set(Object.values(holder));
      const only = (all) => Object.fromEntries(Object.entries(all).filter(([key]) => present.has(key)));
      map
        .categoryStat("holder")
        .categoryOnSymbols(true)
        .categoryFillStyle(
          only({
            pp: pp.color,
            psoe: psoe.color,
            other: "#8a8a8a",
            changed: "#e69f00",
          }),
        )
        .categoryText(
          only(
            blocs
              ? {
                  pp: t("The right", "La derecha"),
                  psoe: t("The left", "La izquierda"),
                  other: t("Another party", "Otro partido"),
                  changed: t("Flipped", "Cambió de bando"),
                }
              : {
                  pp: pp.label,
                  psoe: psoe.label,
                  other: t("Another party", "Otro partido"),
                  changed: t("Flipped", "Cambió de bando"),
                },
          ),
        );
      map.psSettings({
        shape: "arrow",
        // lengths (and widths) follow the square root of the votes: the places differ a thousandfold, and with lengths in
        // proportion the arrows of most places would be too short to show which way the swing went. The key says so.
        sizeScale: "sqrt",
        minSize: municipal ? 10 : onPhone() ? 15 : 26,
        maxSize: size,
        positiveFill: pp.color,
        negativeFill: psoe.color,
        stroke: "#ffffff",
        strokeWidth: municipal ? 0.15 : 0.7,
        hoverRing: true,
      });
      map.psArrowSettings({
        angleStat: "swing",
        angleMax: furthest,
        sweep: 90,
        headRatio: municipal ? 2.4 : 1.6,
        headElongation: municipal ? 1.2 : 0.8,
        widthStat: "size",
        minWidth: municipal ? 0.4 : 2,
        maxWidth:
          (onPhone() ? 0.8 : 1) *
          { municipalities: 10, provinces: 9.5, ccaa: 11 }[level],
      });
      map.legend({
        ...legend,
        sizeLegend: {
          // zoomed in, the arrows grow: the key says what they stand for at their new size
          followZoom: true,
          title: t("Valid votes", "Votos válidos"),
          shapeFill: "#6f6f6f",
          // the two largest of the usual key, and half the second (500 000 where it is 1 million), as there is room for a third
          values: (([a, b]) => [a, b, Number((b / 2).toPrecision(1))])(context.sizeLegend.values),
          ...(LANG !== "en" ? { labelFormatter: compactNumber } : {}),
          angleTitle: t("Swing (%)", "Trasvase (%)"),
          angleLabelFormatter: (v) => formatNumber(Math.abs(v), v % 1 ? 1 : 0),
          // (one colour: the arrows are coloured by who leads, so blue and red here would mean the same thing)
          dialFill: "#6f6f6f",
          angleSideLabels: [
            [
              t("Swing", "Trasvase"),
              t("to the left", "hacia la izquierda"),
              ...(blocs ? [] : ["(PSOE)"]),
            ],
            [t("Swing", "Trasvase"), t("to the right", "hacia la derecha"), ...(blocs ? [] : ["(PP)"])],
          ],
          signKey: false,
          noData: false,
        },
        colorLegend: { marginTop: 30, titlePadding: -8, noData: false, title: t("Winner", "Ganador") },
      });
    },
    tooltip: comparisonTooltip(
      context,
      blocs ? t("Swing between the left and the right", "Trasvase entre la izquierda y la derecha") : t("Swing between PSOE and PP", "Trasvase entre PSOE y PP"),
      (id) => (results.has(id) ? value(results.get(id)) : ":"),
      (v) =>
        `${formatNumber(Math.abs(v), 1)}${
          blocs
            ? v < 0
              ? t("% swing to the left", " % de trasvase hacia la izquierda")
              : t("% swing to the right", " % de trasvase hacia la derecha")
            : `${t("% swing to", " % de trasvase hacia")} ${LANG === "es" ? "el " : ""}${named(v < 0 ? "psoe" : "pp")}`
        }`,
      SWING_MEANING(),
    ),
  };
}

const ANALYSIS = {
  swingometer: swingometerView,
  swingblocs: (context) => swingometerView(context, true),
  mushroom: mushroomView,
  flipped: flippedView,
  nobody: nobodyView,
  nobodysize: nobodySizeView,
  dots: dotsView,
  tileseats: tileSeatsView,
  multiples: multiplesView,
  change: changeView,
  swing: swingView,
  seats: seatView,
  tiles: tileView,
  contiguous: contiguousView,
  blend: blendView,
  faded: fadedView,
};
