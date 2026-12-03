# ICE Lab — Internal Combustion Engine

Web pembelajaran cara kerja **mesin pembakaran dalam** (*internal combustion engine*) dengan model 3D
interaktif bergaya blueprint teknis. Untuk mahasiswa dan pembaca umum, berbahasa Indonesia
(istilah teknis tetap bahasa Inggris).

**Web:** https://nurman137.github.io/Internal-Combustion-Engine/

## Tiga mesin

| | Motor | Mobil | Kapal |
|---|---|---|---|
| Konfigurasi | 1 silinder | 4 silinder segaris, DOHC 16 katup | 6 silinder segaris, *crosshead* |
| Siklus | 4-tak, bensin, busi | 4-tak, bensin, *port injection* | 2-tak diesel, *uniflow scavenging*, turbo |
| Kapasitas | 98 cc | 1.497 cc | 2.356 liter |
| Alamat | `?mesin=motor` | `?mesin=mobil` | `?mesin=kapal` |

| Motor | Mobil | Kapal |
|---|---|---|
| ![Mesin motor](docs/previews/preview_assembled.png) | ![Mesin mobil](docs/previews/car_assembled.png) | ![Mesin kapal](docs/previews/ship_assembled.png) |

*(Gambar di atas adalah render pengecekan dari Blender; di web model tampil bergaya blueprint.)*

## Fitur

- Animasi siklus lengkap: piston, *connecting rod*, *crankshaft*, *camshaft*, katup, sesuai *firing order*.
- Efek: warna gas di silinder, kilatan busi / semprotan solar, aliran partikel udara & gas buang.
- Panel penjelasan per langkah + kotak **"Lebih dalam"** (rumus sederhana: *displacement*, *compression ratio*, …).
- Klik komponen (di model atau labelnya) untuk melihat nama dan fungsinya.
- Tabel *firing order*, pilihan silinder yang dijelaskan, tombol **Fokus silinder**.
- Tabel **Bandingkan** motor vs mobil vs kapal.
- Nyaman di HP (tegak & mendatar), tablet, dan desktop. Keyboard: Spasi = putar/jeda, ← → = geser 5°, Esc = tutup info.

## Menjalankan web

```bash
npm install
```

```bash
npm run dev
```

Hasil build siap-unggah ada di `dist/` setelah:

```bash
npm run build
```

Isi `dist/` memakai path relatif, jadi bisa diunggah ke hosting statis mana pun (root domain atau subfolder).
Harus dibuka lewat `http(s)://`, bukan dengan membuka file `index.html` langsung.

## Membuat ulang model 3D

Ketiga model dibuat otomatis oleh skrip Blender di folder `blender/` (ukuran di `params*.py`), lalu dikompres
dengan Draco ke `public/models/`. Butuh **Python 3.13** dan modul Blender (`bpy`):

```bash
python3.13 -m venv .venv-blender
```

```bash
.venv-blender/bin/pip install -r blender/requirements.txt
```

Lalu, dengan Python dari venv tersebut sebagai `python3` (mis. setelah `source .venv-blender/bin/activate`):

```bash
npm run model
```

```bash
npm run model:car
```

```bash
npm run model:ship
```

Tambahkan `--preview` saat menjalankan skrip Blender langsung (mis. `python3 blender/build_ship_engine.py --preview`)
untuk merender gambar pratinjau ke `docs/previews/`.

## Deploy

Setiap push ke branch `main` otomatis membangun dan menerbitkan web ke GitHub Pages
(`.github/workflows/deploy.yml`). Pengaturan sekali saja: **Settings → Pages → Source: GitHub Actions**.

Model mesin di proyek ini fiktif dan tidak meniru merek tertentu.
