import * as THREE from 'three';
import {
  makeBookcase3D,
  makeChandelier3D,
  makeClubChair3D,
  makeCredenza3D,
  makeDesk3D,
  makeFireplace3D,
  makeFloorLamp3D,
  makeFramedArt3D,
  makePalm3D,
  makeRug3D,
  makeSofa3D,
  makeSunburstMirror3D,
  makeTableLamp3D,
  makeWindow3D
} from './RoomFurniture';
import { MAT, pbrMat } from './WorldMaterials';
import type { WallpaperMotif } from './WorldMaterials';

export interface RoomPalette {
  wallTop: string;
  wallBot: string;
  sideHex: number;
  motif: WallpaperMotif;
  motifHex: string;
  floorA: string;
  floorB: string;
}

const DEFAULT_PAL: RoomPalette = {
  wallTop: '#c48f4d',
  wallBot: '#946229',
  sideHex: 0x6b451d,
  motif: 'fan',
  motifHex: '#f5df9c',
  floorA: '#704626',
  floorB: '#472a15'
};

const PALETTES: Record<string, RoomPalette> = {
  mme_dubois: { wallTop: '#c98e46', wallBot: '#9a6328', sideHex: 0x6e4318, motif: 'fan', motifHex: '#f8e3a6', floorA: '#6c4223', floorB: '#402411' },
  lucas: { wallTop: '#ad7c42', wallBot: '#7d5225', sideHex: 0x573617, motif: 'chevron', motifHex: '#e6cf98', floorA: '#613c1f', floorB: '#38200f' },
  martin: { wallTop: '#c29855', wallBot: '#966f34', sideHex: 0x664920, motif: 'flute', motifHex: '#f8e6b4', floorA: '#6e4726', floorB: '#422813' },
  karim: { wallTop: '#ba7c38', wallBot: '#8a5520', sideHex: 0x5e3814, motif: 'diamond', motifHex: '#ebd094', floorA: '#633c1e', floorB: '#38200e' },
  mamie: { wallTop: '#c29659', wallBot: '#946b35', sideHex: 0x664621, motif: 'fan', motifHex: '#f7e5b0', floorA: '#6e4524', floorB: '#402512' },
  couple1a: { wallTop: '#d1964f', wallBot: '#9e692c', sideHex: 0x6e4419, motif: 'flute', motifHex: '#fae9ba', floorA: '#734827', floorB: '#422612' },
  celeste: { wallTop: '#244369', wallBot: '#142945', sideHex: 0x102038, motif: 'diamond', motifHex: '#f5dca0', floorA: '#5c391f', floorB: '#331d0e' },
  leon: { wallTop: '#bd7f38', wallBot: '#8c541d', sideHex: 0x5e3512, motif: 'chevron', motifHex: '#f5dca0', floorA: '#613b1f', floorB: '#361f0e' },
  nina: { wallTop: '#6b9c8c', wallBot: '#457365', sideHex: 0x2b4d43, motif: 'fan', motifHex: '#f0dcab', floorA: '#694425', floorB: '#3b2412' },
  roger: { wallTop: '#ba8f5c', wallBot: '#8c653a', sideHex: 0x5c3f21, motif: 'flute', motifHex: '#f7e5b4', floorA: '#633c20', floorB: '#38200e' },
  sarah_jeune: { wallTop: '#c78998', wallBot: '#945768', sideHex: 0x613442, motif: 'fan', motifHex: '#fce9be', floorA: '#694426', floorB: '#3b2412' },
  enzo: { wallTop: '#546e85', wallBot: '#364d61', sideHex: 0x243444, motif: 'diamond', motifHex: '#e6d39c', floorA: '#593820', floorB: '#301c0e' },
  paul: { wallTop: '#9e5252', wallBot: '#703236', sideHex: 0x4c1f23, motif: 'flute', motifHex: '#f5dca0', floorA: '#5c381f', floorB: '#331d0e' },
  ines: { wallTop: '#6b9c95', wallBot: '#46736d', sideHex: 0x2c4c48, motif: 'fan', motifHex: '#f8ebd0', floorA: '#694629', floorB: '#3b2514' },
  leroy: { wallTop: '#966844', wallBot: '#6b4428', sideHex: 0x472c18, motif: 'flute', motifHex: '#f2d488', floorA: '#5c381f', floorB: '#331d0e' },
  hugo: { wallTop: '#c29452', wallBot: '#94672b', sideHex: 0x634218, motif: 'chevron', motifHex: '#f2e0b4', floorA: '#664022', floorB: '#38210f' },
  sofia: { wallTop: '#754982', wallBot: '#4c2b57', sideHex: 0x351c3e, motif: 'fan', motifHex: '#ebd094', floorA: '#5c3820', floorB: '#331d0e' },
  amandine: { wallTop: '#ba8295', wallBot: '#875165', sideHex: 0x593140, motif: 'fan', motifHex: '#f5e0b4', floorA: '#664023', floorB: '#38210f' },
  bruno: { wallTop: '#548778', wallBot: '#346155', sideHex: 0x203f37, motif: 'chevron', motifHex: '#f5e1a8', floorA: '#6b4626', floorB: '#3d2511' },
  vandenberg: { wallTop: '#244742', wallBot: '#132b28', sideHex: 0x0d1f1d, motif: 'diamond', motifHex: '#f5df9c', floorA: '#52321b', floorB: '#2b190c' },
  vacant: { wallTop: '#728079', wallBot: '#525e58', sideHex: 0x38423d, motif: 'flute', motifHex: '#b8b09c', floorA: '#5c432b', floorB: '#362414' }
};

const BASE_BY_INDEX = ['mme_dubois', 'lucas', 'martin', 'karim', 'mamie', 'couple1a', 'celeste', 'leon'];

export function resolveRoomKey(residentId: string | null, index: number): string {
  if (residentId && PALETTES[residentId]) return residentId;
  if (!residentId) return BASE_BY_INDEX[index % BASE_BY_INDEX.length];
  return BASE_BY_INDEX[index % BASE_BY_INDEX.length];
}

export function roomPaletteFor(key: string): RoomPalette {
  return PALETTES[key] ?? DEFAULT_PAL;
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Construit l'intérieur 3D complet et personnalisé d'un résident (coordonnées locales de l'appartement). */
export function buildRoomInterior3D(key: string, roomH: number, roomD: number): THREE.Group {
  const g = new THREE.Group();
  const fy = -roomH / 2 + 0.02;
  const cy = roomH / 2 - 0.02;
  const bz = -roomD / 2 + 0.04;

  switch (key) {
    case 'mme_dubois': {
      g.add(makeWindow3D(0.08, 0.14, bz, 0.42, 0.48, 0x78222e, false));
      g.add(makeFramedArt3D(-0.56, 0.20, bz, 0.24, 0.26, 0xf5ead0, 0x8f2b34));
      g.add(makeFramedArt3D(0.58, 0.18, bz, 0.22, 0.26, 0x0f2e2a, 0xc89f48));
      g.add(makeRug3D(0, fy, 0.04, 1.15, 0.72, 0x8f3038, 0x6e2028));
      g.add(makeClubChair3D(-0.56, fy, -0.18, 0x9e2b36, 0x6b1a22, 0.28));
      g.add(makeCredenza3D(-0.10, fy, -0.44, 0.40, 0.26));
      g.add(makeTableLamp3D(-0.20, fy + 0.27, -0.44, 0.9));
      // Registres du conseil + théière porcelaine
      g.add(box(0.11, 0.032, 0.09, pbrMat(0x1b5448), -0.02, fy + 0.29, -0.44));
      g.add(box(0.10, 0.030, 0.08, pbrMat(0x9c2932), -0.02, fy + 0.32, -0.44));
      g.add(cyl(0.032, 0.038, 0.05, 8, MAT.ivory(), 0.07, fy + 0.30, -0.42));
      g.add(makePalm3D(0.64, fy, -0.34, 1.05));
      break;
    }
    case 'lucas': {
      g.add(makeWindow3D(0.42, 0.14, bz, 0.44, 0.48, 0x495d70, true));
      g.add(makeFramedArt3D(-0.56, 0.22, bz, 0.22, 0.28, 0xf5ebd1, 0x7a2a2a));
      g.add(makeRug3D(0, fy, 0.06, 1.08, 0.68, 0x3f6278, 0x2d4759));
      g.add(makeDesk3D(-0.48, fy, -0.38, 0.48, true));
      // Cafetière moka + paquet de pâtes jaune + manuel ouvert sur le bureau
      g.add(cyl(0.022, 0.032, 0.065, 6, pbrMat(0xc4ccd0, { metalness: 0.6, roughness: 0.3 }), -0.34, fy + 0.32, -0.36));
      g.add(box(0.05, 0.07, 0.035, pbrMat(0xe6b843), -0.27, fy + 0.32, -0.38));
      g.add(makeBookcase3D(-0.02, fy, -0.46, 0.34, 0.62));
      g.add(makeSofa3D(0.48, fy, -0.28, 0.56, 0x9c6238, 0x6b3e1f, 0xe8d5a8));
      break;
    }
    case 'martin': {
      g.add(makeWindow3D(0, 0.15, bz, 0.44, 0.48, 0xe6d5b3, true));
      g.add(makeFramedArt3D(-0.56, 0.22, bz, 0.20, 0.24, 0xf7ecd4, 0x5e7f6b));
      g.add(makeRug3D(0, fy, 0.04, 1.18, 0.72, 0x588272, 0x3f6356));
      g.add(makeClubChair3D(-0.50, fy, -0.24, 0x2e4e73, 0x1d334d, 0.22));
      // Berceau 3D de bébé Rose avec couverture rose & mobile étoilé
      const crib = new THREE.Group();
      crib.position.set(0.36, fy, -0.34);
      crib.add(box(0.36, 0.06, 0.24, MAT.oak(), 0, 0.10, 0));
      crib.add(box(0.32, 0.055, 0.20, pbrMat(0xe69ca8, { roughness: 0.88 }), 0, 0.15, 0));
      for (let i = -3; i <= 3; i++) {
        crib.add(cyl(0.008, 0.008, 0.18, 6, MAT.oak(), i * 0.048, 0.18, 0.11));
        crib.add(cyl(0.008, 0.008, 0.18, 6, MAT.oak(), i * 0.048, 0.18, -0.11));
      }
      crib.add(box(0.38, 0.022, 0.022, MAT.oak(), 0, 0.27, 0.11));
      crib.add(box(0.38, 0.022, 0.022, MAT.oak(), 0, 0.27, -0.11));
      crib.add(cyl(0.006, 0.006, 0.26, 6, MAT.brass(), 0.14, 0.36, -0.06));
      crib.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), MAT.brassBright())).position.set(0.08, 0.44, 0);
      g.add(crib);
      g.add(makeFloorLamp3D(0.68, fy, -0.36, 0.58));
      g.add(makePalm3D(-0.70, fy, -0.38, 0.82));
      break;
    }
    case 'karim': {
      g.add(makeWindow3D(-0.10, 0.16, bz, 0.40, 0.46, null, false));
      g.add(makeFramedArt3D(0.36, 0.22, bz, 0.20, 0.24, 0x14332f, 0xd98c2b));
      g.add(makeRug3D(0.08, fy, 0.08, 1.05, 0.65, 0x8f5b28, 0x5c3715));
      // Vélo 3D de livreur rouge avec panier en osier à gauche
      const bike = new THREE.Group();
      bike.position.set(-0.50, fy, -0.36);
      const wheelGeo = new THREE.TorusGeometry(0.11, 0.016, 6, 14);
      const wheelMat = MAT.iron();
      const w1 = new THREE.Mesh(wheelGeo, wheelMat);
      w1.position.set(-0.14, 0.11, 0);
      const w2 = new THREE.Mesh(wheelGeo, wheelMat);
      w2.position.set(0.16, 0.11, 0);
      bike.add(w1, w2);
      const frame = box(0.30, 0.026, 0.026, pbrMat(0xa8322c, { metalness: 0.3 }), 0.01, 0.21, 0);
      bike.add(frame);
      bike.add(box(0.14, 0.11, 0.12, pbrMat(0xc79a56, { roughness: 0.85 }), -0.15, 0.26, 0));
      g.add(bike);
      // Console DJ + gramophone pavillon laiton + caisse de disques 78t
      g.add(makeCredenza3D(0.12, fy, -0.42, 0.46, 0.26));
      g.add(box(0.14, 0.06, 0.14, MAT.mahogany(), 0.04, fy + 0.30, -0.40));
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 8), MAT.brassBright());
      horn.position.set(0.04, fy + 0.40, -0.40);
      horn.rotation.z = 0.65;
      g.add(horn);
      g.add(box(0.12, 0.10, 0.11, MAT.oak(), 0.22, fy + 0.32, -0.42));
      g.add(makeClubChair3D(0.58, fy, -0.18, 0xd9bf8e, 0xab8f5c, -0.35));
      g.add(makeFloorLamp3D(-0.22, fy, -0.42, 0.56));
      break;
    }
    case 'mamie': {
      g.add(makeWindow3D(-0.18, 0.16, bz, 0.40, 0.46, 0xf2e5ca, true));
      g.add(makeSunburstMirror3D(0.36, 0.24, bz, 0.095));
      g.add(makeRug3D(0, fy, 0.06, 1.20, 0.72, 0x9e3b4b, 0x7a2534));
      g.add(makeBookcase3D(-0.64, fy, -0.44, 0.32, 0.64));
      g.add(makeClubChair3D(-0.22, fy, -0.22, 0x87638f, 0x5d4063, 0.18));
      g.add(makeFireplace3D(0.36, fy, -0.44, false));
      // Panier de pelotes + chat Minou 3D roulé en boule sur coussin devant la cheminée
      g.add(cyl(0.065, 0.05, 0.09, 8, pbrMat(0xb88446), 0.02, fy + 0.045, -0.24));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), pbrMat(0xc94f59))).position.set(0.0, fy + 0.10, -0.24);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 6), pbrMat(0x46856e))).position.set(0.04, fy + 0.10, -0.22);
      // Minou sur coussin
      g.add(cyl(0.11, 0.12, 0.032, 10, pbrMat(0xd9b478), 0.66, fy + 0.016, -0.18));
      const catMat = pbrMat(0xd97a32, { roughness: 0.75 });
      const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), catMat);
      catBody.scale.set(1.25, 0.72, 0.9);
      catBody.position.set(0.66, fy + 0.065, -0.18);
      const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), catMat);
      catHead.position.set(0.60, fy + 0.09, -0.15);
      g.add(catBody, catHead);
      g.add(makeFloorLamp3D(0.06, fy, -0.42, 0.54));
      break;
    }
    case 'couple1a': {
      g.add(makeWindow3D(0.38, 0.15, bz, 0.44, 0.48, 0xefe1c4, false));
      g.add(makeFramedArt3D(-0.56, 0.24, bz, 0.20, 0.24, 0xf7ecd4, 0xc44943));
      g.add(makeFramedArt3D(-0.30, 0.24, bz, 0.22, 0.26, 0xf7ecd4, 0x296e57));
      g.add(makeChandelier3D(0, cy, -0.08));
      g.add(makeRug3D(-0.04, fy, 0.05, 1.12, 0.70, 0xe3cca1, 0xc9ab78));
      g.add(makeSofa3D(-0.14, fy, -0.32, 0.68, 0xbd5959, 0x8a3939, 0xf7e5bc));
      g.add(makePalm3D(-0.68, fy, -0.34, 0.96));
      // Escabeau bois de rénovation + pot de peinture + boîte à outils rouge
      const lad = new THREE.Group();
      lad.position.set(0.50, fy, -0.34);
      const legL = box(0.025, 0.46, 0.03, MAT.oak(), -0.07, 0.22, 0);
      legL.rotation.z = -0.16;
      const legR = box(0.025, 0.46, 0.03, MAT.oak(), 0.07, 0.22, 0);
      legR.rotation.z = 0.16;
      lad.add(legL, legR, box(0.14, 0.025, 0.09, MAT.oak(), 0, 0.44, 0));
      lad.add(box(0.14, 0.018, 0.06, MAT.oak(), 0, 0.28, 0));
      lad.add(box(0.16, 0.018, 0.06, MAT.oak(), 0, 0.14, 0));
      g.add(lad);
      g.add(cyl(0.042, 0.042, 0.09, 8, MAT.ivory(), 0.30, fy + 0.045, -0.22));
      g.add(box(0.14, 0.09, 0.09, MAT.crimson(), 0.68, fy + 0.045, -0.24));
      break;
    }
    case 'celeste': {
      g.add(makeWindow3D(0.16, 0.15, bz, 0.46, 0.50, 0x1d3659, false));
      g.add(makeFramedArt3D(-0.54, 0.20, bz, 0.28, 0.32, 0x122138, 0xe5c16a));
      g.add(makeRug3D(0, fy, 0.05, 1.18, 0.72, 0x2b4a78, 0x1b3152));
      g.add(makeCredenza3D(-0.46, fy, -0.42, 0.44, 0.26));
      // Lampe globe Saturne lumineuse
      const saturn = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), MAT.warmGlass());
      saturn.position.set(-0.54, fy + 0.37, -0.42);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16), MAT.brassBright());
      ring.position.copy(saturn.position);
      ring.rotation.set(1.2, 0.3, 0.3);
      g.add(saturn, ring);
      // Télescope 3D en laiton sur trépied acajou
      const tele = new THREE.Group();
      tele.position.set(0.42, fy, -0.28);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = cyl(0.012, 0.01, 0.40, 6, MAT.mahogany(), Math.cos(a) * 0.09, 0.19, Math.sin(a) * 0.09);
        leg.rotation.z = Math.cos(a) * 0.34;
        leg.rotation.x = -Math.sin(a) * 0.34;
        tele.add(leg);
      }
      const tube = cyl(0.048, 0.032, 0.42, 10, MAT.brassBright(), 0, 0.42, 0);
      tube.rotation.z = -1.12;
      tele.add(tube);
      g.add(tele);
      g.add(makePalm3D(0.70, fy, -0.40, 0.85));
      break;
    }
    case 'leon': {
      g.add(makeWindow3D(0.14, 0.14, bz, 0.42, 0.48, null, false));
      g.add(makeFramedArt3D(-0.50, 0.22, bz, 0.38, 0.26, 0x23353d, 0xe6d9b8));
      g.add(makeRug3D(0, fy, 0.08, 1.05, 0.62, 0x6b4524, 0x422814));
      // Établi lourd + automate en laiton 3D + machine à café expérimentale en cuivre
      g.add(box(0.68, 0.045, 0.32, MAT.walnut(), -0.36, fy + 0.30, -0.36));
      g.add(box(0.05, 0.30, 0.28, MAT.walnut(), -0.66, fy + 0.15, -0.36));
      g.add(box(0.05, 0.30, 0.28, MAT.walnut(), -0.06, fy + 0.15, -0.36));
      // Automate laiton à yeux émeraude lumineux
      g.add(box(0.14, 0.13, 0.12, MAT.brass(), -0.48, fy + 0.39, -0.36));
      g.add(box(0.09, 0.04, 0.02, MAT.emeraldGlass(), -0.48, fy + 0.40, -0.295));
      g.add(cyl(0.008, 0.008, 0.08, 6, MAT.iron(), -0.48, fy + 0.49, -0.36));
      // Machine à espresso en cuivre
      g.add(cyl(0.055, 0.06, 0.16, 8, pbrMat(0xc76d34, { metalness: 0.72, roughness: 0.3 }), -0.22, fy + 0.40, -0.36));
      g.add(makeBookcase3D(0.58, fy, -0.44, 0.32, 0.64));
      g.add(makeChandelier3D(-0.28, cy, -0.20));
      break;
    }
    case 'nina': {
      g.add(makeWindow3D(0.36, 0.15, bz, 0.44, 0.48, 0x1d6b5e, false));
      g.add(makeFramedArt3D(-0.48, 0.22, bz, 0.38, 0.28, 0xb88f5a, 0xb52630));
      g.add(makeRug3D(0, fy, 0.05, 1.12, 0.70, 0x2b7a6c, 0x1b574d));
      g.add(makeDesk3D(-0.44, fy, -0.38, 0.52, false));
      g.add(box(0.15, 0.08, 0.12, MAT.iron(), -0.46, fy + 0.32, -0.36));
      g.add(makeTableLamp3D(-0.62, fy + 0.29, -0.38, 0.85));
      g.add(makeClubChair3D(0.54, fy, -0.22, 0x2b8273, 0x19544a, -0.3));
      g.add(makePalm3D(0.70, fy, -0.44, 0.8));
      break;
    }
    case 'roger': {
      g.add(makeWindow3D(0, 0.15, bz, 0.42, 0.48, 0x785538, true));
      g.add(makeFramedArt3D(-0.52, 0.22, bz, 0.36, 0.20, 0x174538, 0xf5ead2));
      g.add(makeSunburstMirror3D(0.54, 0.22, bz, 0.085));
      g.add(makeRug3D(0, fy, 0.05, 1.16, 0.70, 0x8f5d36, 0x6e4526));
      g.add(makeClubChair3D(-0.54, fy, -0.22, 0x8f5129, 0x5e3216, 0.28));
      g.add(makeCredenza3D(0.46, fy, -0.42, 0.46, 0.28));
      // Autobus parisien miniature vert & crème sur le buffet
      g.add(box(0.24, 0.10, 0.09, pbrMat(0x1d6649), 0.46, fy + 0.34, -0.42));
      g.add(box(0.20, 0.04, 0.096, MAT.ivory(), 0.46, fy + 0.35, -0.42));
      g.add(makeFloorLamp3D(-0.24, fy, -0.42, 0.56));
      break;
    }
    case 'sarah_jeune': {
      g.add(makeWindow3D(0.40, 0.15, bz, 0.42, 0.48, 0xb86882, true));
      g.add(makeSunburstMirror3D(-0.02, 0.22, bz, 0.095));
      // Paravent 3 panneaux Coromandel émeraude & dorure
      for (const sx of [-0.66, -0.50, -0.34]) {
        g.add(box(0.14, 0.64, 0.028, MAT.emeraldLacquer(), sx, fy + 0.32, -0.44));
        g.add(box(0.15, 0.02, 0.032, MAT.brassBright(), sx, fy + 0.64, -0.44));
      }
      g.add(makeRug3D(0.06, fy, 0.06, 1.16, 0.72, 0xc46c8a, 0x9e4c68));
      // Cercle de poufs en velours + table basse encens
      g.add(cyl(0.11, 0.12, 0.08, 10, pbrMat(0xc77590), -0.22, fy + 0.04, -0.14));
      g.add(cyl(0.11, 0.12, 0.08, 10, pbrMat(0xebd083), 0.08, fy + 0.04, 0.04));
      g.add(cyl(0.11, 0.12, 0.08, 10, pbrMat(0x548c7a), 0.36, fy + 0.04, -0.14));
      g.add(makeTableLamp3D(0.08, fy + 0.09, -0.28, 0.85));
      g.add(makePalm3D(0.68, fy, -0.36, 1.05));
      break;
    }
    case 'enzo': {
      g.add(makeWindow3D(0, 0.16, bz, 0.42, 0.46, 0x3b5f82, false));
      // Comptoir pâtisserie + cloche à gâteau + casseroles cuivre
      g.add(box(0.56, 0.30, 0.30, pbrMat(0x2c4359), -0.44, fy + 0.15, -0.38));
      g.add(box(0.58, 0.032, 0.32, MAT.creamMarble(), -0.44, fy + 0.31, -0.38));
      g.add(cyl(0.06, 0.075, 0.06, 8, pbrMat(0xb86b35), -0.48, fy + 0.36, -0.36));
      for (const sx of [-0.62, -0.46, -0.32]) {
        const pan = cyl(0.055, 0.055, 0.018, 10, pbrMat(0xc76e38, { metalness: 0.72, roughness: 0.3 }), sx, 0.24, bz + 0.06);
        pan.rotation.x = Math.PI / 2;
        g.add(pan);
      }
      // Four fonte + caisses cadenassées suspectes (shady)
      g.add(box(0.42, 0.32, 0.30, MAT.iron(), 0.54, fy + 0.16, -0.38));
      g.add(box(0.24, 0.18, 0.22, pbrMat(0x6b4426), 0.18, fy + 0.09, -0.34));
      g.add(box(0.16, 0.12, 0.16, pbrMat(0x825632), 0.20, fy + 0.24, -0.34));
      g.add(box(0.04, 0.05, 0.02, MAT.brassBright(), 0.18, fy + 0.10, -0.22));
      g.add(makeTableLamp3D(-0.24, fy + 0.32, -0.38, 0.78));
      break;
    }
    case 'paul': {
      // Rideaux occultants tirés (pompier de nuit dormant le jour)
      g.add(makeWindow3D(0, 0.15, bz, 0.44, 0.48, 0x52161d, false, true));
      g.add(makeFramedArt3D(-0.54, 0.22, bz, 0.24, 0.28, 0x182433, 0xa8202c));
      g.add(makeRug3D(0, fy, 0.05, 1.12, 0.70, 0x8f2932, 0x6e1c24));
      g.add(makeCredenza3D(-0.50, fy, -0.42, 0.40, 0.28));
      // Casque de pompier parisien en laiton poli sur le buffet + extincteur rouge
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), MAT.brassBright());
      helm.position.set(-0.50, fy + 0.30, -0.40);
      g.add(helm, cyl(0.11, 0.11, 0.018, 10, MAT.brass(), -0.50, fy + 0.30, -0.40));
      g.add(cyl(0.042, 0.042, 0.20, 8, MAT.crimson(), -0.22, fy + 0.10, -0.38));
      g.add(cyl(0.02, 0.02, 0.04, 6, MAT.brassBright(), -0.22, fy + 0.22, -0.38));
      g.add(makeCredenza3D(0.52, fy, -0.42, 0.38, 0.26));
      g.add(box(0.16, 0.15, 0.11, MAT.walnut(), 0.52, fy + 0.34, -0.42));
      g.add(makeFloorLamp3D(0.24, fy, -0.40, 0.56));
      break;
    }
    case 'ines': {
      g.add(makeWindow3D(0, 0.15, bz, 0.44, 0.48, 0xe8dec8, true));
      g.add(makeFramedArt3D(-0.54, 0.22, bz, 0.22, 0.26, 0xf7f0dc, 0x2d705c));
      g.add(makeFramedArt3D(0.54, 0.22, bz, 0.22, 0.26, 0xf7f0dc, 0xb5333c));
      g.add(makeRug3D(0, fy, 0.05, 1.16, 0.70, 0x438c84, 0x2e6b64));
      // Armoire d'apothicaire ivoire & verre + sacoche médicale cuir croix rouge
      g.add(box(0.36, 0.62, 0.22, MAT.ivory(), -0.56, fy + 0.31, -0.44));
      g.add(box(0.28, 0.28, 0.02, pbrMat(0xa8ccc5, { roughness: 0.2 }), -0.56, fy + 0.42, -0.32));
      g.add(box(0.16, 0.12, 0.10, MAT.mahogany(), 0.10, fy + 0.06, -0.26));
      g.add(makeClubChair3D(0.48, fy, -0.22, 0xd9cdb2, 0xb5a688, -0.28));
      g.add(makeFloorLamp3D(0.22, fy, -0.42, 0.54));
      g.add(makePalm3D(0.70, fy, -0.42, 0.82));
      break;
    }
    case 'leroy': {
      g.add(makeWindow3D(0.38, 0.15, bz, 0.42, 0.48, 0x632622, false));
      g.add(makeFramedArt3D(-0.08, 0.22, bz, 0.44, 0.30, 0xefe0be, 0x325e7a));
      g.add(makeRug3D(0, fy, 0.05, 1.18, 0.70, 0x82362c, 0x5e241d));
      g.add(makeBookcase3D(-0.58, fy, -0.44, 0.38, 0.68));
      // Globe terrestre laiton sur pied
      g.add(cyl(0.06, 0.07, 0.025, 8, MAT.walnut(), -0.22, fy + 0.012, -0.34));
      g.add(cyl(0.016, 0.016, 0.24, 6, MAT.walnut(), -0.22, fy + 0.14, -0.34));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pbrMat(0xd9be82, { roughness: 0.45 }))).position.set(-0.22, fy + 0.32, -0.34);
      g.add(makeClubChair3D(0.50, fy, -0.22, 0x753f22, 0x4a2512, -0.28));
      g.add(makeFloorLamp3D(0.24, fy, -0.42, 0.56));
      break;
    }
    case 'hugo': {
      g.add(makeWindow3D(0, 0.16, bz, 0.42, 0.46, 0xc98e3e, true));
      g.add(makeRug3D(0, fy, 0.05, 1.12, 0.68, 0xbf7a3b, 0x9c5c26));
      // Étagères de boulanger garnies de pains dorés + panier à baguettes + four
      g.add(makeBookcase3D(-0.56, fy, -0.44, 0.38, 0.64));
      g.add(cyl(0.075, 0.06, 0.16, 8, pbrMat(0xba8947), -0.26, fy + 0.08, -0.36));
      for (const bx of [-0.28, -0.24]) {
        const bag = cyl(0.018, 0.018, 0.22, 6, pbrMat(0xe0a64c), bx, fy + 0.21, -0.36);
        bag.rotation.z = bx < -0.26 ? 0.18 : -0.14;
        g.add(bag);
      }
      g.add(makeFireplace3D(0.50, fy, -0.44, false));
      g.add(cyl(0.07, 0.08, 0.16, 8, MAT.ivory(), 0.20, fy + 0.08, -0.34));
      g.add(makeTableLamp3D(0.56, fy + 0.45, -0.42, 0.78));
      break;
    }
    case 'sofia': {
      g.add(makeWindow3D(0.38, 0.15, bz, 0.42, 0.48, 0x54245e, false));
      g.add(makeFramedArt3D(-0.54, 0.24, bz, 0.24, 0.30, 0x1c1224, 0xb5642c));
      g.add(makeRug3D(0, fy, 0.05, 1.18, 0.70, 0x733580, 0x4f2259));
      // Piano droit Art Déco laqué noir avec clavier ivoire
      const piano = new THREE.Group();
      piano.position.set(-0.46, fy, -0.40);
      piano.add(box(0.52, 0.48, 0.24, MAT.blackMarble(), 0, 0.24, 0));
      piano.add(box(0.54, 0.025, 0.26, MAT.brass(), 0, 0.49, 0));
      piano.add(box(0.48, 0.045, 0.12, MAT.ivory(), 0, 0.24, 0.14));
      g.add(piano);
      g.add(makeTableLamp3D(-0.30, fy + 0.50, -0.40, 0.78));
      // Pupitre laiton + fauteuil prune
      g.add(cyl(0.01, 0.01, 0.34, 6, MAT.brass(), 0.24, fy + 0.17, -0.30));
      g.add(box(0.16, 0.10, 0.015, MAT.ivory(), 0.24, fy + 0.36, -0.30));
      g.add(makeClubChair3D(0.58, fy, -0.22, 0x70357d, 0x491e52, -0.3));
      break;
    }
    case 'amandine': {
      g.add(makeWindow3D(0, 0.15, bz, 0.44, 0.50, 0xd98da8, true));
      g.add(makeRug3D(0, fy, 0.05, 1.16, 0.70, 0x4e9175, 0x366e57));
      // Étagère botanique fer forgé & laiton + bouquets de lilas
      g.add(box(0.38, 0.60, 0.20, MAT.iron(), -0.56, fy + 0.30, -0.46));
      g.add(makePalm3D(-0.62, fy + 0.22, -0.42, 0.52));
      g.add(makePalm3D(-0.48, fy + 0.42, -0.42, 0.50));
      g.add(makeCredenza3D(0.48, fy, -0.42, 0.46, 0.26));
      g.add(cyl(0.055, 0.04, 0.14, 8, pbrMat(0xd97a9b), 0.38, fy + 0.34, -0.40));
      g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), pbrMat(0xb382cf, { flatShading: true }))).position.set(0.38, fy + 0.45, -0.40);
      g.add(makeTableLamp3D(0.60, fy + 0.27, -0.42, 0.85));
      g.add(makePalm3D(0.16, fy, -0.38, 0.78));
      break;
    }
    case 'bruno': {
      g.add(makeWindow3D(0, 0.15, bz, 0.42, 0.48, 0x22594d, true));
      g.add(makeFramedArt3D(-0.54, 0.22, bz, 0.26, 0.30, 0x143831, 0xe5c16a));
      g.add(makeRug3D(0, fy, 0.05, 1.12, 0.68, 0x2f7364, 0x1e5246));
      // Espalier suédois + barre d'haltères fonte + banc cuir
      for (let i = 0; i < 5; i++) {
        g.add(box(0.34, 0.02, 0.04, MAT.oak(), -0.54, fy + 0.14 + i * 0.10, -0.54));
      }
      g.add(box(0.28, 0.02, 0.02, MAT.iron(), -0.14, fy + 0.05, -0.26));
      g.add(cyl(0.05, 0.05, 0.03, 10, MAT.iron(), -0.28, fy + 0.05, -0.26));
      g.add(cyl(0.05, 0.05, 0.03, 10, MAT.iron(), 0.0, fy + 0.05, -0.26));
      g.add(box(0.44, 0.07, 0.18, pbrMat(0x824624), 0.46, fy + 0.16, -0.34));
      g.add(box(0.04, 0.14, 0.14, MAT.iron(), 0.30, fy + 0.07, -0.34));
      g.add(box(0.04, 0.14, 0.14, MAT.iron(), 0.62, fy + 0.07, -0.34));
      g.add(makeFloorLamp3D(0.68, fy, -0.44, 0.56));
      break;
    }
    case 'vandenberg': {
      g.add(makeWindow3D(-0.46, 0.15, bz, 0.44, 0.52, 0x123630, false));
      g.add(makeFramedArt3D(0.02, 0.20, bz, 0.34, 0.40, 0x0c1f24, 0xa8202c));
      g.add(makeSunburstMirror3D(0.52, 0.24, bz, 0.105));
      g.add(makeRug3D(0, fy, 0.05, 1.22, 0.72, 0x1a4740, 0x0f2b27));
      g.add(makeSofa3D(-0.26, fy, -0.32, 0.66, 0x184a40, 0x0e2e28, 0xf0d586));
      // Chariot bar cristal & laiton + cheminée marbre noir
      g.add(box(0.18, 0.018, 0.14, MAT.brassBright(), 0.16, fy + 0.22, -0.32));
      g.add(box(0.18, 0.018, 0.14, MAT.brass(), 0.16, fy + 0.08, -0.32));
      g.add(cyl(0.026, 0.032, 0.08, 8, pbrMat(0xe6a843, { roughness: 0.15 }), 0.15, fy + 0.27, -0.32));
      g.add(makeFireplace3D(0.52, fy, -0.44, true));
      g.add(makeFloorLamp3D(-0.68, fy, -0.36, 0.58));
      break;
    }
    default: {
      // Logement vacant : caisses de déménagement en bois + fenêtre nue
      g.add(makeWindow3D(0, 0.15, bz, 0.44, 0.48, null, false));
      g.add(box(0.28, 0.22, 0.24, MAT.oak(), -0.48, fy + 0.11, -0.34));
      g.add(box(0.20, 0.18, 0.18, pbrMat(0x9c7347), -0.44, fy + 0.31, -0.36));
      break;
    }
  }
  return g;
}
