import * as THREE from 'three';
import { WheelFinish } from '../types';
import { createBrushedMetalRoughnessTexture, createWoodGrainTexture } from './textures';

export interface WheelMaterialSet {
  primaryMetal: THREE.MeshPhysicalMaterial;
  accentMetal: THREE.MeshPhysicalMaterial;
  standBody: THREE.MeshStandardMaterial;
  pedestalBase: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshPhysicalMaterial;
  pointerTip: THREE.MeshPhysicalMaterial;
  steelShaft: THREE.MeshStandardMaterial;
  wheelFace: THREE.MeshPhysicalMaterial;
  rearFace: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createWheelMaterials(
  finish: WheelFinish,
  isSoftwareGl: boolean
): WheelMaterialSet {
  const brushedMap = createBrushedMetalRoughnessTexture();
  const woodMap = createWoodGrainTexture();

  const primaryMetal = new THREE.MeshPhysicalMaterial({
    color: 0xd9ae55,
    metalness: 0.92,
    roughness: 0.24,
    roughnessMap: brushedMap,
    anisotropy: isSoftwareGl ? 0 : 0.72,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
  });

  const accentMetal = new THREE.MeshPhysicalMaterial({
    color: 0xecd08b,
    metalness: 0.95,
    roughness: 0.16,
    anisotropy: isSoftwareGl ? 0 : 0.6,
  });

  const standBody = new THREE.MeshStandardMaterial({
    color: 0x1d222d,
    metalness: 0.55,
    roughness: 0.44,
    roughnessMap: brushedMap,
  });

  const pedestalBase = new THREE.MeshStandardMaterial({
    color: 0x151922,
    metalness: 0.22,
    roughness: 0.62,
  });

  const rimMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd4a84f,
    metalness: 0.9,
    roughness: 0.22,
    roughnessMap: brushedMap,
    anisotropy: isSoftwareGl ? 0 : 0.78,
    clearcoat: 0.25,
    clearcoatRoughness: 0.25,
  });

  const pointerTip = new THREE.MeshPhysicalMaterial({
    color: 0xc83e3b,
    metalness: 0.15,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const steelShaft = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.9,
    roughness: 0.2,
  });

  const wheelFace = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.32,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const rearFace = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.18,
    roughness: 0.45,
  });

  const set: WheelMaterialSet = {
    primaryMetal,
    accentMetal,
    standBody,
    pedestalBase,
    rimMaterial,
    pointerTip,
    steelShaft,
    wheelFace,
    rearFace,
    dispose: () => {
      brushedMap.dispose();
      woodMap.dispose();
      primaryMetal.dispose();
      accentMetal.dispose();
      standBody.dispose();
      pedestalBase.dispose();
      rimMaterial.dispose();
      pointerTip.dispose();
      steelShaft.dispose();
      wheelFace.dispose();
      rearFace.dispose();
    },
  };

  applyWheelFinish(set, finish, woodMap);
  return set;
}

export function applyWheelFinish(
  mats: WheelMaterialSet,
  finish: WheelFinish,
  woodMap?: THREE.CanvasTexture
): void {
  const resolvedWood = woodMap ?? createWoodGrainTexture();

  if (finish === 'brass') {
    mats.primaryMetal.color.setHex(0xd9ae55);
    mats.primaryMetal.metalness = 0.92;
    mats.primaryMetal.roughness = 0.24;

    mats.accentMetal.color.setHex(0xf0d58c);
    mats.accentMetal.metalness = 0.96;
    mats.accentMetal.roughness = 0.16;

    mats.rimMaterial.map = null;
    mats.rimMaterial.color.setHex(0xd4a84f);
    mats.rimMaterial.metalness = 0.9;
    mats.rimMaterial.roughness = 0.22;
    mats.rimMaterial.clearcoat = 0.25;

    mats.standBody.color.setHex(0x1f2430);
    mats.standBody.metalness = 0.52;
    mats.standBody.roughness = 0.46;

    mats.pedestalBase.map = null;
    mats.pedestalBase.color.setHex(0x151922);
    mats.pedestalBase.metalness = 0.22;
    mats.pedestalBase.roughness = 0.62;

    mats.pointerTip.color.setHex(0xc83e3b);
  } else if (finish === 'obsidian') {
    mats.primaryMetal.color.setHex(0xe2cfa0);
    mats.primaryMetal.metalness = 0.94;
    mats.primaryMetal.roughness = 0.18;

    mats.accentMetal.color.setHex(0xf3e6c2);
    mats.accentMetal.metalness = 0.96;
    mats.accentMetal.roughness = 0.14;

    mats.rimMaterial.map = null;
    mats.rimMaterial.color.setHex(0x1b202b);
    mats.rimMaterial.metalness = 0.86;
    mats.rimMaterial.roughness = 0.26;
    mats.rimMaterial.clearcoat = 0.45;

    mats.standBody.color.setHex(0x12151d);
    mats.standBody.metalness = 0.72;
    mats.standBody.roughness = 0.34;

    mats.pedestalBase.map = null;
    mats.pedestalBase.color.setHex(0x0f1219);
    mats.pedestalBase.metalness = 0.45;
    mats.pedestalBase.roughness = 0.5;

    mats.pointerTip.color.setHex(0xe5b85c);
  } else {
    // Nordic Maple & Brushed Copper
    mats.primaryMetal.color.setHex(0xcc7d52);
    mats.primaryMetal.metalness = 0.9;
    mats.primaryMetal.roughness = 0.22;

    mats.accentMetal.color.setHex(0xe59f75);
    mats.accentMetal.metalness = 0.93;
    mats.accentMetal.roughness = 0.18;

    mats.rimMaterial.map = resolvedWood;
    mats.rimMaterial.color.setHex(0xdcb88e);
    mats.rimMaterial.metalness = 0.04;
    mats.rimMaterial.roughness = 0.42;
    mats.rimMaterial.clearcoat = 0.28;

    mats.standBody.color.setHex(0x282e3a);
    mats.standBody.metalness = 0.62;
    mats.standBody.roughness = 0.38;

    mats.pedestalBase.map = resolvedWood;
    mats.pedestalBase.color.setHex(0xb88f64);
    mats.pedestalBase.metalness = 0.04;
    mats.pedestalBase.roughness = 0.54;

    mats.pointerTip.color.setHex(0xc4493b);
  }

  mats.rimMaterial.needsUpdate = true;
  mats.pedestalBase.needsUpdate = true;
  mats.primaryMetal.needsUpdate = true;
  mats.accentMetal.needsUpdate = true;
  mats.standBody.needsUpdate = true;
  mats.pointerTip.needsUpdate = true;
}
