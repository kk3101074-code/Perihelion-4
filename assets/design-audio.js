/* THE DESIGN · spotlight ignition sound (v13).
   The clip is the car's own lights-on hit (0.70s into the file). The re-timed
   design video (0.0-3.4s slowed to 5.2s, 11.67s total; desktop and mobile share
   the same timeline) shows the headlights coming up at ~3.85s, so the clip
   starts at 3.15s of video time and the hit lands on the light.
   The video stays muted + autoplaying; this only drives a separate <audio>, so
   no browser blocks the picture.
   Mobile-safe by design: nothing pauses or rewinds the clip while it plays.
   It is only stopped when the section has really left the screen (250ms of
   quiet), and drift correction is rare (>=0.6s gap, at most once a second) and
   never pauses the element. */
(function () {
  "use strict";
  var SRC = "assets/sound-his-lights.mp3?v=12";
  var CUE = 3.15;          /* video time where the clip starts (hit lands on the light) */
  var ENTER_WINDOW = 0.35; /* only start when the video just crossed the cue */
  var DRIFT = 0.6;         /* resync only when the gap is really big */
  var SEEK_GAP = 1000;     /* at most one corrective seek per second */
  var LEAVE_MS = 250;      /* how long the section must be gone before the sound stops */

  var video = document.querySelector("#design video.bg-video");
  if (!video) return;

  var audio = document.createElement("audio");
  audio.id = "designAudio";
  audio.preload = "auto";
  audio.src = SRC;
  audio.setAttribute("playsinline", "");
  audio.setAttribute("aria-hidden", "true");
  audio.muted = true;
  document.body.appendChild(audio);

  var unlocked = false, blocked = false, raf = 0, leaveTimer = 0, lastSeek = 0;

  /* the page's own intro tap already unlocked sound? start unlocked */
  try {
    var introEl = document.getElementById("intro");
    if (introEl && (" " + introEl.className + " ").indexOf(" sound-on ") > -1) unlocked = true;
  } catch (e) {}

  function pos() { return video.currentTime - CUE; }
  function dur() { return isFinite(audio.duration) ? audio.duration : 0; }

  function stopAudio() {
    try { if (!audio.paused) audio.pause(); } catch (e) {}
    try { audio.currentTime = 0; } catch (e) {}
  }

  function startClip() {
    var d = dur(); if (!d) return;
    var p = pos();
    if (p < 0 || p > ENTER_WINDOW) return;
    if (blocked && !unlocked) return;
    audio.muted = false;
    try { audio.currentTime = p; } catch (e) {}
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () {
      blocked = true;
      try { audio.pause(); } catch (e) {}
    });
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    var d = dur(); if (!d) return;
    var p = pos();
    if (p >= d) return;                    /* clip played out: leave it ended */
    if (audio.paused) { startClip(); return; }
    var now = Date.now();
    if (Math.abs(audio.currentTime - p) > DRIFT && now - lastSeek > SEEK_GAP) {
      lastSeek = now;
      try { audio.currentTime = p; } catch (e) {}   /* seek only, never pause */
    }
  }

  function run() { if (!raf) frame(); }
  function hold() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  function scheduleStop() {
    if (leaveTimer) return;
    leaveTimer = setTimeout(function () { leaveTimer = 0; hold(); stopAudio(); }, LEAVE_MS);
  }
  function cancelStop() { if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = 0; } }

  /* first real gesture on the page: prime the element silently so later
     play() calls with sound are allowed (Chrome on Android) */
  function unlock() {
    unlocked = true; blocked = false;
    document.removeEventListener("pointerdown", unlock, true);
    document.removeEventListener("touchstart", unlock, true);
    document.removeEventListener("keydown", unlock, true);
    try {
      audio.muted = true;
      var pr = audio.play();
      if (pr && pr.then) {
        pr.then(function () {
          try { audio.pause(); audio.currentTime = 0; } catch (e) {}
          audio.muted = false;
          var p = pos();
          if (!video.paused && p >= 0 && p <= ENTER_WINDOW) startClip();
        }).catch(function () { audio.muted = false; });
      } else { audio.muted = false; }
    } catch (e) { audio.muted = false; }
  }
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("touchstart", unlock, true);
  document.addEventListener("keydown", unlock, true);

  video.addEventListener("play", function () { cancelStop(); run(); });
  video.addEventListener("playing", function () { cancelStop(); run(); });
  video.addEventListener("pause", scheduleStop);
  video.addEventListener("ended", scheduleStop);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { cancelStop(); if (!video.paused) run(); }
        else scheduleStop();
      });
    }, { threshold: 0.05 }).observe(video);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) scheduleStop(); else cancelStop();
  });
})();
