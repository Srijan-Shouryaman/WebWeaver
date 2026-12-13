(function (registry) {
  var DEFAULTS = {
    y: 32,
    duration: 0.75,
    delay: 0,
    stagger: 0,
    ease: "power3.out",
    start: "top 85%",
  };

  registry["fade-up"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var y = typeof opts.y === "number" ? opts.y : DEFAULTS.y;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var delay = typeof opts.delay === "number" ? opts.delay : DEFAULTS.delay;
      var stagger = typeof opts.stagger === "number" ? opts.stagger : DEFAULTS.stagger;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      var targets = stagger > 0 && el.children.length > 0 ? el.children : el;
      gsap.from(targets, {
        y: y,
        opacity: 0,
        duration: duration,
        delay: delay,
        stagger: stagger > 0 ? stagger : undefined,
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
