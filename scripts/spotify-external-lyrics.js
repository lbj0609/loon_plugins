/*
 * Spotify External Lyrics for Loon
 * Provider: LRCLIB
 *
 * Safety rules:
 * - Only handle the exact Spotify track lyrics JSON endpoint.
 * - Never touch image/other formats or non-JSON responses.
 * - Keep the original Spotify response unless every lookup and validation succeeds.
 * - Preserve the original response envelope and replace only its lyrics payload.
 */

const originalBody = $response.body;
const requestUrl = ($request && $request.url) || "";
let finished = false;

function finish(body) {
  if (finished) return;
  finished = true;
  $done({ body: body == null ? originalBody : body });
}

function safeJson(value) {
  try {
    return typeof value === "string" ? JSON.parse(value) : null;
  } catch (_) {
    return null;
  }
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function get(url, callback) {
  try {
    $httpClient.get({
      url: url,
      timeout: 5,
      headers: {
        "User-Agent": "Loon Spotify External Lyrics",
        "Accept": "application/json"
      }
    }, function (error, response, body) {
      if (error || !response || response.status < 200 ||
          response.status >= 300 || !body) {
        callback(error || new Error("HTTP request failed"));
        return;
      }
      callback(null, body);
    });
  } catch (error) {
    callback(error);
  }
}

function parseLrc(lrc) {
  const output = [];
  let offset = 0;
  const source = String(lrc || "").replace(/\r/g, "").split("\n");
  const timeTag = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  source.forEach(function (line) {
    const offsetMatch = line.match(/^\[offset:([+-]?\d+)\]/i);
    if (offsetMatch) {
      offset = Number(offsetMatch[1]) || 0;
      return;
    }

    const tags = [];
    let match;
    timeTag.lastIndex = 0;
    while ((match = timeTag.exec(line)) !== null) {
      const fraction = match[3] || "0";
      const millis = fraction.length === 3 ? Number(fraction) :
        fraction.length === 2 ? Number(fraction) * 10 : Number(fraction) * 100;
      tags.push(Math.max(0,
        (Number(match[1]) * 60 + Number(match[2])) * 1000 + millis + offset
      ));
    }

    if (!tags.length) return;
    const words = line.replace(timeTag, "").replace(/\[[^\]]*\]/g, "").trim();
    if (!words) return;

    tags.forEach(function (start) {
      output.push({
        startTimeMs: String(start),
        words: words,
        syllables: []
      });
    });
  });

  output.sort(function (a, b) {
    return Number(a.startTimeMs) - Number(b.startTimeMs);
  });
  return output;
}

function chooseResult(results, title, artist) {
  if (!Array.isArray(results)) return null;
  const wantedTitle = normalize(title);
  const wantedArtist = normalize(artist);
  if (!wantedTitle || !wantedArtist) return null;

  for (let i = 0; i < results.length; i++) {
    const item = results[i] || {};
    if (normalize(item.trackName) === wantedTitle &&
        normalize(item.artistName) === wantedArtist &&
        item.syncedLyrics) {
      return item;
    }
  }
  return null;
}

function handle() {
  // Match only /track/{22-char-id}?format=json...; excludes /image and other formats.
  const endpoint = requestUrl.match(
    /^https:\/\/(?:spclient\.wg|[\w-]+-spclient)\.spotify\.com(?::443)?\/color-lyrics\/v2\/track\/([A-Za-z0-9]{22})(?:\?([^#]*))?$/
  );
  if (!endpoint || !/(?:^|&)format=json(?:&|$)/.test(endpoint[2] || "")) {
    finish(originalBody);
    return;
  }

  const original = safeJson(originalBody);
  if (!original || !original.lyrics || typeof original.lyrics !== "object") {
    finish(originalBody);
    return;
  }

  const trackId = endpoint[1];
  const oembedUrl = "https://open.spotify.com/oembed?url=" +
    encodeURIComponent("https://open.spotify.com/track/" + trackId);

  get(oembedUrl, function (metaError, metaBody) {
    try {
      if (metaError) { finish(originalBody); return; }
      const meta = safeJson(metaBody);
      if (!meta || !meta.title || !meta.author_name) {
        finish(originalBody);
        return;
      }

      const query = encodeURIComponent(meta.title + " " + meta.author_name);
      get("https://lrclib.net/api/search?q=" + query, function (searchError, searchBody) {
        try {
          if (searchError) { finish(originalBody); return; }
          const results = safeJson(searchBody);
          const item = chooseResult(results, meta.title, meta.author_name);
          if (!item) { finish(originalBody); return; }

          const lines = parseLrc(item.syncedLyrics);
          if (lines.length < 2) { finish(originalBody); return; }

          // Replace only lyrics; retain Spotify's original top-level response fields.
          original.lyrics = {
            syncType: "LINE_SYNCED",
            lines: lines,
            provider: "LRCLIB",
            providerLyricsId: String(item.id || "lrclib"),
            language: item.language || "und",
            isRtl: false,
            alternatives: []
          };
          finish(JSON.stringify(original));
        } catch (_) {
          finish(originalBody);
        }
      });
    } catch (_) {
      finish(originalBody);
    }
  });
}

try {
  handle();
} catch (_) {
  finish(originalBody);
}
