import * as THREE from 'three';
import { Student, WheelFinish } from '../types';

export const FINISH_PALETTES: Record<
  WheelFinish,
  {
    slices: string[];
    textColor: string;
    ringStroke: string;
    hubBacking: string;
    confettiColors: number[];
  }
> = {
  brass: {
    slices: [
      '#1e4d6b', // deep cobalt
      '#225c4b', // pine emerald
      '#8c2f39', // burgundy wine
      '#b86b27', // burnt amber
      '#2d4373', // royal indigo
      '#316879', // slate teal
      '#7a3e65', // velvet plum
      '#9e472b', // terracotta
    ],
    textColor: '#f8f6f0',
    ringStroke: 'rgba(218, 178, 92, 0.55)',
    hubBacking: '#1a1e28',
    confettiColors: [0xe6be6a, 0xf8f6f0, 0x3b82a6, 0xd46a4e, 0x3a9679],
  },
  obsidian: {
    slices: [
      '#1e293b', // midnight slate
      '#164e63', // deep cyan-slate
      '#4c1d3d', // dark wine
      '#78350f', // dark bronze
      '#1e3a5f', // navy steel
      '#14532d', // deep forest
      '#3b2854', // smoked amethyst
      '#6b2121', // oxblood
    ],
    textColor: '#f5efe1',
    ringStroke: 'rgba(229, 211, 168, 0.5)',
    hubBacking: '#11141c',
    confettiColors: [0xe5d3a8, 0xffffff, 0x64748b, 0xc99a5b, 0x38bdf8],
  },
  maple: {
    slices: [
      '#3d6b5c', // architectural sage
      '#2f5275', // fjord blue
      '#c4872c', // warm ochre
      '#b85443', // coral clay
      '#475569', // slate
      '#6b7b3c', // moss olive
      '#8f4d5e', // muted rose
      '#3a6e7a', // nordic teal
    ],
    textColor: '#fcfaf5',
    ringStroke: 'rgba(255, 248, 235, 0.45)',
    hubBacking: '#262b36',
    confettiColors: [0xd98a5b, 0xfcfaf5, 0x3d6b5c, 0xc4872c, 0x2f5275],
  },
};

export function getSliceColor(index: number, total: number, finish: WheelFinish): string {
  const palette = FINISH_PALETTES[finish].slices;
  if (total <= 1) return palette[0];
  let colorIdx = index % palette.length;
  // Avoid first and last slice matching when total % palette.length === 1
  if (index === total - 1 && colorIdx === 0 && palette.length > 2) {
    colorIdx = Math.floor(palette.length / 2);
  }
  return palette[colorIdx];
}

/**
 * Generates a razor-sharp 2048x2048 CanvasTexture for the wheel dial face.
 * Matches the 3D polar coordinates where slice i spans [i * sliceArc, (i+1) * sliceArc]
 * in 3D XY (+Z front), mapping to canvas angles [-thetaEnd, -thetaStart].
 */
export function createWheelFaceTexture(
  students: Student[],
  finish: WheelFinish,
  maxAnisotropy: number,
  highlightIndex: number = -1
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.492;
  const innerHubR = size * 0.135;
  const theme = FINISH_PALETTES[finish];

  ctx.clearRect(0, 0, size, size);

  const count = Math.max(1, students.length);
  const sliceArc = (Math.PI * 2) / count;

  // Base disc fill
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = theme.hubBacking;
  ctx.fill();

  // Draw each wedge
  for (let i = 0; i < count; i++) {
    const thetaStart = i * sliceArc;
    const thetaEnd = (i + 1) * sliceArc;
    const canvasStart = -thetaEnd;
    const canvasEnd = -thetaStart;
    const canvasMid = -(thetaStart + thetaEnd) / 2;

    const baseColor = getSliceColor(i, count, finish);

    // Subtle radial depth gradient per slice for lacquered enamel richness
    const grad = ctx.createRadialGradient(cx, cy, innerHubR, cx, cy, outerR);
    grad.addColorStop(0, shadeHex(baseColor, -14));
    grad.addColorStop(0.55, baseColor);
    grad.addColorStop(0.92, shadeHex(baseColor, 8));
    grad.addColorStop(1, shadeHex(baseColor, -18));

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, canvasStart, canvasEnd);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle highlight shimmer on the winning slice
    if (i === highlightIndex) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, canvasStart, canvasEnd);
      ctx.closePath();
      const winGrad = ctx.createRadialGradient(cx, cy, innerHubR, cx, cy, outerR);
      winGrad.addColorStop(0, 'rgba(255, 232, 163, 0.12)');
      winGrad.addColorStop(0.7, 'rgba(255, 224, 130, 0.28)');
      winGrad.addColorStop(1, 'rgba(255, 210, 95, 0.42)');
      ctx.fillStyle = winGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 230, 145, 0.9)';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp hairline border between slices (reinforced physically by 3D ribs)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(canvasStart) * outerR,
      cy + Math.sin(canvasStart) * outerR
    );
    ctx.strokeStyle = theme.ringStroke;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Draw student name radially
    const label = students[i]?.name ?? 'Add Students';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(canvasMid);

    // Compute readable font size that adapts cleanly from 2 to 40+ students
    const arcHeightAtMid = 2 * (outerR * 0.68) * Math.sin(Math.min(sliceArc / 2, Math.PI / 4));
    const maxFontByArc = Math.floor(arcHeightAtMid * 0.48);
    const fontSize = Math.max(24, Math.min(72, maxFontByArc));

    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const maxTextWidth = outerR - innerHubR - 145;
    let displayText = label.trim();
    if (ctx.measureText(displayText).width > maxTextWidth) {
      while (displayText.length > 2 && ctx.measureText(displayText + '…').width > maxTextWidth) {
        displayText = displayText.slice(0, -1);
      }
      displayText += '…';
    }

    // Subtle text drop shadow for legibility at grazing angles
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;

    ctx.fillStyle = i === highlightIndex ? '#ffffff' : theme.textColor;
    ctx.fillText(displayText, outerR - 86, 0);

    // Subtle small index numeral near inner hub ring
    if (count <= 24) {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.font = `600 ${Math.max(18, Math.min(28, Math.floor(fontSize * 0.45)))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillText(String(i + 1).padStart(2, '0'), innerHubR + 36, 0);
    }

    ctx.restore();
  }

  // Decorative outer track inlay ring
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 28, 0, Math.PI * 2);
  ctx.strokeStyle = theme.ringStroke;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Inner concentric collar line around hub
  ctx.beginPath();
  ctx.arc(cx, cy, innerHubR + 12, 0, Math.PI * 2);
  ctx.strokeStyle = theme.ringStroke;
  ctx.lineWidth = 6;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return texture;
}

/**
 * Subtle brushed-metal linear roughness/bump map for machined brass & steel surfaces.
 */
export function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 110 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural fine grain wood texture for the Maple finish.
 */
export function createWoodGrainTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c89f72';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * size;
    const alpha = 0.04 + Math.random() * 0.08;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(110, 68, 34, ${alpha})` : `rgba(245, 224, 194, ${alpha * 0.7})`;
    ctx.lineWidth = 1.5 + Math.random() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin(x * 0.015 + i * 0.4) * 5;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft radial contact shadow plane placed beneath the pedestal at y = 0.015.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(2, 4, 10, 0.72)');
  grad.addColorStop(0.45, 'rgba(2, 4, 10, 0.36)');
  grad.addColorStop(0.75, 'rgba(2, 4, 10, 0.12)');
  grad.addColorStop(1, 'rgba(2, 4, 10, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Subtle matte studio slate floor texture with faint architectural concentric guide rings.
 */
export function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  grad.addColorStop(0, '#1c212e');
  grad.addColorStop(0.55, '#141822');
  grad.addColorStop(1, '#0e1118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural stage rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 2;
  [160, 260, 380].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Rear wooden/lacquered medallion backplate texture so inspecting the wheel from 360° looks crafted.
 */
export function createRearBackplateTexture(finish: WheelFinish, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const bg = finish === 'maple' ? '#b68c60' : finish === 'obsidian' ? '#141821' : '#20242f';
  const accent = finish === 'maple' ? '#8c6139' : '#c9a050';

  const grad = ctx.createRadialGradient(cx, cy, 50, cx, cy, size * 0.5);
  grad.addColorStop(0, shadeHex(bg, 10));
  grad.addColorStop(0.85, bg);
  grad.addColorStop(1, shadeHex(bg, -18));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Machined concentric grooves
  for (let r = 120; r <= 460; r += 55) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 110 === 0 ? accent : 'rgba(255,255,255,0.06)';
    ctx.globalAlpha = r % 110 === 0 ? 0.35 : 0.6;
    ctx.lineWidth = r % 110 === 0 ? 4 : 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Radial spokes engraved lines
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
    ctx.lineTo(cx + Math.cos(a) * 440, cy + Math.sin(a) * 440);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round((255 * percent) / 100)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round((255 * percent) / 100)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round((255 * percent) / 100)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
