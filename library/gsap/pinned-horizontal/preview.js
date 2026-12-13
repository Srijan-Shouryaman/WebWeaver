(function (registry) {
  var DEFAULTS = {
    scrub: 1,
    endMultiplier: 1,
    trackSelector: "[data-gsap-track]",
  };

  registry["pinned-horizontal"] = {
    mediaQuery: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var scrub = typeof opts.scrub === "number" ? opts.scrub : DEFAULTS.scrub;
      var endMultiplier =
        typeof opts.endMultiplier === "number" ? opts.endMultiplier : DEFAULTS.endMultiplier;
      var trackSelector =
        typeof opts.trackSelector === "string" ? opts.trackSelector : DEFAULTS.trackSelector;

      var track = el.querySelector(trackSelector) || el.firstElementChild;
      if (!track) {
        return;
      }

      function getDistance() {
        return Math.max(0, track.scrollWidth - el.clientWidth);
      }

      if (getDistance() <= 0) {
        return;
      }

      var prevOverflowX = el.style.overflowX;
      el.style.overflowX = "hidden";

      gsap.to(track, {
        x: function () {
          return -getDistance();
        },
        ease: "none",
        scrollTrigger: {
          trigger: el,
          pin: true,
          scrub: scrub,
          start: "top top",
          end: function () {
            return "+=" + Math.round(getDistance() * endMultiplier);
          },
          invalidateOnRefresh: true,
        },
      });

      return function () {
        el.style.overflowX = prevOverflowX;
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
