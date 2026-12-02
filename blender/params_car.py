"""
Parameter mesin mobil: bensin 4-tak, inline-4 (4 silinder segaris), DOHC 16 katup, port injection.
Kelas ±1.500 cc (fiktif, tidak meniru merek tertentu).

Satuan mm. Sumbu Blender: Z ke atas, crankshaft sejajar Y, depan mesin (sisi timing chain) = -Y.
Silinder 1 paling depan. Saat ekspor glTF: Blender (x, y, z) -> Three.js (x, z, -y).
"""

# --- Tata letak silinder ------------------------------------------------------
CYLINDERS = 4
CYL_PITCH = 84.0            # jarak sumbu antar-silinder
FIRING_ORDER = (1, 3, 4, 2)
# Sudut crank (dalam siklus 720 deg) saat silinder i berada di TDC awal intake.
# Dari firing order 1-3-4-2 dengan selang 180 deg: cyl1 0, cyl3 180, cyl4 360, cyl2 540.
CYL_OFFSET_DEG = {1: 0.0, 2: 540.0, 3: 180.0, 4: 360.0}

# --- Dimensi utama -----------------------------------------------------------
BORE = 75.0
STROKE = 84.7
CRANK_RADIUS = STROKE / 2
CONROD_LENGTH = 135.0

# --- Piston ------------------------------------------------------------------
PISTON_RADIUS = BORE / 2 - 0.25
PIN_TO_CROWN = 30.0
PIN_TO_SKIRT = 24.0
PIN_RADIUS = 9.0
PIN_Z_TDC = CRANK_RADIUS + CONROD_LENGTH
TDC_CLEARANCE = 3.8         # bersama kubah -> compression ratio ±10,5 : 1
DECK_Z = PIN_Z_TDC + PIN_TO_CROWN + TDC_CLEARANCE

# --- Kepala silinder ---------------------------------------------------------
HEAD_HEIGHT = 46.0
HEAD_TOP_Z = DECK_Z + HEAD_HEIGHT
DOME_HEIGHT = 10.0

# --- Katup (4 per silinder) --------------------------------------------------
VALVE_TILT_DEG = 20.0
VALVE_SEAT_X = 16.0         # jarak horizontal dudukan katup dari sumbu silinder
INTAKE_VALVE_Y = 15.0       # pasangan katup intake di +-15 mm dari sumbu silinder (arah Y)
EXHAUST_VALVE_Y = 14.0
INTAKE_VALVE_RADIUS = 14.5
EXHAUST_VALVE_RADIUS = 12.0
VALVE_LIFT = 9.0
VALVE_STEM_RADIUS = 3.0
RETAINER_T = 62.0
BUCKET_TOP_T = 80.0
CAM_BASE_RADIUS = 15.0
CAM_AXIS_T = BUCKET_TOP_T + CAM_BASE_RADIUS

# --- Penggerak camshaft: timing chain di depan (rasio 2:1) -------------------
TIMING_Y = -190.0
CRANK_SPROCKET_RADIUS = 16.0
CAM_SPROCKET_RADIUS = 32.0

# --- Crankshaft & flywheel ---------------------------------------------------
MAIN_JOURNAL_RADIUS = 25.0
PIN_JOURNAL_RADIUS = 22.0
FLYWHEEL_RADIUS = 140.0

# --- Siklus (disederhanakan, sama dengan mesin motor) ------------------------
INTAKE_OPEN_DEG = (0.0, 180.0)
EXHAUST_OPEN_DEG = (540.0, 720.0)


def cyl_y(i):
    """Posisi Y sumbu silinder i (1..4); silinder 1 paling depan (-Y)."""
    return (i - (CYLINDERS + 1) / 2) * CYL_PITCH
