"use client";

/**
 * Generates an offline, deterministic dark-Earth + night-side city lights texture
 * on an offscreen canvas so the 3D globe never depends on external image CDNs.
 */

const CONTINENT_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 65], [-140, 70], [-100, 72], [-78, 62], [-55, 52], [-66, 44],
    [-75, 35], [-81, 25], [-90, 29], [-97, 26], [-104, 19], [-88, 14],
    [-79, 9], [-84, 10], [-95, 15], [-108, 23], [-117, 32], [-124, 42],
    [-130, 54], [-150, 60], [-168, 65],
  ],
  // South America
  [
    [-80, 10], [-70, 12], [-52, 4], [-35, -6], [-38, -14], [-41, -22],
    [-52, -33], [-64, -42], [-68, -54], [-74, -52], [-72, -36], [-71, -18],
    [-81, -5], [-80, 10],
  ],
  // Europe
  [
    [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54], [10, 58],
    [5, 61], [16, 69], [28, 71], [40, 66], [42, 56], [38, 46], [28, 41],
    [22, 37], [15, 38], [12, 44], [5, 43], [-5, 36], [-9, 37],
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [25, 32], [33, 31], [43, 12],
    [51, 12], [44, 2], [40, -10], [35, -24], [28, -33], [18, -34], [14, -22],
    [12, -6], [8, 4], [-4, 5], [-15, 11], [-17, 15],
  ],
  // Asia
  [
    [36, 42], [48, 42], [55, 55], [65, 68], [95, 73], [135, 70], [170, 66],
    [162, 55], [142, 52], [132, 42], [122, 38], [121, 30], [114, 22],
    [108, 16], [104, 2], [98, 10], [92, 22], [86, 20], [80, 13], [77, 8],
    [72, 20], [66, 25], [56, 26], [48, 30], [35, 32], [36, 42],
  ],
  // Australia
  [
    [114, -22], [129, -14], [142, -11], [153, -25], [150, -37], [138, -35],
    [128, -32], [115, -34], [114, -22],
  ],
  // Greenland
  [
    [-52, 60], [-42, 60], [-20, 72], [-28, 82], [-56, 80], [-52, 60],
  ],
  // Madagascar
  [
    [49, -12], [50, -18], [47, -25], [44, -24], [45, -16], [49, -12],
  ],
  // Japan / Archipelago hint
  [
    [131, 32], [136, 35], [141, 38], [145, 44], [141, 45], [136, 37], [131, 32],
  ],
  // Indonesia / Maritime SE Asia hint
  [
    [96, 5], [104, -1], [114, -7], [118, -8], [108, -6], [96, 5],
  ],
];

// Major city coordinates [lng, lat, intensity] for night-side glow
const CITY_LIGHTS: Array<[number, number, number]> = [
  [78.48, 17.38, 1.0], // Hyderabad
  [72.87, 19.07, 0.95], // Mumbai
  [77.21, 28.61, 0.95], // Delhi
  [80.27, 13.08, 0.85], // Chennai
  [77.59, 12.97, 0.9], // Bengaluru
  [88.36, 22.57, 0.9], // Kolkata
  [76.27, 9.93, 0.85], // Kochi / Kerala
  [91.74, 26.14, 0.8], // Guwahati / Assam
  [90.41, 23.81, 0.95], // Dhaka
  [89.54, 22.85, 0.85], // Khulna
  [100.5, 13.75, 0.85], // Bangkok
  [103.82, 1.35, 0.9], // Singapore
  [106.84, -6.2, 0.9], // Jakarta
  [121.47, 31.23, 0.95], // Shanghai
  [116.4, 39.9, 0.95], // Beijing
  [114.17, 22.31, 0.95], // Hong Kong
  [139.69, 35.68, 1.0], // Tokyo
  [126.97, 37.56, 0.9], // Seoul
  [55.27, 25.2, 0.9], // Dubai
  [46.67, 24.71, 0.8], // Riyadh
  [31.23, 30.04, 0.95], // Cairo
  [28.97, 41.01, 0.9], // Istanbul
  [37.61, 55.75, 0.9], // Moscow
  [13.4, 52.52, 0.85], // Berlin
  [2.35, 48.85, 0.95], // Paris
  [-0.12, 51.5, 0.95], // London
  [-3.7, 40.41, 0.85], // Madrid
  [12.49, 41.9, 0.85], // Rome
  [3.37, 6.52, 0.85], // Lagos
  [28.04, -26.2, 0.85], // Johannesburg
  [34.84, -19.84, 0.75], // Beira
  [36.82, -1.29, 0.8], // Nairobi
  [-74.0, 40.71, 1.0], // New York
  [-87.62, 41.87, 0.9], // Chicago
  [-118.24, 34.05, 0.95], // Los Angeles
  [-122.41, 37.77, 0.85], // San Francisco
  [-99.13, 19.43, 0.9], // Mexico City
  [-46.63, -23.55, 0.95], // Sao Paulo
  [-58.38, -34.6, 0.9], // Buenos Aires
  [-74.07, 4.71, 0.8], // Bogota
  [151.2, -33.86, 0.85], // Sydney
  [144.96, -37.81, 0.8], // Melbourne
];

let cachedTextureUrl: string | null = null;

function lonLatToXY(lng: number, lat: number, w: number, h: number): [number, number] {
  const x = ((lng + 180) / 360) * w;
  const y = ((90 - lat) / 180) * h;
  return [x, y];
}

export function createDarkEarthTexture(): string {
  if (cachedTextureUrl) return cachedTextureUrl;
  if (typeof document === "undefined") return "";

  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Deep ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, "#020814");
  oceanGrad.addColorStop(0.5, "#030b1a");
  oceanGrad.addColorStop(1, "#020712");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lng tactical graticule
  ctx.strokeStyle = "rgba(0, 229, 255, 0.08)";
  ctx.lineWidth = 0.7;
  for (let lng = -150; lng <= 180; lng += 30) {
    const [x] = lonLatToXY(lng, 0, w, h);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const [, y] = lonLatToXY(0, lat, w, h);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Continents with dark slate fill and cyan holographic shoreline
  ctx.fillStyle = "#08172b";
  ctx.strokeStyle = "rgba(0, 229, 255, 0.42)";
  ctx.lineWidth = 1.25;
  ctx.shadowColor = "rgba(0, 229, 255, 0.35)";
  ctx.shadowBlur = 4;

  for (const poly of CONTINENT_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const [x, y] = lonLatToXY(lng, lat, w, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.shadowBlur = 0;

  // Night-side city lights (warm amber-gold core + soft cyan/amber scatter)
  for (const [lng, lat, intensity] of CITY_LIGHTS) {
    const [cx, cy] = lonLatToXY(lng, lat, w, h);
    const radius = 7 * intensity;
    const glow = ctx.createRadialGradient(cx, cy, 0.4, cx, cy, radius);
    glow.addColorStop(0, `rgba(255, 220, 140, ${0.9 * intensity})`);
    glow.addColorStop(0.35, `rgba(255, 179, 0, ${0.42 * intensity})`);
    glow.addColorStop(1, "rgba(255, 179, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Deterministic satellite cluster dots around major hubs
    for (let i = 0; i < 4; i++) {
      const angle = ((lng + lat + i * 73) % 360) * (Math.PI / 180);
      const dist = 2.5 + ((i * 1.7) % 4);
      ctx.fillStyle = "rgba(255, 215, 130, 0.55)";
      ctx.fillRect(
        cx + Math.cos(angle) * dist,
        cy + Math.sin(angle) * dist,
        1.1,
        1.1
      );
    }
  }

  cachedTextureUrl = canvas.toDataURL("image/png");
  return cachedTextureUrl;
}
