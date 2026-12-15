"use strict";

// 编号只用于展示。重新排歌后，已有的收藏与点歌仍跟随原歌名。
function parseSongs(source) {
  const byTitle = new Map();
  for (const row of source.trim().split(/\r?\n/)) {
    const [title, ...syllables] = row.trim().split(/\s+/);
    if (!title || byTitle.has(title)) continue;
    const id = byTitle.size + 1;
    byTitle.set(title, {
      id, title, syllables, number: String(id).padStart(3, "0"),
      pinyin: syllables.join("").toLowerCase(),
      initials: syllables.map(word => word[0]).join("").toLowerCase()
    });
  }
  return [...byTitle.values()];
}

function searchSongs(songs, query) {
  const term = query.toLowerCase().replace(/[\s《》]/g, "");
  if (/^\d+$/.test(term)) return songs.filter(song => song.id === Number(term));
  if (!term) return songs;
  const matches = songs.filter(song => song.title.includes(term) ||
    song.pinyin.includes(term) || song.initials.startsWith(term));
  const exact = s => s.title === term || s.pinyin === term || s.initials === term;
  return matches.sort((a,b) => Number(exact(b)) - Number(exact(a)));
}

function restoreSession(saved, songs) {
  const valid = new Set(songs.map(song => song.title));
  const list = key => Array.isArray(saved?.[key])
    ? [...new Set(saved[key].filter(title => valid.has(title)))] : [];
  const sung = list("sung");
  return {
    favorites: list("favorites"),
    queue: list("queue").filter(title => !sung.includes(title)),
    sung, drawn: list("drawn"),
    sound: saved?.sound === true,
    challenges: Object.fromEntries([...list("queue"), ...sung]
      .filter(title => typeof saved?.challenges?.[title] === "string")
      .map(title => [title, saved.challenges[title]])),
    pace: [0.5, 1, 2].includes(saved?.pace) ? saved.pace : 1
  };
}

function available(songs, session) {
  const used = new Set([...session.queue, ...session.sung]);
  return songs.filter(song => !used.has(song.title));
}

function sample(pool, size = 1) {
  const candidates = pool.slice();
  const result = [];
  while (result.length < size && candidates.length) {
    const i = Math.floor(Math.random() * candidates.length);
    result.push(candidates.splice(i, 1)[0]);
  }
  return result;
}
