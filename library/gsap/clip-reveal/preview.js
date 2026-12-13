(function (registry) {
  var DEFAULTS = {
    direction: "up",
    duration: 0.9,
    delay: 0,
    ease: "power3.inOut",
    start: "top 85%",
  };

  var INSETS = {
    up: "inset(100% 0% 0% 0%)",
    down: "inset(0% 0% 100% 0%)",
    left: "inset(0% 0% 0% 100%)",
    right: "inset(0% 100% 0% 0%)",
  };

  registry["clip-reveal"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var direction =
        typeof opts.direction === "string" && INSETS[opts.direction]
          ? opts.direction
          : DEFAULTS.direction;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var delay = typeof opts.delay === "number" ? opts.delay : DEFAULTS.delay;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      gsap.fromTo(
        el,
        {
          clipPath: INSETS[direction],
          opacity: 0.01,
        },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          opacity: 1,
          duration: duration,
          delay: delay,
          ease: ease,
          clearProps: "clipPath,opacity",
          scrollTrigger: {
            trigger: el,
            start: start,
            once: true,
          },
        },
      );
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
