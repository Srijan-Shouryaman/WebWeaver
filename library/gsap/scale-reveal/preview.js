(function (registry) {
  var DEFAULTS = {
    scale: 0.94,
    y: 24,
    duration: 0.8,
    delay: 0,
    ease: "power2.out",
    start: "top 85%",
  };

  registry["scale-reveal"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var scale = typeof opts.scale === "number" ? opts.scale : DEFAULTS.scale;
      var y = typeof opts.y === "number" ? opts.y : DEFAULTS.y;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var delay = typeof opts.delay === "number" ? opts.delay : DEFAULTS.delay;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      gsap.from(el, {
        scale: scale,
        y: y,
        opacity: 0,
        duration: duration,
        delay: delay,
        ease: ease,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: start,
          once: true,
        },
      });
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
