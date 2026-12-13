(function (registry) {
  var DEFAULTS = {
    radius: 320,
    color: "rgba(255,255,255,0.10)",
  };

  registry["bento-spotlight"] = {
    mediaQuery: "(hover: hover) and (prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var radius = typeof opts.radius === "number" ? opts.radius : DEFAULTS.radius;
      var color = typeof opts.color === "string" ? opts.color : DEFAULTS.color;

      var state = { x: 0, y: 0, opacity: 0 };

      function applyVars() {
        el.style.setProperty("--spot-x", state.x.toFixed(1) + "px");
        el.style.setProperty("--spot-y", state.y.toFixed(1) + "px");
        el.style.setProperty("--spot-opacity", state.opacity.toFixed(3));
      }

      el.style.setProperty("--spot-radius", radius + "px");
      el.style.setProperty("--spot-color", color);
      applyVars();

      var xTo = gsap.quickTo(state, "x", {
        duration: 0.25,
        ease: "power2.out",
        onUpdate: applyVars,
      });
      var yTo = gsap.quickTo(state, "y", {
        duration: 0.25,
        ease: "power2.out",
        onUpdate: applyVars,
      });
      var opacityTo = gsap.quickTo(state, "opacity", {
        duration: 0.25,
        ease: "power2.out",
        onUpdate: applyVars,
      });

      function onPointerMove(e) {
        var rect = el.getBoundingClientRect();
        xTo(e.clientX - rect.left);
        yTo(e.clientY - rect.top);
        opacityTo(1);
      }

      function onPointerLeave() {
        opacityTo(0);
      }

      el.addEventListener("pointermove", onPointerMove);
      el.addEventListener("pointerleave", onPointerLeave);

      return function () {
        el.removeEventListener("pointermove", onPointerMove);
        el.removeEventListener("pointerleave", onPointerLeave);
        gsap.killTweensOf(state);
        el.style.removeProperty("--spot-x");
        el.style.removeProperty("--spot-y");
        el.style.removeProperty("--spot-opacity");
        el.style.removeProperty("--spot-radius");
        el.style.removeProperty("--spot-color");
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
