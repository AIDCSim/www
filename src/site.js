// Language preference persistence and scroll-spy outline; every page works without JS.
const LANG_KEY = "aidcsim.docs.lang";
const page = document.documentElement.dataset.lang;

for (const a of document.querySelectorAll(".lang a[data-lang]")) {
  a.addEventListener("click", () => {
    localStorage.setItem(LANG_KEY, a.dataset.lang);
    a.hash = location.hash;
  });
}

const wanted = localStorage.getItem(LANG_KEY);
const twin = wanted && wanted !== page && document.querySelector(`.lang a[data-lang="${wanted}"]`);
if (twin) location.replace(twin.href + location.hash);

const links = [...document.querySelectorAll(".outline a")];
if (links.length) {
  const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  const mark = () => {
    let current = 0;
    targets.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top < 120) current = i;
    });
    links.forEach((a, i) =>
      i === current ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"),
    );
  };
  addEventListener("scroll", mark, { passive: true });
  mark();
}
