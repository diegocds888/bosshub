const navLinks = document.querySelectorAll(".main-nav a");
const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");
const mobileMenuPanel = document.querySelector(".mobile-menu-panel");
const mobileMenuLinks = document.querySelectorAll(".mobile-menu-nav a, .mobile-menu-cta");
const hero = document.querySelector(".hero");
const revealLayer = document.querySelector(".hero-reveal");
const maskCanvas = document.querySelector(".hero-mask-canvas");
const maskContext = maskCanvas?.getContext("2d");
const impactSection = document.querySelector(".impact-section");
const storySections = document.querySelectorAll(".story-section");
const principlesHeading = document.querySelector(".principles-heading");
const principleItems = document.querySelectorAll(".principle-item");
const videoSection = document.querySelector(".video-section");
const videoSticky = document.querySelector(".video-section__sticky");
const videoMedia = document.querySelector(".video-section__media");
const videoHeading = document.querySelector(".video-section__heading");
const videoMarquee = document.querySelector(".tools-marquee");
const videoCards = document.querySelectorAll(".video-card");
const revealHeadings = document.querySelectorAll(".reveal-heading");
const revealCards = document.querySelectorAll(".reveal-card");
const heroVideos = document.querySelectorAll(".hero video[data-mobile-src]");
const heroPrimaryVideo = document.querySelector(".hero > .hero-video");
const lazyAutoplayVideos = document.querySelectorAll("video[data-lazy-src]");
const finePointer = window.matchMedia("(pointer: fine)");
const desktopLayout = window.matchMedia("(min-width: 901px)");

let rawMouse = { x: 0, y: 0 };
let smoothMouse = { x: 0, y: 0 };
let isHovering = false;
let frameId = 0;
let scrollRefreshFrame = 0;
let scrollRefreshTimeout = 0;
let videoSectionTimeline = null;
let videoSectionRebuildFrame = 0;
let videoSectionRebuildTimeout = 0;
let lazyVideoObserver = null;
let lastViewportWidth = window.innerWidth;

function isInsideVideoSection(target) {
  return target instanceof Element && videoSection?.contains(target);
}

function killVideoSectionAnimations() {
  if (!window.gsap || !window.ScrollTrigger || !videoSection) return;

  if (videoSectionTimeline) {
    videoSectionTimeline.kill();
    videoSectionTimeline = null;
  }

  ScrollTrigger.getAll()
    .filter((trigger) => trigger.trigger === videoSection || isInsideVideoSection(trigger.trigger))
    .forEach((trigger) => trigger.kill());

  gsap.killTweensOf([videoMedia, videoHeading, videoMarquee, ...videoCards]);
}

function refreshScrollTriggers() {
  if (!window.ScrollTrigger) return;

  if (scrollRefreshFrame) {
    cancelAnimationFrame(scrollRefreshFrame);
  }

  if (scrollRefreshTimeout) {
    window.clearTimeout(scrollRefreshTimeout);
  }

  scrollRefreshFrame = requestAnimationFrame(() => {
    ScrollTrigger.refresh();

    scrollRefreshTimeout = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 180);
  });
}

function scheduleVideoSectionRebuild() {
  if (!window.ScrollTrigger || !window.gsap || !videoSection || !videoSticky || !videoCards.length) {
    return;
  }

  if (videoSectionRebuildFrame) {
    cancelAnimationFrame(videoSectionRebuildFrame);
  }

  if (videoSectionRebuildTimeout) {
    window.clearTimeout(videoSectionRebuildTimeout);
  }

  videoSectionRebuildFrame = requestAnimationFrame(() => {
    initVideoSection();

    videoSectionRebuildTimeout = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 180);
  });
}

function applyMobileHeroVideo() {
  if (!heroVideos.length) return;

  const useMobileVideo = window.innerWidth <= 900;

  heroVideos.forEach((video) => {
    const source = video.querySelector("source");
    const defaultSrc = source?.dataset.defaultSrc || source?.getAttribute("src");
    const mobileSrc = video.dataset.mobileSrc;
    const isPrimaryVideo =
      !video.classList.contains("hero-video--blur") &&
      !video.classList.contains("hero-video--reveal");

    if (!source || !defaultSrc || !mobileSrc) return;

    if (!source.dataset.defaultSrc) {
      source.dataset.defaultSrc = defaultSrc;
    }

    const targetSrc = useMobileVideo
      ? isPrimaryVideo
        ? mobileSrc
        : ""
      : source.dataset.defaultSrc;

    if ((source.getAttribute("src") || "") !== targetSrc) {
      if (targetSrc) {
        source.setAttribute("src", targetSrc);
      } else {
        source.removeAttribute("src");
      }

      video.load();
    }

    if (useMobileVideo && !isPrimaryVideo) {
      video.pause();
    }
  });

  ensureHeroVideosPlayback();
}

function ensureHeroVideosPlayback() {
  if (!heroVideos.length) return;

  heroVideos.forEach((video) => {
    const source = video.querySelector("source");
    const sourceSrc = source?.getAttribute("src");

    if (!sourceSrc) {
      video.pause();
      return;
    }

    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("autoplay", "");
    video.preload = "auto";

    const tryPlay = () => {
      const playAttempt = video.play();

      if (playAttempt && typeof playAttempt.catch === "function") {
        playAttempt.catch(() => {});
      }
    };

    if (video.readyState < 2) {
      video.addEventListener("loadeddata", tryPlay, { once: true });
      video.addEventListener("canplay", tryPlay, { once: true });
    } else {
      tryPlay();
    }
  });
}

function ensurePrimaryHeroVideoPlayback({ reload = false } = {}) {
  if (!heroPrimaryVideo) return;

  const source = heroPrimaryVideo.querySelector("source");
  const sourceSrc = source?.getAttribute("src");

  if (!sourceSrc) return;

  const tryPlay = () => {
    const playAttempt = heroPrimaryVideo.play();

    if (playAttempt && typeof playAttempt.catch === "function") {
      playAttempt.catch(() => {});
    }
  };

  if (reload || heroPrimaryVideo.readyState < 2) {
    heroPrimaryVideo.load();
    heroPrimaryVideo.addEventListener("loadeddata", tryPlay, { once: true });
    heroPrimaryVideo.addEventListener("canplay", tryPlay, { once: true });
    return;
  }

  tryPlay();
}

function loadLazyVideo(video) {
  if (!video || video.dataset.loaded === "true") return;

  const src = video.dataset.lazySrc;
  if (!src) return;

  video.src = src;
  video.dataset.loaded = "true";
  video.load();
}

function playManagedVideo(video) {
  if (!video) return;

  const ensurePlayback = () => {
    const playAttempt = video.play();

    if (playAttempt && typeof playAttempt.catch === "function") {
      playAttempt.catch(() => {});
    }
  };

  if (video.dataset.loaded !== "true") {
    loadLazyVideo(video);
  }

  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;

  if (video.readyState < 2) {
    video.addEventListener("loadeddata", ensurePlayback, { once: true });
    video.addEventListener("canplay", ensurePlayback, { once: true });
  } else {
    ensurePlayback();
  }
}

function initLazyAutoplayVideos() {
  if (!lazyAutoplayVideos.length) return;

  if (lazyVideoObserver) {
    lazyVideoObserver.disconnect();
  }

  const fallbackLoadAll = () => {
    lazyAutoplayVideos.forEach((video) => {
      playManagedVideo(video);
    });
  };

  if (!("IntersectionObserver" in window)) {
    fallbackLoadAll();
    return;
  }

  lazyVideoObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;

        if (entry.isIntersecting) {
          playManagedVideo(video);
          return;
        }

        if (!video.paused) {
          video.pause();
        }
      });
    },
    {
      root: null,
      rootMargin: "900px 0px",
      threshold: 0.12,
    }
  );

  lazyAutoplayVideos.forEach((video) => {
    lazyVideoObserver.observe(video);
  });
}

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.forEach((item) => item.classList.remove("is-current"));
    link.classList.add("is-current");
  });
});

function closeMobileMenu() {
  if (!mobileMenuToggle || !mobileMenuPanel) return;

  document.body.classList.remove("mobile-menu-open");
  mobileMenuToggle.classList.remove("is-open");
  mobileMenuToggle.setAttribute("aria-expanded", "false");
  mobileMenuToggle.setAttribute("aria-label", "Abrir menu");
  mobileMenuPanel.setAttribute("aria-hidden", "true");
}

function openMobileMenu() {
  if (!mobileMenuToggle || !mobileMenuPanel) return;

  document.body.classList.add("mobile-menu-open");
  mobileMenuToggle.classList.add("is-open");
  mobileMenuToggle.setAttribute("aria-expanded", "true");
  mobileMenuToggle.setAttribute("aria-label", "Fechar menu");
  mobileMenuPanel.setAttribute("aria-hidden", "false");
}

function navigateFromMobileMenu(link) {
  const targetId = link.getAttribute("href");

  if (!targetId || !targetId.startsWith("#")) {
    closeMobileMenu();
    return;
  }

  closeMobileMenu();
  const scrollingElement = document.scrollingElement || document.documentElement;
  const runNavigation = () => {
    const target = document.querySelector(targetId);
    if (!target) return;

    const topbarHeight = mobileMenuToggle?.closest(".site-topbar")?.offsetHeight || 0;
    const offset = topbarHeight + 24;
    const targetTop = target.getBoundingClientRect().top + window.pageYOffset - offset;
    const nextTop = Math.max(0, targetTop);
    const startedAtTop = window.pageYOffset <= 4;

    if (startedAtTop) {
      const previousScrollBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, nextTop);
      scrollingElement.scrollTop = nextTop;

      window.setTimeout(() => {
        document.documentElement.style.scrollBehavior = previousScrollBehavior;
      }, 120);
    } else {
      window.scrollTo({
        top: nextTop,
        behavior: "smooth",
      });

      window.setTimeout(() => {
        if (Math.abs(window.pageYOffset - nextTop) > 4) {
          scrollingElement.scrollTop = nextTop;
        }
      }, 180);
    }

    if (window.history?.replaceState) {
      window.history.replaceState(null, "", targetId);
    } else {
      window.location.hash = targetId;
    }
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(runNavigation);
  });
}

if (mobileMenuToggle && mobileMenuPanel) {
  mobileMenuToggle.addEventListener("click", () => {
    if (document.body.classList.contains("mobile-menu-open")) {
      closeMobileMenu();
      return;
    }

    openMobileMenu();
  });

  mobileMenuLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!desktopLayout.matches) {
        event.preventDefault();
        navigateFromMobileMenu(link);
        return;
      }

      closeMobileMenu();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMobileMenu();
    }
  });

  document.addEventListener("click", (event) => {
    if (
      !desktopLayout.matches &&
      document.body.classList.contains("mobile-menu-open") &&
      !mobileMenuPanel.contains(event.target) &&
      !mobileMenuToggle.contains(event.target)
    ) {
      closeMobileMenu();
    }
  });
}

function setHeroCenter() {
  if (!hero) return;

  const rect = hero.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  rawMouse = { x: centerX, y: centerY };
  smoothMouse = { x: centerX, y: centerY };
}

function resizeCanvas() {
  if (!maskCanvas) return;

  maskCanvas.width = window.innerWidth;
  maskCanvas.height = window.innerHeight;
}

function clearReveal() {
  if (!maskCanvas || !maskContext || !revealLayer || !hero) return;

  maskContext.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  revealLayer.style.maskImage = "none";
  revealLayer.style.webkitMaskImage = "none";
  hero.classList.remove("hero--hovering");
}

function drawReveal(cursorX, cursorY) {
  if (!maskCanvas || !maskContext || !revealLayer || !hero) return;

  maskContext.clearRect(0, 0, maskCanvas.width, maskCanvas.height);

  const radius = 260;
  const gradient = maskContext.createRadialGradient(
    cursorX,
    cursorY,
    0,
    cursorX,
    cursorY,
    radius
  );

  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.4, "rgba(255,255,255,1)");
  gradient.addColorStop(0.6, "rgba(255,255,255,0.75)");
  gradient.addColorStop(0.75, "rgba(255,255,255,0.4)");
  gradient.addColorStop(0.88, "rgba(255,255,255,0.12)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  maskContext.fillStyle = gradient;
  maskContext.beginPath();
  maskContext.arc(cursorX, cursorY, radius, 0, Math.PI * 2);
  maskContext.fill();

  const maskUrl = `url(${maskCanvas.toDataURL()})`;
  revealLayer.style.maskImage = maskUrl;
  revealLayer.style.webkitMaskImage = maskUrl;
  hero.classList.add("hero--hovering");
}

function animateReveal() {
  smoothMouse.x += (rawMouse.x - smoothMouse.x) * 0.1;
  smoothMouse.y += (rawMouse.y - smoothMouse.y) * 0.1;

  if (finePointer.matches && isHovering) {
    drawReveal(smoothMouse.x, smoothMouse.y);
  } else {
    clearReveal();
  }

  frameId = requestAnimationFrame(animateReveal);
}

if (hero && revealLayer && maskCanvas && maskContext) {
  initLazyAutoplayVideos();
  applyMobileHeroVideo();
  resizeCanvas();
  setHeroCenter();
  clearReveal();
  animateReveal();

  hero.addEventListener("mousemove", (event) => {
    rawMouse = { x: event.clientX, y: event.clientY };
    isHovering = true;
  });

  hero.addEventListener("mouseenter", (event) => {
    rawMouse = { x: event.clientX, y: event.clientY };
    isHovering = true;
  });

  hero.addEventListener("mouseleave", () => {
    isHovering = false;
    setHeroCenter();
    clearReveal();
  });

  window.addEventListener("resize", () => {
    const currentWidth = window.innerWidth;
    const widthChanged = Math.abs(currentWidth - lastViewportWidth) > 8;
    lastViewportWidth = currentWidth;

    if (!widthChanged && !desktopLayout.matches) {
      return;
    }

    applyMobileHeroVideo();
    resizeCanvas();

    if (!isHovering) {
      setHeroCenter();
      clearReveal();
    }

    refreshScrollTriggers();
    scheduleVideoSectionRebuild();
  });

  window.addEventListener("beforeunload", () => {
    cancelAnimationFrame(frameId);
  });
} else {
  initLazyAutoplayVideos();
  applyMobileHeroVideo();
}

window.addEventListener("pageshow", () => {
  ensureHeroVideosPlayback();
  ensurePrimaryHeroVideoPlayback({ reload: true });
  refreshScrollTriggers();
});

window.addEventListener("focus", () => {
  ensureHeroVideosPlayback();
  ensurePrimaryHeroVideoPlayback();
  refreshScrollTriggers();
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    ensureHeroVideosPlayback();
    ensurePrimaryHeroVideoPlayback();
    refreshScrollTriggers();
  }
});

function initScrollScene() {
  // Hero now scrolls with the page normally, without the pinned/scrubbed delay.
  return;
}

initScrollScene();

function initMobileImpactSection() {
  if (!impactSection || !window.gsap || !window.ScrollTrigger || desktopLayout.matches) return;

  gsap.registerPlugin(ScrollTrigger);

  const impactTitle = impactSection.querySelector("h2");
  const impactCards = gsap.utils.toArray(".impact-card");
  const impactCta = impactSection.querySelector(".impact-cta");

  if (impactTitle) {
    gsap.fromTo(
      impactTitle,
      { opacity: 0, y: 28, filter: "blur(12px)" },
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.7,
        ease: "power2.out",
        scrollTrigger: {
          trigger: impactTitle,
          start: "top 88%",
          toggleActions: "play none none none",
        },
      }
    );
  }

  impactCards.forEach((card, index) => {
    gsap.fromTo(
      card,
      {
        opacity: 0,
        y: 42,
        filter: "blur(14px)",
        scale: 0.96,
        rotate: index === 1 ? 0 : index === 0 ? -1 : 1,
      },
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        scale: 1,
        rotate: 0,
        duration: 0.72,
        ease: "power2.out",
        scrollTrigger: {
          trigger: card,
          start: "top 90%",
          toggleActions: "play none none none",
        },
      }
    );
  });

  if (impactCta) {
    gsap.fromTo(
      impactCta,
      { opacity: 0, y: 24, filter: "blur(10px)" },
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.65,
        ease: "power2.out",
        scrollTrigger: {
          trigger: impactCta,
          start: "top 92%",
          toggleActions: "play none none none",
        },
      }
    );
  }
}

initMobileImpactSection();

function initStorySections() {
  if (!storySections.length || !window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);
  const isDesktop = desktopLayout.matches;

  storySections.forEach((section) => {
    const target = section.querySelector("[data-split='words']");
    if (!target || target.dataset.splitReady === "true") return;

    const text = target.textContent.trim();
    const words = text.split(/\s+/);
    target.innerHTML = words
      .map((word) => `<span class="word">${word}</span>`)
      .join(" ");
    target.dataset.splitReady = "true";

    const wordEls = target.querySelectorAll(".word");

    if (isDesktop) {
      gsap.to(wordEls, {
        opacity: 1,
        ease: "none",
        stagger: 0.5,
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
        },
      });
      return;
    }

    gsap.fromTo(
      wordEls,
      { opacity: 0.14, y: 10, filter: "blur(6px)" },
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        ease: "power2.out",
        stagger: 0.045,
        scrollTrigger: {
          trigger: section,
          start: "top 84%",
          toggleActions: "play none none none",
        },
      }
    );
  });
}

initStorySections();

function initPrinciplesSection() {
  if (!principleItems.length || !window.gsap || !window.ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);
  const isDesktop = desktopLayout.matches;

  if (principlesHeading) {
    gsap.set(principlesHeading, {
      y: 26,
      opacity: 0,
      filter: "blur(14px)",
      force3D: true,
    });

    if (isDesktop) {
      gsap.to(principlesHeading, {
        y: 0,
        opacity: 1,
        filter: "blur(0px)",
        ease: "none",
        scrollTrigger: {
          trigger: ".principles-section",
          start: "top 82%",
          end: "top 46%",
          scrub: 0.32,
        },
      });
    } else {
      gsap.to(principlesHeading, {
        y: 0,
        opacity: 1,
        filter: "blur(0px)",
        duration: 0.72,
        ease: "power2.out",
        scrollTrigger: {
          trigger: ".principles-section",
          start: "top 86%",
          toggleActions: "play none none none",
        },
      });
    }
  }

  gsap.set(principleItems, {
    y: 54,
    opacity: 0,
    filter: "blur(12px)",
    scale: 0.96,
    transformOrigin: "center bottom",
    force3D: true,
  });

  gsap.to(principleItems, isDesktop
    ? {
        y: 0,
        opacity: 1,
        filter: "blur(0px)",
        scale: 1,
        ease: "none",
        stagger: 0.12,
        scrollTrigger: {
          trigger: ".principles-section",
          start: "top 72%",
          end: "top 28%",
          scrub: 0.35,
        },
      }
    : {
        y: 0,
        opacity: 1,
        filter: "blur(0px)",
        scale: 1,
        duration: 0.72,
        ease: "power2.out",
        stagger: 0.1,
        scrollTrigger: {
          trigger: ".principles-section",
          start: "top 78%",
          toggleActions: "play none none none",
        },
      });
}

initPrinciplesSection();

function initVideoSection() {
  if (
    !videoSection ||
    !videoSticky ||
    !videoCards.length ||
    !window.gsap ||
    !window.ScrollTrigger
  ) {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const isDesktop = desktopLayout.matches;

  killVideoSectionAnimations();

  gsap.set([videoHeading, videoMarquee, ...videoCards], { clearProps: "all" });

  if (!isDesktop) {
    if (videoMedia) {
      gsap.set(videoMedia, {
        y: 18,
        scale: 0.985,
        opacity: 0.82,
        force3D: true,
      });
    }

    if (videoHeading) {
      gsap.set(videoHeading, {
        opacity: 0,
        y: 24,
        filter: "blur(10px)",
        force3D: true,
      });
    }

    if (videoMarquee) {
      gsap.set(videoMarquee, {
        opacity: 0,
        y: 22,
        filter: "blur(10px)",
        force3D: true,
      });
    }

    videoCards.forEach((card, index) => {
      gsap.set(card, {
        opacity: 0,
        y: 42 + index * 10,
        filter: "blur(14px)",
        scale: 0.965,
        force3D: true,
        transformOrigin: "center center",
      });
    });

    videoSectionTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: videoSection,
        start: "top 88%",
        end: "bottom 70%",
        scrub: 0.28,
        invalidateOnRefresh: true,
      },
    });

    if (videoMedia) {
      videoSectionTimeline.to(
        videoMedia,
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: "none",
          duration: 0.2,
        },
        0
      );
    }

    if (videoHeading) {
      videoSectionTimeline.to(
        videoHeading,
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          ease: "none",
          duration: 0.16,
        },
        0.04
      );
    }

    if (videoMarquee) {
      videoSectionTimeline.to(
        videoMarquee,
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          ease: "none",
          duration: 0.16,
        },
        0.14
      );
    }

    videoCards.forEach((card, index) => {
      videoSectionTimeline.to(
        card,
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          scale: 1,
          ease: "none",
          duration: 0.18,
        },
        0.24 + index * 0.14
      );
    });

    return;
  }

  if (videoHeading) {
    gsap.set(videoHeading, {
      opacity: 0,
      y: isDesktop ? 18 : 22,
      filter: "blur(14px)",
      force3D: true,
    });
  }

  videoCards.forEach((card) => {
    const direction = card.classList.contains("video-card--left") ? -1 : 1;

    gsap.set(card, {
      opacity: 0,
      x: direction * (isDesktop ? 90 : 38),
      y: isDesktop ? 70 : 44,
      filter: "blur(16px)",
      scale: 0.94,
      force3D: true,
      transformOrigin: "center center",
    });
  });

  videoSectionTimeline = gsap.timeline({
    scrollTrigger: {
      trigger: videoSection,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.25,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });

  if (videoHeading) {
    videoSectionTimeline.to(
      videoHeading,
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        ease: "none",
        duration: 0.16,
      },
      0.04
    );

    videoSectionTimeline.to(
      videoHeading,
      {
        opacity: isDesktop ? 0.34 : 0.78,
        y: -10,
        filter: isDesktop ? "blur(2px)" : "blur(0px)",
        ease: "none",
        duration: 0.2,
      },
      isDesktop ? 0.42 : 0.48
    );

    if (isDesktop) {
      videoSectionTimeline.to(
        videoHeading,
        {
          opacity: 0,
          y: -30,
          filter: "blur(8px)",
          ease: "none",
          duration: 0.16,
        },
        0.78
      );
    }
  }

  videoCards.forEach((card, index) => {
    videoSectionTimeline.to(
      card,
      {
        opacity: 1,
        x: 0,
        y: 0,
        filter: "blur(0px)",
        scale: 1,
        ease: "none",
        duration: 0.16,
      },
      0.14 + index * 0.16
    );
  });
}

initVideoSection();

function initSectionReveals() {
  if ((!revealHeadings.length && !revealCards.length) || !window.gsap || !window.ScrollTrigger) {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const isDesktop = desktopLayout.matches;

  if (revealHeadings.length) {
    gsap.set(revealHeadings, {
      y: 34,
      opacity: 0,
      filter: "blur(16px)",
      force3D: true,
    });

    revealHeadings.forEach((heading) => {
      gsap.fromTo(
        heading,
        {
          y: 34,
          opacity: 0,
          filter: "blur(16px)",
        },
        {
          y: 0,
          opacity: 1,
          filter: "blur(0px)",
          duration: 0.85,
          ease: "power2.out",
          scrollTrigger: {
            trigger: heading,
            start: isDesktop ? "top 88%" : "top 90%",
            toggleActions: isDesktop ? "play none none reverse" : "play none none none",
          },
        }
      );
    });
  }

  if (revealCards.length) {
    gsap.set(revealCards, {
      y: 52,
      opacity: 0,
      filter: "blur(18px)",
      scale: 0.955,
      force3D: true,
    });

    revealCards.forEach((card) => {
      gsap.fromTo(
        card,
        {
          y: 52,
          opacity: 0,
          filter: "blur(18px)",
          scale: 0.955,
        },
        {
          y: 0,
          opacity: 1,
          filter: "blur(0px)",
          scale: 1,
          duration: 0.9,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            start: isDesktop ? "top 90%" : "top 92%",
            toggleActions: isDesktop ? "play none none reverse" : "play none none none",
          },
        }
      );
    });
  }
}

initSectionReveals();

if (videoMedia && window.ScrollTrigger) {
  videoMedia.addEventListener("loadedmetadata", () => {
    refreshScrollTriggers();
  });
}

desktopLayout.addEventListener("change", scheduleVideoSectionRebuild);
desktopLayout.addEventListener("change", () => {
  if (desktopLayout.matches) {
    closeMobileMenu();
  }
});
