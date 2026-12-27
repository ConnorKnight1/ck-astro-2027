import { readTokenColor, type Rgb } from "./color.ts";

type Field = {
  cols: number;
  rows: number;
  dens: Float32Array;
  dens0: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vx0: Float32Array;
  vy0: Float32Array;
};

const COLS = 96;

function idx(field: Field, x: number, y: number) {
  return x + y * field.cols;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function sample(field: Field, data: Float32Array, x: number, y: number) {
  const x0 = clamp(Math.floor(x), 0, field.cols - 1);
  const y0 = clamp(Math.floor(y), 0, field.rows - 1);
  const x1 = clamp(x0 + 1, 0, field.cols - 1);
  const y1 = clamp(y0 + 1, 0, field.rows - 1);
  const sx = x - x0;
  const sy = y - y0;
  const a = data[idx(field, x0, y0)];
  const b = data[idx(field, x1, y0)];
  const c = data[idx(field, x0, y1)];
  const d = data[idx(field, x1, y1)];
  return a * (1 - sx) * (1 - sy) + b * sx * (1 - sy) + c * (1 - sx) * sy + d * sx * sy;
}

function fade(data: Float32Array, amount: number) {
  for (let i = 0; i < data.length; i += 1) data[i] *= amount;
}

function advect(field: Field, dest: Float32Array, source: Float32Array, dt: number) {
  for (let y = 1; y < field.rows - 1; y += 1) {
    for (let x = 1; x < field.cols - 1; x += 1) {
      const i = idx(field, x, y);
      dest[i] = sample(field, source, x - field.vx[i] * dt, y - field.vy[i] * dt);
    }
  }
}

function project(field: Field) {
  const { cols, rows, vx, vy, vx0, vy0 } = field;
  vx0.fill(0);
  vy0.fill(0);

  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const i = idx(field, x, y);
      vx0[i] = -0.5 * (vx[idx(field, x + 1, y)] - vx[idx(field, x - 1, y)] + vy[idx(field, x, y + 1)] - vy[idx(field, x, y - 1)]);
    }
  }

  for (let k = 0; k < 8; k += 1) {
    for (let y = 1; y < rows - 1; y += 1) {
      for (let x = 1; x < cols - 1; x += 1) {
        const i = idx(field, x, y);
        vy0[i] =
          (vx0[i] +
            vy0[idx(field, x - 1, y)] +
            vy0[idx(field, x + 1, y)] +
            vy0[idx(field, x, y - 1)] +
            vy0[idx(field, x, y + 1)]) *
          0.25;
      }
    }
  }

  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const i = idx(field, x, y);
      vx[i] -= 0.5 * (vy0[idx(field, x + 1, y)] - vy0[idx(field, x - 1, y)]);
      vy[i] -= 0.5 * (vy0[idx(field, x, y + 1)] - vy0[idx(field, x, y - 1)]);
    }
  }
}

function curl(field: Field, time: number) {
  for (let y = 1; y < field.rows - 1; y += 1) {
    for (let x = 1; x < field.cols - 1; x += 1) {
      const i = idx(field, x, y);
      const nx = x / field.cols;
      const ny = y / field.rows;
      field.vx[i] += Math.sin(ny * 11.4 + time * 0.42) * 0.03;
      field.vy[i] += Math.cos(nx * 8.6 - time * 0.33) * 0.024 - 0.016;
    }
  }
}

function vorticity(field: Field) {
  const { cols, rows, vx, vy, vx0 } = field;
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      const i = idx(field, x, y);
      vx0[i] = 0.5 * (vy[idx(field, x + 1, y)] - vy[idx(field, x - 1, y)] - (vx[idx(field, x, y + 1)] - vx[idx(field, x, y - 1)]));
    }
  }

  for (let y = 2; y < rows - 2; y += 1) {
    for (let x = 2; x < cols - 2; x += 1) {
      const i = idx(field, x, y);
      const dx = 0.5 * (Math.abs(vx0[idx(field, x + 1, y)]) - Math.abs(vx0[idx(field, x - 1, y)]));
      const dy = 0.5 * (Math.abs(vx0[idx(field, x, y + 1)]) - Math.abs(vx0[idx(field, x, y - 1)]));
      const len = Math.hypot(dx, dy) + 1e-5;
      const force = 0.28 * vx0[i];
      vx[i] += (dy / len) * force;
      vy[i] -= (dx / len) * force;
    }
  }
}

export function createField(width: number, height: number): Field {
  const cols = COLS;
  const rows = Math.max(28, Math.round((COLS * height) / Math.max(width, 1)));
  const size = cols * rows;
  return {
    cols,
    rows,
    dens: new Float32Array(size),
    dens0: new Float32Array(size),
    vx: new Float32Array(size),
    vy: new Float32Array(size),
    vx0: new Float32Array(size),
    vy0: new Float32Array(size),
  };
}

export function fieldPeak(field: Field) {
  let peak = 0;
  for (let i = 0; i < field.dens.length; i += 1) {
    if (field.dens[i] > peak) peak = field.dens[i];
  }
  return peak;
}

export function splat(
  field: Field,
  x: number,
  y: number,
  dx: number,
  dy: number,
  amount: number,
  radius: number,
) {
  const cx = x * (field.cols - 1);
  const cy = y * (field.rows - 1);
  const r = Math.max(1.4, radius);
  const minX = clamp(Math.floor(cx - r * 2), 1, field.cols - 2);
  const maxX = clamp(Math.ceil(cx + r * 2), 1, field.cols - 2);
  const minY = clamp(Math.floor(cy - r * 2), 1, field.rows - 2);
  const maxY = clamp(Math.ceil(cy + r * 2), 1, field.rows - 2);

  for (let gy = minY; gy <= maxY; gy += 1) {
    for (let gx = minX; gx <= maxX; gx += 1) {
      const dist = Math.hypot(gx - cx, gy - cy);
      const falloff = Math.exp(-(dist * dist) / (r * r));
      if (falloff < 0.02) continue;
      const i = idx(field, gx, gy);
      field.dens[i] = Math.min(1.35, field.dens[i] + amount * falloff);
      field.vx[i] += dx * falloff;
      field.vy[i] += dy * falloff;
    }
  }
}

export function stepField(field: Field, dt: number, time: number) {
  curl(field, time);
  vorticity(field);
  field.vx0.set(field.vx);
  field.vy0.set(field.vy);
  advect(field, field.vx, field.vx0, dt);
  advect(field, field.vy, field.vy0, dt);
  project(field);
  field.dens0.set(field.dens);
  advect(field, field.dens, field.dens0, dt);
  fade(field.dens, 0.988);
  fade(field.vx, 0.982);
  fade(field.vy, 0.982);
}

export function paintField(field: Field, image: ImageData, lime: Rgb, paper: Rgb) {
  const { data } = image;
  for (let y = 0; y < field.rows; y += 1) {
    for (let x = 0; x < field.cols; x += 1) {
      const d = field.dens[idx(field, x, y)];
      const i = (x + y * field.cols) * 4;
      const heat = clamp((d - 0.42) / 0.7, 0, 1) * 0.34;
      data[i] = lime.r + (paper.r - lime.r) * heat;
      data[i + 1] = lime.g + (paper.g - lime.g) * heat;
      data[i + 2] = lime.b + (paper.b - lime.b) * heat;
      data[i + 3] = clamp(d * 255, 0, 220);
    }
  }
}

export function heroPalette() {
  return {
    lime: readTokenColor("--primitive-color-lime", { r: 200, g: 240, b: 77 }),
    paper: readTokenColor("--primitive-color-paper", { r: 230, g: 232, b: 226 }),
  };
}
