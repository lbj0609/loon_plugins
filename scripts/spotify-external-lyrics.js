/*
 * Spotify External Lyrics for Loon
 * Source: https://lrclib.net
 *
 * Intercepts Spotify's color-lyrics response, resolves track metadata through
 * Spotify oEmbed, searches LRCLIB, and converts LRC into Spotify's line format.
 * On any lookup/parse failure, the original Spotify response is returned.
 */

const originalBody = $response.body;
const requestUrl = $request.url;

function finish(body) {
  $done({ body: body });
}

function safeJson(text) {
  try { return JSON.parse(text); } catch (_) { return null; }
}

function get(url, callback) {
  $httpClient.get({
    url: url,
    headers: {
      "User-Agent": "Loon Spotify External Lyrics",
      "Accept": "application/json"
    }
  }, function (error, response, body) {
    if (error || !response || response.status < 200 || response.status >= 300 || !body) {
      callback(error || new Error("HTTP request failed"));
      return;
    }
    callback(null, body, response);
  });
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\\([^)]*\\)/g, "")
    .replace(/[^\\p{L}\\p{N}]+/gu, " ")
    .trim()
    .replace(/\\s+/g, " ");
}

function parseLrc(lrc) {
  const lines = [];
  const re = /^\\s*\\[(\\d{1,2}):(\\d{2})(?:[.:](\\d{1,3}))?\\](.*)$/;
  String(lrc || "").split(/\\r?\\n/).forEach(function (line) {
    const match = line.match(re);
    if (!match) return;
    const fraction = match[3] || "0";
    const millis = fraction.length === 3 ? Number(fraction) :
      fraction.length === 2 ? Number(fraction) * 10 : Number(fraction) * 100;
    const start = (Number(match[1]) * 60 + Number(match[2])) * 1000 + millis;
    const words = (match[4] || "").trim();
    if (!words) return;
    lines.push({ startTimeMs: String(start), words: words, syllables: [] });
  });
  lines.sort(function (a, b) { return Number(a.startTimeMs) - Number(b.startTimeMs); });
  return lines;
}

function makeSpotifyResponse(lines, language) {
  return JSON.stringify({
    lyrics: {
      syncType: "LINE_SYNCED",
      lines: lines,
      provider: "LRCLIB",
      providerLyricsId: "lrclib",
      language: language || "und",
      isRtl: false,
      alternatives: []
    }
  });
}

function chooseResult(results, title, artist) {
  if (!Array.isArray(results)) return null;
  const wantedTitle = normalize(title);
  const wantedArtist = normalize(artist);
  let best = null;
  let bestScore = -1;
  results.forEach(function (item) {
    const resultTitle = normalize(item.trackName);
    const resultArtist = normalize(item.artistName);
    let score = 0;
    if (resultTitle === wantedTitle) score += 5;
    else if (resultTitle && wantedTitle && (resultTitle.indexOf(wantedTitle) >= 0 || wantedTitle.indexOf(resultTitle) >= 0)) score += 2;
    if (resultArtist === wantedArtist) score += 5;
    else if (resultArtist && wantedArtist && (resultArtist.indexOf(wantedArtist) >= 0 || wantedArtist.indexOf(resultArtist) >= 0)) score += 2;
    if (item.syncedLyrics) score += 2;
    if (score > bestScore) { bestScore = score; best = item; }
  });
  return bestScore >= 7 ? best : null;
}

const idMatch = requestUrl.match(/\\/color-lyrics\\/v2\\/track\\/([a-zA-Z0-9]+)/);
if (!idMatch) {
  finish(originalBody);
} else {
  const trackId = idMatch[1];
  const oembedUrl = "https://open.spotify.com/oembed?url=" +
    encodeURIComponent("https://open.spotify.com/track/" + trackId);

  get(oembedUrl, function (metaError, metaBody) {
    if (metaError) { finish(originalBody); return; }
    const meta = safeJson(metaBody);
    if (!meta || !meta.title || !meta.author_name) { finish(originalBody); return; }

    const query = encodeURIComponent(meta.title + " " + meta.author_name);
    get("https://lrclib.net/api/search?q=" + query, function (searchError, searchBody) {
      if (searchError) { finish(originalBody); return; }
      const results = safeJson(searchBody);
      const match = chooseResult(results, meta.title, meta.author_name);
      if (!match) { finish(originalBody); return; }

      const lrc = match.syncedLyrics || "";
      const lines = parseLrc(lrc);
      if (lines.length < 2) { finish(originalBody); return; }

      finish(makeSpotifyResponse(lines, match.language));
    });
  });
}
