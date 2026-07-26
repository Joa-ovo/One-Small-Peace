(() => {
  "use strict";

  const mobileQuery = window.matchMedia("(max-width: 900px), (pointer: coarse) and (max-width: 1100px)");
  const root = document.documentElement;

  function applyDeviceMode() {
    root.classList.toggle("v3-mobile", mobileQuery.matches);
    root.classList.toggle("v3-landscape", window.innerWidth > window.innerHeight);
  }

  function updateViewportHeight() {
    const height = window.visualViewport?.height || window.innerHeight;
    if (height > 0) root.style.setProperty("--app-height", `${Math.round(height)}px`);
  }

  function prepareDynamicNode(node) {
    if (!(node instanceof Element)) return;
    const media = node.matches("video") ? [node] : [...node.querySelectorAll("video")];
    media.forEach(video => {
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "");
      if (!video.hasAttribute("preload")) video.preload = "metadata";
    });
    const images = node.matches("img") ? [node] : [...node.querySelectorAll("img")];
    images.forEach(image => {
      image.decoding = "async";
    });
  }

  applyDeviceMode();
  updateViewportHeight();
  prepareDynamicNode(document.body);

  if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", applyDeviceMode);
  else mobileQuery.addListener?.(applyDeviceMode);
  window.addEventListener("resize", () => {
    applyDeviceMode();
    updateViewportHeight();
  }, { passive: true });
  window.addEventListener("orientationchange", () => {
    window.setTimeout(() => {
      applyDeviceMode();
      updateViewportHeight();
    }, 180);
  }, { passive: true });
  window.visualViewport?.addEventListener("resize", updateViewportHeight, { passive: true });
  window.visualViewport?.addEventListener("scroll", updateViewportHeight, { passive: true });

  document.addEventListener("focusin", event => {
    if (!mobileQuery.matches || !event.target.matches("input, textarea")) return;
    window.setTimeout(() => {
      event.target.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 260);
  });

  const observer = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(prepareDynamicNode));
  });
  observer.observe(document.getElementById("game") || document.body, {
    childList: true,
    subtree: true
  });
})();
