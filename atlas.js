const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"),
  iconify = (s) => s.replace(/@(\w+)/g, (_, n) => icons[n] || "");
for (let el of document.querySelectorAll(
  "header,.search,#controls,#dock,#tools,#top",
))
  el.innerHTML = iconify(el.innerHTML);
const side = $("aside"),
  q = $("#q"),
  popup = $("#popup"),
  dialog = $("dialog"),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d"),
  mobile = () => innerWidth <= 760;
let state = {
  saved: [],
  found: [],
  pins: [],
  hide: false,
  labels: true,
  day: false,
};
try {
  Object.assign(state, JSON.parse(localStorage.leonidaAtlasV1));
} catch {}
function persist() {
  try {
    localStorage.leonidaAtlasV1 = JSON.stringify(state);
  } catch {
    alert("Storage unavailable. Export your progress before leaving.");
  }
}
const groups = [
  [
    "Vehicles",
    "CarFront",
    "#ff618d",
    "standout-vehicle vehicle-spawn wyman-car",
  ],
  ["Luxury watches", "Watch", "#ffbf54", "luxury-watch"],
  ["Safes", "Vault", "#42e3ca", "safe"],
  ["Weapons", "Crosshair", "#b392ff", "unique-weapon weapon-spawn"],
  ["Treasure", "Gem", "#60baff", "treasure"],
  ["Hidden packages", "Package", "#f9985f", "hidden-package"],
  ["Easter eggs", "Egg", "#e88df8", "easter-egg"],
  ["Stunt jumps", "Flag", "#abdf69", "stunt-jump"],
  ["My pins", "MapPin", "#fff", "personal"],
];
const title = (s) =>
  s.replaceAll("-", " ").replace(/\b\w/g, (x) => x.toUpperCase());
let all,
  visible,
  active = new Set(groups.slice(0, 5).flatMap((g) => g[3].split(" "))),
  tab = 0,
  view = "",
  selected = null,
  adding = false;
const towns = db.filter((i) => i.category === "city-town"),
  types = [...new Set(db.map((i) => i.category))].sort();
const groupByType = new Map(
  groups.flatMap((g) => g[3].split(" ").map((k) => [k, g])),
);
const counts = new Map(),
  byId = new Map();
let saved,
  found,
  version = 0,
  lastScene = "",
  lastTown = "";
function nearest(x, y) {
  let best,
    d = Infinity;
  for (const t of towns) {
    let r = (t.x - x) ** 2 + (t.y - y) ** 2;
    if (r < d) {
      best = t;
      d = r;
    }
  }
  return best;
}
function index() {
  all = [...state.pins, ...db];
  byId.clear();
  counts.clear();
  for (const p of all) {
    byId.set(p.id, p);
    counts.set(p.category, 1 + (counts.get(p.category) || 0));
    const col = Math.floor((408 + p.x * 0.04) / 60),
      row = Math.floor((447 - p.y * 0.04) / 66.5);
    p.grid =
      col >= 0 && col < 9 && row >= 0 && row < 12
        ? "#" + "ABCDEFGHI"[col] + (row + 1)
        : "";
    if (p.query) continue;
    let g = groupByType.get(p.category) || [
      title(p.category),
      "MapPin",
      "#9cbcfb",
      p.category,
    ];
    p.color = g[2];
    p.icon = g[1];
    p.town = nearest(p.x, p.y).name;
    p.query = [
      p.name,
      p.town,
      p.street,
      p.tags?.join(" "),
      p.codes?.join(" "),
      title(p.category),
      g[0],
      p.notes,
      g === groups[0] ? "cars" : "",
    ]
      .join(" ")
      .toLowerCase();
  }
}
index();
active.add("personal");
let cx = -520,
  cy = 610,
  scale = 0.35,
  W,
  H,
  ox,
  oy,
  clusters = [],
  frame,
  cache = new Map();
function draw() {
  if (!frame) frame = requestAnimationFrame(paint);
}
tiles.add("preview");
function cachedTile(name) {
  const image = cache.get((state.day ? "d" : "n") + name);
  return image?.complete && image.naturalWidth ? image : null;
}
function tile(name) {
  if (!tiles.has(name)) return;
  let key = (state.day ? "d" : "n") + name;
  if (cache.has(key)) {
    let img = cache.get(key);
    cache.delete(key);
    cache.set(key, img);
    return img.complete && img.naturalWidth ? img : null;
  }
  let img = new Image();
  cache.set(key, img);
  if (cache.size > 88) cache.delete(cache.keys().next().value);
  img.decoding = "async";
  img.onload = draw;
  img.onerror = () => {
    setTimeout(() => {
      if (cache.get(key) === img) cache.delete(key);
    }, 3000);
  };
  img.src = "map/" + key + ".webp";
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  ox = (W + (mobile() ? 0 : 348)) / 2;
  oy = H / 2;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw();
}
function pos(p) {
  return [ox + (p.x - cx) * scale, oy + (cy - p.y) * scale];
}
function paint() {
  frame = 0;
  ctx.fillStyle = state.day ? "#49a2b9" : "#0a1e2b";
  ctx.fillRect(0, 0, W, H);
  let z =
    scale >= 0.49 && cx > -1750 && cx < 1950 && cy > -740 && cy < 1820 ? 5 : 4;
  let detailed =
    scale > Math.max(0.125, Math.sqrt((W * H) / 45) / (16384 / 2 ** z));
  let base = (detailed ? cachedTile("base") : tile("base")) || tile("preview");
  if (base)
    ctx.drawImage(
      base,
      ox - (10240 + cx) * scale,
      oy - (10240 - cy) * scale,
      14336 * scale,
      19456 * scale,
    );
  if (detailed) {
    let k = 16384 / 2 ** z,
      s = k * scale,
      x0 = ox - (16384 + cx) * scale,
      y0 = oy - (16384 - cy) * scale;
    for (let x = Math.floor(-x0 / s); x < (W - x0) / s; x++)
      for (let y = Math.floor(-y0 / s); y < (H - y0) / s; y++) {
        let img = tile([z, y, x].join("-"));
        if (!img && z === 4) {
          for (let u = 0; u < 2; u++)
            for (let v = 0; v < 2; v++) {
              const child = cachedTile([5, 2 * y + v, 2 * x + u].join("-"));
              if (child)
                ctx.drawImage(
                  child,
                  Math.floor(x0 + (x + u / 2) * s),
                  Math.floor(y0 + (y + v / 2) * s),
                  Math.ceil(s / 2 + 1),
                  Math.ceil(s / 2 + 1),
                );
            }
        }
        if (!img && z === 5) {
          let lower = [4, y >> 1, x >> 1].join("-");
          if (
            !tiles.has([z, y, x].join("-")) ||
            cache.has((state.day ? "d" : "n") + lower)
          ) {
            let fallback = tile([4, y >> 1, x >> 1].join("-"));
            if (fallback)
              ctx.drawImage(
                fallback,
                (x % 2) * 256,
                (y % 2) * 256,
                256,
                256,
                Math.floor(x0 + x * s),
                Math.floor(y0 + y * s),
                Math.ceil(s + 1),
                Math.ceil(s + 1),
              );
          }
        }
        if (img)
          ctx.drawImage(
            img,
            Math.floor(x0 + x * s),
            Math.floor(y0 + y * s),
            Math.ceil(x0 + (x + 1) * s) - Math.floor(x0 + x * s),
            Math.ceil(y0 + (y + 1) * s) - Math.floor(y0 + y * s),
          );
      }
  }
  let labels = [];
  if (state.labels) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 4;
    ctx.shadowColor = "#000";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0a101e99";
    ctx.fillStyle = "#f7f9ffed";
    let labelsList =
      scale < 0.095
        ? towns.filter((p) =>
            [
              "Vice City",
              "Port Gellhorn",
              "Ambrosia",
              "Key Lento",
              "Southwind",
              "Capri",
              "Millport",
            ].includes(p.name),
          )
        : towns;
    for (let p of labelsList) {
      let [x, y] = pos(p);
      if (x < -150 || x > W + 150 || y < -30 || y > H + 30) continue;
      let size = (p.name === "Vice City" ? 21 : 15) * (scale < 0.13 ? 0.73 : 1);
      ctx.font = "italic 700 " + size + "px inter";
      ctx.letterSpacing = "2px";
      let str = p.name.toUpperCase(),
        w = ctx.measureText(str).width / 2;
      if (
        labels.some(
          (l) => Math.abs(l.x - x) < w + l.w + 5 && Math.abs(l.y - y) < 28,
        )
      )
        continue;
      labels.push({ x, y, w });
      ctx.strokeText(str, x, y);
      ctx.fillText(str, x, y);
    }
    ctx.shadowBlur = 0;
  }
  const scene = [version, cx, cy, scale, W, H, selected, adding].join();
  if (scene === lastScene) return;
  lastScene = scene;
  clusters = [];
  let gap = scale >= 1 ? 43 : mobile() ? 66 : 76;
  const grid = new Map();
  function insert(p) {
    let x = ox + (p.x - cx) * scale,
      y = oy + (cy - p.y) * scale;
    if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    let cell = Math.floor(x / gap) + 4096 * Math.floor(y / gap);
    for (let j = -4096; j <= 4096; j += 4096)
      for (let i = -1; i <= 1; i++) {
        let bucket = grid.get(cell + i + j);
        if (!bucket) continue;
        for (let c of bucket)
          if ((c.x - x) ** 2 + (c.y - y) ** 2 < gap * gap) {
            c.list.push(p);
            return;
          }
      }
    let c = { x, y, list: [p] };
    clusters.push(c);
    if (!grid.has(cell)) grid.set(cell, []);
    grid.get(cell).push(c);
  }
  if (selected) insert(byId.get(selected));
  if (!adding) for (let p of visible) if (p.id !== selected) insert(p);
  const layer = $("#pins");
  let used = 0;
  clusters.forEach(({ x, y, list }, i) => {
    let p =
      list.find((p) => p.id === selected) ||
      list.find((p) => saved.has(p.id)) ||
      list.find((p) => p.category === "personal") ||
      list.find((p) => p.category === "luxury-watch") ||
      list[Math.abs(Math.round(list[0].x)) % list.length];
    let xy = pos(p);
    if (
      list.length > 1 &&
      Math.hypot(xy[0] - x, xy[1] - y) > gap * 0.32 &&
      p.id !== selected
    ) {
      p = list[0];
    } else [x, y] = xy;
    let el =
      layer.children[used++] ||
      layer.appendChild(document.createElement("button"));
    let key = [
      p.id,
      list.length,
      selected === p.id,
      saved.has(p.id),
      found.has(p.id),
    ].join();
    if (el.key !== key) {
      el.key = key;
      el.className =
        "pin " +
        (p.id === selected ? "selected " : "") +
        (saved.has(p.id) ? "saved " : "") +
        (found.has(p.id) ? "done" : "");
      el.title =
        p.name + (list.length > 1 ? " · " + list.length + " nearby" : "");
      el.setAttribute("aria-label", el.title);
      el.dataset.cluster = i;
      el.style.setProperty("--c", p.color);
      el.innerHTML =
        icons[p.icon] +
        (list.length > 1 ? "<small>" + list.length + "</small>" : "");
    }
    el.style.left = x + "px";
    el.style.top = y + "px";
  });
  while (layer.children.length > used) layer.lastChild.remove();
  const jump = $("#jump");
  jump.hidden =
    adding ||
    !visible.length ||
    !clusters.every(
      (c) =>
        c.x < (mobile() ? 20 : 350) ||
        c.y < (mobile() ? 120 : 64) ||
        c.x > W - 20 ||
        c.y > H - (mobile() ? 110 : 30),
    );

  let region = scale < 0.1 ? "Leonida" : nearest(cx, cy).name;
  if (lastTown !== region) {
    lastTown = region;
    $("#region").innerHTML = icons.Compass + esc(region) + icons.ChevronDown;
  }
}
function focus(x, y, s) {
  cx = Math.max(-10240, Math.min(3500, x));
  cy = Math.max(-9100, Math.min(10240, y));
  scale = Math.max(0.018, Math.min(3, s));
  draw();
}
function fit() {
  focus(
    -3500,
    540,
    Math.min((W - (mobile() ? 24 : 390)) / 13500, (H - 115) / 18300),
  );
}
function zoom(f, x = ox, y = oy) {
  let s = Math.max(0.018, Math.min(3, scale * f));
  focus(
    cx + (x - ox) * (1 / scale - 1 / s),
    cy - (y - oy) * (1 / scale - 1 / s),
    s,
  );
}
const mapArea = $("#map");
let startPin;
let pointers = new Map(),
  moved = false;
mapArea.onpointerdown = (e) => {
  if (e.button !== 0) return;
  startPin = e.target.closest(".pin");
  mapArea.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  moved = pointers.size > 1;
};
mapArea.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  let a = pointers.get(e.pointerId),
    dx = e.clientX - a.clientX,
    dy = e.clientY - a.clientY;
  if (!moved && Math.hypot(dx, dy) < (e.pointerType === "touch" ? 7 : 4))
    return;
  moved = true;
  if (pointers.size === 2) {
    let b = [...pointers.values()].find((v) => v !== a);
    let dist = (t) => Math.hypot(t.clientX - b.clientX, t.clientY - b.clientY);
    zoom(
      dist(e) / Math.max(1, dist(a)),
      (a.clientX + b.clientX) / 2,
      (a.clientY + b.clientY) / 2,
    );
    focus(cx - dx / (2 * scale), cy + dy / (2 * scale), scale);
  } else focus(cx - dx / scale, cy + dy / scale, scale);
  pointers.set(e.pointerId, e);
};
mapArea.onpointercancel = (e) => pointers.delete(e.pointerId);
mapArea.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  if (moved) return;
  if (startPin) {
    startPin.click();
    return;
  }
  closePop();
  if (adding)
    pinForm(
      Math.round(cx + (e.clientX - ox) / scale),
      Math.round(cy - (e.clientY - oy) / scale),
    );
};
$("#map").onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
};
mapArea.ondblclick = (e) => zoom(2, e.clientX, e.clientY);
const badge = (i, c) =>
  '<span class="badge" style="--c:' + c + '">' + icons[i] + "</span>";
const row = (p) =>
  '<button class="result" data-id="' +
  esc(p.id) +
  '">' +
  badge(p.icon, p.color) +
  "<span>" +
  esc(p.name) +
  '<span class="sub">' +
  esc(p.town) +
  " · " +
  esc(title(p.category)) +
  "</span></span>" +
  icons[found.has(p.id) ? "CircleCheck" : "ChevronRight"] +
  "</button>";
const btn = (a, t, c = "action") =>
  '<button class="' + c + '" data-act="' + a + '">' + iconify(t) + "</button>";
let beforeBrowse,
  limit = 80;
let quickIndex = -1,
  previousFilters;
function exitQuick() {
  if (quickIndex >= 0) {
    active = previousFilters;
    quickIndex = -1;
  }
}
function render() {
  version++;
  saved = new Set(state.saved);
  found = new Set(state.found);
  const quick = $("#quick");
  quick.innerHTML =
    tab || view || q.value.trim()
      ? btn("backMap", "@X Clear filter", "box")
      : [0, 1, 2]
          .map(
            (n) =>
              '<button style="--c:' +
              groups[n][2] +
              '" class="box" data-act="quick' +
              n +
              '" aria-pressed="' +
              (quickIndex === n) +
              '">' +
              icons[groups[n][1]] +
              ["Vehicles", "Watches", "Safes"][n] +
              (quickIndex === n ? icons.X : "") +
              "</button>",
          )
          .join("");
  document
    .querySelectorAll("#dock button")
    .forEach((b, i) => b.classList.toggle("on", tab === i));
  let words = q.value.trim().toLowerCase().split(/\s+/),
    search = !!q.value.trim();
  visible = all.filter(
    (p) =>
      (tab
        ? (tab === 1 ? saved : found).has(p.id)
        : (!state.hide || !found.has(p.id)) &&
          (search || active.has(p.category))) &&
      (!search ||
        words.every((w) =>
          w.startsWith("#") ? p.grid.toLowerCase() === w : p.query.includes(w),
        )),
  );
  $("#clear").innerHTML = search ? icons.X : "/";
  $("#tabs").innerHTML = [
    "@Compass Explore",
    "@Bookmark Saved",
    "@CircleCheck Found",
  ]
    .map((s, i) => btn("tab" + i, s, tab === i ? "on" : ""))
    .join("");
  let html = "";
  if (tab || search || view) {
    let rows = view
      ? visible.filter((p) => view.split(" ").includes(p.category))
      : visible;
    html =
      '<div class="heading">' +
      rows.length.toLocaleString() +
      " results " +
      btn("reset", "Clear filter", "") +
      "</div>" +
      rows.slice(0, limit).map(row).join("") +
      (rows.length > limit ? btn("more", "Show more") : "") +
      (!rows.length
        ? '<p class="empty">' +
          (search
            ? "Try a different name or area."
            : tab
              ? "Open a map pin to " +
                (tab === 1 ? "save it here." : "mark it as found.")
              : "No visible entries.") +
          "</p>"
        : "");
  } else {
    html =
      '<div class="heading">Hotspots ' +
      btn("toggleAll", active.size ? "Hide all" : "Show all", "") +
      "</div>";
    groups.forEach(([n, i, c, k], j) => {
      let cats = k.split(" "),
        num = cats.reduce((n, k) => n + (counts.get(k) || 0), 0);
      if (j === 8 && !num) return;
      html +=
        '<div class="row"><button data-act="list' +
        j +
        '">' +
        badge(i, c) +
        n +
        '<span class="count">' +
        num +
        "</span></button>" +
        toggle(
          "toggle" + j,
          cats.some((k) => active.has(k)),
          n,
        ) +
        "</div>";
    });
    html += btn(
      "categories",
      "@SlidersHorizontal All categories @ChevronRight",
      "more",
    );
  }
  if(!tab&&!view&&!search)html+=btn("print","@Download Print wall map @ChevronRight","more");
  $("#content").innerHTML = html;
  $("#progress").innerHTML =
    btn(
      "closeSide",
      "@Map View map · " + visible.length.toLocaleString(),
      "action primary mobile",
    ) +
    '<div class="line"><strong>Discovery progress</strong><span><b>' +
    state.found.length +
    "</b> / " +
    all.length.toLocaleString() +
    '</span></div><div class="track"><div style="width:' +
    (100 * state.found.length) / all.length +
    '%"></div></div>';
  draw();
}
function toggle(a, on, n) {
  return (
    '<button aria-label="' +
    esc(n) +
    '" role="switch" aria-checked="' +
    on +
    '" class="switch ' +
    (on ? "active" : "") +
    '" data-act="' +
    a +
    '"></button>'
  );
}
function reset() {
  if (view && beforeBrowse) active = beforeBrowse;
  tab = 0;
  view = "";
  q.value = "";
  limit = 80;
  render();
}
function closePop() {
  selected = null;
  popup.hidden = true;
  draw();
}
function head(t) {
  return (
    '<div class="line"><h2>' +
    esc(t) +
    "</h2>" +
    btn("close", "@X", "").replace("<button", '<button aria-label="Close"') +
    "</div>"
  );
}
function modal(t, html) {
  dialog.innerHTML = head(t) + html;
  if (!dialog.open) {
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}
function pop(t, html) {
  popup.innerHTML = head(t) + html;
  popup.hidden = false;
  popup.scrollTop = 0;
}
function detail(id, center = true) {
  let p = byId.get(id);
  if (!p) return;
  selected = id;
  side.classList.remove("open");
  dialog.close();
  if (center) {
    let s = Math.max(0.85, scale);
    focus(
      p.x + (mobile() ? 0 : Math.min(176, (W - 348) * 0.25)) / s,
      p.y - (mobile() ? H * 0.28 : 0) / s,
      s,
    );
  }
  pop(
    p.name,
    "<p>" +
      esc(title(p.category)) +
      " · Near " +
      esc(p.town) +
      "</p><p>" +
      (p.street ? "Nearby street · " + esc(p.street) + "<br>" : "") +
      (p.grid ? "Wall grid <strong>" + p.grid + "</strong> · " : "") +
      "X " +
      p.x +
      " &nbsp; Y " +
      p.y +
      "</p>" +
      (p.notes ? "<p>" + esc(p.notes) + "</p>" : "") +
      (p.tags?.length ? "<p>" + esc(p.tags.join(" · ")) + "</p>" : "") +
      (p.codes?.length
        ? '<div class="codes">Reported codes · may vary<br><b>' +
          esc(p.codes.join("  ·  ")) +
          "</b></div>"
        : "") +
      (p.category !== "personal"
        ? '<p><a href="https://www.gtabase.com/gta-6/map/#' +
          encodeURIComponent(id) +
          '" target="_blank" rel="noopener">Open GTABase guide ↗</a>' +
          (p.by ? " · " + esc(p.by) : "") +
          "</p>"
        : btn("delete", "@Trash2 Delete pin")) +
      '<div class="pair">' +
      btn(
        "saved",
        saved.has(id) ? "@Check Saved" : "@Bookmark Save",
        saved.has(id) ? "action savedBtn" : "action",
      ) +
      btn(
        "found",
        found.has(id) ? "@Undo2 Undo found" : "@CircleCheck Mark found",
        "action primary",
      ) +
      "</div>" +
      btn("nearby", "@LocateFixed Nearby hotspots") +
      (mobile() && (tab || view || q.value)
        ? btn("results", "@List Back to results")
        : ""),
  );
  popup.scrollTop = 0;
  draw();
}
function pinForm(x, y) {
  cancel();
  modal(
    "Add personal pin",
    "<form><p>Near " +
      esc(nearest(x, y).name) +
      " · " +
      x +
      ", " +
      y +
      '</p><input required maxlength="100" placeholder="Location name" autofocus><textarea maxlength="500" placeholder="Notes, access details or safe code"></textarea><button class="action primary">Save pin</button></form>',
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let name = $("form input").value.trim();
    if (!name) return;
    let id = "mine-" + Date.now();
    state.pins.push({
      id,
      name,
      x,
      y,
      category: "personal",
      notes: $("textarea").value,
    });
    state.saved.push(id);
    persist();
    index();
    active.add("personal");
    reset();
    detail(id);
  };
}
function cancel() {
  adding = false;
  draw();
  $("#banner").hidden = true;
  canvas.style.cursor = "";
}
function categories() {
  let scroll = dialog.scrollTop;
  modal(
    "All categories",
    '<input id="categorySearch" aria-label="Search categories" placeholder="Filter categories…"><div class="line">' +
      btn("none", "Clear all") +
      btn("every", "Select all") +
      "</div>" +
      types
        .map(
          (c, i) =>
            '<div class="row">' +
            btn(
              "browse" + i,
              esc(title(c)) +
                ' <span class="count">' +
                counts.get(c) +
                "</span>",
              "",
            ) +
            toggle("cat" + i, active.has(c), c) +
            "</div>",
        )
        .join(""),
  );
  dialog.scrollTop = scroll;
  const input = $("#categorySearch");
  input.oninput = () => {
    for (let el of dialog.querySelectorAll(".row"))
      el.hidden = !el.textContent
        .toLowerCase()
        .includes(input.value.toLowerCase().trim());
  };
}
function browse(k) {
  exitQuick();
  beforeBrowse = new Set(active);
  active = new Set(k.split(" "));
  view = k;
  q.value = "";
  tab = 0;
  limit = 80;
  dialog.close();
  render();
  $("#content").scrollTop = 0;
}
function switchCats(cats) {
  exitQuick();
  let off = cats.some((k) => active.has(k));
  cats.forEach((k) => (off ? active.delete(k) : active.add(k)));
  render();
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function layers() {
  modal(
    "Map layers",
    ["day", "labels", "hide"]
      .map(
        (k, i) =>
          '<div class="row line">' +
          ["Daytime map", "Town names", "Hide found locations"][i] +
          toggle(k, state[k], k) +
          "</div>",
      )
      .join("") + btn("default", "@RotateCcw Reset map filters"),
  );
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("button");
  if (!b) return;
  let { id, cluster, act: a } = b.dataset;
  if (id) return detail(id);
  if (cluster != null) {
    let c = clusters[+cluster];
    if (!c) return;
    if (c.list.length === 1) return detail(c.list[0].id);
    closePop();
    pop(
      c.list.length + " nearby",
      btn("closer", "@Plus Zoom to group") + '<div id="nearList"></div>',
    );
    let count = 0;
    function next() {
      let el = $("#nearList");
      el.querySelector("[data-act=next]")?.remove();
      el.insertAdjacentHTML(
        "beforeend",
        c.list
          .slice(count, count + 40)
          .map(row)
          .join(""),
      );
      count += 40;
      if (count < c.list.length) {
        el.insertAdjacentHTML("beforeend", btn("next", "Show more"));
        el.lastElementChild.onclick = next;
      }
    }
    next();
    popup.dataset.x = c.list[0].x;
    popup.dataset.y = c.list[0].y;
    popup.scrollTop = 0;
    return;
  }
  if (!a) return;
  let n = Number(a.match(/\d+/)?.[0]);
  if (a.startsWith("quick")) {
    closePop();
    if (quickIndex === n) exitQuick();
    else {
      if (quickIndex < 0) previousFilters = new Set(active);
      quickIndex = n;
      active = new Set(groups[n][3].split(" "));
    }
    render();
    return;
  }
  if (a.startsWith("tab")) {
    if (view && beforeBrowse) active = beforeBrowse;
    exitQuick();
    tab = n;
    view = "";
    q.value = "";
    limit = 80;
    render();
    return;
  }
  if (a.startsWith("list")) return browse(groups[n][3]);
  if (a === "toggleAll") {
    exitQuick();
    active = active.size ? new Set() : new Set([...types, "personal"]);
    return render();
  }
  if (a.startsWith("toggle")) return switchCats(groups[n][3].split(" "));
  if (a.startsWith("browse")) return browse(types[n]);
  if (/^cat\d/.test(a)) {
    switchCats([types[n]]);
    let on = active.has(types[n]);
    b.classList.toggle("active", on);
    b.setAttribute("aria-checked", on);
    return;
  }
  if (a === "none" || a === "every") {
    active = new Set(a === "none" ? [] : [...types, "personal"]);
    render();
    return categories();
  }
  if (a.startsWith("town")) {
    let p = towns[n];
    dialog.close();
    closePop();
    return focus(p.x, p.y, 0.45);
  }
  if (["day", "labels", "hide"].includes(a)) {
    state[a] = !state[a];
    persist();
    render();
    return layers();
  }
  if (["saved", "found"].includes(a)) {
    let s = state[a];
    if (s.includes(selected)) s.splice(s.indexOf(selected), 1);
    else s.push(selected);
    persist();
    render();
    return detail(selected, false);
  }
  switch (a) {
    case "jump": {
      let dist = (p) => (p.x - cx) ** 2 + (p.y - cy) ** 2;
      let best = visible.reduce((a, b) => (dist(a) < dist(b) ? a : b));
      return focus(best.x, best.y, Math.max(0.35, scale));
    }
    case "print": window.location.assign("print.html"); break;
    case "default":
      exitQuick();
      view = "";
      active = new Set(
        groups
          .slice(0, 5)
          .flatMap((g) => g[3].split(" "))
          .concat("personal"),
      );
      state.hide = false;
      persist();
      reset();
      dialog.close();
      break;
    case "results":
      closePop();
      side.classList.add("open");
      break;
    case "nearby": {
      let item = byId.get(selected),
        dist = (p) => Math.hypot(p.x - item.x, p.y - item.y);
      let near = all
        .filter(
          (p) =>
            p.id !== selected &&
            groupByType.has(p.category) &&
            !found.has(p.id),
        )
        .sort((a, b) => dist(a) - dist(b))
        .slice(0, 12);
      pop(
        "Nearby hotspots",
        "<p>Closest undiscovered finds to " +
          esc(item.name) +
          " across all hotspot types.</p>" +
          near.map(row).join(""),
      );
      popup.scrollTop = 0;
      break;
    }
    case "backMap":
      if (view && beforeBrowse) active = beforeBrowse;
      reset();
      closePop();
      break;
    case "dock0":
    case "dock1":
    case "dock2":
    case "menu":
      if (a === "menu" && q.value) {
        side.classList.add("open");
        q.focus();
        q.select();
        break;
      }
      if (view && beforeBrowse) active = beforeBrowse;
      exitQuick();
      closePop();
      cancel();
      tab = a === "menu" ? 0 : Number(a.slice(-1));
      view = "";
      q.value = "";
      limit = 80;
      render();
      side.classList.add("open");
      $("#content").scrollTop = 0;
      if (a === "menu") q.focus();
      break;
    case "closeSide":
      side.classList.remove("open");
      if (tab && !visible.length) reset();
      break;
    case "categories":
      categories();
      break;
    case "layers":
      layers();
      break;
    case "clear":
      q.value = "";
      q.focus();
      render();
      break;
    case "reset":
      if (view && beforeBrowse) active = beforeBrowse;
      reset();
      break;
    case "more":
      limit += 80;
      render();
      break;
    case "in":
      zoom(1.55);
      break;
    case "out":
      zoom(1 / 1.55);
      break;
    case "fit":
      fit();
      closePop();
      break;
    case "closer":
      focus(+popup.dataset.x, +popup.dataset.y, scale * 2.3);
      closePop();
      break;
    case "close":
      dialog.open ? dialog.close() : closePop();
      break;
    case "full":
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      break;
    case "regions":
      modal(
        "Jump to area",
        btn("world", "@Map All Leonida") +
          towns
            .map((p, i) => btn("town" + i, "@MapPin " + p.name, "result"))
            .join(""),
      );
      break;
    case "world":
      dialog.close();
      fit();
      closePop();
      break;
    case "cancel":
      cancel();
      break;
    case "add":
      closePop();
      adding = true;
      draw();
      canvas.style.cursor = "crosshair";
      $("#banner").hidden = false;
      $("#banner").innerHTML =
        "Tap the map to place your pin " + btn("cancel", "Cancel", "");
      break;
    case "delete":
      if (confirm("Delete this personal pin?")) {
        state.pins = state.pins.filter((p) => p.id !== selected);
        for (let k of ["saved", "found"])
          state[k] = state[k].filter((id) => id !== selected);
        closePop();
        persist();
        index();
        render();
      }
      break;
    case "info":
      modal(
        "Leonida Atlas",
        '<p>Independent GTA VI field guide · December 17, 2026</p><p>Select a category name to isolate it or use switches to combine layers. Enter a wall grid like #G7 safes to search one square. Search across categories with / or jump to an area using the compass. Numbered markers group nearby finds of any visible type.</p><p>Community reports from <a href="https://www.gtabase.com/gta-6/map/" target="_blank">GTABase</a>. Entries can overlap, change with updates or depend on mission progress. Nearby towns and streets are estimates. Coordinates use the GTABase grid.</p><p>Map tiles by <a href="https://gtadb.org/" target="_blank">gtadb.org and contributors</a> under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>, assembled and recolored here. Additional references include <a href="https://gtaculture.com/map/luxury-watches" target="_blank">GTA Culture</a> and <a href="https://gta6pocket.com/en/interactive-map/" target="_blank">GTA6Pocket</a>.</p><p>Personal data stays in this browser. The database export includes your pins and progress.</p>' +
          btn("export", "@Download Export database"),
      );
      break;
    case "export":
      download(
        "leonida.json",
        all.map(({ query, color, icon, ...p }) => ({
          ...p,
          found: found.has(p.id),
          saved: saved.has(p.id),
          source:
            p.category === "personal"
              ? null
              : "https://www.gtabase.com/gta-6/map/#" + p.id,
        })),
      );
      break;
  }
});
q.oninput = () => {
  if (view && beforeBrowse) active = beforeBrowse;
  exitQuick();
  view = "";
  limit = 80;
  render();
  $("#content").scrollTop = 0;
};
onkeydown = (e) => {
  if (dialog.open) return;
  if (e.key === "Escape") {
    closePop();
    cancel();
    reset();
    side.classList.remove("open");
    q.blur();
  } else if (e.key === "/" && e.target !== q) {
    e.preventDefault();
    side.classList.add("open");
    q.focus();
  } else if (e.key === "Enter" && e.target === q && visible.length)
    detail(visible[0].id);
};
window.addEventListener("online", draw);
onresize = resize;
resize();
render();
document.fonts.ready.then(draw);
dialog.addEventListener("click", (e) => {
  if (e.target !== dialog) return;
  let r = dialog.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    dialog.close();
});
