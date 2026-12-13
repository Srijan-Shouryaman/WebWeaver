(function (registry) {
  var DEFAULTS = {
    strength: 0.35,
    ease: "power3.out",
    duration: 0.45,
  };

  registry["magnetic"] = {
    mediaQuery: "(hover: hover) and (prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var strength = typeof opts.strength === "number" ? opts.strength : DEFAULTS.strength;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;

      var xTo = gsap.quickTo(el, "x", { duration: duration, ease: ease });
      var yTo = gsap.quickTo(el, "y", { duration: duration, ease: ease });

      function onPointerMove(e) {
        var rect = el.getBoundingClientRect();
        var dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
        var dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
        xTo(dx);
        yTo(dy);
      }

      function onPointerLeave() {
        xTo(0);
        yTo(0);
      }

      el.addEventListener("pointermove", onPointerMove);
      el.addEventListener("pointerleave", onPointerLeave);

      return function () {
        el.removeEventListener("pointermove", onPointerMove);
        el.removeEventListener("pointerleave", onPointerLeave);
        gsap.set(el, { clearProps: "transform" });
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
