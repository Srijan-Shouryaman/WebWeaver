(function (registry) {
  var DEFAULTS = {
    duration: 24,
    direction: "left",
    pauseOnHover: true,
  };

  registry["marquee-loop"] = {
    mediaQuery: "(prefers-reduced-motion: no-preference)",
    run: function (el, opts, gsap) {
      var duration =
        typeof opts.duration === "number" && opts.duration > 0
          ? opts.duration
          : DEFAULTS.duration;
      var direction =
        opts.direction === "right" || opts.direction === "left"
          ? opts.direction
          : DEFAULTS.direction;
      var pauseOnHover =
        typeof opts.pauseOnHover === "boolean" ? opts.pauseOnHover : DEFAULTS.pauseOnHover;

      var existingTrack = el.querySelector("[data-gsap-marquee-track]");
      var generatedTrack = false;
      var track = existingTrack;
      var host = existingTrack ? existingTrack.parentElement : el;
      var originalChildren = [];

      if (!track) {
        if (!el.children.length) {
          return;
        }
        generatedTrack = true;
        track = document.createElement("div");
        track.setAttribute("data-gsap-marquee-track", "true");
        track.setAttribute("data-gsap-marquee-generated", "true");
        track.style.display = "flex";
        track.style.flexShrink = "0";
        track.style.alignItems = "center";
        while (el.firstChild) {
          originalChildren.push(el.firstChild);
          track.appendChild(el.firstChild);
        }
        el.appendChild(track);
        host = el;
      }

      if (!host) {
        return;
      }

      var prevHostDisplay = host.style.display;
      var prevHostWrap = host.style.flexWrap;
      var prevHostOverflow = host.style.overflow;
      var prevTrackShrink = track.style.flexShrink;

      host.style.display = "flex";
      host.style.flexWrap = "nowrap";
      host.style.overflow = "hidden";
      track.style.flexShrink = "0";

      var clone = track.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      clone.setAttribute("data-gsap-marquee-clone", "true");
      clone.style.flexShrink = "0";
      host.appendChild(clone);

      var fromX = direction === "right" ? -100 : 0;
      var toX = direction === "right" ? 0 : -100;

      var tween = gsap.fromTo(
        [track, clone],
        { xPercent: fromX },
        {
          xPercent: toX,
          duration: duration,
          ease: "none",
          repeat: -1,
        },
      );

      function onEnter() {
        tween.pause();
      }
      function onLeave() {
        tween.play();
      }

      if (pauseOnHover) {
        el.addEventListener("mouseenter", onEnter);
        el.addEventListener("mouseleave", onLeave);
      }

      return function () {
        if (pauseOnHover) {
          el.removeEventListener("mouseenter", onEnter);
          el.removeEventListener("mouseleave", onLeave);
        }
        if (clone.parentNode) {
          clone.parentNode.removeChild(clone);
        }
        if (generatedTrack) {
          for (var i = 0; i < originalChildren.length; i++) {
            el.appendChild(originalChildren[i]);
          }
          if (track.parentNode) {
            track.parentNode.removeChild(track);
          }
        } else {
          track.style.flexShrink = prevTrackShrink;
        }
        host.style.display = prevHostDisplay;
        host.style.flexWrap = prevHostWrap;
        host.style.overflow = prevHostOverflow;
      };
    },
  };
})(window.__FBMCP_GSAP_EFFECTS = window.__FBMCP_GSAP_EFFECTS || {});
