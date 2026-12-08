const LANGUAGE_LABELS = {
  "lead-kicker": ["◆ TOP 1 · 本日のリード", "◆ TOP 1 · Today’s lead"],
  "site-pitch": [
    "今日のAI最重要ニュースを、4コマ漫画で。毎朝更新。",
    "Today’s leading AI story in a four-panel comic. Updated every morning.",
  ],
  "next-update": [
    "毎朝収集・生成し、自動で公開します（日本時間）",
    "Collected and published automatically each morning (JST).",
  ],
  "btn-manga": ["漫画", "Comic"],
  "btn-share": ["シェア", "Share"],
  "archive-heading": ["漫画アーカイブ", "Comic archive (Japanese)"],
  "archive-note": [
    "過去のディスパッチを一気読み",
    "Older issues are currently in Japanese.",
  ],
};

const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const has = (v) => !!(v && String(v).trim());
// 色値は style 属性へ直接連結されるため、CSS hex 記法(3/4/6/8桁)のみ許可し、
// それ以外は既定色へ落とす。esc() ではなく allowlist にするのは、属性を脱出しうる
// 文字を1つも通さないことを型ではなく形で保証するため。
const safeColor = (v) =>
  typeof v === "string" &&
  /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v.trim())
    ? v.trim()
    : "#3CE7F2";
const IFRAME =
  'frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen';

function toEmbed(url, opts) {
  const u = (url || "").trim();
  if (!u) return { url: "", vertical: false };
  let id = null,
    vertical = false,
    m;
  m = u.match(/youtube\.com\/shorts\/([\w-]{6,})/);
  if (m) {
    id = m[1];
    vertical = true;
  }
  if (!id) {
    m = u.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/,
    );
    if (m) id = m[1];
  }
  if (id) {
    let p = "rel=0&playsinline=1&autoplay=1";
    if (opts && opts.soundLoop) p += "&controls=1";
    return { url: "https://www.youtube.com/embed/" + id + "?" + p, vertical };
  }
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m)
    return {
      url: "https://player.vimeo.com/video/" + m[1] + "?autoplay=1",
      vertical: false,
    };
  return { url: u, vertical: false };
}

const modal = document.getElementById("modal"),
  modalInner = document.getElementById("modal-inner");
function openVideo(url) {
  const e = toEmbed(url);
  if (!e.url) return;
  const w = e.vertical ? "min(420px,90vw)" : "min(900px,94vw)",
    ar = e.vertical ? "9/16" : "16/9";
  modalInner.innerHTML =
    '<div style="position:relative;width:' +
    w +
    ";aspect-ratio:" +
    ar +
    ';border-radius:14px;overflow:hidden;background:#000;border:1px solid #1B2433;box-shadow:0 40px 120px rgba(0,0,0,.7);">' +
    '<button data-close="1" aria-label="閉じる" style="position:absolute;top:10px;right:10px;z-index:2;width:36px;height:36px;border-radius:50%;border:1px solid #1B2433;background:rgba(12,17,27,.8);color:#EEF3F8;font-size:17px;cursor:pointer;">✕</button>' +
    '<iframe src="' +
    esc(e.url) +
    '" title="動画" ' +
    IFRAME +
    ' style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe></div>';
  modal.style.display = "flex";
}
function openImage(src) {
  if (!has(src)) return;
  modalInner.innerHTML =
    '<div style="position:relative;display:inline-block;max-width:94vw;max-height:90vh;">' +
    '<button data-close="1" aria-label="閉じる" style="position:absolute;top:-14px;right:-14px;z-index:2;width:38px;height:38px;border-radius:50%;border:1px solid #1B2433;background:rgba(12,17,27,.92);color:#EEF3F8;font-size:18px;cursor:pointer;box-shadow:0 0 18px rgba(0,0,0,.6);">✕</button>' +
    '<img src="' +
    esc(src) +
    '" alt="漫画" style="display:block;max-width:94vw;max-height:90vh;width:auto;height:auto;object-fit:contain;border-radius:14px;border:1px solid #1B2433;box-shadow:0 40px 120px rgba(0,0,0,.7);background:#0C111B;"></div>';
  modal.style.display = "flex";
}
function closeModal() {
  modal.style.display = "none";
  modalInner.innerHTML = "";
}
modal.addEventListener("click", (e) => {
  if (e.target === modal || e.target.getAttribute("data-close") === "1")
    closeModal();
});

let DATA = null,
  BASE_DATA = null,
  LINK_NEWS = null,
  LANGUAGE = "ja",
  MANUAL_LANGUAGE = null,
  top1View = "manga";
function preferredLanguage() {
  try {
    const saved = localStorage.getItem("ai-dispatch-language");
    if (saved === "ja" || saved === "en") return saved;
  } catch {}
  for (const language of navigator.languages || [navigator.language || "ja"]) {
    const code = String(language).toLowerCase().split("-")[0];
    if (code === "ja" || code === "en") return code;
  }
  return "ja";
}
function englishEdition(base) {
  const e = base?.top1?.editions?.en;
  if (
    !e ||
    e.language !== "en" ||
    e.date !== base.dateLabel.replaceAll(".", "-") ||
    !Array.isArray(e.top10)
  )
    return null;
  if (
    e.manga_url !== "news/top1_manga_" + e.date + "_en.png" ||
    !/^[a-f0-9]{64}$/.test(e.manga_sha256)
  )
    return null;
  const count = 1 + (base.topCards || []).length + (base.topList || []).length;
  if (
    e.top10.length !== count ||
    e.top10.some(
      (row, i) =>
        !row ||
        row.rank !== i + 1 ||
        typeof row.title !== "string" ||
        typeof row.summary !== "string" ||
        row.published_date !== e.date,
    )
  )
    return null;
  const localize = (row) => ({
    ...row,
    title: e.top10[row.rank - 1].title,
    summary: e.top10[row.rank - 1].summary,
    category: "AI",
  });
  return {
    ...base,
    top1: {
      ...base.top1,
      title: e.top10[0].title,
      lead1: e.top10[0].summary,
      lead2: "",
      manga_url: e.manga_url,
      video_url: "",
    },
    topCards: (base.topCards || []).map(localize),
    topList: (base.topList || []).map(localize),
    breaking: e.top10.slice(1, 8).map((row) => row.title),
  };
}
function chooseLanguage(language, persist = false) {
  if (!BASE_DATA) return;
  const english = englishEdition(BASE_DATA);
  LANGUAGE = language === "en" && english ? "en" : "ja";
  if (persist) {
    MANUAL_LANGUAGE = language;
    try {
      localStorage.setItem("ai-dispatch-language", language);
    } catch {}
  }
  closeModal();
  const display = LANGUAGE === "en" ? english : BASE_DATA;
  render(display);
  const news =
    LANGUAGE === "en"
      ? { date: BASE_DATA.dateLabel, top10: BASE_DATA.top1.editions.en.top10 }
      : LINK_NEWS;
  if (news) linkArticleTitles(display, news);
  renderLanguageControls(language, english);
}
function renderLanguageControls(language, english) {
  document.documentElement.lang = LANGUAGE;
  for (const code of ["ja", "en"])
    document
      .getElementById("lang-" + code)
      .setAttribute("aria-pressed", String(LANGUAGE === code));
  document.getElementById("lang-en").disabled = !english;
  document.getElementById("language-notice").textContent = !english
    ? language === "en"
      ? "This issue is available in Japanese only."
      : "この号は日本語版のみです。"
    : "";
  const en = LANGUAGE === "en";
  for (const [id, translations] of Object.entries(LANGUAGE_LABELS)) {
    document.getElementById(id).textContent = translations[en ? 1 : 0];
  }
  document.querySelector(".threads-cta").textContent = en
    ? "Follow on Threads"
    : "Threadsでフォロー";
  document.getElementById("lead-manga").alt = en
    ? "Today’s lead story — English four-panel comic"
    : "本日のリード — 日本語4コマ漫画";
  document.getElementById("editors-section").hidden = en;
  document.getElementById("subscription-section").hidden = en;
}
function safeArticleUrl(value) {
  if (
    typeof value !== "string" ||
    /[\u0000-\u0020\u007f]/.test(value) ||
    !/^https?:\/\//i.test(value)
  )
    return "";
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      url.hostname &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
function linkArticleTitles(d, news) {
  // Both public files must describe the same issue. Never guess a URL from a title.
  if (
    DATA !== d ||
    !news ||
    news.date !== d.dateLabel ||
    !Array.isArray(news.top10)
  )
    return;
  const displayed = [
    { rank: 1, title: d.top1.title },
    ...(d.topCards || []),
    ...(d.topList || []),
  ];
  if (
    news.top10.length !== displayed.length ||
    news.top10.some((it) => !it || !Number.isInteger(it.rank))
  )
    return;
  const byRank = new Map(news.top10.map((it) => [it.rank, it]));
  if (
    byRank.size !== news.top10.length ||
    displayed.some((it) => byRank.get(it.rank)?.title !== it.title)
  )
    return;
  const linkTitle = (node, rank) => {
    const item = byRank.get(rank),
      url = safeArticleUrl(item?.source_url);
    if (!node || !url || node.textContent !== item.title) return;
    const link = document.createElement("a");
    link.className = "article-source-link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.title;
    link.title =
      LANGUAGE === "en"
        ? "Open source article in a new tab"
        : "掲載元の記事を新しいタブで開く";
    link.setAttribute(
      "aria-label",
      item.title +
        (LANGUAGE === "en"
          ? " (source article, opens in a new tab)"
          : "（掲載元・新しいタブで開きます）"),
    );
    node.replaceChildren(link);
  };
  linkTitle(document.getElementById("lead-title"), 1);
  document
    .querySelectorAll("[data-news-rank]")
    .forEach((node) => linkTitle(node, Number(node.dataset.newsRank)));
}
function setView(v) {
  top1View = v;
  const isM = v === "manga";
  document.getElementById("lead-manga").style.opacity = isM ? "1" : "0";
  const an = document.getElementById("lead-anime");
  an.style.opacity = isM ? "0" : "1";
  an.style.pointerEvents = isM ? "none" : "auto";
  document.getElementById("lead-label").textContent = isM
    ? LANGUAGE === "en"
      ? "4-panel comic"
      : "4コマ漫画"
    : "アニメ — 音声オン";
  const bm = document.getElementById("btn-manga"),
    ba = document.getElementById("btn-anime");
  bm.style.background = isM ? "#3CE7F2" : "transparent";
  bm.style.color = isM ? "#04161a" : "#8A99B0";
  ba.style.background = isM ? "transparent" : "#3CE7F2";
  ba.style.color = isM ? "#8A99B0" : "#04161a";
  if (!isM && !an.dataset.mounted) {
    const e = toEmbed(DATA.top1.video_url, { soundLoop: true });
    an.innerHTML =
      '<iframe src="' +
      esc(e.url) +
      '" title="本日のアニメ" ' +
      IFRAME +
      ' style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>';
    an.dataset.mounted = "1";
  }
}

function renderHeader(d) {
  document.getElementById("wire-no").textContent = "DISPATCH №" + d.dispatchNo;
  document.getElementById("wire-date").textContent = d.dateLabel + " JST";
  if (has(d.githubUrl)) document.getElementById("gh-link").href = d.githubUrl;

  const br = d.breaking || [];
  const n = br.length || 1;
  const loop = br.concat(br);
  document.getElementById("ticker-track").innerHTML = loop
    .map(
      (t, i) =>
        "<span style=\"padding:0 26px;font-family:'Space Mono',monospace;color:#566783;\">" +
        String((i % n) + 4).padStart(2, "0") +
        "</span><span>" +
        esc(t) +
        '</span><span style="padding:0 26px;color:#FF3D5E;">◆</span>',
    )
    .join("");
}

function renderLead(d) {
  document.getElementById("lead-manga").src = d.top1.manga_url || "";
  document.getElementById("lead-manga").style.display = has(d.top1.manga_url)
    ? ""
    : "none";
  document.getElementById("lead-title").textContent = d.top1.title || "";
  document.getElementById("lead-lead1").textContent = d.top1.lead1 || "";
  document.getElementById("lead-lead2").textContent = d.top1.lead2 || "";
  document.getElementById("lead-manga").onclick = () => {
    if (top1View === "manga") openImage(DATA.top1.manga_url);
  };

  // 動画なし（video_provider=disabled 等で video_url 空）の日は「アニメ」導線を隠し、漫画のみ
  // 表示にする。旧い無関係な動画を「本日のアニメ」として誤再生させないためのビュー層ガード。
  var _hasVid = has(d.top1.video_url);
  var _ba = document.getElementById("btn-anime"),
    _ba2 = document.getElementById("btn-anime2");
  if (_ba) _ba.style.display = _hasVid ? "flex" : "none";
  if (_ba2) _ba2.style.display = _hasVid ? "inline-flex" : "none";
  if (!_hasVid) setView("manga");
}

function renderEditorsDesk(d) {
  const ed = d.editorsDesk || {};
  document.getElementById("desk-rec-img").src = ed.recImg || "";
  document.getElementById("desk-rec-title").textContent = ed.recTitle || "";
  document.getElementById("desk-rec-note").textContent = ed.recNote || "";
  document.getElementById("desk-rec").onclick = () =>
    openImage(DATA.editorsDesk?.recImg);
  document.getElementById("desk-bonus-img").src = ed.bonusPoster || "";
  document.getElementById("desk-bonus-title").textContent = ed.bonusTitle || "";
  document.getElementById("desk-bonus-note").textContent = ed.bonusNote || "";
  document.getElementById("desk-bonus").onclick = () =>
    openVideo(DATA.heroVideoUrl);
}

function renderOtherNews(d) {
  const otherNewsCount = (d.topCards || []).length + (d.topList || []).length;
  document.getElementById("other-news-heading").textContent =
    LANGUAGE === "en"
      ? "More news today (" + otherNewsCount + ")"
      : "その他の当日ニュース（" + otherNewsCount + "件）";
  document.getElementById("top-cards").innerHTML = (d.topCards || [])
    .map(
      (c) =>
        '<article style="padding:20px;border:1px solid #1B2433;border-radius:12px;background:rgba(12,17,27,.55);">' +
        '<div style="display:flex;align-items:baseline;gap:12px;margin-bottom:10px;"><span style="font-family:\'Archivo Black\',sans-serif;font-size:30px;color:' +
        safeColor(c.accent) +
        ';line-height:1;">' +
        esc(c.rank) +
        "</span><span style=\"font-family:'Space Mono',monospace;font-size:11px;letter-spacing:.08em;color:#566783;\">" +
        esc(c.category) +
        "</span></div>" +
        '<h4 data-news-rank="' +
        esc(c.rank) +
        '" style="margin:0 0 8px;font-size:17px;font-weight:900;color:#EEF3F8;line-height:1.45;">' +
        esc(c.title) +
        "</h4>" +
        '<p style="margin:0 0 12px;font-size:13.5px;line-height:1.7;color:#8A99B0;">' +
        esc(c.summary) +
        "</p>" +
        "<span style=\"font-family:'Space Mono',monospace;font-size:11px;color:#566783;letter-spacing:.06em;\">" +
        esc(c.date) +
        "</span></article>",
    )
    .join("");

  document.getElementById("top-list").innerHTML = (d.topList || [])
    .map(
      (it) =>
        '<div class="toplink" style="display:flex;align-items:center;gap:16px;padding:14px 18px;border-top:1px solid rgba(27,36,51,.7);transition:background .2s;">' +
        "<span style=\"flex:none;width:30px;font-family:'Archivo Black',sans-serif;font-size:16px;color:#3CE7F2;\">" +
        esc(it.rank) +
        "</span>" +
        '<span data-news-rank="' +
        esc(it.rank) +
        '" style="flex:1;min-width:0;font-size:14.5px;font-weight:500;color:#EEF3F8;line-height:1.4;">' +
        esc(it.title) +
        "</span>" +
        "<span style=\"flex:none;font-family:'Space Mono',monospace;font-size:11px;color:#566783;\">" +
        esc(it.date) +
        "</span></div>",
    )
    .join("");
}

function renderArchive(d) {
  document.getElementById("archive-grid").innerHTML = (d.archive || [])
    .map((a, i) => {
      const hasImg = has(a.img);
      const bg = hasImg
        ? "#0C111B"
        : i % 2 === 0
          ? "radial-gradient(120% 90% at 30% 20%, rgba(60,231,242,.10), #0C111B 70%)"
          : "radial-gradient(120% 90% at 70% 20%, rgba(255,61,94,.10), #0C111B 70%)";
      const inner = hasImg
        ? '<img src="' +
          esc(a.img) +
          '" alt="' +
          esc(a.title || "") +
          '" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top;">'
        : '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px;text-align:center;"><div style="font-family:\'Archivo Black\',sans-serif;font-size:34px;color:rgba(60,231,242,.5);letter-spacing:.04em;">№' +
          esc(a.no) +
          '</div><div style="margin-top:8px;font-size:12px;color:#8A99B0;line-height:1.5;font-weight:700;">' +
          esc(a.title || "") +
          "</div></div>";
      const source = safeArticleUrl(a.source_url);
      const title = source
        ? '<a class="article-source-link" href="' +
          esc(source) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(a.title || "") +
          " ↗</a>"
        : esc(a.title || "");
      const preview = hasImg
        ? '<button type="button" class="archive-open" data-img="' +
          esc(a.img) +
          '" aria-label="' +
          esc(
            LANGUAGE === "en"
              ? "Open comic: " + (a.title || "")
              : "漫画を拡大: " + (a.title || ""),
          ) +
          '"'
        : "<div";
      return (
        '<article class="arch" style="border:1px solid #1B2433;border-radius:10px;overflow:hidden;background:#0C111B;transition:border-color .2s,transform .2s;">' +
        preview +
        ' style="position:relative;display:block;padding:0;border:0;width:100%;aspect-ratio:4/5;background:' +
        bg +
        ";overflow:hidden;" +
        (hasImg ? "cursor:zoom-in;" : "") +
        '">' +
        inner +
        "<span style=\"position:absolute;top:8px;left:8px;font-family:'Space Mono',monospace;font-size:10px;letter-spacing:.08em;color:#EEF3F8;background:rgba(6,8,15,.7);border:1px solid #1B2433;padding:3px 7px;border-radius:5px;\">" +
        esc(a.kind) +
        "</span>" +
        (hasImg ? "</button>" : "</div>") +
        '<div style="padding:12px;"><h3 style="margin:0 0 10px;font-size:13px;font-weight:700;color:#EEF3F8;line-height:1.65;overflow-wrap:anywhere;">' +
        title +
        "</h3>" +
        '<div style="display:flex;align-items:center;justify-content:space-between;"><span style="font-family:\'Space Mono\',monospace;font-size:10.5px;color:#566783;">№' +
        esc(a.no) +
        "</span><span style=\"font-family:'Space Mono',monospace;font-size:10.5px;color:#566783;\">" +
        esc(a.date) +
        "</span></div></div></article>"
      );
    })
    .join("");
  document.querySelectorAll("#archive-grid .archive-open").forEach((el) => {
    const img = el.getAttribute("data-img");
    if (has(img)) el.addEventListener("click", () => openImage(img));
  });
}

function render(d) {
  DATA = d;
  renderHeader(d);
  renderLead(d);
  renderEditorsDesk(d);
  renderOtherNews(d);
  renderArchive(d);
}

document
  .getElementById("btn-manga")
  .addEventListener("click", () => setView("manga"));
document
  .getElementById("lang-ja")
  .addEventListener("click", () => chooseLanguage("ja", true));
document
  .getElementById("lang-en")
  .addEventListener("click", () => chooseLanguage("en", true));
document
  .getElementById("btn-anime")
  .addEventListener("click", () => setView("anime"));
document
  .getElementById("btn-anime2")
  .addEventListener("click", () => setView("anime"));
document.getElementById("btn-share").addEventListener("click", async () => {
  const data = {
    title: "AI DISPATCH",
    text: "今日のAIニュースを4コマ漫画とアニメで。",
    url: location.href,
  };
  if (navigator.share) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
      console.warn("共有機能を利用できません。URLのコピーを試みます。", error);
    }
  }
  try {
    await navigator.clipboard.writeText(location.href);
  } catch (error) {
    document.getElementById("language-notice").textContent =
      LANGUAGE === "en"
        ? "Copy the address from your browser to share this page."
        : "共有するにはブラウザーのアドレス欄からURLをコピーしてください。";
    console.warn("URLをコピーできませんでした。", error);
  }
});
document.getElementById("sub-form").addEventListener("submit", (event) => {
  event.preventDefault();
});

function initGridBg() {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let x = -9999,
    y = -9999,
    targetX = x,
    targetY = y,
    frame = null,
    active = false;
  const paint = () => {
    root.style.setProperty("--bg-grid-mx", `${x}px`);
    root.style.setProperty("--bg-grid-my", `${y}px`);
  };
  function step() {
    frame = null;
    x += (targetX - x) * 0.18;
    y += (targetY - y) * 0.18;
    if (Math.abs(targetX - x) < 0.1 && Math.abs(targetY - y) < 0.1) {
      x = targetX;
      y = targetY;
      paint();
      return;
    }
    paint();
    frame = requestAnimationFrame(step);
  }
  function clear() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    active = false;
    x = y = targetX = targetY = -9999;
    paint();
  }
  window.addEventListener(
    "pointermove",
    (event) => {
      if (
        event.pointerType === "touch" ||
        !Number.isFinite(event.clientX) ||
        !Number.isFinite(event.clientY)
      )
        return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!active || reduced.matches) {
        active = true;
        x = targetX;
        y = targetY;
        paint();
      }
      if (reduced.matches) {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        return;
      }
      if (frame === null) frame = requestAnimationFrame(step);
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", clear);
  window.addEventListener("blur", clear);
  reduced.addEventListener?.("change", () => {
    if (reduced.matches && active) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      x = targetX;
      y = targetY;
      paint();
    }
  });
}

initGridBg();
async function readJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}
async function load() {
  try {
    BASE_DATA = await readJson("top-news.json");
    chooseLanguage(preferredLanguage());
  } catch (error) {
    console.error("読み込み失敗:", error);
    document.getElementById("lead-title").textContent =
      "ニュースデータを読み込めませんでした（top-news.json を確認してください）";
    return;
  }
  // Optional source links must not hide the already rendered issue on failure.
  try {
    LINK_NEWS = await readJson("today-news.json");
    chooseLanguage(MANUAL_LANGUAGE || preferredLanguage());
  } catch (error) {
    console.warn("掲載元リンクを読み込めませんでした:", error);
  }
}
load();
