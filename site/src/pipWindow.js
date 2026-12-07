/* Picture in picture with Aurora's own controls (Player.jsx): where the browser can open a small
   always-on-top window of our own (Document Picture-in-Picture: the Mac app, Chrome on a computer),
   the video moves into it with back 10 seconds, play/pause, forward 10 seconds and Back to Aurora,
   shown while the pointer is over it (always while paused). Closing it puts the video back where it
   was. Elsewhere (Safari, the iPhone) the system's own picture in picture is used instead. */

// the Mac app (Electron) reports Document Picture-in-Picture but cannot open one: it opens a small
// window of its own that floats over everything instead (main.cjs, frame "aurora-pip")
const inMacApp = () => typeof navigator !== "undefined" && /Electron/.test(navigator.userAgent);
export const docPipSupported = () => typeof window !== "undefined" && (inMacApp() || "documentPictureInPicture" in window);
async function floatingWindow(width, height) {
  if (inMacApp()) {
    const win = window.open("", "aurora-pip", `width=${width},height=${height}`);
    if (!win) throw new Error("The floating window was blocked");
    return win;
  }
  return window.documentPictureInPicture.requestWindow({ width, height });
}

const ICON = {
  back: '<svg viewBox="0 0 25 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.7 12.3 9 7.7 13.7 3M9 7.7h9.3a4.7 4.7 0 0 1 0 9.3H15"/><text x="2.5" y="21.5" fill="currentColor" stroke="none" font-size="8" font-weight="700" font-family="system-ui">10</text></svg>',
  fwd: '<svg viewBox="0 0 26 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.3 12.3 16 7.7 11.3 3M16 7.7H6.7a4.7 4.7 0 0 0 0 9.3H10"/><text x="15" y="21.5" fill="currentColor" stroke="none" font-size="8" font-weight="700" font-family="system-ui">10</text></svg>',
  play: '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m9 14 3-3 3 3M12 11v6"/></svg>',
};

const CSS = `
html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#fff}
video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.bar{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:clamp(12px,8vw,40px);background:linear-gradient(transparent 55%,rgba(0,0,0,.55));opacity:0;transition:opacity .2s}
.on .bar{opacity:1}
button{border:0;background:rgba(0,0,0,.45);color:#fff;border-radius:9999px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
button:hover{background:rgba(255,255,255,.2)}
button.big{width:58px;height:58px}
button.home{position:absolute;top:8px;right:8px;width:34px;height:34px}
`;

/* opens the window and moves the video into it; returns a function that closes it */
export async function openDocPip(video, { title = "", seek = 10, onClose } = {}) {
  const home = video.parentElement, next = video.nextSibling;
  const keep = { style: video.getAttribute("style"), cls: video.getAttribute("class") };
  const wasPlaying = !video.paused;
  const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
  const win = await floatingWindow(480, Math.round(480 / ratio));
  const d = win.document;
  d.title = title || "Aurora";
  const style = d.createElement("style"); style.textContent = CSS; d.head.append(style);

  const bar = d.createElement("div"); bar.className = "bar";
  const mk = (cls, label, html, fn) => { const b = d.createElement("button"); b.className = cls; b.title = label; b.setAttribute("aria-label", label); b.innerHTML = html; b.onclick = (e) => { e.stopPropagation(); fn(); show(); }; return b; };
  const skip = (s) => { const t = video.currentTime + s; video.currentTime = Math.max(0, Number.isFinite(video.duration) ? Math.min(video.duration - 0.5, t) : t); };
  const toggle = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
  const playBtn = mk("big", "Play / Pause", "", toggle);
  bar.append(mk("", `Back ${seek} seconds`, ICON.back, () => skip(-seek)), playBtn, mk("", `Forward ${seek} seconds`, ICON.fwd, () => skip(seek)));
  const homeBtn = mk("home", "Back to Aurora", ICON.home, () => win.close());
  const paint = () => { playBtn.innerHTML = video.paused ? ICON.play : ICON.pause; d.body.classList.toggle("on", video.paused || shown); };

  // the controls show while the pointer moves over the window, and stay while paused
  let shown = false, hide = 0;
  const show = () => { shown = true; paint(); clearTimeout(hide); hide = setTimeout(() => { shown = false; paint(); }, 2500); };
  d.addEventListener("mousemove", show);
  d.addEventListener("click", toggle);
  d.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); show(); }
    else if (e.key === "ArrowLeft") { skip(-seek); show(); }
    else if (e.key === "ArrowRight") { skip(seek); show(); }
  });

  video.removeAttribute("class");
  video.setAttribute("style", "");
  d.body.append(video, bar, homeBtn);
  if (wasPlaying && video.paused) video.play().catch(() => {});
  video.addEventListener("play", paint); video.addEventListener("pause", paint);
  // closing the window pauses the video before we hear about it: remember whether it was playing just before
  let lastTick = 0;
  const tick = () => { if (!video.paused) lastTick = Date.now(); };
  video.addEventListener("timeupdate", tick);
  paint(); show();

  // closed by Back to Aurora, its own close button, or the app: the video goes back where it was
  win.addEventListener("pagehide", () => {
    video.removeEventListener("play", paint); video.removeEventListener("pause", paint); video.removeEventListener("timeupdate", tick);
    const playing = !video.paused || Date.now() - lastTick < 1500;
    if (keep.cls != null) video.setAttribute("class", keep.cls);
    if (keep.style != null) video.setAttribute("style", keep.style); else video.removeAttribute("style");
    if (home && home.isConnected) home.insertBefore(video, next && next.parentNode === home ? next : null);
    if (playing && video.paused) video.play().catch(() => {});
    onClose?.();
  }, { once: true });
  return () => { try { win.close(); } catch { /* already closed */ } };
}
