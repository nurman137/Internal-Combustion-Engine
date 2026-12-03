"""
Parameter mesin kapal: diesel 2-tak kecepatan rendah, 6 silinder segaris, crosshead, uniflow scavenging,
turbocharger, katup buang tunggal digerakkan camshaft (lewat pompa hidrolik), penggerak langsung ke baling-baling.
Fiktif (tidak meniru merek tertentu); ukuran mendekati kelas mesin kapal kargo menengah.

Satuan mm. Sumbu Blender: Z ke atas, crankshaft sejajar Y, depan mesin (sisi timing chain) = -Y,
baling-baling di belakang (+Y). Silinder 1 paling depan. Ekspor glTF: Blender (x, y, z) -> Three.js (x, z, -y).
Sisi exhaust (receiver, turbo, camshaft) = +X; sisi udara bilas (scavenge air receiver) = -X.
"""

# --- Tata letak silinder ------------------------------------------------------
CYLINDERS = 6
CYL_PITCH = 890.0
FIRING_ORDER = (1, 5, 3, 4, 2, 6)
# Mesin 2-tak: satu siklus = 360 deg; 6 silinder menyala bergiliran tiap 60 deg sesuai firing order.
CYL_OFFSET_DEG = {cyl: 60.0 * k for k, cyl in enumerate(FIRING_ORDER)}

# --- Dimensi utama -----------------------------------------------------------
BORE = 500.0
STROKE = 2000.0
CRANK_RADIUS = STROKE / 2
CONROD_LENGTH = 2400.0          # crank pin -> crosshead pin

# --- Piston, piston rod, crosshead --------------------------------------------
PIN_TO_CROWN = 3300.0           # crosshead pin -> permukaan atas piston (lewat piston rod)
PISTON_HEIGHT = 600.0
PISTON_RADIUS = BORE / 2 - 2.0
PIN_Z_TDC = CRANK_RADIUS + CONROD_LENGTH
CROWN_Z_TDC = PIN_Z_TDC + PIN_TO_CROWN
CROWN_Z_BDC = CONROD_LENGTH - CRANK_RADIUS + PIN_TO_CROWN
TDC_CLEARANCE = 60.0
DECK_Z = CROWN_Z_TDC + TDC_CLEARANCE    # bidang bawah cylinder cover

# --- Scavenge ports (lubang udara bilas di dinding bawah liner) -------------------
PORT_HEIGHT = 200.0
PORT_BOTTOM_Z = CROWN_Z_BDC             # terbuka penuh tepat di BDC
PORT_TOP_Z = PORT_BOTTOM_Z + PORT_HEIGHT
PORT_COUNT = 16

# --- Cylinder cover & katup buang ------------------------------------------
COVER_HEIGHT = 600.0
DOME_HEIGHT = 100.0
EXHAUST_VALVE_RADIUS = 135.0
VALVE_LIFT = 80.0
EXHAUST_OPEN_DEG = (110.0, 255.0)       # buka setelah TDC, tutup setelah port tertutup

# --- Injeksi solar (2 injektor per silinder) -------------------------------------
INJECTION_PEAK_DEG = 2.0
INJECTION_BEFORE = 6.0
INJECTION_AFTER = 14.0

# --- Camshaft (sisi exhaust) & timing chain (depan) -------------------------
CAM_X = 2050.0   # di luar rangka (frame box ±1800)
CAM_Z = 4300.0
CAM_BASE_RADIUS = 170.0
CAM_LOBE_LIFT = 60.0
SPROCKET_RADIUS = 520.0                 # sama besar: camshaft 1 putaran per putaran crankshaft (2-tak)

# --- Crankshaft, thrust bearing, poros & baling-baling ----------------------------
MAIN_JOURNAL_RADIUS = 440.0
PIN_JOURNAL_RADIUS = 420.0
PROP_SHAFT_LENGTH = 3600.0
PROPELLER_RADIUS = 2600.0
PROPELLER_BLADES = 4

# --- Turbocharger -----------------------------------------------------------------
TURBO_RATIO = 37                        # putaran rotor turbo per putaran crankshaft (visual; bilangan bulat)

# --- Data untuk materi ----------------------------------------------------------------
RPM_NOMINAL = 105
POWER_KW = 9000


def cyl_y(i):
    """Posisi Y sumbu silinder i (1..6); silinder 1 paling depan (-Y)."""
    return (i - (CYLINDERS + 1) / 2) * CYL_PITCH
