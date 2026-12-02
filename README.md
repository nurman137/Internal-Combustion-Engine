# ICE Lab — Internal Combustion Engine

Web pembelajaran cara kerja **mesin pembakaran dalam** (*internal combustion engine*) dengan model 3D
interaktif bergaya blueprint teknis. Untuk mahasiswa dan pembaca umum.

**Web:** https://nurman137.github.io/Internal-Combustion-Engine/

![Pratinjau model](docs/previews/preview_assembled.png)

## Menjalankan web

```bash
npm install
```

```bash
npm run dev
```

## Membuat ulang model 3D

Model `public/models/engine.glb` dibuat otomatis oleh skrip Blender di folder `blender/`.
Ukuran mesin bisa diubah di `blender/params.py`.

Butuh **Python 3.13** dan modul Blender (`bpy`):

```bash
python3.13 -m venv .venv-blender
```

```bash
.venv-blender/bin/pip install -r blender/requirements.txt
```

```bash
.venv-blender/bin/python blender/build_engine.py --preview
```

```bash
npm run model:compress
```

Skrip Blender mengekspor model mentah ke `blender/build/`, lalu `model:compress` mengompresnya
dengan Draco ke `public/models/engine.glb`. Opsi `--preview` juga merender gambar pratinjau ke `docs/previews/`.

## Deploy

Setiap push ke branch `main` otomatis membangun dan menerbitkan web ke GitHub Pages
(`.github/workflows/deploy.yml`). Pengaturan sekali saja: **Settings → Pages → Source: GitHub Actions**.
