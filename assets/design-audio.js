/* THE DESIGN · spotlight ignition sound.
   The clip is the car's own lights-on hit (0.70s into the file). The re-timed
   design video (0.0-3.4s slowed to 5.2s, 11.67s total; desktop and mobile share
   the same timeline) shows the headlights coming up at ~3.85s, so the clip
   starts at 3.15s of video time and the hit lands on the light.
   The video itself stays muted + autoplaying; this only drives a separate
   <audio> element, so no browser blocks the picture. The section's visibility
   drives it: enter = play from the top, leave = pause and rewind at once. */
(function () {
  "use strict";
  var SRC = "assets/sound-his-lights.mp3?v=12";
  var CUE = 3.15;        /* video time where the clip starts (hit lands on the light) */
  var DRIFT = 0.18;      /* resync when audio and video drift further apart */
  var video = document.querySelector("#design video.bg-video");
  if (!video) return;

  var audio = document.createElement("audio");
  audio.id = "designAudio";
  audio.preload = "auto";
  audio.src = SRC;
  audio.setAttribute("playsinline", "");
  audio.setAttribute("aria-hidden", "true");
  audio.muted = true;                 /* silent until the browser allows sound */
  document.body.appendChild(audio);

  var unlocked = false;               /* a real gesture happened on this page */
  var blocked = false;                /* the browser refused sound: wait for a gesture */
  var raf = 0;

  /* the page's own intro already unlocked sound on a tap? start unlocked */
  try {
    var introEl = document.getElementById("intro");
    if (introEl && (" " + introEl.className + " ").indexOf(" sound-on ") > -1) unlocked = true;
  } catch (e) {}

  function want() { return video.currentTime - CUE; }
  function dur() { return isFinite(audio.duration) ? audio.duration : 0; }

  function playFrom(t) {
    audio.muted = false;
    try { audio.currentTime = t; } catch (e) {}
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      blocked = true;
      audio.muted = true;
      try { audio.pause(); } catch (e) {}
    });
  }

  function silence() {
    try { if (!audio.paused) audio.pause(); } catch (e) {}
    try { audio.currentTime = 0; } catch (e) {}
  }

  function tick() {
    var d = dur();
    if (video.paused || video.ended || video.readyState < 2 || !d) { silence(); return; }
    var t = want();
    if (t < 0 || t >= d) { silence(); return; }
    if (audio.paused) {
      if (blocked && !unlocked) return;   /* stay silent until the user interacts */
      playFrom(t);
      return;
    }
    if (Math.abs(audio.currentTime - t) > DRIFT) { try { audio.currentTime = t; } catch (e) {} }
  }

  function loop() { tick(); raf = requestAnimationFrame(loop); }
  function run() { if (!raf) loop(); }
  function halt() { if (raf) { cancelAnimationFrame(raf); raf = 0; } silence(); }

  function unlock() {
    unlocked = true; blocked = false;
    document.removeEventListener("pointerdown", unlock, true);
    document.removeEventListener("touchstart", unlock, true);
    document.removeEventListener("keydown", unlock, true);
    if (!video.paused) { var t = want(); if (t >= 0 && t < dur()) playFrom(t); }
  }
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("touchstart", unlock, true);
  document.addEventListener("keydown", unlock, true);

  video.addEventListener("play", run);
  video.addEventListener("playing", run);
  video.addEventListener("pause", halt);
  video.addEventListener("ended", halt);
  video.addEventListener("timeupdate", tick);
  video.addEventListener("seeking", tick);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) halt();
        else if (!video.paused) run();
      });
    }, { threshold: 0.05 }).observe(video);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) halt(); });
})();
