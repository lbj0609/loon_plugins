/*
 * Spotify External Lyrics for Loon
 * Providers: NetEase Cloud Music (primary), QQ Music (fallback)
 *
 * Safety:
 * - Only handle the exact Spotify track lyrics JSON endpoint.
 * - Never touch image/other formats or non-JSON responses.
 * - Keep Spotify's original response unless a verified external synced lyric is found.
 * - Replace only the lyrics object; preserve the original response envelope.
 */

let originalBody = null;
try {
  originalBody = $response.body;
} catch (_) {
  // A body decoding error must not prevent the original Spotify response from passing through.
}
const requestUrl = ($request && $request.url) || "";
let finished = false;

function log(message) {
  try { console.log("[Spotify External Lyrics] " + message); } catch (_) {}
}

function finish(body) {
  if (finished) return;
  finished = true;
  // No replacement body means pass the untouched Spotify response through.
  // Never write $response.body back: Loon may fail to UTF-8-decode binary/compressed bodies.
  if (body == null) {
    $done({});
    return;
  }
  $done({ body: body });
}

function safeJson(value) {
  try { return typeof value === "string" ? JSON.parse(value) : null; }
  catch (_) { return null; }
}

function decodeJsonString(value) {
  try { return JSON.parse('"' + value + '"'); }
  catch (_) { return value; }
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/（[^）]*）/g, " ")
    .replace(/【[^】]*】/g, " ")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function get(url, callback, extraHeaders) {
  try {
    const headers = {
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
      "Accept": "application/json, text/plain, */*"
    };
    if (extraHeaders) {
      Object.keys(extraHeaders).forEach(function (key) {
        headers[key] = extraHeaders[key];
      });
    }
    $httpClient.get({ url: url, timeout: 6, headers: headers },
      function (error, response, body) {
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
        (Number(match[1]) * 60 + Number(match[2])) * 1000 + millis + offset));
    }
    if (!tags.length) return;
    const words = line.replace(timeTag, "").replace(/\[[^\]]*\]/g, "").trim();
    if (!words) return;
    tags.forEach(function (start) {
      output.push({ startTimeMs: String(start), words: words, syllables: [] });
    });
  });

  output.sort(function (a, b) {
    return Number(a.startTimeMs) - Number(b.startTimeMs);
  });
  return output;
}

function artistsOf(song, provider) {
  let list = [];
  if (provider === "netease") {
    list = song.artists || song.ar || [];
  } else {
    list = song.singer || song.singers || [];
  }
  return list.map(function (item) {
    return typeof item === "string" ? item : (item.name || item.title || "");
  }).filter(Boolean);
}

function exactSong(song, provider, title, artist) {
  const songTitle = provider === "netease" ?
    (song.name || song.songName || "") : (song.songname || song.name || "");
  const wantedTitle = normalize(title);
  const actualTitle = normalize(songTitle);
  if (!wantedTitle || actualTitle !== wantedTitle) return false;

  const names = artistsOf(song, provider);
  if (!names.length) return false;
  const wantedArtist = normalize(artist);
  const actualArtists = names.map(normalize);
  return actualArtists.join(" ") === wantedArtist ||
    actualArtists[0] === wantedArtist ||
    normalize(names.join(" ")) === wantedArtist;
}

function extractSpotifyArtist(html) {
  if (!html) return "";
  // Spotify's embed page carries track metadata; oEmbed itself only guarantees title.
  let match = html.match(/"artists"\s*:\s*\[\s*\{[^}]*?"name"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (match && match[1]) return decodeJsonString(match[1]);

  match = html.match(/<meta[^>]+(?:name|property)=["']og:description["'][^>]+content=["']([^"']*)["']/i);
  if (match && match[1]) {
    const description = match[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    const parts = description.split(/[·|•]/).map(function (s) { return s.trim(); });
    if (parts.length > 1) return parts[0];
  }
  return "";
}

function findNeteaseSong(data, title, artist) {
  const songs = data && data.result && data.result.songs;
  if (!Array.isArray(songs)) return null;
  for (let i = 0; i < songs.length; i++) {
    if (exactSong(songs[i], "netease", title, artist) && songs[i].id) return songs[i];
  }
  return null;
}

function findQQSong(data, title, artist) {
  const root = data && data["music.search.SearchCgiService"];
  const songs = root && root.data && root.data.body && root.data.body.song &&
    root.data.body.song.list;
  if (!Array.isArray(songs)) return null;
  for (let i = 0; i < songs.length; i++) {
    if (exactSong(songs[i], "qq", title, artist) && songs[i].songmid) return songs[i];
  }
  return null;
}

function installLyrics(original, lrc, provider, id, language) {
  const lines = parseLrc(lrc);
  if (lines.length < 2) return false;
  original.lyrics = {
    syncType: "LINE_SYNCED",
    lines: lines,
    provider: provider,
    providerLyricsId: String(id || provider),
    language: language || "und",
    isRtl: false,
    alternatives: []
  };
  finish(JSON.stringify(original));
  log("使用 " + provider + " 同步歌词，共 " + lines.length + " 行");
  return true;
}

function tryQQ(title, artist, original) {
  log("网易云未命中，开始 QQ 音乐兜底");
  const payload = {
    "music.search.SearchCgiService": {
      module: "music.search.SearchCgiService",
      method: "DoSearchForQQMusicDesktop",
      param: { search_type: 0, query: title + " " + artist, page_num: 1, num_per_page: 10 }
    }
  };
  const searchUrl = "https://u.y.qq.com/cgi-bin/musicu.fcg?data=" +
    encodeURIComponent(JSON.stringify(payload));
  get(searchUrl, function (error, body) {
    if (error) { log("QQ 搜索请求失败"); finish(); return; }
    const data = safeJson(body);
    const song = findQQSong(data, title, artist);
    if (!song) { log("QQ 未找到精确匹配歌曲"); finish(); return; }

    const lyricUrl = "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg" +
      "?format=json&nobase64=1&songmid=" + encodeURIComponent(song.songmid) +
      "&songid=" + encodeURIComponent(song.songid || "");
    get(lyricUrl, function (lyricError, lyricBody) {
      if (lyricError) { log("QQ 歌词请求失败"); finish(); return; }
      let lyricData = safeJson(lyricBody);
      if (!lyricData) {
        const jsonp = lyricBody.match(/^[^(]*\(([\s\S]*)\)\s*;?$/);
        if (jsonp) lyricData = safeJson(jsonp[1]);
      }
      const lyric = lyricData && (lyricData.lyric || lyricData.data && lyricData.data.lyric);
      if (!lyric || !installLyrics(original, lyric, "QQ Music",
          song.songmid || song.songid, "und")) {
        log("QQ 未返回可用同步歌词");
        finish();
      }
    }, { "Referer": "https://y.qq.com/" });
  }, { "Referer": "https://y.qq.com/" });
}

function tryNetease(title, artist, original) {
  log("开始网易云音乐搜索");
  const searchUrl = "https://music.163.com/api/search/get?type=1&limit=10&s=" +
    encodeURIComponent(title + " " + artist);
  get(searchUrl, function (error, body) {
    if (error) { log("网易云搜索请求失败"); tryQQ(title, artist, original); return; }
    const data = safeJson(body);
    const song = findNeteaseSong(data, title, artist);
    if (!song) { log("网易云未找到精确匹配歌曲"); tryQQ(title, artist, original); return; }

    const lyricUrl = "https://music.163.com/api/song/lyric?id=" +
      encodeURIComponent(song.id) + "&lv=-1&tv=-1";
    get(lyricUrl, function (lyricError, lyricBody) {
      if (!lyricError) {
        const lyricData = safeJson(lyricBody);
        const lyric = lyricData && lyricData.lrc && lyricData.lrc.lyric;
        if (lyric && installLyrics(original, lyric, "NetEase Cloud Music",
            song.id, "und")) return;
      }
      log("网易云歌词不可用，尝试 QQ 音乐");
      tryQQ(title, artist, original);
    }, { "Referer": "https://music.163.com/" });
  }, { "Referer": "https://music.163.com/" });
}

function handle() {
  const endpoint = requestUrl.match(
    /^https:\/\/(?:spclient\.wg|[\w-]+-spclient)\.spotify\.com(?::443)?\/color-lyrics\/v2\/track\/([A-Za-z0-9]{22})(?:\?([^#]*))?$/
  );
  if (!endpoint) {
    log("脚本已触发，但 URL 不符合 track 歌词路径：" + requestUrl);
    finish();
    return;
  }
  log("已捕获 Spotify track 歌词请求：" + requestUrl);

  const original = safeJson(originalBody);
  if (!original || !original.lyrics || typeof original.lyrics !== "object") {
    log("Spotify 响应正文无法安全解析为歌词 JSON，原样透传官方响应");
    finish();
    return;
  }

  const trackId = endpoint[1];
  const oembedUrl = "https://open.spotify.com/oembed?url=" +
    encodeURIComponent("https://open.spotify.com/track/" + trackId);

  get(oembedUrl, function (metaError, metaBody) {
    if (metaError) { log("Spotify oEmbed 请求失败"); finish(); return; }
    const meta = safeJson(metaBody);
    if (!meta || !meta.title) {
      log("Spotify oEmbed 未返回曲名");
      finish();
      return;
    }

    const embedUrl = "https://open.spotify.com/embed/track/" + trackId;
    get(embedUrl, function (embedError, embedBody) {
      const artist = !embedError ? extractSpotifyArtist(embedBody) : "";
      if (!artist) {
        log("无法从 Spotify 曲目页提取艺人，安全放弃外部替换");
        finish();
        return;
      }
      log("识别歌曲：" + meta.title + " - " + artist);
      tryNetease(meta.title, artist, original);
    }, { "Referer": "https://open.spotify.com/" });
  });
}

try {
  handle();
} catch (error) {
  log("脚本异常，保留 Spotify 原始歌词");
  finish();
}
