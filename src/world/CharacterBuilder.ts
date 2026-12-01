import * as THREE from 'three';
import { MAT, pbrMat } from './WorldMaterials';

export interface CharacterRig {
  group: THREE.Group;
  heads: THREE.Object3D[];
  arms: THREE.Object3D[];
}

interface PersonSpec {
  gender: 'f' | 'm';
  age: number;
  wealth: 'poor' | 'mid' | 'rich';
  skin: number;
  hair: number;
  hairStyle: 'chignon' | 'bob' | 'waves' | 'curls' | 'tousled' | 'slick' | 'part';
  top: number;
  bot: number;
  accent: number;
  shoe: number;
  garment: 'skirt' | 'dress' | 'suit' | 'trousers';
  glasses?: 'round' | 'monocle';
  hat?: 'flatcap' | 'peaked' | 'toque' | 'goggles' | 'nurse_cap';
  mustache?: 'handlebar' | 'neat';
  beard?: boolean;
  apron?: number;
  stole?: boolean;
  pearls?: boolean;
  shawl?: boolean;
  shady?: boolean;
  broad?: boolean;
  cat?: boolean;
  prop?: string;
}

const CHAR_SPECS: Record<string, PersonSpec | [PersonSpec, PersonSpec]> = {
  mme_dubois: { gender: 'f', age: 68, wealth: 'mid', skin: 0xf0cbb0, hair: 0xc2cad4, hairStyle: 'chignon', top: 0xb8506c, bot: 0x1e2c42, accent: 0xf2d582, shoe: 0x1c2433, garment: 'skirt', glasses: 'round', pearls: true, prop: 'teacup' },
  lucas: { gender: 'm', age: 22, wealth: 'poor', skin: 0xf2cba9, hair: 0x59361f, hairStyle: 'tousled', top: 0xf2e8d2, bot: 0x2b3e57, accent: 0x9c2d38, shoe: 0x3d2515, garment: 'trousers', prop: 'book' },
  martin: [
    { gender: 'm', age: 32, wealth: 'mid', skin: 0xefc6a6, hair: 0x4a2f1d, hairStyle: 'part', top: 0x3f6e52, bot: 0x2c353d, accent: 0xd4ad52, shoe: 0x362112, garment: 'trousers' },
    { gender: 'f', age: 31, wealth: 'mid', skin: 0xf2ccb0, hair: 0x6e3f24, hairStyle: 'bob', top: 0x548768, bot: 0x3d694f, accent: 0xebd083, shoe: 0x2b1e14, garment: 'dress', prop: 'baby' }
  ],
  karim: { gender: 'm', age: 29, wealth: 'poor', skin: 0xc99368, hair: 0x1f1814, hairStyle: 'part', top: 0xd49a35, bot: 0x212b38, accent: 0x7d3a1a, shoe: 0x261a12, garment: 'trousers', hat: 'flatcap', prop: 'record' },
  mamie: { gender: 'f', age: 82, wealth: 'mid', skin: 0xf2d0ba, hair: 0xdbe0e8, hairStyle: 'curls', top: 0x8f6ea8, bot: 0x59426e, accent: 0xc4a8d9, shoe: 0x2a2233, garment: 'skirt', glasses: 'round', shawl: true, prop: 'knitting', cat: true },
  couple1a: [
    { gender: 'm', age: 30, wealth: 'rich', skin: 0xf0c8a8, hair: 0x4d2e1b, hairStyle: 'slick', top: 0xc46429, bot: 0x1f2e42, accent: 0xebd083, shoe: 0x3b2211, garment: 'suit', prop: 'drill' },
    { gender: 'f', age: 29, wealth: 'rich', skin: 0xf2ccb0, hair: 0x7d301d, hairStyle: 'bob', top: 0xb33b32, bot: 0x8a2922, accent: 0xf2e4c4, shoe: 0x2a1d2e, garment: 'dress', stole: true }
  ],
  celeste: { gender: 'f', age: 45, wealth: 'rich', skin: 0xecc4aa, hair: 0x27293b, hairStyle: 'chignon', top: 0x2b3f78, bot: 0x182447, accent: 0xebd083, shoe: 0x141a2e, garment: 'dress', prop: 'spyglass' },
  leon: { gender: 'm', age: 40, wealth: 'mid', skin: 0xebc09e, hair: 0x5c3318, hairStyle: 'tousled', top: 0xe6d7b8, bot: 0x362d26, accent: 0xc46f2b, shoe: 0x2b1b0f, garment: 'trousers', hat: 'goggles', apron: 0x7d4420, mustache: 'neat', prop: 'gear' },
  nina: { gender: 'f', age: 26, wealth: 'poor', skin: 0xefc8aa, hair: 0x1c181a, hairStyle: 'bob', top: 0x2e8f7e, bot: 0x163d37, accent: 0xd9b562, shoe: 0x1b2624, garment: 'dress', prop: 'camera' },
  roger: { gender: 'm', age: 61, wealth: 'mid', skin: 0xe6bda0, hair: 0xb8bec7, hairStyle: 'part', top: 0x8f6944, bot: 0x2b333d, accent: 0xc43b35, shoe: 0x241912, garment: 'suit', hat: 'peaked', mustache: 'handlebar', prop: 'binoculars' },
  sarah_jeune: { gender: 'f', age: 33, wealth: 'rich', skin: 0xf0cab0, hair: 0x6e3322, hairStyle: 'waves', top: 0xb85678, bot: 0x7d344e, accent: 0xebd083, shoe: 0x3d1c28, garment: 'dress', stole: true, prop: 'fan' },
  enzo: { gender: 'm', age: 19, wealth: 'poor', skin: 0xe8be9c, hair: 0x261c16, hairStyle: 'tousled', top: 0xf2ead8, bot: 0x273a4f, accent: 0x3b6ea1, shoe: 0x1f2329, garment: 'trousers', hat: 'toque', shady: true, prop: 'parcel' },
  paul: { gender: 'm', age: 35, wealth: 'mid', skin: 0xe8bfa0, hair: 0x332218, hairStyle: 'part', top: 0x1e2c42, bot: 0x162030, accent: 0xc42936, shoe: 0x171412, garment: 'trousers', broad: true, prop: 'fire_helmet' },
  ines: { gender: 'f', age: 28, wealth: 'mid', skin: 0xddb08c, hair: 0x211816, hairStyle: 'chignon', top: 0x2c7d76, bot: 0x1e5c57, accent: 0xfbf6e9, shoe: 0x2b2420, garment: 'dress', hat: 'nurse_cap', prop: 'med_bag' },
  leroy: { gender: 'm', age: 52, wealth: 'mid', skin: 0xebbda0, hair: 0x594235, hairStyle: 'slick', top: 0x6e4e38, bot: 0x453124, accent: 0x8f2930, shoe: 0x2b1b12, garment: 'suit', glasses: 'round', beard: true, prop: 'scroll' },
  hugo: { gender: 'm', age: 41, wealth: 'poor', skin: 0xf0c5a3, hair: 0x6b4122, hairStyle: 'tousled', top: 0xf5ecd8, bot: 0x4a3d33, accent: 0xc98836, shoe: 0x2e2015, garment: 'trousers', broad: true, apron: 0xfbf5e6, mustache: 'neat', prop: 'baguette' },
  sofia: { gender: 'f', age: 37, wealth: 'poor', skin: 0xf0cbb2, hair: 0x1d1621, hairStyle: 'chignon', top: 0x753485, bot: 0x4d1f59, accent: 0xb88ca8, shoe: 0x211226, garment: 'dress', prop: 'violin' },
  amandine: { gender: 'f', age: 34, wealth: 'poor', skin: 0xf2ccb0, hair: 0x87512c, hairStyle: 'waves', top: 0xf5e8d0, bot: 0x3b6652, accent: 0xd97a9b, shoe: 0x4a2e1d, garment: 'skirt', apron: 0xd97a9b, prop: 'bouquet' },
  bruno: { gender: 'm', age: 45, wealth: 'mid', skin: 0xe6b895, hair: 0x38261a, hairStyle: 'slick', top: 0x246b5c, bot: 0x293330, accent: 0xf2e4c4, shoe: 0x241b15, garment: 'trousers', broad: true, mustache: 'handlebar', prop: 'dumbbell' },
  vandenberg: { gender: 'm', age: 58, wealth: 'rich', skin: 0xedd0ba, hair: 0x383d45, hairStyle: 'slick', top: 0x2c3845, bot: 0x1d2630, accent: 0xa8202c, shoe: 0x14171a, garment: 'suit', glasses: 'monocle', mustache: 'neat', prop: 'cane' }
};

const FALLBACK_SPEC: PersonSpec = {
  gender: 'm', age: 35, wealth: 'mid', skin: 0xefc6a6, hair: 0x3d281a, hairStyle: 'part',
  top: 0x2b5c52, bot: 0x1d2b36, accent: 0xd4ad52, shoe: 0x241812, garment: 'suit'
};

function makeFaceTexture(spec: PersonSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const hex = '#' + spec.skin.toString(16).padStart(6, '0');
    const hairHex = '#' + spec.hair.toString(16).padStart(6, '0');
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 128, 128);
    // Joues douces
    ctx.fillStyle = 'rgba(215, 115, 105, 0.25)';
    ctx.beginPath();
    ctx.ellipse(42, 76, 10, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(86, 76, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Sourcils & yeux Art Déco
    ctx.strokeStyle = hairHex;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (spec.shady) {
      ctx.moveTo(36, 50);
      ctx.lineTo(54, 55);
      ctx.moveTo(74, 53);
      ctx.quadraticCurveTo(84, 46, 92, 52);
    } else {
      ctx.moveTo(38, 52);
      ctx.quadraticCurveTo(46, 47, 54, 52);
      ctx.moveTo(74, 52);
      ctx.quadraticCurveTo(82, 47, 90, 52);
    }
    ctx.stroke();

    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.ellipse(46, 62, 5, spec.shady ? 3.5 : 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(82, 62, 5, spec.shady ? 3.5 : 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Éclat subtil dans les yeux + arête nasale douce
    ctx.fillStyle = 'rgba(255, 250, 238, 0.85)';
    ctx.beginPath();
    ctx.arc(48, 60, 1.7, 0, Math.PI * 2);
    ctx.arc(84, 60, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 70, 50, 0.35)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(64, 62);
    ctx.lineTo(62, 74);
    ctx.lineTo(66, 75);
    ctx.stroke();

    // Sourire / moustache / barbe
    if (spec.beard) {
      ctx.fillStyle = hairHex;
      ctx.beginPath();
      ctx.arc(64, 92, 26, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.fill();
    }
    if (spec.mustache) {
      ctx.fillStyle = hairHex;
      ctx.beginPath();
      ctx.ellipse(64, 82, spec.mustache === 'handlebar' ? 22 : 14, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = spec.gender === 'f' ? '#b04250' : '#2a1d16';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    if (spec.shady) {
      ctx.moveTo(54, 92);
      ctx.quadraticCurveTo(66, 94, 76, 86);
    } else {
      ctx.moveTo(53, 90);
      ctx.quadraticCurveTo(64, 98, 75, 90);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFigurine(spec: PersonSpec, xOffset: number, scale: number): { root: THREE.Group; head: THREE.Group; arms: THREE.Object3D[] } {
  const root = new THREE.Group();
  root.position.set(xOffset, 0, 0);
  root.scale.setScalar(scale);

  const skinMat = pbrMat(spec.skin, { roughness: 0.62 });
  const hairMat = pbrMat(spec.hair, { roughness: 0.72, flatShading: true });
  const topMat = pbrMat(spec.top, { roughness: spec.wealth === 'rich' ? 0.45 : 0.75 });
  const botMat = pbrMat(spec.bot, { roughness: 0.78 });
  const accMat = pbrMat(spec.accent, { roughness: 0.55 });
  const shoeMat = pbrMat(spec.shoe, { roughness: 0.45 });

  const shW = spec.broad ? 0.145 : spec.gender === 'm' ? 0.125 : 0.105;

  // 1. Chaussures & Jambes 3D
  for (const s of [-1, 1]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.095), shoeMat);
    shoe.position.set(s * 0.048, 0.018, 0.014);
    shoe.castShadow = true;
    root.add(shoe);

    if (spec.garment === 'skirt' || spec.garment === 'dress') {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.24, 6), skinMat);
      leg.position.set(s * 0.044, 0.14, 0);
      leg.castShadow = true;
      root.add(leg);
    } else {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.30, 7), botMat);
      leg.position.set(s * 0.048, 0.18, 0);
      leg.castShadow = true;
      root.add(leg);
    }
  }

  // 2. Jupe / Robe / Torse / Costume 3D
  if (spec.garment === 'skirt' || spec.garment === 'dress') {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.132, 0.27, 8),
      spec.garment === 'dress' ? topMat : botMat
    );
    skirt.position.y = 0.30;
    skirt.castShadow = true;
    root.add(skirt);
    if (spec.wealth === 'rich') {
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.008, 6, 12), MAT.brassBright());
      hem.rotation.x = Math.PI / 2;
      hem.position.y = 0.17;
      root.add(hem);
    }
  }

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(shW, 0.088, 0.26, 8),
    topMat
  );
  torso.position.y = 0.49;
  torso.castShadow = true;
  root.add(torso);

  // Cravate / Col chemise pour les costumes
  if (spec.garment === 'suit') {
    const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.13, 4), MAT.ivory());
    shirt.rotation.x = Math.PI;
    shirt.position.set(0, 0.56, 0.062);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.13, 0.015), accMat);
    tie.position.set(0, 0.53, 0.082);
    root.add(shirt, tie);
    if (spec.wealth === 'rich') {
      const ps = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.015), accMat);
      ps.position.set(0.055, 0.54, 0.082);
      root.add(ps);
    }
  }

  // Ceinture / Tablier / Étole fourrure / Châle / Perles
  if (spec.garment === 'dress') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.028, 8), accMat);
    belt.position.y = 0.41;
    root.add(belt);
  }
  if (spec.apron) {
    const apr = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.04), pbrMat(spec.apron, { roughness: 0.85 }));
    apr.position.set(0, 0.38, 0.075);
    root.add(apr);
  }
  if (spec.stole || spec.shawl) {
    const stole = new THREE.Mesh(
      new THREE.TorusGeometry(shW * 0.85, 0.036, 6, 12),
      spec.stole ? MAT.ivory() : accMat
    );
    stole.rotation.x = Math.PI / 2;
    stole.position.y = 0.59;
    root.add(stole);
  }
  if (spec.pearls) {
    const pearls = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 12), MAT.ivory());
    pearls.rotation.x = Math.PI / 2;
    pearls.position.y = 0.61;
    root.add(pearls);
  }

  // 3. Bras 3D avec épaules sculptées + accessoires emblématiques tenus en main
  const arms: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(s * (shW + 0.004), 0.585, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), topMat);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.021, 0.21, 6), topMat);
    sleeve.position.y = -0.105;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.023, 6, 6), skinMat);
    hand.position.y = -0.215;
    armPivot.add(shoulder, sleeve, hand);
    armPivot.rotation.z = s * 0.08;
    root.add(armPivot);
    arms.push(armPivot);
  }

  addProp3D(root, spec.prop, shW, skinMat);

  // Chat Minou 3D aux pieds de Mamie
  if (spec.cat) {
    const cat = new THREE.Group();
    cat.position.set(0.20, 0, 0.04);
    const cm = pbrMat(0xd97a32, { roughness: 0.72 });
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.11, 7), cm);
    cb.position.y = 0.055;
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), cm);
    ch.position.y = 0.13;
    cat.add(cb, ch);
    root.add(cat);
  }

  // 4. Cou, Tête sculptée 3D + Coiffure & Chapeau Art Déco
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.06, 7), skinMat);
  neck.position.y = 0.64;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.735, 0);

  const faceTex = makeFaceTexture(spec);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Plan visage légèrement courbe à l'avant pour une expression nette et lisible de face
  const faceBadge = new THREE.Mesh(
    new THREE.CircleGeometry(0.082, 12),
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 })
  );
  faceBadge.position.set(0, -0.004, 0.072);
  headGroup.add(faceBadge);

  // Coiffure 3D
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.102, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.012;
  headGroup.add(hairCap);

  if (spec.hairStyle === 'bob' || spec.hairStyle === 'waves') {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.108, spec.hairStyle === 'waves' ? 0.18 : 0.12, 8), hairMat);
    backHair.position.set(0, -0.04, -0.025);
    headGroup.add(backHair);
  } else if (spec.hairStyle === 'chignon') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), hairMat);
    bun.position.set(-0.085, 0.02, -0.04);
    headGroup.add(bun);
  } else if (spec.hairStyle === 'curls') {
    for (const s of [-1, 1]) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 6), hairMat);
      curl.position.set(s * 0.09, -0.01, -0.01);
      headGroup.add(curl);
    }
  }

  // Lunettes / Monocle
  if (spec.glasses === 'round') {
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 12), MAT.iron());
      rim.position.set(s * 0.032, 0.005, 0.092);
      headGroup.add(rim);
    }
  } else if (spec.glasses === 'monocle') {
    const mono = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 12), MAT.brassBright());
    mono.position.set(0.032, 0.005, 0.094);
    headGroup.add(mono);
  }

  // Chapeaux 1925
  if (spec.hat === 'flatcap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.04, 8), pbrMat(0x6b5134));
    cap.position.set(0, 0.085, 0.01);
    headGroup.add(cap);
  } else if (spec.hat === 'peaked') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.092, 0.075, 8), pbrMat(0x1e2d3b));
    cap.position.set(0, 0.095, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.08), MAT.iron());
    visor.position.set(0, 0.06, 0.085);
    headGroup.add(cap, visor);
  } else if (spec.hat === 'toque') {
    const toque = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.078, 0.13, 8), MAT.ivory());
    toque.position.set(0, 0.135, 0);
    if (spec.shady) toque.rotation.z = 0.14;
    headGroup.add(toque);
  } else if (spec.hat === 'goggles') {
    for (const s of [-1, 1]) {
      const gog = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 8), MAT.emeraldGlass());
      gog.rotation.x = Math.PI / 2;
      gog.position.set(s * 0.036, 0.055, 0.095);
      headGroup.add(gog);
    }
  } else if (spec.hat === 'nurse_cap') {
    const ncap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 0.05), MAT.ivory());
    ncap.position.set(0, 0.115, -0.01);
    headGroup.add(ncap);
  }

  root.add(headGroup);
  return { root, head: headGroup, arms };
}

function addProp3D(root: THREE.Group, prop: string | undefined, shW: number, skinMat: THREE.Material): void {
  if (!prop) return;
  const rx = shW + 0.055;
  const ry = 0.36;
  if (prop === 'teacup') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.04, 8), MAT.ivory());
    cup.position.set(0, 0.42, 0.12);
    root.add(cup);
  } else if (prop === 'book' || prop === 'parcel') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.04), pbrMat(prop === 'book' ? 0x7a242c : 0xa88052));
    b.position.set(rx, ry, 0.04);
    root.add(b);
  } else if (prop === 'record') {
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 12), MAT.iron());
    rec.rotation.x = Math.PI / 2;
    rec.position.set(rx, ry, 0.03);
    root.add(rec);
  } else if (prop === 'knitting') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), pbrMat(0xc97294));
    ball.position.set(0, 0.42, 0.11);
    root.add(ball);
  } else if (prop === 'spyglass' || prop === 'scroll' || prop === 'baguette') {
    const col = prop === 'spyglass' ? MAT.brassBright() : prop === 'baguette' ? pbrMat(0xdf9f44) : MAT.ivory();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 7), col);
    tube.rotation.z = 0.45;
    tube.position.set(rx, ry + 0.05, 0.04);
    root.add(tube);
  } else if (prop === 'gear') {
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 8), MAT.brassBright());
    g.position.set(rx, ry, 0.03);
    root.add(g);
  } else if (prop === 'violin') {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.025), MAT.mahogany());
    v.rotation.z = -0.25;
    v.position.set(rx, ry + 0.02, 0.04);
    root.add(v);
  } else if (prop === 'bouquet') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.10, 6), pbrMat(0xd9c298));
    cone.rotation.x = Math.PI;
    cone.position.set(rx, ry, 0.05);
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), pbrMat(0xc972a4, { flatShading: true }));
    fl.position.set(rx, ry + 0.06, 0.05);
    root.add(cone, fl);
  } else if (prop === 'cane') {
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 6), MAT.iron());
    cane.position.set(rx + 0.02, 0.19, 0.02);
    root.add(cane);
  } else if (prop === 'fire_helmet') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), MAT.brassBright());
    h.position.set(rx, ry, 0.04);
    root.add(h);
  } else if (prop === 'med_bag' || prop === 'camera' || prop === 'drill') {
    const m = prop === 'med_bag' ? MAT.mahogany() : MAT.iron();
    const obj = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.05), m);
    obj.position.set(rx, ry - 0.02, 0.04);
    root.add(obj);
  } else if (prop === 'dumbbell') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), MAT.iron());
    bar.rotation.z = Math.PI / 2;
    bar.position.set(rx, ry, 0.04);
    root.add(bar);
  } else if (prop === 'fan') {
    const fan = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.09, 6), MAT.brassBright());
    fan.rotation.z = -0.6;
    fan.position.set(rx, ry + 0.02, 0.05);
    root.add(fan);
  } else if (prop === 'baby') {
    const wrap = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.09, 4, 8), MAT.ivory());
    wrap.rotation.z = Math.PI / 2;
    wrap.position.set(0, 0.44, 0.11);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), skinMat);
    bh.position.set(-0.055, 0.46, 0.115);
    root.add(wrap, bh);
  }
}

/** Construit un personnage (ou couple) 3D Art Déco complet, ancré les pieds à y = 0. */
export function buildCharacter3D(residentId: string): CharacterRig {
  const group = new THREE.Group();
  const heads: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  const entry = CHAR_SPECS[residentId] ?? FALLBACK_SPEC;

  if (Array.isArray(entry)) {
    const a = buildFigurine(entry[0], -0.15, 0.92);
    const b = buildFigurine(entry[1], 0.15, 0.92);
    group.add(a.root, b.root);
    heads.push(a.head, b.head);
    arms.push(...a.arms, ...b.arms);
  } else {
    const sc = entry.age >= 78 ? 0.92 : entry.age <= 22 ? 0.97 : 1.02;
    const f = buildFigurine(entry, 0, sc);
    group.add(f.root);
    heads.push(f.head);
    arms.push(...f.arms);
  }

  return { group, heads, arms };
}
