#!/usr/bin/env node
// Rend le thème Android généré par `npx cap add android` (Capacitor 6) edge-to-edge :
// le jeu occupe alors toute la hauteur de l'écran, et les marges pour la barre système
// et la caméra (encoche) sont gérées côté web via env(safe-area-inset-*) avec
// viewport-fit=cover. Appelé par la CI (web.yml) juste après `npx cap sync android`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_STYLES = join(HERE, '..', 'android/app/src/main/res/values/styles.xml');

const EDGE_TO_EDGE_ITEMS = [
  '<item name="android:windowBackground">#0d1b3e</item>',
  '<item name="android:windowDrawsSystemBarBackgrounds">true</item>',
  '<item name="android:statusBarColor">@android:color/transparent</item>',
  '<item name="android:navigationBarColor">@android:color/transparent</item>',
  '<item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>',
  '<item name="android:enforceStatusBarContrast">false</item>',
  '<item name="android:enforceNavigationBarContrast">false</item>'
];

/** Ajoute les items edge-to-edge au style AppTheme.NoActionBar (idempotent). */
export function withEdgeToEdge(xml) {
  if (xml.includes('windowDrawsSystemBarBackgrounds')) return xml;
  const re = /(<style name="AppTheme\.NoActionBar"[^>]*>)([\s\S]*?)(<\/style>)/;
  if (!re.test(xml)) throw new Error('style "AppTheme.NoActionBar" introuvable dans styles.xml');
  return xml.replace(re, (_m, open, body, close) => open + body.replace(/\s*$/, '') + '\n        ' + EDGE_TO_EDGE_ITEMS.join('\n        ') + '\n    ' + close);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = resolve(process.argv[2] ?? DEFAULT_STYLES);
  writeFileSync(target, withEdgeToEdge(readFileSync(target, 'utf8')));
  console.log('edge-to-edge appliqué : ' + target);
}
