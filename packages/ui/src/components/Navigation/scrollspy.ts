class SiteNavigation extends HTMLElement {
  #abort?: AbortController;
  #observer?: IntersectionObserver;

  connectedCallback() {
    this.#teardown();

    this.#abort = new AbortController();
    const { signal } = this.#abort;
    this.#syncNavSize();

    const resize = new ResizeObserver(() => this.#syncNavSize());
    resize.observe(this);
    signal.addEventListener("abort", () => {
      resize.disconnect();
      document.documentElement.style.removeProperty("--cc-navigation-size-b");
    });

    const nav = this.querySelector(".cc-navigation-list");
    const links = [...(nav?.querySelectorAll<HTMLAnchorElement>("a[href^='#']") ?? [])];
    if (!nav || links.length === 0) return;

    const sections = links
      .map((link) => document.querySelector(link.getAttribute("href") ?? ""))
      .filter((section): section is HTMLElement => section instanceof HTMLElement);

    const setCurrent = (id: string | null) => {
      for (const link of links) {
        const match = id !== null && link.getAttribute("href") === `#${id}`;
        link.classList.toggle("is-current", match);
        if (match) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    };

    if (CSS.supports("scroll-target-group: auto")) {
      const syncFromTargetCurrent = () => {
        const currentLink = nav.querySelector("a:target-current");
        const href = currentLink?.getAttribute("href");
        setCurrent(href?.startsWith("#") ? href.slice(1) : null);
      };

      syncFromTargetCurrent();
      document.addEventListener("scrollend", syncFromTargetCurrent, { signal });
      return;
    }

    if (sections.length === 0) return;

    this.#observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setCurrent(visible.target.id);
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.25, 0.5] },
    );
    for (const section of sections) this.#observer.observe(section);
  }

  disconnectedCallback() {
    this.#teardown();
  }

  #syncNavSize() {
    const height = Math.ceil(this.getBoundingClientRect().height);
    if (height > 0) {
      document.documentElement.style.setProperty("--cc-navigation-size-b", `${height}px`);
    }
  }

  #teardown() {
    this.#abort?.abort();
    this.#abort = undefined;
    this.#observer?.disconnect();
    this.#observer = undefined;
  }
}

if (!customElements.get("site-navigation")) {
  customElements.define("site-navigation", SiteNavigation);
}
