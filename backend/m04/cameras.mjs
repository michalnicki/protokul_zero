import { keys, picture } from "./places_photos.mjs";
const host = "https://api.zdiz.gdynia.pl";
const tv = "https://www.gdansk.pl/tv/";
const windy =
  "https://api.windy.com/webcams/api/v3/webcams?nearby=54.45,18.55,35&limit=50&include=categories,images,location,player,urls";
// Public landmarks, not surveyed positions of individual lenses.
const gdansk = {
  4136: ["Wrzeszcz", 54.381, 18.605],
  3921: ["Plac Solidarności / ECS", 54.36, 18.649],
  3243: ["Plaża Brzeźno", 54.411, 18.626],
  3269: ["Plaża Stogi", 54.374, 18.732],
  3294: ["Plaża Jelitkowo", 54.424, 18.598],
  6165: ["ZOO Oliwa", 54.41, 18.532],
  6119: ["Marina / Wyspa Spichrzów", 54.348, 18.661],
  4132: ["Długi Targ", 54.349, 18.654],
  4133: ["Kładka przez Motławę", 54.351, 18.658],
  4134: ["Plaża Brzeźno", 54.411, 18.626],
  4135: ["Plaża Stogi", 54.374, 18.732],
  4139: ["Górki Zachodnie", 54.365, 18.779],
  4149: ["Molo", 54.447, 18.573, "Sopot"],
  4148: ["Teatr Szekspirowski", 54.348, 18.648],
  4151: ["Skwer Kościuszki", 54.519, 18.547, "Gdynia"],
  4150: ["Marina", 54.516, 18.552, "Gdynia"],
};
export function parseTV(html) {
  const videos = new Map();
  for (const [, slug, id] of html.matchAll(
    /href\s*=\s*["'](?:https?:\/\/(?:www\.)?gdansk\.pl)?(?:\/tv\/)?([^"'/?#]*?),v,(\d+)(?=["'?#/])/gi,
  )) {
    if (gdansk[id] || /kamer[a-y]|widok-na/i.test(slug)) videos.set(id, slug);
  }
  const fallback = !videos.size;
  if (fallback)
    for (const id of ["4136", "3921", "3243", "3269", "3294"])
      videos.set(id, "");
  return [...videos].map(([id, slug]) => {
    const [name, lat, lng, city = "Gdańsk"] = gdansk[id] || [
      slug.replaceAll("-", " ").slice(0, 120),
    ];
    return {
      id,
      city,
      name,
      source: "gdansk",
      type: "video_embed",
      lat,
      lng,
      fallback,
      embedUrl: tv + "embed-player," + id,
    };
  });
}
export function parseTristar(json) {
  return (json.cameras ?? json.features ?? json).flatMap((item) => {
    const p = item.properties || item;
    const [lng, lat] = (item.geometry || p.location)?.coordinates || [];
    const id = String(p.cameraId ?? p.id ?? item.id);
    if (!/^\d+$/.test(id) || !Number.isFinite(lat) || !Number.isFinite(lng))
      return [];
    return [
      {
        id,
        name: String(p.name || "TRISTAR " + id),
        source: "tristar",
        city: "Gdynia",
        lat,
        lng,
        type: "frame",
        frameUrl: "/api/cameras/public/tristar/" + id + "/frame",
      },
    ];
  });
}
function parseWindy(data, secret) {
  return (data.webcams || []).flatMap((w) => {
    const { latitude: lat, longitude: lng, city } = w.location || {};
    const id = String(w.webcamId);
    if (!/^\d+$/.test(id) || !Number.isFinite(lat) || !Number.isFinite(lng))
      return [];
    const embedUrl = [w.player?.live, w.player?.day, w.player?.month].find(
      (u) =>
        typeof u === "string" &&
        u.startsWith("https://webcams.windy.com/") &&
        !u.includes(secret),
    );
    if (!embedUrl) return [];
    const item = {
      id,
      source: "windy",
      type: "video_embed",
      city: city || "Okolice",
      name: w.title || "Windy " + id,
      lat,
      lng,
      embedUrl,
      timelapse: embedUrl !== w.player.live,
    };
    return JSON.stringify(item).includes(secret) ? [] : [item];
  });
}
export function createCameras({
  request = fetch,
  auth = keys(),
  clock = Date.now,
} = {}) {
  const cache = new Map();
  function cached(key, seconds, fn) {
    const old = cache.get(key);
    if (old?.until > clock()) return old.pending;
    const pending = fn().catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, { pending, until: clock() + seconds * 1000 });
    return pending;
  }
  async function get(url, headers) {
    const response = await request(url, {
      headers,
      signal: AbortSignal.timeout(7500),
      redirect: "error",
    });
    if (!response.ok) throw Error("Offline");
    return response;
  }
  const sources = {
    tristar: () =>
      cached("tristar", 900, async () =>
        parseTristar(await (await get(host + "/ri/rest/cameras")).json()),
      ),
    gdansk: () =>
      cached("gdansk", 21600, async () =>
        parseTV(await (await get(tv + "kamery")).text()),
      ),
    windy: () =>
      !auth.windy
        ? []
        : cached("windy", 480, async () =>
            parseWindy(
              await (
                await get(windy, { "x-windy-api-key": auth.windy })
              ).json(),
              auth.windy,
            ),
          ),
  };
  async function list(q = new URLSearchParams()) {
    const source = q.get("source")?.toLowerCase(),
      city = q.get("city")?.toLowerCase();
    const offline = [];
    const groups = await Promise.all(
      Object.entries(sources).map(async ([name, fn]) => {
        if (source && name !== source) return [];
        try {
          return await fn();
        } catch {
          offline.push(name);
          return name === "gdansk" ? parseTV("") : [];
        }
      }),
    );
    return {
      cameras: groups
        .flat()
        .filter((x) => !city || x.city.toLowerCase() === city),
      offline,
    };
  }
  async function frame(id) {
    try {
      if (!(await sources.tristar()).some((c) => c.id === id)) return null;
      return await cached("frame:" + id, 60, async () => {
        const r = await get(host + "/ri/rest/camera_image_data?cameraId=" + id);
        const raw = await r.text();
        if (!raw.trim()) return null;
        const data = JSON.parse(raw);
        const rows = Array.isArray(data)
          ? data
          : (data.cameraImageData ?? data.images ?? [data]);
        const latest = rows
          .filter(
            (x) =>
              x &&
              (!x.cameraId || String(x.cameraId) === id) &&
              /^\/ri\/camera\/images\/\d+$/.test(x.imageUrl),
          )
          .sort(
            (a, b) =>
              String(b.insertTime || "").localeCompare(a.insertTime || "") ||
              b.id - a.id,
          )[0];
        if (!latest) return null;
        const pic = await picture(await get(host + latest.imageUrl));
        if (pic)
          pic.credit = {
            author: "TRISTAR · ZDiZ Gdynia",
            capturedAt: latest.insertTime,
          };
        return pic;
      });
    } catch {
      return null;
    }
  }
  return { list, frame };
}
