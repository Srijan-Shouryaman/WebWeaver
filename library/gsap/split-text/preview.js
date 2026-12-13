(function (registry) {
  var DEFAULTS = {
    mode: "words",
    yPercent: 110,
    stagger: 0.035,
    duration: 0.7,
    delay: 0,
    ease: "power3.out",
    start: "top 88%",
  };

  var VALID_MODES = { words: true, chars: true, lines: true };

  registry["split-text"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var SplitTextCtor = window.SplitText;
      if (!SplitTextCtor) {
        return;
      }

      var mode =
        typeof opts.mode === "string" && VALID_MODES[opts.mode]
          ? opts.mode
          : DEFAULTS.mode;
      var yPercent = typeof opts.yPercent === "number" ? opts.yPercent : DEFAULTS.yPercent;
      var stagger = typeof opts.stagger === "number" ? opts.stagger : DEFAULTS.stagger;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var delay = typeof opts.delay === "number" ? opts.delay : DEFAULTS.delay;
      var ease = typeof opts.ease === "string" ? opts.ease : DEFAULTS.ease;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      var plainText = (el.textContent || "").trim();
      if (!plainText) {
        return;
      }

      var originalHtml = el.innerHTML;
      var srSpan = document.createElement("span");
      srSpan.setAttribute("data-gsap-sr-only", "true");
      srSpan.style.cssText =
        "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;";
      srSpan.textContent = plainText;

      var visualSpan = document.createElement("span");
      visualSpan.setAttribute("aria-hidden", "true");
      visualSpan.setAttribute("data-gsap-split-visual", "true");
      visualSpan.style.display = "block";
      visualSpan.innerHTML = originalHtml;

      el.innerHTML = "";
      el.appendChild(srSpan);
      el.appendChild(visualSpan);

      var split = SplitTextCtor.create(visualSpan, {
        type: mode,
        mask: mode,
        aria: "none",
      });

      var targets = split[mode];
      if (targets && targets.length) {
        gsap.from(targets, {
          yPercent: yPercent,
          opacity: 0,
          stagger: stagger,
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
      }

      return function () {
        if (split && typeof split.revert === "function") {
          split.revert();
        }
        el.innerHTML = originalHtml;
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
