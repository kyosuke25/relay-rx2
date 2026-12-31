  function cross(v) {
    $("#cross").value = $("#touchCross").value = v;
    decks.forEach((d, i) =>
      d.gain.gain.setTargetAtTime(
        Math.abs(Math.cos(((v / 100 - i) * Math.PI) / 2)),
        ctx.currentTime,
        0.02,
      ),
    );
  }
  cross(50);
  $("#cross").oninput = (e) => {
    manual();
    cross(+e.target.value);
  };
  const compact = matchMedia("(max-width: 800px)");
  const panel = (name) => {
    $("main").dataset.panel = name;
    for (const b of all("#dock nav button"))
      b.setAttribute("aria-pressed", String(b.dataset.tab === name));
    if (compact.matches) {
      const target = name === "library" ? $("#library") : $("#scope");
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  };
  for (const b of all("#dock nav button"))
    b.onclick = () => panel(b.dataset.tab);
  all(".quick button").forEach(
    (b, i) => (b.onclick = () => decks[i].q(".play").click()),
  );
  $("#touchCross").oninput = $("#cross").oninput;
  $("#touchCross").ondblclick = $("#cross").ondblclick;
  $("#touchMaster").oninput = (e) => {
    $("#master").value = e.target.value;
    $("#master").oninput();
  };
  $("#master").addEventListener(
    "input",
    (e) => ($("#touchMaster").value = e.target.value),
  );
  let active = 0,
    queue = [],
    cursor = 0;
  function manual() {
    auto = false;
    fade = null;
    $("#auto").classList.remove("on");
    $("#auto").textContent = "✦　AUTO MIX";
  }
  $("#auto").onclick = () => {
    if (auto) {
      manual();
      decks.forEach((d) => d.stop());
      cross(50);
      return;
    }
    queue = playlist().filter((t) => t.buf && t.dur > 1);
    if (!order.length && queue.filter((t) => !t.demo).length >= 2)
      queue = queue.filter((t) => !t.demo);
    if (queue.length < 2) {
      statusText("Auto Mixには1秒以上の音源が2曲必要です");
      return;
    }
    decks.forEach((d, i) => d.load(queue[i]));
    active = cursor = 0;
    cross(0);
    decks[0].play();
    auto = true;
    $("#auto").classList.add("on");
    $("#auto").textContent = "■　STOP MIX";
    render();
  };
  setInterval(() => {
    if (!auto) return;
    let a = decks[active],
      b = decks[1 - active],
      now = ctx.currentTime;
    if (!fade) {
      let bpm = a.t.bpm * a.rate,
        period = 60 / bpm,
        remain = (a.t.dur - a.pos()) / a.rate;
      let length = Math.min(
        16 * period,
        (a.t.dur / a.rate) * 0.4,
        b.t.dur * 0.28,
      );
      if (a.src && (a.reportFrame == null || remain > length + period)) return;
      b.speed(bpm / b.t.bpm);
      let phase =
        ((((a.pos() - a.t.beat) / a.rate) % period) + period) % period;
      b.offset = (b.t.beat + phase * b.rate) % (60 / b.t.bpm);
      b.play(a.src ? a.reportFrame : undefined);
      fade = { start: now, length: Math.min(length, remain) };
    }
    let x = Math.min(1, (now - fade.start) / Math.max(0.05, fade.length));
    cross((active ? 1 - x : x) * 100);
    if (x >= 1) {
      a.stop();
      active = 1 - active;
      cursor = (cursor + 1) % queue.length;
      a.load(queue[(cursor + 1) % queue.length]);
      fade = null;
      render();
    }
  }, 25);
  const lightShow = createStage(decks);
  function frame() {
    lightShow();
    if (!document.body.classList.contains("floor")) decks.forEach((d) => d.draw());
    requestAnimationFrame(frame);
  }
  frame();
  const statusText = (s) => ($("#status").textContent = s);
  const normal = (s) =>
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\(official[^)]*\)|\[official[^\]]*\]/g, "")
      .replace(/[^\p{L}\p{N}]/gu, "");
  function match(row) {
    if (row.file) return row.file;
    const key = normal(row.name);
    let matches = tracks.filter((t) => normal(t.name) === key);
    if (!matches.length && key.length > 3)
      matches = tracks.filter((t) => {
        let n = normal(t.name);
        return n.length > 3 && (n.includes(key) || key.includes(n));
      });
    return matches.length === 1 ? matches[0] : row;
  }
  function playlist() {
    return order.length ? order.map(match) : tracks;
  }
  function render() {
    const list = $("#list");
    list.replaceChildren();
    const arr = playlist();
    $("#count").textContent = arr.length + " TRACKS";
    if (order.length) {
      let back = document.createElement("button");
      back.textContent = "全音源に戻る";
      back.onclick = () => {
        order = [];
        render();
      };
      list.append(back);
      let a = document.createElement("a");
      a.href = originUrl;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.style = "margin-left:16px;color:inherit";
      a.innerHTML = originUrl.includes("spotify.com")
        ? '<svg width="24" style="vertical-align:middle" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>Spotify</title><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg> Spotify で開く'
        : "YouTube で開く";
      list.append(a);
      statusText(
        arr.filter((t) => t.buf).length +
          " / " +
          arr.length +
          " 曲に音源あり。Auto Mixは音源のある曲だけを順番に再生します。",
      );
    } else
      statusText(
        "A / B で曲をセット　·　波形で移動　·　円盤を回してスクラッチ　·　EQは上下にドラッグ、ダブルクリックでリセット",
      );
    arr.forEach((t, i) => {
      let r = document.createElement("div");
      r.className = "row";
      r.innerHTML =
        '<small class="muted hide"></small><div class="cover ' +
        (i % 2 ? "b" : "a") +
        '"></div><strong></strong><span class="push mono muted hide"></span>';
      r.firstChild.textContent = String(i + 1).padStart(2, "0");
      r.querySelector("strong").textContent = order[i]?.name || t.name;
      r.querySelector("span").textContent = t.buf
        ? t.bpm.toFixed(1) + " BPM　 " + fmt(t.dur)
        : "未照合";
      if (order.length) {
        let s = document.createElement("select");
        s.style.maxWidth = "25%";
        s.style.marginLeft = "auto";
        s.add(new Option("音源を選択", ""));
        tracks.forEach((f, j) => s.add(new Option(f.name, j, false, f === t)));
        s.onchange = () => {
          order[i].file = tracks[s.value];
          render();
        };
        r.append(s);
      }
      decks.forEach((d) => {
        let b = document.createElement("button");
        b.textContent = d.id;
        b.disabled = !t.buf;
        b.className = d.id.toLowerCase() + (d.t === t ? " selected" : "");
        b.onclick = () => {
          manual();
          d.load(t);
          render();
          if (compact.matches) panel(d.id.toLowerCase());
        };
        r.append(b);
      });
      list.append(r);
    });
  }
  $("#add").onclick = () => $("#files").click();
  async function add(files, demoTrack = false) {
    let added = [],
      failed = [];
    for (let f of files) {
      statusText("解析中　" + f.name);
      try {
        const buf = await ctx.decodeAudioData(await f.arrayBuffer());
        let t = analyse(f.name.replace(/\.[^.]+$/, ""), buf);
        t.demo = demoTrack;
        // Measured kick attacks in the bundled MP3s. The full-band detector
        // sometimes picks the low-end swell instead of the initial transient.
        if (demoTrack) t.beat = added.length === 0 ? 0.478 : 0.477;
        tracks.push(t);
        added.push(t);
      } catch {
        failed.push(f.name);
      }
    }
    if (added.length && !auto && !decks.some((d) => d.src)) {
      decks[0].load(added[0]);
      if (added[1]) decks[1].load(added[1]);
    }
    render();
    if (failed.length) statusText("読み込み失敗　" + failed.join("、"));
  }
  $("#files").onchange = (e) => {
    add([...e.target.files]);
    e.target.value = "";
  };
  document.ondragover = (e) => e.preventDefault();
  document.ondrop = (e) => {
    e.preventDefault();
    add([...e.dataTransfer.files]);
  };
  const dlg = $("#import"),
    key = $("#key"),
    link = $("#link");
  $("#url").onclick = () => dlg.showModal();
  $("#close").onclick = () => dlg.close();
  dlg.onclose = () => (key.value = "");
  function source() {
    const u = new URL(link.value),
      id = u.searchParams.get("list"),
      sp = u.pathname.match(
        /^\/(?:intl-[a-z]+\/)?playlist\/([a-zA-Z0-9]+)\/?$/,
      );
    if (u.protocol === "https:" && u.hostname === "open.spotify.com" && sp)
      return ["spotify", sp[1]];
    if (
      u.protocol === "https:" &&
      [
        "youtube.com",
        "music.youtube.com",
        "www.youtube.com",
        "youtu.be",
      ].includes(u.hostname) &&
      id
    )
      return ["youtube", id];
    throw Error();
  }
  link.oninput = () => {
    key.value = "";
    try {
      key.placeholder =
        source()[0] === "spotify"
          ? "Spotify Web API アクセストークン"
          : "YouTube Data API v3 キー";
    } catch {
      key.placeholder = "対応するプレイリストURLを入力";
    }
  };
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("#msg"),
      btn = $("form button");
    let service, id;
    try {
      [service, id] = source();
    } catch {
      msg.textContent = "プレイリストの共有URLを確認してください";
      return;
    }
    btn.disabled = true;
    msg.textContent = "読み込み中…";
    const token = key.value.trim(),
      sp = service === "spotify",
      rows = [];
    try {
      let next = "",
        offset = 0;
      do {
        let api = sp
          ? "https://api.spotify.com/v1/playlists/" +
            id +
            "/items?limit=50&offset=" +
            offset
          : "https://www.googleapis.com/youtube/v3/playlistItems?" +
            new URLSearchParams({
              part: "snippet",
              playlistId: id,
              maxResults: 50,
              key: token,
              ...(next ? { pageToken: next } : {}),
            });
        const res = await fetch(api, {
          headers: sp ? { Authorization: "Bearer " + token } : {},
          redirect: "error",
          referrerPolicy: "no-referrer",
        });
        if (!res.ok) throw Error("HTTP " + res.status);
        const data = await res.json();
        for (let item of data.items) {
          const name = sp
            ? (item.item || item.track)?.name
            : item.snippet?.title;
          if (name) rows.push({ name });
        }
        offset += data.items.length;
        next = sp ? data.next : data.nextPageToken;
        if (!data.items.length) break;
      } while (next && offset < 10000);
      if (!rows.length) throw Error("空のリストです");
      originUrl = sp
        ? "https://open.spotify.com/playlist/" + id
        : "https://www.youtube.com/playlist?list=" + encodeURIComponent(id);
      order = rows;
      render();
      dlg.close();
      msg.textContent = "";
    } catch (err) {
      msg.textContent =
        "取得できませんでした。URL、認証情報、公開範囲を確認してください。 " +
        err.message;
    } finally {
      btn.disabled = false;
    }
  };
  const demo = ["AUDIO_ONE", "AUDIO_TWO"];
  add(
    demo.map(
      (s, i) =>
        new File(
          [Uint8Array.from(atob(s), (c) => c.charCodeAt(0))],
          ["Solar Drift.mp3", "Glass Current.mp3"][i],
        ),
    ),
    true,
  );
})().catch((e) => {
  console.error(e);
  $("#status").textContent =
    "音声エンジンを初期化できません。最新版のChromeで開いてください。";
});
