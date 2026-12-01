import * as THREE from 'three';
import { MAT, pbrMat } from './WorldMaterials';

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  return m;
}

function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Fenêtre Art Déco 3D encastrée avec meneaux laiton, rebord noyer et rideaux drapés. */
export function makeWindow3D(
  x: number,
  y: number,
  backZ: number,
  w = 0.44,
  h = 0.50,
  curtainHex: number | null = 0x732430,
  warm = false,
  drawn = false
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, backZ + 0.025);

  // Encadrement profond
  g.add(box(w + 0.05, h + 0.05, 0.045, MAT.walnut(), 0, 0, 0, false));
  const paneMat = warm
    ? pbrMat(0xffe09c, { roughness: 0.25, emissive: 0xf7b955, emissiveIntensity: 0.65 })
    : pbrMat(0x102833, { roughness: 0.2, metalness: 0.1, emissive: 0x0b212b, emissiveIntensity: 0.4 });
  g.userData.windowPaneMat = paneMat;
  g.userData.windowPos = new THREE.Vector3(x, y, backZ + 0.14);
  g.add(box(w, h, 0.02, paneMat, 0, 0, 0.018, false));

  // Meneaux laiton en croix + imposte Art Déco
  g.add(box(0.016, h, 0.032, MAT.brass(), 0, 0, 0.024, false));
  g.add(box(w, 0.016, 0.032, MAT.brass(), 0, 0.04, 0.024, false));

  // Rebord saillant
  g.add(box(w + 0.09, 0.032, 0.09, MAT.walnut(), 0, -h / 2 - 0.018, 0.035));

  if (curtainHex !== null) {
    const cMat = pbrMat(curtainHex, { roughness: 0.82 });
    const cw = drawn ? w * 0.52 : 0.09;
    const cx = drawn ? w * 0.25 : w / 2 - 0.02;
    for (const s of [-1, 1]) {
      g.add(box(cw, h + 0.06, 0.065, cMat, s * cx, 0, 0.05));
    }
    // Tringle laiton & embouts
    const rod = cyl(0.012, 0.012, w + 0.16, 8, MAT.brassBright(), 0, h / 2 + 0.045, 0.065);
    rod.rotation.z = Math.PI / 2;
    g.add(rod);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), MAT.brassBright());
      fin.position.set(s * (w / 2 + 0.085), h / 2 + 0.045, 0.065);
      g.add(fin);
    }
  }
  return g;
}

/** Tapis géométrique Art Déco 3D légèrement surélevé au sol. */
export function makeRug3D(x: number, floorY: number, z: number, w: number, d: number, mainHex: number, borderHex: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY + 0.008, z);
  g.add(box(w, 0.014, d, pbrMat(borderHex, { roughness: 0.92 }), 0, 0, 0, false));
  g.add(box(w - 0.09, 0.016, d - 0.09, pbrMat(mainHex, { roughness: 0.92 }), 0, 0.002, 0, false));
  g.add(box(w - 0.14, 0.017, 0.018, MAT.brassDim(), 0, 0.003, d * 0.34, false));
  g.add(box(w - 0.14, 0.017, 0.018, MAT.brassDim(), 0, 0.003, -d * 0.34, false));
  return g;
}

/** Fauteuil club Ruhlmann 1925 en velours mat, pieds fuselés noyer & sabots laiton. */
export function makeClubChair3D(x: number, floorY: number, z: number, colHex: number, darkHex: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = rotY;
  const vMat = pbrMat(colHex, { roughness: 0.82 });
  const dMat = pbrMat(darkHex, { roughness: 0.85 });

  // Pieds + sabots laiton
  for (const sx of [-0.12, 0.12]) {
    for (const sz of [-0.11, 0.11]) {
      g.add(cyl(0.014, 0.01, 0.07, 6, MAT.walnut(), sx, 0.035, sz));
      g.add(cyl(0.012, 0.011, 0.02, 6, MAT.brass(), sx, 0.01, sz));
    }
  }
  // Assise + coussin
  g.add(box(0.30, 0.09, 0.28, dMat, 0, 0.11, 0));
  g.add(box(0.24, 0.06, 0.25, vMat, 0, 0.17, 0.015));
  // Dossier arrondi Art Déco
  g.add(box(0.28, 0.26, 0.075, vMat, 0, 0.27, -0.11));
  g.add(box(0.20, 0.05, 0.07, vMat, 0, 0.41, -0.11));
  // Accoudoirs cylindriques
  for (const sx of [-0.14, 0.14]) {
    const arm = cyl(0.042, 0.042, 0.27, 8, dMat, sx, 0.21, 0.01);
    arm.rotation.x = Math.PI / 2;
    g.add(arm);
    g.add(box(0.07, 0.14, 0.26, dMat, sx, 0.14, 0));
  }
  return g;
}

/** Canapé Art Déco 1928 à dossier en gradins, socle laiton et coussins contrastés. */
export function makeSofa3D(x: number, floorY: number, z: number, w: number, colHex: number, darkHex: number, pillowHex = 0xf5e5bc): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  const vMat = pbrMat(colHex, { roughness: 0.82 });
  const dMat = pbrMat(darkHex, { roughness: 0.85 });
  const pMat = pbrMat(pillowHex, { roughness: 0.86 });

  g.add(box(w - 0.04, 0.045, 0.28, MAT.brass(), 0, 0.045, 0));
  g.add(box(w - 0.02, 0.09, 0.30, dMat, 0, 0.105, 0));
  g.add(box(w - 0.12, 0.065, 0.26, vMat, 0, 0.17, 0.015));
  // Dossier à gradins Art Déco
  g.add(box(w - 0.06, 0.20, 0.08, vMat, 0, 0.25, -0.11));
  g.add(box(w * 0.56, 0.075, 0.08, vMat, 0, 0.37, -0.11));
  // Accoudoirs
  for (const s of [-1, 1]) {
    g.add(box(0.08, 0.20, 0.30, dMat, s * (w / 2 - 0.04), 0.16, 0));
    const pil = box(0.11, 0.10, 0.045, pMat, s * (w * 0.30), 0.24, -0.045);
    pil.rotation.z = s * 0.16;
    g.add(pil);
  }
  return g;
}

/** Enfilade / buffet Art Déco en noyer verni avec plateau et boutons laiton. */
export function makeCredenza3D(x: number, floorY: number, z: number, w = 0.42, h = 0.28): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.add(box(w, h - 0.05, 0.24, MAT.walnut(), 0, (h - 0.05) / 2 + 0.04, 0));
  g.add(box(w + 0.025, 0.025, 0.26, MAT.brass(), 0, h, 0));
  for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
    g.add(box(0.03, 0.05, 0.20, MAT.iron(), sx, 0.025, 0));
  }
  for (const sx of [-0.03, 0.03]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), MAT.brassBright());
    knob.position.set(sx, h * 0.58, 0.125);
    g.add(knob);
  }
  return g;
}

/** Bibliothèque acajou Art Déco garnie de vrais volumes 3D reliés cuir. */
export function makeBookcase3D(x: number, floorY: number, z: number, w = 0.38, h = 0.68): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.add(box(w, h, 0.20, MAT.walnut(), 0, h / 2, 0));
  g.add(box(w + 0.03, 0.032, 0.22, MAT.brass(), 0, h + 0.016, 0));
  const bookCols = [0x8f2930, 0x1d564a, 0xc9973b, 0x2b4a6f, 0x6b3b5b, 0xa85a2a];
  const rows = 4;
  const rowH = (h - 0.08) / rows;
  for (let r = 0; r < rows; r++) {
    const sy = 0.06 + r * rowH;
    g.add(box(w - 0.04, 0.018, 0.19, MAT.oak(), 0, sy, 0.01));
    for (let b = 0; b < 5; b++) {
      const bh = rowH * (0.64 + ((r * 3 + b * 2) % 3) * 0.08);
      const bx = -w / 2 + 0.055 + b * ((w - 0.11) / 4);
      g.add(box(0.042, bh, 0.13, pbrMat(bookCols[(r * 5 + b) % bookCols.length], { roughness: 0.72 }), bx, sy + 0.01 + bh / 2, 0.03));
    }
  }
  return g;
}

/** Cheminée Art Déco en marbre à gradins + foyer rougeoyant 3D + miroir soleil. */
export function makeFireplace3D(x: number, floorY: number, z: number, black = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  const mMat = black ? MAT.blackMarble() : MAT.creamMarble();
  g.add(box(0.46, 0.42, 0.22, mMat, 0, 0.21, 0));
  g.add(box(0.52, 0.04, 0.26, mMat, 0, 0.43, 0.01));
  g.add(box(0.48, 0.018, 0.23, MAT.brass(), 0, 0.405, 0.01));
  // Foyer creusé sombre + flamme 3D facettée lumineuse
  g.add(box(0.24, 0.24, 0.16, pbrMat(0x14100e, { roughness: 0.9 }), 0, 0.12, 0.045));
  g.add(box(0.26, 0.02, 0.18, MAT.brass(), 0, 0.245, 0.04));
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.14, 6),
    pbrMat(0xff7e24, { emissive: 0xff6210, emissiveIntensity: 1.4, roughness: 0.4 })
  );
  flameOuter.position.set(0, 0.09, 0.08);
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.085, 6),
    pbrMat(0xffe885, { emissive: 0xffd250, emissiveIntensity: 1.8, roughness: 0.2 })
  );
  flameInner.position.set(0, 0.075, 0.095);
  g.add(flameOuter, flameInner);
  return g;
}

/** Lampe de table / lampadaire / lustre Art Déco à abat-jour opaline lumineux. */
export function makeTableLamp3D(x: number, y: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const shadeMat = pbrMat(0xfff0c8, { roughness: 0.35, emissive: 0xffc66d, emissiveIntensity: 0.65 });
  g.userData.lampShadeMat = shadeMat;
  g.userData.lampPos = new THREE.Vector3(x, y + 0.125 * scale, z);
  g.add(cyl(0.042, 0.052, 0.024, 8, MAT.brass(), 0, 0.012, 0));
  g.add(cyl(0.015, 0.022, 0.07, 8, MAT.brassBright(), 0, 0.058, 0));
  g.add(cyl(0.045, 0.075, 0.085, 8, shadeMat, 0, 0.125, 0));
  return g;
}

export function makeFloorLamp3D(x: number, floorY: number, z: number, h = 0.56): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  const shadeMat = pbrMat(0xfff0c8, { roughness: 0.35, emissive: 0xffc66d, emissiveIntensity: 0.65 });
  g.userData.lampShadeMat = shadeMat;
  g.userData.lampPos = new THREE.Vector3(x, floorY + h - 0.02, z);
  g.add(cyl(0.06, 0.07, 0.02, 8, MAT.brass(), 0, 0.01, 0));
  g.add(cyl(0.012, 0.014, h - 0.08, 6, MAT.brass(), 0, (h - 0.08) / 2 + 0.02, 0));
  g.add(cyl(0.055, 0.092, 0.10, 8, shadeMat, 0, h - 0.02, 0));
  return g;
}

export function makeChandelier3D(x: number, ceilY: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, ceilY, z);
  const shadeMat = pbrMat(0xfff0c8, { roughness: 0.35, emissive: 0xffc66d, emissiveIntensity: 0.65 });
  g.userData.lampShadeMat = shadeMat;
  g.userData.lampPos = new THREE.Vector3(x, ceilY - 0.24, z);
  g.add(cyl(0.01, 0.01, 0.18, 6, MAT.brass(), 0, -0.09, 0));
  g.add(cyl(0.08, 0.14, 0.045, 8, MAT.brassBright(), 0, -0.19, 0));
  g.add(cyl(0.10, 0.05, 0.055, 8, shadeMat, 0, -0.24, 0));
  return g;
}

/** Palmier Kentia 3D en urne Art Déco émeraude & laiton. */
export function makePalm3D(x: number, floorY: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.scale.setScalar(scale);
  g.add(cyl(0.062, 0.046, 0.13, 6, MAT.emeraldLacquer(), 0, 0.065, 0));
  g.add(cyl(0.072, 0.068, 0.02, 6, MAT.brassBright(), 0, 0.135, 0));
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.22, 4),
      i % 2 === 0 ? MAT.foliageDark() : MAT.foliageLight()
    );
    leaf.position.set(Math.cos(ang) * 0.055, 0.22, Math.sin(ang) * 0.055);
    leaf.rotation.z = -Math.cos(ang) * 0.55;
    leaf.rotation.x = Math.sin(ang) * 0.55;
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

/** Bureau en noyer 3D + lampe de banquier émeraude. */
export function makeDesk3D(x: number, floorY: number, z: number, w = 0.50, bankerLamp = true): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.add(box(w, 0.032, 0.28, MAT.walnut(), 0, 0.27, 0));
  g.add(box(0.04, 0.26, 0.24, MAT.walnut(), -w / 2 + 0.04, 0.13, 0));
  g.add(box(0.14, 0.26, 0.24, MAT.mahogany(), w / 2 - 0.08, 0.13, 0));
  if (bankerLamp) {
    const shadeMat = pbrMat(0x21805d, { emissive: 0x1b6e4f, emissiveIntensity: 0.7, roughness: 0.25 });
    g.userData.lampShadeMat = shadeMat;
    g.userData.lampPos = new THREE.Vector3(x - w * 0.30, floorY + 0.38, z - 0.02);
    g.add(cyl(0.032, 0.04, 0.02, 8, MAT.brass(), -w * 0.30, 0.295, -0.02));
    g.add(cyl(0.008, 0.008, 0.07, 6, MAT.brass(), -w * 0.30, 0.335, -0.02));
    g.add(box(0.10, 0.045, 0.055, shadeMat, -w * 0.30, 0.38, -0.02));
  }
  return g;
}

/** Tableau Art Déco 3D encadré laiton avec motif géométrique en relief. */
export function makeFramedArt3D(x: number, y: number, backZ: number, w: number, h: number, bgHex: number, motifHex: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, backZ + 0.015);
  g.add(box(w, h, 0.024, MAT.brass(), 0, 0, 0, false));
  g.add(box(w - 0.032, h - 0.032, 0.026, pbrMat(bgHex, { roughness: 0.8 }), 0, 0, 0.004, false));
  g.add(box(w * 0.42, h * 0.44, 0.028, pbrMat(motifHex, { roughness: 0.6 }), 0, 0, 0.008, false));
  return g;
}

/** Miroir soleil Art Déco 3D au-dessus de la cheminée. */
export function makeSunburstMirror3D(x: number, y: number, backZ: number, r = 0.095): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, backZ + 0.02);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ray = box(0.014, r * 1.4, 0.01, MAT.brassBright(), Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 0, false);
    ray.rotation.z = a - Math.PI / 2;
    g.add(ray);
  }
  const rim = cyl(r, r, 0.025, 16, MAT.brass(), 0, 0, 0.01);
  rim.rotation.x = Math.PI / 2;
  const glass = cyl(r * 0.78, r * 0.78, 0.028, 16, pbrMat(0xbcd4d0, { roughness: 0.12, metalness: 0.72 }), 0, 0, 0.014);
  glass.rotation.x = Math.PI / 2;
  g.add(rim, glass);
  return g;
}
