(function (registry) {
  var DEFAULTS = {
    fromScale: 0.88,
    toScale: 1,
    fromRotateX: 8,
    scrub: 0.75,
    start: "top 90%",
    end: "top 30%",
  };

  registry["scroll-scale-scrub"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var fromScale = typeof opts.fromScale === "number" ? opts.fromScale : DEFAULTS.fromScale;
      var toScale = typeof opts.toScale === "number" ? opts.toScale : DEFAULTS.toScale;
      var fromRotateX =
        typeof opts.fromRotateX === "number" ? opts.fromRotateX : DEFAULTS.fromRotateX;
      var scrub = typeof opts.scrub === "number" ? opts.scrub : DEFAULTS.scrub;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;
      var end = typeof opts.end === "string" ? opts.end : DEFAULTS.end;

      gsap.fromTo(
        el,
        {
          scale: fromScale,
          rotationX: fromRotateX,
          transformPerspective: 1000,
        },
        {
          scale: toScale,
          rotationX: 0,
          transformPerspective: 1000,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: start,
            end: end,
            scrub: scrub,
          },
        },
      );
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
