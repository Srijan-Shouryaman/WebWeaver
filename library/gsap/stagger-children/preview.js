(function (registry) {
  var DEFAULTS = {
    y: 28,
    x: 0,
    scale: 1,
    stagger: 0.08,
    duration: 0.65,
    ease: "power3.out",
    start: "top 85%",
    selector: ":scope > *",
  };

  registry["stagger-children"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var y = typeof opts.y === "number" ? opts.y : DEFAULTS.y;
      var x = typeof opts.x === "number" ? opts.x : DEFAULTS.x;
      var scale = typeof opts.scale === "number" ? opts.scale : DEFAULTS.scale;
      var stagger = typeof opts.stagger === "number" ? opts.stagger : DEFAULTS.stagger;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;
      var selector = typeof opts.selector === "string" ? opts.selector : DEFAULTS.selector;

      var targets;
      try {
        targets = el.querySelectorAll(selector);
      } catch (_err) {
        targets = el.children;
      }
      if (!targets || !targets.length) {
        return;
      }

      gsap.from(targets, {
        y: y,
        x: x,
        scale: scale,
        opacity: 0,
        stagger: stagger,
        duration: duration,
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
