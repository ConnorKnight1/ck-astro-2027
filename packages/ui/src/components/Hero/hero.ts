import { createField, fieldPeak, heroPalette, paintField, splat, stepField } from "./fluid.ts";

const QUIET = 0.02;

class SiteHero extends HTMLElement {
  #abort?: AbortController;
  #frame = 0;
  #running = false;
  #visible = true;
  #last = 0;
  #time = 0;
  #pointer: { x: number; y: number } | null = null;
  #field = createField(1, 1);
  #canvas: HTMLCanvasElement | null = null;
  #buffer: HTMLCanvasElement | null = null;
  #image: ImageData | null = null;

  connectedCallback() {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    this.#canvas = this.querySelector(".cc-hero-smoke");
    if (!this.#canvas) return;

    this.#abort = new AbortController();
    const { signal } = this.#abort;
    this.classList.add("is-ready");

    this.#resize();

    const resize = new ResizeObserver(() => this.#resize());
    resize.observe(this);
    signal.addEventListener("abort", () => resize.disconnect());

    this.addEventListener(
      "pointermove",
      (event) => {
        const rect = this.getBoundingClientRect();
        const x = (event.clientX - rect.left) / Math.max(rect.width, 1);
        const y = (event.clientY - rect.top) / Math.max(rect.height, 1);
        if (this.#pointer) {
          const dx = (x - this.#pointer.x) * 38;
          const dy = (y - this.#pointer.y) * 38;
          splat(this.#field, x, y, dx * 1.35, dy * 1.35, 0.36, 3.6);
          this.#start();
        }
        this.#pointer = { x, y };
      },
      { signal },
    );

    this.addEventListener(
      "pointerleave",
      () => {
        this.#pointer = null;
      },
      { signal },
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.#stop();
        else if (this.#visible && fieldPeak(this.#field) > QUIET) this.#start();
      },
      { signal },
    );

    if ("contentVisibility" in document.documentElement.style) {
      this.addEventListener(
        "contentvisibilityautostatechange",
        (event) => {
          this.#visible = !(event as Event & { skipped?: boolean }).skipped;
          if (!this.#visible) this.#stop();
          else if (!document.hidden && fieldPeak(this.#field) > QUIET) this.#start();
        },
        { signal },
      );
    } else {
      const observer = new IntersectionObserver(
        ([entry]) => {
          this.#visible = Boolean(entry?.isIntersecting);
          if (!this.#visible) this.#stop();
          else if (!document.hidden && fieldPeak(this.#field) > QUIET) this.#start();
        },
        { rootMargin: "200px" },
      );
      observer.observe(this);
      signal.addEventListener("abort", () => observer.disconnect());
    }

    motion.addEventListener(
      "change",
      () => {
        if (!motion.matches) return;
        this.#stop();
        this.#clear();
        this.#abort?.abort();
      },
      { signal },
    );
  }

  disconnectedCallback() {
    this.#stop();
    this.#abort?.abort();
  }

  #resize() {
    if (!this.#canvas) return;
    const rect = this.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.#canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.#canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.#field = createField(rect.width, rect.height);
    this.#buffer = document.createElement("canvas");
    this.#buffer.width = this.#field.cols;
    this.#buffer.height = this.#field.rows;
    this.#image = this.#buffer.getContext("2d")?.createImageData(this.#field.cols, this.#field.rows) ?? null;
    this.#clear();
  }

  #start() {
    if (this.#running || !this.#visible || document.hidden) return;
    this.#running = true;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame((now) => this.#tick(now));
  }

  #stop() {
    this.#running = false;
    cancelAnimationFrame(this.#frame);
  }

  #clear() {
    if (!this.#canvas) return;
    const ctx = this.#canvas.getContext("2d");
    ctx?.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
  }

  #tick(now: number) {
    if (!this.#running || !this.#canvas || !this.#buffer || !this.#image) return;
    const dt = Math.min(0.033, (now - this.#last) / 1000);
    this.#last = now;
    this.#time += dt;

    stepField(this.#field, dt * 18, this.#time);

    const palette = heroPalette();
    paintField(this.#field, this.#image, palette.lime, palette.paper);
    const bufferCtx = this.#buffer.getContext("2d");
    const ctx = this.#canvas.getContext("2d");
    if (!bufferCtx || !ctx) return;
    bufferCtx.putImageData(this.#image, 0, 0);
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.#buffer, 0, 0, this.#canvas.width, this.#canvas.height);

    if (fieldPeak(this.#field) <= QUIET) {
      this.#stop();
      this.#clear();
      return;
    }

    this.#frame = requestAnimationFrame((next) => this.#tick(next));
  }
}

if (!customElements.get("site-hero")) {
  customElements.define("site-hero", SiteHero);
}
