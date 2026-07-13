const body = document.body;
const nav = document.querySelector("[data-nav]");
const menuButton = document.querySelector(".boss-menu");
const drawer = document.querySelector("#boss-drawer");
const navLinks = document.querySelectorAll(".boss-nav__links a, .boss-drawer a");
const revealItems = document.querySelectorAll("[data-reveal]");
const sections = document.querySelectorAll("section[id]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let activeFrame = null;

function setScrolledState() {
  body.classList.toggle("is-scrolled", window.scrollY > 8);
}

function closeDrawer() {
  if (!drawer || !menuButton) return;

  body.classList.remove("menu-open");
  drawer.classList.remove("is-open");
  menuButton.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  menuButton.setAttribute("aria-expanded", "false");
}

function openDrawer() {
  if (!drawer || !menuButton) return;

  body.classList.add("menu-open");
  drawer.classList.add("is-open");
  menuButton.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  menuButton.setAttribute("aria-expanded", "true");
}

function toggleDrawer() {
  if (body.classList.contains("menu-open")) {
    closeDrawer();
  } else {
    openDrawer();
  }
}

function updateActiveLink() {
  let currentId = "inicio";
  const offset = window.innerHeight * 0.34;

  sections.forEach((section) => {
    if (section.getBoundingClientRect().top <= offset) {
      currentId = section.id;
    }
  });

  navLinks.forEach((link) => {
    const isCurrent = link.getAttribute("href") === `#${currentId}`;
    link.classList.toggle("is-active", isCurrent);
  });
}

function requestScrollUpdate() {
  if (activeFrame) return;

  activeFrame = window.requestAnimationFrame(() => {
    setScrolledState();
    updateActiveLink();
    activeFrame = null;
  });
}

function scrollToTarget(event) {
  const link = event.currentTarget;
  const href = link.getAttribute("href");

  if (!href || !href.startsWith("#")) return;

  const target = href === "#top" ? document.querySelector("#top") : document.querySelector(href);
  if (!target) return;

  event.preventDefault();
  closeDrawer();

  const navHeight = nav ? nav.offsetHeight + 18 : 0;
  const targetY = target.getBoundingClientRect().top + window.scrollY - navHeight;

  window.scrollTo({
    top: Math.max(targetY, 0),
    behavior: prefersReducedMotion ? "auto" : "smooth",
  });
}

function prepareReveals() {
  if (!revealItems.length) return;

  revealItems.forEach((item, index) => {
    item.style.setProperty("--reveal-delay", `${Math.min((index % 5) * 55, 220)}ms`);
  });

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    {
      rootMargin: "0px 0px -8% 0px",
      threshold: 0.16,
    },
  );

  revealItems.forEach((item) => observer.observe(item));
}

if (menuButton) {
  menuButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleDrawer();
  });
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", scrollToTarget);
});

document.addEventListener("click", (event) => {
  if (!body.classList.contains("menu-open")) return;
  if (drawer?.contains(event.target) || menuButton?.contains(event.target)) return;

  closeDrawer();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeDrawer();
  }
});

window.addEventListener("scroll", requestScrollUpdate, { passive: true });
window.addEventListener("resize", requestScrollUpdate, { passive: true });
window.addEventListener("orientationchange", () => {
  closeDrawer();
  requestScrollUpdate();
});

prepareReveals();
setScrolledState();
updateActiveLink();
