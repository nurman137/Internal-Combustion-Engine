"""
Membuat model 3D mesin kapal diesel 2-tak (6 silinder, crosshead, uniflow, turbocharger, baling-baling)
secara prosedural, lalu mengekspornya ke blender/build/engine_ship.raw.glb (dikompres scripts/compress-model.mjs).

Jalankan (butuh modul bpy):
    python blender/build_ship_engine.py            # ekspor GLB
    python blender/build_ship_engine.py --preview  # + render pratinjau ke docs/previews/ship_*.png

Konvensi node (lihat CLAUDE.md): komponen per silinder berakhiran _1.._6 (silinder 1 paling depan).
Node `Piston_i` berpivot di pin crosshead; piston rod & crosshead adalah anaknya (ikut bergerak).
Model diekspor pada sudut crank 0 deg (silinder 1 di TDC, awal langkah usaha).
"""

import math
import os
import sys

import bpy  # harus diimpor sebelum bmesh/mathutils
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import params_ship as P  # noqa: E402
from geom import *  # noqa: E402,F401,F403

ROOT = os.path.dirname(HERE)
GLB_PATH = os.path.join(HERE, "build", "engine_ship.raw.glb")
PREVIEW_DIR = os.path.join(ROOT, "docs", "previews")

CYLS = list(range(1, P.CYLINDERS + 1))
R_BORE = P.BORE / 2
HALF_LEN = P.CYLINDERS * P.CYL_PITCH / 2          # setengah panjang deretan silinder
DOME_R = (R_BORE ** 2 + P.DOME_HEIGHT ** 2) / (2 * P.DOME_HEIGHT)
DOME_CZ = P.DECK_Z + P.DOME_HEIGHT - DOME_R
SEAT_Z = P.DECK_Z + P.DOME_HEIGHT                  # dudukan katup buang (puncak kubah)
COVER_TOP = P.DECK_Z + P.COVER_HEIGHT
RECEIVER_EX = Vector((1300, 0, COVER_TOP + 350))   # sumbu exhaust receiver (x, -, z)
RECEIVER_AIR = Vector((-1250, 0, 4800))            # sumbu scavenge air receiver
TURBO_Y = HALF_LEN + 700
FRONT_Y = -HALF_LEN - 450                           # bidang timing chain (depan)
AFT_Y = HALF_LEN + 260                              # ujung belakang bedplate

DISPLACEMENT_CYL_CC = math.pi / 4 * P.BORE ** 2 * P.STROKE / 1000
CLEARANCE_CC = (math.pi * R_BORE ** 2 * P.TDC_CLEARANCE
                + math.pi * P.DOME_HEIGHT ** 2 * (3 * DOME_R - P.DOME_HEIGHT) / 3) / 1000


def to_three(v):
    return [v.x, v.z, -v.y]


def crown_z(phi_deg):
    """Tinggi crown piston pada sudut lokal phi (rumus slider-crank, sama dengan web)."""
    r, l = P.CRANK_RADIUS, P.CONROD_LENGTH
    th = math.radians(phi_deg)
    return r * math.cos(th) + math.sqrt(l * l - (r * math.sin(th)) ** 2) + P.PIN_TO_CROWN


def port_open_angle():
    """Sudut (setelah TDC) saat crown piston turun melewati tepi atas scavenge port."""
    lo, hi = 90.0, 180.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if crown_z(mid) > P.PORT_TOP_Z:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


PORTS_OPEN = port_open_angle()
PORTS_CLOSE = 360 - PORTS_OPEN


def pin_angle(i):
    """Sudut crank pin silinder i pada pose ekspor (crank 0 deg): φ = 0 − offset."""
    return math.radians(-P.CYL_OFFSET_DEG[i])


def pin_xz(i):
    a = pin_angle(i)
    return P.CRANK_RADIUS * math.sin(a), P.CRANK_RADIUS * math.cos(a)


# =============================================================================
# Struktur diam: bedplate, rangka (frame box + guide crosshead), cylinder frame
# =============================================================================

def build_bedplate():
    hy = HALF_LEN + 260
    ob = box("Bedplate", (-1800, -hy, -1300), (1800, hy + 420, 250))   # ujung belakang: thrust bearing
    mains = [P.cyl_y(1) - P.CYL_PITCH / 2 + k * P.CYL_PITCH for k in range(P.CYLINDERS + 1)]
    cutters = [box("tmp", (-1650, a + 110, -1150), (1650, b - 110, 260)) for a, b in zip(mains[:-1], mains[1:])]
    cutters.append(cyl_y("tmp", P.MAIN_JOURNAL_RADIUS + 10, 0, 0, -hy - 10, hy + 430, seg=64))
    cutters.append(box("tmp", (-900, hy + 20, -900), (900, hy + 440, 260)))   # ruang thrust collar & flens
    boolean_many(ob, cutters, "DIFFERENCE")
    return ob


def build_frame_box():
    hy = HALF_LEN + 260
    ob = box("Frame_Box", (-1800, -hy, 250), (1800, hy, 3900))
    boolean_many(ob, [box("tmp", (-1650, -hy + 180, 240), (1650, hy - 180, 3760))], "DIFFERENCE")
    # Pemandu crosshead (guide) di kedua sisi tiap silinder
    guides = []
    for i in CYLS:
        yc = P.cyl_y(i)
        for sx in (-1, 1):
            guides.append(box("tmp", (sx * 430 - 40, yc - 230, 900), (sx * 430 + 40, yc + 230, 3770)))
    boolean_many(ob, guides, "UNION")
    return ob


def build_cylinder_frame():
    hy = HALF_LEN + 120
    ob = box("Cylinder_Frame", (-900, -hy, 3900), (900, hy, 5600))
    cutters = [box("tmp", (-800, -hy + 100, 4000), (800, hy - 100, 5500))]   # ruang udara bilas bersama
    for i in CYLS:
        yc = P.cyl_y(i)
        cutters.append(cyl("tmp", 312, (0, yc, 5400), (0, yc, 5610), seg=64))  # lubang liner di pelat atas
        cutters.append(cyl("tmp", 120, (0, yc, 3890), (0, yc, 4010), seg=32))  # stuffing box (piston rod)
        cutters.append(cyl("tmp", 260, (-910, yc, 4800), (-790, yc, 4800), seg=48))  # sambungan ke receiver
    boolean_many(ob, cutters, "DIFFERENCE")
    return ob


def build_liner(i):
    yc = P.cyl_y(i)
    ob = lathe(f"Cylinder_Liner_{i}", [(R_BORE, 4300), (310, 4300), (310, 6450), (380, 6450),
                                         (380, P.DECK_Z), (R_BORE, P.DECK_Z), (R_BORE, 4300)], seg=64,
               matrix=Matrix.Translation((0, yc, 0)))
    ports = []
    for k in range(P.PORT_COUNT):
        a = 2 * math.pi * (k + 0.5) / P.PORT_COUNT
        m = (Matrix.Translation((0, yc, (P.PORT_BOTTOM_Z + P.PORT_TOP_Z) / 2)) @ Matrix.Rotation(a, 4, "Z")
             @ Matrix.Translation((280, 0, 0)) @ Matrix.Diagonal((120, 58, P.PORT_HEIGHT, 1)))
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        ports.append(obj_from_bm("tmp", bm))
    boolean_many(ob, ports, "DIFFERENCE")
    return ob


def build_cover(i):
    yc = P.cyl_y(i)
    ob = cyl(f"Cylinder_Cover_{i}", 430, (0, yc, P.DECK_Z), (0, yc, COVER_TOP), seg=64)
    cutters = [sphere("tmp", DOME_R, (0, yc, DOME_CZ), seg=64),
               cyl("tmp", 150, (0, yc, SEAT_Z - 5), (0, yc, COVER_TOP + 5), seg=48)]
    for inj in injector_geometry(i):
        cutters.append(cyl("tmp", 34, inj["tip"] - 20 * inj["dir"], inj["tip"] - 700 * inj["dir"], seg=20))
    cutters.append(cyl("tmp", 40, (0, yc + 280, P.DECK_Z - 5), (0, yc + 280, COVER_TOP + 5), seg=20))  # starting air
    boolean_many(ob, cutters, "DIFFERENCE")
    # Rumah katup buang + aktuator hidrolik di atas cover
    house = cyl("tmp", 230, (0, yc, COVER_TOP - 1), (0, yc, COVER_TOP + 800), seg=48)
    act = cyl("tmp", 170, (0, yc, COVER_TOP + 799), (0, yc, COVER_TOP + 1150), seg=40)
    boolean_many(ob, [house, act], "UNION")
    boolean_many(ob, [cyl("tmp", 160, (0, yc, COVER_TOP - 5), (0, yc, COVER_TOP + 620), seg=48),
                      cyl("tmp", 45, (0, yc, COVER_TOP + 600), (0, yc, COVER_TOP + 1100), seg=24),
                      cyl("tmp", 165, (100, yc, COVER_TOP + 300), (300, yc, COVER_TOP + 300), seg=40)], "DIFFERENCE")
    return ob


def injector_geometry(i):
    """Dua injektor per silinder, di sisi kiri-kanan cover, menyemprot ke tengah ruang bakar."""
    yc = P.cyl_y(i)
    out = []
    for tag, sx, dy in (("a", -1, 90), ("b", 1, -90)):
        tip = Vector((sx * 215, yc + dy, P.DECK_Z + 8))     # sedikit menyembul ke ruang bakar
        d = Vector((-sx, -0.35 * (dy / 90), -0.22)).normalized()
        out.append({"tag": tag, "tip": tip, "dir": d})
    return out


def build_injectors(i):
    obs = []
    for inj in injector_geometry(i):
        tip, d = inj["tip"], inj["dir"]
        back = tip - 620 * d
        ob = cyl(f"Injector_{i}{inj['tag']}", 26, tip, tip - 200 * d, seg=20)
        boolean_many(ob, [cyl("tmp", 55, tip - 190 * d, back, seg=24),
                          cyl("tmp", 75, back, back - 120 * d, seg=24)], "UNION")
        ob["spray_tip"] = to_three(tip)
        ob["spray_dir"] = to_three(d)
        obs.append(ob)
    return obs


# =============================================================================
# Bagian bergerak
# =============================================================================

def build_exhaust_valve(i):
    yc = P.cyl_y(i)
    rh = P.EXHAUST_VALVE_RADIUS
    stem_top = COVER_TOP + 1050 - SEAT_Z
    prof = [(0, 0), (rh, 0), (rh, 18), (rh - 30, 40), (60, 110), (38, 170), (38, stem_top - 120),
            (140, stem_top - 120), (140, stem_top - 60), (38, stem_top - 60), (38, stem_top), (0, stem_top)]
    ob = lathe(f"Valve_Exhaust_{i}", prof, seg=48)
    ob.location = (0, yc, SEAT_Z)
    return ob


def build_piston_assembly(i):
    """Node Piston_i berpivot di pin crosshead; piston, piston rod, crosshead ikut bergerak bersama."""
    yc = P.cyl_y(i)
    R = P.PISTON_RADIUS
    top = P.PIN_TO_CROWN
    bot = top - P.PISTON_HEIGHT
    g = R - 14
    prof = [(0, top - 40), (90, top - 18), (R - 40, top), (R, top - 10)]
    for k in range(4):                       # alur ring piston
        z = top - 60 - 45 * k
        prof += [(R, z), (g, z), (g, z - 18), (R, z - 18)]
    prof += [(R, bot), (R - 60, bot), (R - 60, top - 260), (100, top - 300), (100, bot - 40), (0, bot - 40)]
    piston = lathe(f"Piston_{i}", prof, seg=64)
    rod = cyl(f"Piston_Rod_{i}", 90, (0, 0, 120), (0, 0, bot - 30), seg=32)
    head = box("tmp", (-420, -170, -150), (420, 170, 150))
    boolean_many(head, [cyl_y("tmp", 200, 0, 0, -260, 260, seg=40)], "UNION")
    for sx in (-1, 1):  # sepatu pemandu (guide shoe)
        boolean_many(head, [box("tmp", (sx * 330 - 60, -220, -260), (sx * 330 + 60, 220, 260))], "UNION")
    head.name = head.data.name = f"Crosshead_{i}"
    z = P.CRANK_RADIUS * math.cos(pin_angle(i)) + math.sqrt(
        P.CONROD_LENGTH ** 2 - (P.CRANK_RADIUS * math.sin(pin_angle(i))) ** 2)
    for o in (piston, rod, head):
        o.location = (0, yc, z)
    return piston, rod, head


def build_conrod(i):
    l = P.CONROD_LENGTH
    pts = hull2d(circle_pts(0, 0, 560) + circle_pts(0, l, 260))
    ob = prism_xz(f"Connecting_Rod_{i}", pts, -150, 150)
    boolean_many(ob, [cyl_y("tmp", P.PIN_JOURNAL_RADIUS + 3, 0, 0, -200, 200, seg=64),
                      cyl_y("tmp", 203, 0, l, -200, 200, seg=40),
                      box("tmp", (-110, 70, 700), (110, 170, l - 450)),
                      box("tmp", (-110, -170, 700), (110, -70, l - 450))], "DIFFERENCE")
    x, z = pin_xz(i)
    ob.location = (x, P.cyl_y(i), z)
    ob.rotation_euler = (0, math.asin(-x / l), 0)
    return ob


def build_crankshaft():
    ys = [P.cyl_y(i) for i in CYLS]
    segs = [(FRONT_Y - 80, ys[0] - 310)] + [(a + 310, b - 310) for a, b in zip(ys[:-1], ys[1:])] \
        + [(ys[-1] + 310, AFT_Y + 260)]
    ob = cyl_y("Crankshaft", P.MAIN_JOURNAL_RADIUS, 0, 0, *segs[0], seg=64)
    parts = [cyl_y("tmp", P.MAIN_JOURNAL_RADIUS, 0, 0, a, b, seg=64) for a, b in segs[1:]]
    for i, yc in zip(CYLS, ys):
        x, z = pin_xz(i)
        a = pin_angle(i)
        # Counterweight di seberang crank pin (busur ±60° pada radius 760)
        cw = [(760 * math.sin(a + math.pi + math.radians(d)), 760 * math.cos(a + math.pi + math.radians(d)))
              for d in range(-60, 61, 6)]
        web = hull2d(circle_pts(0, 0, 560) + circle_pts(x, z, 470) + cw)
        parts += [prism_xz("tmp", web, yc - 310, yc - 150), prism_xz("tmp", web, yc + 150, yc + 310),
                  cyl_y("tmp", P.PIN_JOURNAL_RADIUS, x, z, yc - 155, yc + 155, seg=64)]
    # Sprocket timing chain (depan) dan thrust collar + flens (belakang)
    parts += [cyl_y("tmp", P.SPROCKET_RADIUS, 0, 0, FRONT_Y - 70, FRONT_Y + 70, seg=96),
              cyl_y("tmp", 820, 0, 0, AFT_Y + 40, AFT_Y + 160, seg=96),          # thrust collar
              cyl_y("tmp", 650, 0, 0, AFT_Y + 260, AFT_Y + 340, seg=96)]         # flens kopling
    boolean_many(ob, parts, "UNION")
    boolean_many(ob, [box("tmp", (-40, FRONT_Y - 80, P.SPROCKET_RADIUS - 90), (40, FRONT_Y + 75, P.SPROCKET_RADIUS + 5))],
                 "DIFFERENCE")   # tanda timing pada sprocket

    # Poros baling-baling + baling-baling (penggerak langsung, ikut berputar dengan crankshaft)
    y0 = AFT_Y + 340
    y1 = y0 + P.PROP_SHAFT_LENGTH
    shaft = cyl_y("Propeller_Shaft", 300, 0, 0, y0 - 1, y1, seg=48)
    boolean_many(shaft, [cyl_y("tmp", 650, 0, 0, y0 - 1, y0 + 80, seg=96)], "UNION")
    prop = build_propeller(y1)
    return ob, shaft, prop


def build_propeller(y_hub):
    hub = lathe("Propeller", [(0, -100), (430, -100), (470, 300), (420, 700), (200, 950), (0, 990)], seg=64,
                matrix=Matrix.Translation((0, y_hub, 0)) @ Matrix.Rotation(math.radians(-90), 4, "X"))
    blades = []
    pitch = math.radians(32)
    for k in range(P.PROPELLER_BLADES):
        bm = bmesh.new()
        outline = []
        n = 24
        for j in range(n + 1):                           # sisi depan daun (leading edge)
            s = j / n
            radius = 380 + s * (P.PROPELLER_RADIUS - 380)
            chord = 900 * math.sin(math.pi * (0.15 + 0.8 * s)) + 120
            outline.append((chord * 0.55, radius))
        for j in range(n, -1, -1):                       # sisi belakang (trailing edge)
            s = j / n
            radius = 380 + s * (P.PROPELLER_RADIUS - 380)
            chord = 900 * math.sin(math.pi * (0.15 + 0.8 * s)) + 120
            outline.append((-chord * 0.45, radius))
        t = 70
        v0 = [bm.verts.new((x, -t / 2, z)) for x, z in outline]
        v1 = [bm.verts.new((x, t / 2, z)) for x, z in outline]
        bm.faces.new(v0)
        bm.faces.new(list(reversed(v1)))
        for a in range(len(outline)):
            b = (a + 1) % len(outline)
            bm.faces.new((v0[a], v0[b], v1[b], v1[a]))
        m = (Matrix.Translation((0, y_hub + 400, 0)) @ Matrix.Rotation(2 * math.pi * k / P.PROPELLER_BLADES, 4, "Y")
             @ Matrix.Rotation(pitch, 4, "Z"))
        blades.append(obj_from_bm("tmp", bm, m))
    boolean_many(hub, blades, "UNION")
    return hub


def cam_profile(peak_angle, half_window_deg, n=120):
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        rel = math.atan2(math.sin(a - peak_angle), math.cos(a - peak_angle))
        r = P.CAM_BASE_RADIUS
        if abs(rel) < math.radians(half_window_deg):
            r += P.CAM_LOBE_LIFT * math.cos(0.5 * math.pi * rel / math.radians(half_window_deg)) ** 2
        pts.append((r * math.sin(a), r * math.cos(a)))
    return pts


def build_camshaft():
    """Satu camshaft (1 putaran per putaran crank) dengan satu lobe katup buang per silinder."""
    ob = cyl_y("Camshaft", 110, 0, 0, FRONT_Y - 70, HALF_LEN + 100, seg=40)
    lo, hi = P.EXHAUST_OPEN_DEG
    parts = []
    for i in CYLS:
        peak_crank = P.CYL_OFFSET_DEG[i] + (lo + hi) / 2
        # Pengikut (follower) di atas camshaft (+Z): lobe menghadap atas saat katup terbuka penuh
        peak = 0 - math.radians(peak_crank)
        parts.append(prism_xz("tmp", cam_profile(peak, (hi - lo) / 2), P.cyl_y(i) - 90, P.cyl_y(i) + 90))
    parts.append(cyl_y("tmp", P.SPROCKET_RADIUS, 0, 0, FRONT_Y - 70, FRONT_Y + 70, seg=96))
    boolean_many(ob, parts, "UNION")
    holes = [cyl_y("tmp", 120, 300 * math.cos(k * math.pi / 3), 300 * math.sin(k * math.pi / 3),
                   FRONT_Y - 90, FRONT_Y + 90, seg=24) for k in range(6)]
    boolean_many(ob, holes, "DIFFERENCE")
    ob.location = (P.CAM_X, 0, P.CAM_Z)
    return ob


def build_hydraulics():
    """Rumah camshaft, pompa hidrolik per silinder, dan pipa ke aktuator katup buang di atas cover."""
    hy = HALF_LEN + 120
    ob = box("Hydraulic_System", (P.CAM_X - 260, -hy, P.CAM_Z - 260), (P.CAM_X + 260, hy, P.CAM_Z - 200))
    parts = []
    for i in CYLS:
        yc = P.cyl_y(i)
        pump_z = P.CAM_Z + P.CAM_BASE_RADIUS + P.CAM_LOBE_LIFT + 40
        parts.append(box("tmp", (P.CAM_X - 140, yc - 140, pump_z), (P.CAM_X + 140, yc + 140, pump_z + 500)))
        parts.append(tube_path("tmp", [(P.CAM_X, yc, pump_z + 480), (P.CAM_X, yc, COVER_TOP + 1250),
                                       (60, yc, COVER_TOP + 1250), (60, yc, COVER_TOP + 1120)], 32, 20, seg=16))
    boolean_many(ob, parts, "UNION")
    return ob


def build_timing_chain():
    t = 60.0
    w0, w1 = FRONT_Y - 60, FRONT_Y + 60

    def loop(extra):
        return hull2d(circle_pts(0, 0, P.SPROCKET_RADIUS + extra, 96)
                      + circle_pts(P.CAM_X, P.CAM_Z, P.SPROCKET_RADIUS + extra, 96))

    chain = prism_xz("Timing_Chain", loop(5 + t), w0, w1)
    boolean_many(chain, [prism_xz("tmp", loop(5), w0 - 10, w1 + 10)], "DIFFERENCE")
    return chain


# =============================================================================
# Saluran udara & gas buang, turbocharger
# =============================================================================

def build_scavenge_receiver():
    hy = HALF_LEN + 300
    ob = tube_path("Scavenge_Air_Receiver", [(RECEIVER_AIR.x, -hy, RECEIVER_AIR.z), (RECEIVER_AIR.x, hy, RECEIVER_AIR.z)],
                   420, 395, seg=64)
    caps = [cyl_y("tmp", 420, RECEIVER_AIR.x, RECEIVER_AIR.z, -hy - 20, -hy + 10, seg=64),
            cyl_y("tmp", 420, RECEIVER_AIR.x, RECEIVER_AIR.z, hy - 10, hy + 20, seg=64)]
    for i in CYLS:
        caps.append(tube_path("tmp", [(RECEIVER_AIR.x + 350, P.cyl_y(i), 4800), (-880, P.cyl_y(i), 4800)], 270, 245,
                              seg=48))
    boolean_many(ob, caps, "UNION")
    return ob


def build_exhaust_receiver():
    hy = HALF_LEN + 300
    ob = tube_path("Exhaust_Receiver", [(RECEIVER_EX.x, -hy, RECEIVER_EX.z), (RECEIVER_EX.x, TURBO_Y - 520, RECEIVER_EX.z)],
                   460, 430, seg=64)
    parts = [cyl_y("tmp", 460, RECEIVER_EX.x, RECEIVER_EX.z, -hy - 20, -hy + 10, seg=64)]
    for i in CYLS:
        yc = P.cyl_y(i)
        parts.append(tube_path("tmp", [(200, yc, COVER_TOP + 300), (RECEIVER_EX.x - 300, yc, COVER_TOP + 300),
                                       (RECEIVER_EX.x - 150, yc, RECEIVER_EX.z)], 190, 165, seg=40))
    boolean_many(ob, parts, "UNION")
    return ob


def build_turbo():
    """Turbocharger: turbin (gas buang) + kompresor (udara), satu poros sejajar crankshaft."""
    x, z = RECEIVER_EX.x, RECEIVER_EX.z
    housing = lathe("Turbocharger", [(0, -520), (560, -520), (600, -200), (480, 0), (520, 200),
                                     (640, 420), (560, 700), (0, 700)], seg=72,
                    matrix=Matrix.Translation((x, TURBO_Y, z)) @ Matrix.Rotation(math.radians(-90), 4, "X"))
    # Lubang lihat (cutaway) di sisi atas agar rotor terlihat
    boolean_many(housing, [box("tmp", (x - 700, TURBO_Y - 380, z + 100), (x + 700, TURBO_Y + 620, z + 800))],
                 "DIFFERENCE")
    stack = tube_path("tmp", [(x, TURBO_Y - 250, z + 300), (x, TURBO_Y - 250, z + 2000)], 340, 310, seg=48)
    boolean_many(housing, [stack], "UNION")

    # Rotor: poros + roda turbin + roda kompresor bersudu (berputar cepat di web)
    rotor = cyl_y("Turbo_Rotor", 60, 0, 0, -480, 660, seg=24)
    wheels = []
    for yc, rad, n in ((-250, 380, 13), (420, 440, 11)):
        wheels.append(cyl_y("tmp", 150, 0, 0, yc - 80, yc + 80, seg=32))
        for k in range(n):
            a = 2 * math.pi * k / n
            m = (Matrix.Translation((0, yc, 0)) @ Matrix.Rotation(a, 4, "Y") @ Matrix.Translation((0, 0, (rad + 140) / 2))
                 @ Matrix.Rotation(math.radians(28), 4, "Z") @ Matrix.Diagonal((22, 150, rad - 140, 1)))
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0, matrix=m)
            wheels.append(obj_from_bm("tmp", bm))
    boolean_many(rotor, wheels, "UNION")
    rotor.location = (x, TURBO_Y, z)

    # Saluran udara: kompresor -> air cooler -> scavenge air receiver (melintas di atas ujung belakang mesin)
    cooler = box("Air_Cooler", (RECEIVER_AIR.x - 450, HALF_LEN - 200, 5400), (RECEIVER_AIR.x + 450, HALF_LEN + 600, 6700))
    duct = tube_path("tmp", [(x, TURBO_Y + 520, z + 200), (x, TURBO_Y + 520, z + 1300),
                             (RECEIVER_AIR.x, TURBO_Y + 520, z + 1300), (RECEIVER_AIR.x, HALF_LEN + 300, 6700)],
                     260, 235, seg=40)
    down = tube_path("tmp", [(RECEIVER_AIR.x, HALF_LEN + 200, 5400), (RECEIVER_AIR.x, HALF_LEN + 200, RECEIVER_AIR.z)],
                     300, 275, seg=40)
    boolean_many(cooler, [duct, down], "UNION")
    return housing, rotor, cooler


def build_gas(i):
    yc = P.cyl_y(i)
    gas = cyl(f"Combustion_Gas_{i}", R_BORE - 3, (0, 0, -1), (0, 0, 0), seg=64)
    gas.location = (0, yc, P.DECK_Z)
    dome = sphere(f"Combustion_Gas_Dome_{i}", DOME_R - 3, (0, yc, DOME_CZ), seg=64)
    boolean_many(dome, [cyl("tmp", R_BORE - 3, (0, yc, P.DECK_Z), (0, yc, SEAT_Z + 5), seg=64)], "INTERSECT")
    return gas, dome


def build_human():
    """Siluet manusia 1,75 m sebagai pembanding skala (berdiri di lantai kamar mesin, di depan-kiri mesin)."""
    ob = sphere("Human_Scale", 110, (0, 0, 1640), seg=24)
    parts = [box("tmp", (-55, -60, 1480), (55, 60, 1540)),            # leher
             box("tmp", (-200, -110, 900), (200, 110, 1500)),          # badan
             box("tmp", (-275, -70, 820), (-205, 70, 1480)),           # lengan
             box("tmp", (205, -70, 820), (275, 70, 1480)),
             box("tmp", (-175, -80, 0), (-25, 80, 910)),               # kaki
             box("tmp", (25, -80, 0), (175, 80, 910))]
    boolean_many(ob, parts, "UNION")
    ob.location = (-2700, FRONT_Y - 600, -1300)
    return ob


def flow_empties(i):
    yc = P.cyl_y(i)
    path_sc = [Vector((RECEIVER_AIR.x, yc, RECEIVER_AIR.z)), Vector((-700, yc, 4820)), Vector((-300, yc, 4800)),
               Vector((-120, yc, 5200)), Vector((0, yc, 5900)), Vector((0, yc, 6550)), Vector((0, yc, SEAT_Z - 20))]
    path_ex = [Vector((0, yc, 6450)), Vector((0, yc, SEAT_Z)), Vector((0, yc, COVER_TOP + 300)),
               Vector((700, yc, COVER_TOP + 300)), Vector((RECEIVER_EX.x - 150, yc, RECEIVER_EX.z)),
               Vector((RECEIVER_EX.x, TURBO_Y - 600, RECEIVER_EX.z)), Vector((RECEIVER_EX.x, TURBO_Y - 250, RECEIVER_EX.z + 300)),
               Vector((RECEIVER_EX.x, TURBO_Y - 250, RECEIVER_EX.z + 2000))]
    e_sc = empty(f"Scavenge_Flow_{i}")
    e_sc["flow_path"] = [c for v in path_sc for c in to_three(v)]
    e_sc["flow_radius"] = 140.0
    e_ex = empty(f"Exhaust_Flow_{i}")
    e_ex["flow_path"] = [c for v in path_ex for c in to_three(v)]
    e_ex["flow_radius"] = 150.0
    return e_sc, e_ex


# =============================================================================
# Perakitan
# =============================================================================

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {
        "housing": material("MAT_Housing", (0.55, 0.65, 0.75, 0.15)),
        "moving": material("MAT_Moving", (0.85, 0.35, 0.25, 1.0)),
        "crank": material("MAT_Crank", (0.75, 0.75, 0.8, 1.0)),
        "valve": material("MAT_Valve", (0.95, 0.75, 0.2, 1.0)),
        "cam": material("MAT_Cam", (0.3, 0.7, 0.4, 1.0)),
        "belt": material("MAT_Belt", (0.12, 0.12, 0.15, 1.0)),
        "port": material("MAT_Port", (0.5, 0.6, 0.7, 0.35)),
        "fuel": material("MAT_Fuel", (0.9, 0.4, 0.6, 1.0)),
        "turbo": material("MAT_Turbo", (0.4, 0.8, 0.9, 1.0)),
        "human": material("MAT_Human", (0.95, 0.85, 0.2, 1.0)),
        "gas": material("MAT_Gas", (0.3, 0.6, 1.0, 0.4)),
    }
    engine = empty("Engine")
    styled, to_engine, kids = [], [], []
    parts = {"pistons": {}, "rods": {}, "valves": {}, "gas": {}, "housing": []}

    for ob in (build_bedplate(), build_frame_box(), build_cylinder_frame()):
        styled.append((ob, "housing"))
        to_engine.append(ob)
        parts["housing"].append(ob)

    crank, shaft, prop = build_crankshaft()
    styled += [(crank, "crank"), (shaft, "crank"), (prop, "turbo")]
    to_engine.append(crank)
    kids += [(shaft, crank), (prop, crank)]
    parts["crank"] = crank

    for i in CYLS:
        liner = build_liner(i)
        cover = build_cover(i)
        valve = build_exhaust_valve(i)
        piston, rod_p, head = build_piston_assembly(i)
        rod = build_conrod(i)
        gas, dome = build_gas(i)
        injs = build_injectors(i)
        styled += [(liner, "port"), (cover, "housing"), (valve, "valve"), (piston, "moving"), (rod_p, "crank"),
                   (head, "crank"), (rod, "crank"), (gas, "gas"), (dome, "gas")] + [(j, "fuel") for j in injs]
        to_engine += [liner, cover, valve, piston, rod, gas, dome] + injs
        kids += [(rod_p, piston), (head, piston)]
        parts["housing"] += [liner, cover]
        parts["pistons"][i] = piston
        parts["rods"][i] = rod
        parts["valves"][i] = valve
        parts["gas"][i] = gas

    cam = build_camshaft()
    hyd = build_hydraulics()
    chain = build_timing_chain()
    sc = build_scavenge_receiver()
    ex = build_exhaust_receiver()
    turbo, rotor, cooler = build_turbo()
    human = build_human()
    styled += [(cam, "cam"), (hyd, "port"), (chain, "belt"), (sc, "port"), (ex, "port"), (turbo, "port"),
               (rotor, "turbo"), (cooler, "port"), (human, "human")]
    to_engine += [cam, hyd, chain, sc, ex, turbo, rotor, cooler, human]
    parts["cam"] = cam
    parts["rotor"] = rotor
    parts["housing"] += [sc, ex, turbo, cooler, hyd]

    for ob, m in styled:
        assign(ob, mats[m])
        ob.data.set_sharp_from_angle(angle=math.radians(30))

    flows = []
    for i in CYLS:
        flows += list(flow_empties(i))

    bpy.context.view_layer.update()
    for ob in to_engine + flows:
        set_parent(ob, engine)
    bpy.context.view_layer.update()
    for child, parent in kids:
        set_parent(child, parent)

    total_cc = DISPLACEMENT_CYL_CC * P.CYLINDERS
    for key, val in {
        "units": "mm", "engine_kind": "ship_2t", "cycle": "2T",
        "cylinders": P.CYLINDERS, "firing_order": "-".join(map(str, P.FIRING_ORDER)),
        "cyl_offsets": [P.CYL_OFFSET_DEG[i] for i in CYLS],
        "cyl_positions": [-P.cyl_y(i) for i in CYLS],
        "bore": P.BORE, "stroke": P.STROKE,
        "crank_radius": P.CRANK_RADIUS, "conrod_length": P.CONROD_LENGTH,
        "pin_to_crown": P.PIN_TO_CROWN, "pin_z_tdc": P.PIN_Z_TDC, "deck_z": P.DECK_Z,
        "valve_lift": P.VALVE_LIFT,
        "exhaust_open_start": P.EXHAUST_OPEN_DEG[0], "exhaust_open_end": P.EXHAUST_OPEN_DEG[1],
        "ports_open": PORTS_OPEN, "ports_close": PORTS_CLOSE,
        "port_top_y": P.PORT_TOP_Z, "port_height": P.PORT_HEIGHT,
        "injection_peak": P.INJECTION_PEAK_DEG, "injection_before": P.INJECTION_BEFORE,
        "injection_after": P.INJECTION_AFTER,
        "displacement_cc": total_cc, "displacement_cyl_cc": DISPLACEMENT_CYL_CC, "clearance_cc": CLEARANCE_CC,
        "compression_ratio": (DISPLACEMENT_CYL_CC + CLEARANCE_CC) / CLEARANCE_CC,
        "turbo_ratio": P.TURBO_RATIO, "rpm_nominal": P.RPM_NOMINAL, "power_kw": P.POWER_KW,
        "propeller_radius": P.PROPELLER_RADIUS,
    }.items():
        engine[key] = val
    print(f"Kapasitas {total_cc / 1000:.0f} L, CR {engine['compression_ratio']:.1f} : 1, "
          f"port buka {PORTS_OPEN:.1f} deg / tutup {PORTS_CLOSE:.1f} deg")
    return parts


def export_glb():
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB_PATH, export_format="GLB", export_extras=True,
                              export_yup=True, export_apply=True)
    print(f"GLB tersimpan: {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.0f} KB)")


# =============================================================================
# Pratinjau
# =============================================================================

def pose(parts, theta_deg):
    r, l = P.CRANK_RADIUS, P.CONROD_LENGTH
    th = math.radians(theta_deg)
    parts["crank"].rotation_euler.y = th
    parts["cam"].rotation_euler.y = th
    parts["rotor"].rotation_euler.y = th * P.TURBO_RATIO
    lo, hi = P.EXHAUST_OPEN_DEG
    for i in CYLS:
        phi_deg = (theta_deg - P.CYL_OFFSET_DEG[i]) % 360
        phi = math.radians(phi_deg)
        z = r * math.cos(phi) + math.sqrt(l * l - (r * math.sin(phi)) ** 2)
        yc = P.cyl_y(i)
        parts["pistons"][i].location = (0, yc, z)
        parts["rods"][i].location = (r * math.sin(phi), yc, r * math.cos(phi))
        parts["rods"][i].rotation_euler.y = math.asin(-r * math.sin(phi) / l)
        parts["gas"][i].scale.z = P.DECK_Z - (z + P.PIN_TO_CROWN)
        lift = P.VALVE_LIFT * math.sin(math.pi * (phi_deg - lo) / (hi - lo)) if lo <= phi_deg <= hi else 0
        parts["valves"][i].location = (0, yc, SEAT_Z - lift)


def render_previews(parts):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1400, 1050
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.06, 0.14, 1)
    scene.world = world
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(35))
    scene.collection.objects.link(sun)
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.clip_end = 200000
    cam_data.lens = 40
    camo = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(camo)
    scene.camera = camo

    def look(loc, target):
        camo.location = loc
        camo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    shots = [
        ("ship_assembled.png", 30, (17000, -16000, 9000), (0, 1200, 3500), False),
        ("ship_internals.png", 30, (17000, -16000, 9000), (0, 1200, 3500), True),
        ("ship_front.png", 30, (0, -26000, 3500), (0, 1500, 3800), True),
    ]
    for fname, theta, loc, target, hide in shots:
        pose(parts, theta)
        for h in parts["housing"]:
            h.hide_render = hide
        look(loc, target)
        scene.render.filepath = os.path.join(PREVIEW_DIR, fname)
        bpy.ops.render.render(write_still=True)
        print(f"Pratinjau: {scene.render.filepath} (crank {theta} deg)")
    pose(parts, 0)


if __name__ == "__main__":
    parts = build()
    pose(parts, 0)
    export_glb()
    if "--preview" in sys.argv:
        render_previews(parts)
