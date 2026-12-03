# ICE Lab — pedoman proyek

Web pembelajaran **Internal Combustion Engine** dengan model 3D interaktif bergaya blueprint teknis.
Pemilik proyek bekerja dengan gaya *vibe coding*: jelaskan perubahan dengan bahasa sederhana,
kerjakan per tahap kecil, dan kirim screenshot hasil setiap tahap.

## Audiens & konten
- Mahasiswa dan umum/hobi otomotif. Materi **ringan**: intuisi dulu, rumus seperlunya.
- Konten berlapis: penjelasan utama untuk semua orang + kotak **"Lebih dalam"** (bisa dibuka/tutup)
  untuk istilah teknis dan rumus sederhana.
- **Bahasa Indonesia**, tetapi **istilah teknis tetap bahasa Inggris** dan ditulis miring/ditandai,
  mis. *connecting rod*, *top dead center (TDC)*, *air-fuel mixture*.
- Semua teks tampilan disimpan di `src/content/id.js`, jangan ditulis langsung di kode logika.

## Gaya visual: blueprint teknis
- Token warna ada di `:root` pada `style.css` (`--bp-*`). Jangan menulis warna mentah di tempat lain.
- Latar biru tua + grid; komponen = garis tepi putih/cyan + isi semi-transparan (bukan material realistis).
- Warna informasi dipakai hemat: mixture biru muda, combustion oranye, exhaust abu-abu, highlight kuning.
- Font: IBM Plex Mono (label, angka, judul) dan IBM Plex Sans (teks penjelasan).
- Warna 3D dibaca dari token CSS lewat `cssColor()` di `blueprint.js` (mendukung hex, #rrggbbaa, rgba —
  build Vite meringkas rgba() menjadi #rrggbbaa).
- Harus nyaman di HP: gutter 16 px, tanpa scroll horizontal, kontrol sentuh untuk orbit/zoom.
  Breakpoint: `max-width: 820px` (HP/tablet tegak, panel di bawah), `max-height: 520px` (HP mendatar).

## Teknologi
- Vite + JavaScript biasa (tanpa framework UI) + Three.js. Hosting: GitHub Pages (`base: './'`).
- Model 3D dibuat **prosedural** oleh `blender/build_engine.py` (modul `bpy`, Blender 5.2 LTS,
  butuh Python 3.13). Ukuran ada di `blender/params.py`.
- Jangan mengedit `public/models/engine.glb` secara manual — ubah skripnya lalu jalankan ulang.
- Alur model: Blender mengekspor `blender/build/engine.raw.glb` (tidak di-commit) ->
  `scripts/compress-model.mjs` (glTF-Transform: dedup + weld + **Draco**) -> `public/models/engine.glb` (±160 KB).
  Kompresi **tidak boleh** mengubah nama node, hierarki, transform, atau extras (skrip memeriksa nama node).
  Jangan pakai `quantize`/`meshopt`/`prune`/`join`/`flatten` — itu mengubah transform/node yang dipakai animasi.
- Dekoder Draco: `DRACO_GLTF_CONFIG` dari `three/addons/loaders/DRACOLoader.js` (ikut dikemas Vite).

## Konvensi model 3D (`public/models/engine.glb`)
- Satuan **1 unit = 1 mm**. Koordinat Three.js: Y ke atas, depan mesin menghadap **+Z**
  (kamera default melihat dari depan). Blender (x, y, z) -> Three.js (x, z, -y).
- Model diekspor pada **sudut crank 0° = TDC awal langkah intake**. Web hanya menambahkan gerakan
  relatif terhadap pose ini. Semua gerakan dikendalikan oleh satu angka: sudut crank 0–720°.
- Node `Engine` menyimpan parameter di `userData` (glTF extras): `bore`, `stroke`, `crank_radius`,
  `conrod_length`, `pin_to_crown`, `pin_z_tdc`, `deck_z`, `valve_lift`, `valve_tilt_deg`,
  `intake_open_start/end`, `exhaust_open_start/end`. **Pakai angka ini di web, jangan hardcode.**

| Node | Pivot | Gerakan di web (θ = sudut crank, radian) |
|---|---|---|
| `Crankshaft` (+ anak `Flywheel`) | sumbu utama | `rotation.z = -θ` |
| `Connecting_Rod` | big end (crank pin) | `position = (r·sinθ, r·cosθ, 0)`, `rotation.z = -asin(-r·sinθ / l)` |
| `Piston` (+ anak `Piston_Pin`) | sumbu piston pin | `position.y = r·cosθ + √(l² − r²·sin²θ)` |
| `Camshaft_Intake`, `Camshaft_Exhaust` | sumbu camshaft | `rotation.z = -θ/2` (fase lobe sudah benar di pose 0) |
| `Valve_Intake`, `Valve_Exhaust` | pusat muka katup, sudah dimiringkan | `translateY(-lift)` (sumbu lokal) |
| `Valve_Spring_*` | dudukan pegas | `scale.y = (rest_length − lift) / rest_length` (`rest_length` di userData) |
| `Combustion_Gas` | bidang deck | `scale.y = deck_z − (pinY + pin_to_crown)` |
| `Combustion_Gas_Dome`, `Spark_Plug`, `Cylinder_Block`, `Cylinder_Head`, `Intake_Port`, `Exhaust_Port`, `Timing_Belt` | — | statis |

- `lift` katup (disederhanakan): `valve_lift · sin(π·(θ° − start)/(end − start))` di dalam jendela buka,
  selain itu 0.
- Efek (`src/effects.js`) dikendalikan sudut crank, bukan waktu. Busi: `SPARK` 348–364° (puncak 354°,
  *spark advance*). Gas: mixture (intake/compression) -> combustion (mulai 354°) -> exhaust (memudar 380–540°).
- `Intake_Port`/`Exhaust_Port` membawa `flow_path` (titik x,y,z berurutan searah aliran, koordinat Three.js)
  dan `flow_radius` di userData untuk partikel aliran gas.
- Komponen yang bisa diklik didefinisikan di `TEXT.parts` (`content/id.js`); `meshes` = nama node GLB.
  Jangkar label di `labels.js` memakai pecahan bounding box node (tanpa koordinat mentah).
- `Engine` juga menyimpan `displacement_cc`, `clearance_cc`, `compression_ratio` (dihitung di Python)
  untuk teks "Lebih dalam".
- Fungsi `pose()` di `build_engine.py` adalah referensi kinematika yang sama (dalam koordinat Blender).

## Mesin mobil inline-4 (`public/models/engine_car.glb`)
- Dibuat `blender/build_car_engine.py` + `blender/params_car.py`; utilitas geometri bersama di `blender/geom.py`.
  1.497 cc, bore 75 × stroke 84,7, CR 10,5 : 1, DOHC 16 katup, port injection, timing chain, coil-on-plug.
- Silinder 1 paling depan (sisi timing chain). Komponen per silinder berakhiran `_1.._4`
  (`Piston_i`, `Piston_Pin_i`, `Connecting_Rod_i`, `Spark_Plug_i`, `Ignition_Coil_i`, `Injector_i`,
  `Combustion_Gas_i`, `Combustion_Gas_Dome_i`); katup kembar berakhiran a/b: `Valve_Intake_1a`, `Valve_Spring_Exhaust_3b`.
- Bersama: `Crankshaft` (+`Flywheel`), `Camshaft_Intake/Exhaust` (satu poros untuk 4 silinder, 8 lobe),
  `Timing_Chain`, `Chain_Guide`, `Cylinder_Block`, `Cylinder_Head`, `Intake_Manifold`, `Throttle_Body`,
  `Throttle_Plate`, `Fuel_Rail`, `Exhaust_Manifold`.
- Firing order 1-3-4-2. `Engine.userData.cyl_offsets` = [0, 540, 180, 360]: sudut crank saat silinder i di TDC
  awal intake. Silinder i memakai rumus yang sama dengan sudut lokal **φᵢ = θ − offsetᵢ** (piston, conrod, katup,
  gas, busi). Crankshaft & camshaft tetap memakai θ global. `cyl_positions` = koordinat Z Three.js tiap silinder.
- Jalur partikel: empty `Intake_Flow_i` / `Exhaust_Flow_i` (userData `flow_path`, `flow_radius`).
  Injektor: userData `spray_tip`, `spray_dir` (koordinat Three.js).

## Mesin kapal diesel 2-tak (`public/models/engine_ship.glb`)
- `blender/build_ship_engine.py` + `blender/params_ship.py`. 6 silinder segaris, bore 500 × stroke 2.000 mm
  (2.356 L), CR 18,8 : 1, crosshead, uniflow scavenging, 1 katup buang + camshaft (via pompa hidrolik),
  2 injektor/silinder, turbocharger, penggerak langsung ke baling-baling. Firing order 1-5-3-4-2-6 (selang 60°).
- Siklus 2-tak (360°): `Engine.userData.cycle = '2T'`; sudut kejadian dari geometri: katup buang 110–255°,
  scavenge ports `ports_open`/`ports_close` (±133°/227°, dari posisi crown piston), injeksi `injection_peak` 2°.
  `port_top_y`/`port_height` dipakai kinematika untuk menghitung bukaan port.
- `Piston_i` berpivot di **pin crosshead** (`pin_to_crown` = 3.300 mm); `Piston_Rod_i` dan `Crosshead_i` anaknya.
  `Propeller_Shaft` dan `Propeller` anak `Crankshaft`. `Turbo_Rotor` diputar web: `rotation.z = −θ·turbo_ratio`.
- Komponen per silinder: `Cylinder_Liner_i` (berlubang port), `Cylinder_Cover_i` (+ rumah katup & aktuator),
  `Valve_Exhaust_i` (tanpa pegas), `Injector_ia/ib` (userData `spray_tip`/`spray_dir`), `Connecting_Rod_i`,
  `Combustion_Gas_i`, `Combustion_Gas_Dome_i`. Jalur partikel: `Scavenge_Flow_i`, `Exhaust_Flow_i`.
- Bersama: `Bedplate`, `Frame_Box` (+ guide crosshead), `Cylinder_Frame`, `Camshaft`, `Hydraulic_System`,
  `Timing_Chain`, `Scavenge_Air_Receiver`, `Exhaust_Receiver`, `Turbocharger`, `Air_Cooler`, `Human_Scale` (1,75 m).

## Web: tiga mesin
- `src/engines.js` = profil per mesin (`motor`, `car`, `ship`): file model, `parts` (kunci TEXT.parts -> nama node),
  `labels` (jangkar), `viewDir` kamera, `frameExclude` (node yang tidak ikut dibingkai kamera), `housing`,
  `drive` (timing belt/chain). Tambah mesin baru = tambah profil. Komponen yang fungsinya beda antar-mesin
  memakai kunci teks sendiri (`Connecting_Rod_Ship`, `Injector_Diesel`, ...).
- `src/cycle.js` = definisi siklus (4-tak 720° / 2-tak 360°): fase, penyalaan (busi/injeksi), `camRatio`.
  Kinematika, efek, dan UI membaca siklus dari sini — jangan menulis 720/180 langsung di kode.
- `engine.js` mengenali silinder dari nama node (tanpa akhiran = 1 silinder; `_1.._n`) dan
  `setAngle(θ)` -> `{ deg, theta, cyls: [kinematika tiap silinder pada sudut lokal] }`.
- `effects.js`: gas/busi/nyala/partikel per silinder; satu PointLight pindah ke silinder yang menyala.
- UI: pemilih mesin di kotak judul (`?mesin=motor|mobil|kapal` di URL), tabel firing order + silinder fokus
  (klik baris). Strip fase sejajar slider global; segmen digeser sesuai offset silinder fokus (dipecah di 0°).
- Mesin yang sudah dimuat disimpan (cache) -> berpindah kembali instan.
- Tombol "Bandingkan" (dialog `<dialog id="compare">`, isi dari `TEXT.compare`) dan "Fokus silinder"
  (kamera terbang ke ruang bakar silinder fokus; `focusOn()` di scene.js).


```
blender/        skrip pembuat model (build_engine/build_car_engine/build_ship_engine.py) + params + geom.py
scripts/        compress-model.mjs (kompresi Draco)
public/models/  engine.glb, engine_car.glb, engine_ship.glb (hasil skrip, dikompres Draco)
docs/previews/  render pratinjau dari Blender
src/            kode web:
                  main.js (alur utama), scene.js (kamera/orbit), engine.js (muat GLB + pose),
                  blueprint.js (gaya garis tepi, baca token CSS), kinematics.js (rumus gerak),
                  cycle.js (siklus 4-tak/2-tak), effects.js (warna gas, busi/injeksi, partikel aliran),
                  ui.js (kontrol + panel penjelasan), labels.js (label anotasi + garis penunjuk),
                  picking.js (klik/hover komponen), engines.js (profil mesin motor, mobil, kapal),
                  content/id.js (semua teks: langkah, komponen, mesin)
index.html, style.css, vite.config.js
```

## Perintah
- `npm run dev` — server lokal
- `npm run build` — build ke `dist/`
- Web online: https://nurman137.github.io/Internal-Combustion-Engine/
- `npm run model` / `model:car` / `model:ship` — buat ulang GLB motor / mobil / kapal (Blender + kompresi; butuh `python3` dengan `bpy`)
- `python blender/build_engine.py --preview` merender `docs/previews/*.png`; lalu `npm run model:compress`

## Tahapan MVP
1. ✅ Setup proyek (Vite, Three.js, halaman blueprint)
2. ✅ Skrip Blender → `engine.glb` + pratinjau
3. ✅ Muat model di web + kontrol orbit
4. ✅ Kinematika & animasi (kontrol sementara: play/pause + slider sudut)
5. ✅ Efek gas & busi
6. ✅ UI: kontrol, panel penjelasan, label komponen
7. ✅ Finishing: model Draco (1,2 MB -> 160 KB), smooth shading, layar memuat, favicon,
   reduced-motion, layout HP mendatar, uji 7 ukuran layar
8. ✅ Deploy ke GitHub Pages (dimajukan; otomatis via `.github/workflows/deploy.yml` setiap push ke `main`)

## Pengembangan lanjutan
9. ✅ Mesin mobil inline-4 (model, animasi 4 silinder, pemilih mesin, tabel firing order)
10. ✅ Mesin kapal diesel 2-tak (siklus umum 4T/2T, model, animasi, teks komponen)
11. ✅ Tabel perbandingan tiga mesin, tombol fokus silinder, uji 3 mesin × 7 ukuran layar
- Belum: diagram firing order bergaris waktu + grafik "denyut tenaga"; semprotan injektor & animasi throttle mobil.
- Hosting juga lewat zip `dist/` (pemilik mengunggah ke hosting lain; path relatif).
