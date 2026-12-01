#!/usr/bin/env node
// Injecte un plugin Capacitor natif `DownloadSaver` dans le projet Android généré par `npx cap add android`
// afin d'enregistrer les logs d'équilibrage directement dans le dossier public Téléchargements (Download/)
// via MediaStore (Android 10+) ou DIRECTORY_DOWNLOADS (Android < 10).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const JAVA_PKG_DIR = join(ROOT, 'android/app/src/main/java/com/savagelion/leconcierge');
const MANIFEST_PATH = join(ROOT, 'android/app/src/main/AndroidManifest.xml');

export const DOWNLOAD_SAVER_JAVA = `package com.savagelion.leconcierge;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "DownloadSaver")
public class DownloadSaverPlugin extends Plugin {

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String rawName = call.getString("filename", "leconcierge-balance.json");
        String content = call.getString("content", "");
        String mimeType = call.getString("mimeType", "application/json");
        String safeName = new File(rawName == null ? "leconcierge-balance.json" : rawName).getName();
        if (safeName.isEmpty()) safeName = "leconcierge-balance.json";
        byte[] bytes = (content == null ? "" : content).getBytes(StandardCharsets.UTF_8);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Impossible de créer le fichier dans Téléchargements");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        call.reject("Flux d'écriture indisponible");
                        return;
                    }
                    out.write(bytes);
                    out.flush();
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                JSObject ret = new JSObject();
                ret.put("uri", uri.toString());
                ret.put("location", "Downloads");
                call.resolve(ret);
                return;
            }

            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists()) dir.mkdirs();
            File target = new File(dir, safeName);
            try (FileOutputStream fos = new FileOutputStream(target)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject ret = new JSObject();
            ret.put("uri", target.getAbsolutePath());
            ret.put("location", "Downloads");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Échec écriture Téléchargements: " + e.getMessage(), e);
        }
    }
}
`;

export function withDownloadPluginMainActivity(java) {
  if (java.includes('DownloadSaverPlugin.class')) return java;
  let out = java;
  if (!out.includes('import android.os.Bundle;')) {
    out = out.replace(/(package\s+[^;]+;\s*)/, '$1\nimport android.os.Bundle;\n');
  }
  if (/super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/.test(out)) {
    return out.replace(
      /(super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;)/,
      'registerPlugin(DownloadSaverPlugin.class);\n        $1'
    );
  }
  return out.replace(
    /(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/,
    `$1
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DownloadSaverPlugin.class);
        super.onCreate(savedInstanceState);
    }`
  );
}

export function withDownloadPermissionManifest(xml) {
  if (xml.includes('android.permission.WRITE_EXTERNAL_STORAGE')) return xml;
  return xml.replace(
    /(<application\b)/,
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />\n\n    $1'
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(JAVA_PKG_DIR)) mkdirSync(JAVA_PKG_DIR, { recursive: true });
  writeFileSync(join(JAVA_PKG_DIR, 'DownloadSaverPlugin.java'), DOWNLOAD_SAVER_JAVA, 'utf8');
  const mainAct = join(JAVA_PKG_DIR, 'MainActivity.java');
  if (existsSync(mainAct)) {
    writeFileSync(mainAct, withDownloadPluginMainActivity(readFileSync(mainAct, 'utf8')), 'utf8');
  }
  if (existsSync(MANIFEST_PATH)) {
    writeFileSync(MANIFEST_PATH, withDownloadPermissionManifest(readFileSync(MANIFEST_PATH, 'utf8')), 'utf8');
  }
  console.log('DownloadSaverPlugin injecté dans le projet Android.');
}
