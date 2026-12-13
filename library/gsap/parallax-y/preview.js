(function (registry) {
  var DEFAULTS = {
    speed: -60,
    scrub: 0.6,
    start: "top bottom",
    end: "bottom top",
  };

  registry["parallax-y"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var speed = typeof opts.speed === "number" ? opts.speed : DEFAULTS.speed;
      var scrub = typeof opts.scrub === "number" ? opts.scrub : DEFAULTS.scrub;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;
      var end = typeof opts.end === "string" ? opts.end : DEFAULTS.end;

      gsap.to(el, {
        y: speed,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: start,
          end: end,
          scrub: scrub,
        },
      });
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
