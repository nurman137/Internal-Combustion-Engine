"""
Parameter geometri mesin 1 silinder (bensin, 4-tak, DOHC).

Satuan: milimeter (1 unit Blender = 1 mm, begitu juga di web).
Sumbu Blender: Z ke atas, crankshaft sejajar sumbu Y, depan mesin = -Y.
Saat ekspor glTF: Blender (x, y, z) -> glTF/Three.js (x, z, -y).

Ubah angka di sini lalu jalankan ulang build_engine.py untuk membuat model baru.
"""

# --- Dimensi utama -----------------------------------------------------------
BORE = 50.0                 # diameter silinder
STROKE = 50.0               # langkah piston
CRANK_RADIUS = STROKE / 2   # jari-jari engkol (crank throw)
CONROD_LENGTH = 90.0        # jarak sumbu big end ke small end

# --- Piston ------------------------------------------------------------------
PISTON_RADIUS = BORE / 2 - 0.2
PIN_TO_CROWN = 22.0         # compression height: sumbu pin ke permukaan atas piston
PIN_TO_SKIRT = 18.0         # sumbu pin ke bawah skirt
PIN_RADIUS = 5.0

# Posisi Z sumbu pin saat TDC = r + l
PIN_Z_TDC = CRANK_RADIUS + CONROD_LENGTH
TDC_CLEARANCE = 3.0         # celah crown piston ke deck saat TDC (menentukan compression ratio)
DECK_Z = PIN_Z_TDC + PIN_TO_CROWN + TDC_CLEARANCE   # permukaan atas blok

# --- Kepala silinder & ruang bakar ------------------------------------------
HEAD_HEIGHT = 32.0
HEAD_TOP_Z = DECK_Z + HEAD_HEIGHT
DOME_HEIGHT = 6.0           # tinggi kubah ruang bakar

# --- Katup -------------------------------------------------------------------
VALVE_TILT_DEG = 20.0       # kemiringan katup terhadap sumbu silinder
VALVE_SEAT_X = 12.0         # jarak horizontal pusat dudukan katup dari sumbu silinder
INTAKE_VALVE_RADIUS = 9.5
EXHAUST_VALVE_RADIUS = 8.0
VALVE_LIFT = 7.0            # bukaan katup maksimum
VALVE_STEM_RADIUS = 2.8

# Jarak di sepanjang sumbu katup (diukur dari muka katup)
RETAINER_T = 46.0           # bawah retainer pegas
BUCKET_TOP_T = 60.0         # atas bucket tappet
CAM_BASE_RADIUS = 11.0
CAM_AXIS_T = BUCKET_TOP_T + CAM_BASE_RADIUS

# --- Pengapian ---------------------------------------------------------------
SPARK_PLUG_Y = -16.0        # busi digeser ke depan agar tidak bertabrakan dengan katup

# --- Penggerak camshaft (timing belt, rasio 2:1) ----------------------------
TIMING_Y = -42.0            # bidang timing belt (di depan mesin)
CRANK_PULLEY_RADIUS = 10.0
CAM_PULLEY_RADIUS = 20.0    # 2x pulley crank -> camshaft berputar setengah kecepatan

# --- Siklus (disederhanakan untuk materi ringan) ----------------------------
# Sudut crank 0 deg = TDC awal langkah intake.
INTAKE_OPEN_DEG = (0.0, 180.0)
EXHAUST_OPEN_DEG = (540.0, 720.0)
