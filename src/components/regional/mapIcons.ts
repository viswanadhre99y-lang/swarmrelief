import { Map as MapLibreMap } from "maplibre-gl";

export function registerHudIcons(map: MapLibreMap) {
  const makeIcon = (
    name: string,
    size: number,
    draw: (ctx: CanvasRenderingContext2D, s: number) => void
  ) => {
    if (map.hasImage(name)) return;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    draw(ctx, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    map.addImage(name, {
      width: size,
      height: size,
      data: imgData.data,
    });
  };

  makeIcon("icon-depot", 32, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 3);
    ctx.lineTo(s - 3, c);
    ctx.lineTo(c, s - 3);
    ctx.lineTo(3, c);
    ctx.closePath();
    ctx.fillStyle = "rgba(0, 255, 157, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.fillStyle = "#c8f7ff";
    ctx.fillRect(c - 3, c - 3, 6, 6);
  });

  makeIcon("icon-hospital", 30, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 61, 61, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff3d3d";
    ctx.stroke();
    ctx.fillStyle = "#ff3d3d";
    ctx.fillRect(c - 2, c - 6, 4, 12);
    ctx.fillRect(c - 6, c - 2, 12, 4);
  });

  makeIcon("icon-shelter", 30, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 4);
    ctx.lineTo(s - 4, s - 5);
    ctx.lineTo(4, s - 5);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 179, 0, 0.25)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffb300";
    ctx.stroke();
  });

  makeIcon("icon-village", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(30, 167, 255, 0.28)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1ea7ff";
    ctx.stroke();
  });

  makeIcon("icon-served", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, c - 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 255, 157, 0.25)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c - 5, c);
    ctx.lineTo(c - 1, c + 4);
    ctx.lineTo(c + 6, c - 4);
    ctx.strokeStyle = "#00ff9d";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  makeIcon("icon-truck", 28, (ctx, s) => {
    ctx.fillStyle = "#02060d";
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;
    ctx.fillRect(4, 7, s - 8, s - 14);
    ctx.strokeRect(4, 7, s - 8, s - 14);
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(s - 10, 9, 4, s - 18);
  });

  makeIcon("icon-4x4", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.arc(c, c, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#02060d";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#00ff9d";
    ctx.stroke();
    ctx.fillStyle = "#00ff9d";
    ctx.fillRect(c - 3, c - 3, 6, 6);
  });

  makeIcon("icon-boat", 28, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 3);
    ctx.lineTo(s - 6, c + 2);
    ctx.lineTo(c + 4, s - 5);
    ctx.lineTo(c - 4, s - 5);
    ctx.lineTo(6, c + 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(30, 167, 255, 0.35)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1ea7ff";
    ctx.stroke();
  });
}

