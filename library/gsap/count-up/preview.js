(function (registry) {
  var DEFAULTS = {
    target: 0,
    duration: 1.6,
    decimals: 0,
    prefix: "",
    suffix: "",
    separator: ",",
    start: "top 88%",
  };

  function formatNumber(val, decimals, separator, prefix, suffix) {
    var fixed = Number(val).toFixed(decimals);
    var parts = fixed.split(".");
    var intPart = parts[0];
    if (separator) {
      intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
    }
    var formatted = parts.length > 1 ? intPart + "." + parts[1] : intPart;
    return prefix + formatted + suffix;
  }

  registry["count-up"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var target = typeof opts.target === "number" ? opts.target : DEFAULTS.target;
      var duration = typeof opts.duration === "number" ? opts.duration : DEFAULTS.duration;
      var decimals = typeof opts.decimals === "number" ? Math.max(0, Math.floor(opts.decimals)) : DEFAULTS.decimals;
      var prefix = typeof opts.prefix === "string" ? opts.prefix : DEFAULTS.prefix;
      var suffix = typeof opts.suffix === "string" ? opts.suffix : DEFAULTS.suffix;
      var separator = typeof opts.separator === "string" ? opts.separator : DEFAULTS.separator;
      var start = typeof opts.start === "string" ? opts.start : DEFAULTS.start;

      var endValue = target;
      if (endValue === 0) {
        var raw = (el.textContent || "").replace(/[^0-9.-]/g, "");
        var parsed = parseFloat(raw);
        if (!isNaN(parsed)) {
          endValue = parsed;
        }
      }

      var finalFormatted = formatNumber(endValue, decimals, separator, prefix, suffix);
      var counter = { val: 0 };

      gsap.to(counter, {
        val: endValue,
        duration: duration,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: start,
          once: true,
        },
        onUpdate: function () {
          el.textContent = formatNumber(counter.val, decimals, separator, prefix, suffix);
        },
        onComplete: function () {
          el.textContent = finalFormatted;
        },
      });

      return function () {
        el.textContent = finalFormatted;
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
