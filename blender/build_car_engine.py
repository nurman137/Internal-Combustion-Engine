"""
Membuat model 3D mesin mobil inline-4 (DOHC 16 katup, port injection) secara prosedural,
lalu mengekspornya ke blender/build/engine_car.raw.glb (dikompres oleh scripts/compress-model.mjs).

Jalankan (butuh modul bpy):
    python blender/build_car_engine.py            # ekspor GLB
    python blender/build_car_engine.py --preview  # + render pratinjau ke docs/previews/car_*.png

Konvensi node (lihat CLAUDE.md): komponen per silinder diberi akhiran _1.._4 (silinder 1 paling depan);
katup kembar diberi akhiran a/b. Model diekspor pada sudut crank 0 deg (silinder 1 di TDC awal intake).
"""

import math
import os
import sys

import bpy  # harus diimpor sebelum bmesh/mathutils
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import params_car as P  # noqa: E402
from geom import *  # noqa: E402,F401,F403

ROOT = os.path.dirname(HERE)
GLB_PATH = os.path.join(HERE, "build", "engine_car.raw.glb")
PREVIEW_DIR = os.path.join(ROOT, "docs", "previews")

CYLS = list(range(1, P.CYLINDERS + 1))

# =============================================================================
# Geometri turunan
# =============================================================================

TILT = math.radians(P.VALVE_TILT_DEG)
D_INTAKE = Vector((-math.sin(TILT), 0, math.cos(TILT)))
D_EXHAUST = Vector((math.sin(TILT), 0, math.cos(TILT)))

R_BORE = P.BORE / 2
DOME_R = (R_BORE ** 2 + P.DOME_HEIGHT ** 2) / (2 * P.DOME_HEIGHT)
DOME_CZ = P.DECK_Z + P.DOME_HEIGHT - DOME_R

DISPLACEMENT_CYL_CC = math.pi / 4 * P.BORE ** 2 * P.STROKE / 1000
CLEARANCE_CC = (math.pi * R_BORE ** 2 * P.TDC_CLEARANCE
                + math.pi * P.DOME_HEIGHT ** 2 * (3 * DOME_R - P.DOME_HEIGHT) / 3) / 1000


def dome_z(x, y):
    """Tinggi permukaan kubah ruang bakar pada jarak (x, y) dari sumbu silinder."""
    return DOME_CZ + math.sqrt(DOME_R ** 2 - x * x - y * y)


def seats(i):
    """Dudukan keempat katup silinder i: {'Intake_ia': Vector, ...}."""
    yc = P.cyl_y(i)
    s = {}
    for tag, dy in (("a", -1), ("b", 1)):
        s[f"Intake_{i}{tag}"] = Vector((-P.VALVE_SEAT_X, yc + dy * P.INTAKE_VALVE_Y,
                                       dome_z(P.VALVE_SEAT_X, P.INTAKE_VALVE_Y)))
        s[f"Exhaust_{i}{tag}"] = Vector((P.VALVE_SEAT_X, yc + dy * P.EXHAUST_VALVE_Y,
                                        dome_z(P.VALVE_SEAT_X, P.EXHAUST_VALVE_Y)))
    return s


_s1 = seats(1)
CAM_IN_XZ = (_s1["Intake_1a"] + P.CAM_AXIS_T * D_INTAKE)
CAM_EX_XZ = (_s1["Exhaust_1a"] + P.CAM_AXIS_T * D_EXHAUST)
HEAD_HALF_X = 64.0
BLOCK_HALF_Y = 175.0


def angle_xz(v):
    return math.atan2(v.x, v.z)


def pin_up(i):
    """Crank pin silinder i di atas (TDC) pada sudut 0? (silinder 1 & 4 ya, 2 & 3 di bawah)."""
    return (P.CYL_OFFSET_DEG[i] % 360) == 0


def to_three(v):
    return [v.x, v.z, -v.y]


# Titik-titik saluran per silinder (dipakai untuk memotong kepala, manifold, dan jalur partikel)
def intake_points(i):
    yc = P.cyl_y(i)
    s = seats(i)
    bends = [s[f"Intake_{i}{t}"] + 13 * D_INTAKE for t in "ab"]
    mid = (bends[0] + bends[1]) / 2
    head_exit = Vector((-HEAD_HALF_X, yc, mid.z + 8))
    runner_b = Vector((-105, yc, head_exit.z + 12))
    runner_c = Vector((-135, yc, 282))
    plenum = Vector((-150, yc, 300))
    return {"bends": bends, "mid": mid, "exit": head_exit, "b": runner_b, "c": runner_c, "plenum": plenum}


def exhaust_points(i):
    yc = P.cyl_y(i)
    s = seats(i)
    bends = [s[f"Exhaust_{i}{t}"] + 12 * D_EXHAUST for t in "ab"]
    mid = (bends[0] + bends[1]) / 2
    head_exit = Vector((HEAD_HALF_X, yc, mid.z + 6))
    b = Vector((100, yc, head_exit.z - 2))
    c = Vector((122, yc * 0.4, 178))
    collector = Vector((122, 0, 140))
    outlet = Vector((122, 0, 30))
    return {"bends": bends, "mid": mid, "exit": head_exit, "b": b, "c": c, "collector": collector, "outlet": outlet}


INJ_DIR = {}  # arah semprotan per silinder (Blender)
INJ_TIP = {}


def injector_geometry(i):
    ip = intake_points(i)
    tip = ip["exit"] + Vector((12, 0, 8))          # ujung nozzle di dalam saluran, dekat kepala silinder
    d = (ip["mid"] - tip).normalized()            # menyemprot ke arah belakang katup intake
    return tip, d


# =============================================================================
# Komponen
# =============================================================================

def build_block():
    hy = BLOCK_HALF_Y
    ob = box("Cylinder_Block", (-84, -hy, -75), (84, hy, 70))
    boolean_many(ob, [box("tmp", (-55, -hy, 69), (55, hy, P.DECK_Z))], "UNION")
    cutters = []
    # Ruang crankcase dibagi sekat (bulkhead) di setiap main bearing
    mains = [P.cyl_y(1) - P.CYL_PITCH / 2 + k * P.CYL_PITCH for k in range(P.CYLINDERS + 1)]
    for a, b in zip(mains[:-1], mains[1:]):
        cutters.append(box("tmp", (-78, a + 7, -69), (78, b - 7, 71)))
    for i in CYLS:
        cutters.append(cyl("tmp", R_BORE, (0, P.cyl_y(i), 60), (0, P.cyl_y(i), P.DECK_Z + 1), seg=64))
    cutters.append(cyl_y("tmp", P.MAIN_JOURNAL_RADIUS + 0.4, 0, 0, -hy - 1, hy + 1))
    boolean_many(ob, cutters, "DIFFERENCE")
    return ob


def build_head():
    hy = BLOCK_HALF_Y
    ob = box("Cylinder_Head", (-HEAD_HALF_X, -hy, P.DECK_Z), (HEAD_HALF_X, hy, P.HEAD_TOP_Z))
    towers = []
    tower_y = [P.cyl_y(1) - P.CYL_PITCH / 2 + k * P.CYL_PITCH for k in range(P.CYLINDERS + 1)]
    for c in (CAM_IN_XZ, CAM_EX_XZ):
        for ty in tower_y:
            y0, y1 = ty - 6, ty + 6
            towers.append(box("tmp", (c.x - 15, y0, P.HEAD_TOP_Z - 1), (c.x + 15, y1, c.z)))
            towers.append(cyl_y("tmp", 15, c.x, c.z, y0, y1))
    boolean_many(ob, towers, "UNION")

    cutters = []
    for i in CYLS:
        yc = P.cyl_y(i)
        cutters.append(sphere("tmp", DOME_R, (0, yc, DOME_CZ), seg=96))
        s = seats(i)
        ip = intake_points(i)
        for k, t in enumerate("ab"):
            seat = s[f"Intake_{i}{t}"]
            cutters += [cyl("tmp", 12, seat - D_INTAKE, ip["bends"][k]), sphere("tmp", 12, ip["bends"][k], 32),
                        cyl("tmp", 12, ip["bends"][k], ip["exit"] - Vector((4, 0, 0))),
                        cyl("tmp", 3.4, seat, seat + 60 * D_INTAKE, seg=20)]
        ep = exhaust_points(i)
        for k, t in enumerate("ab"):
            seat = s[f"Exhaust_{i}{t}"]
            cutters += [cyl("tmp", 10.5, seat - D_EXHAUST, ep["bends"][k]), sphere("tmp", 10.5, ep["bends"][k], 32),
                        cyl("tmp", 10.5, ep["bends"][k], ep["exit"] + Vector((4, 0, 0))),
                        cyl("tmp", 3.4, seat, seat + 60 * D_EXHAUST, seg=20)]
        # Sumur busi (spark plug tube)
        cutters.append(cyl("tmp", 8.5, (0, yc, P.DECK_Z + P.DOME_HEIGHT - 4), (0, yc, P.HEAD_TOP_Z + 1), seg=32))
        # Lubang injektor
        tip, d = injector_geometry(i)
        cutters.append(cyl("tmp", 5, tip - 2 * d, tip - 40 * d, seg=20))
    for c in (CAM_IN_XZ, CAM_EX_XZ):
        cutters.append(cyl_y("tmp", 11.3, c.x, c.z, -hy - 1, hy + 1))
    boolean_many(ob, cutters, "DIFFERENCE")
    return ob


def web_points(up):
    """Profil crank web (bidang XZ): counterweight di seberang crank pin."""
    s = 1 if up else -1
    r = P.CRANK_RADIUS
    cw = [(58 * math.cos(math.radians(a)), s * 58 * math.sin(math.radians(a))) for a in range(200, 341, 5)]
    return hull2d(cw + circle_pts(0, s * r, 27))


def build_crankshaft():
    r = P.CRANK_RADIUS
    ys = [P.cyl_y(i) for i in CYLS]
    # Main journal: depan, di antara silinder, belakang (tidak menembus area crank pin)
    segs = [(-BLOCK_HALF_Y - 20, ys[0] - 23)] + [(a + 23, b - 23) for a, b in zip(ys[:-1], ys[1:])] \
        + [(ys[-1] + 23, BLOCK_HALF_Y + 8)]
    ob = cyl_y("Crankshaft", P.MAIN_JOURNAL_RADIUS, 0, 0, *segs[0])
    parts = [cyl_y("tmp", P.MAIN_JOURNAL_RADIUS, 0, 0, a, b) for a, b in segs[1:]]
    for i, yc in zip(CYLS, ys):
        up = pin_up(i)
        pts = web_points(up)
        parts += [prism_xz("tmp", pts, yc - 23, yc - 11.5), prism_xz("tmp", pts, yc + 11.5, yc + 23),
                  cyl_y("tmp", P.PIN_JOURNAL_RADIUS, 0, r if up else -r, yc - 12, yc + 12)]
    # Sprocket timing chain di depan
    parts += [cyl_y("tmp", P.CRANK_SPROCKET_RADIUS, 0, 0, P.TIMING_Y - 5, P.TIMING_Y + 5),
              cyl_y("tmp", P.CRANK_SPROCKET_RADIUS + 3, 0, 0, P.TIMING_Y + 5, P.TIMING_Y + 6.5)]
    boolean_many(ob, parts, "UNION")
    boolean_many(ob, [box("tmp", (-1.8, P.TIMING_Y - 6, P.CRANK_SPROCKET_RADIUS - 4),
                          (1.8, P.TIMING_Y + 5.5, P.CRANK_SPROCKET_RADIUS + 1))], "DIFFERENCE")

    fy = BLOCK_HALF_Y + 14
    fly = lathe("Flywheel", [(0, -7), (P.FLYWHEEL_RADIUS, -7), (P.FLYWHEEL_RADIUS, 7), (40, 7), (40, 12), (0, 12)],
                seg=96, matrix=Matrix.Translation((0, fy, 0)) @ Matrix.Rotation(math.radians(-90), 4, "X"))
    holes = []
    for k in range(8):
        a = 2 * math.pi * k / 8
        holes.append(cyl_y("tmp", 14, 92 * math.cos(a), 92 * math.sin(a), fy - 20, fy + 20, seg=24))
    boolean_many(fly, holes, "DIFFERENCE")
    return ob, fly


def build_conrod(i):
    l = P.CONROD_LENGTH
    pts = hull2d(circle_pts(0, 0, 32) + circle_pts(0, l, 14))
    ob = prism_xz(f"Connecting_Rod_{i}", pts, -11, 11)
    boolean_many(ob, [
        cyl_y("tmp", P.PIN_JOURNAL_RADIUS + 0.05, 0, 0, -15, 15),
        cyl_y("tmp", P.PIN_RADIUS + 0.05, 0, l, -15, 15, seg=32),
        box("tmp", (-6, 5.5, 36), (6, 12, l - 24)),
        box("tmp", (-6, -12, 36), (6, -5.5, l - 24)),
    ], "DIFFERENCE")
    r = P.CRANK_RADIUS
    ob.location = (0, P.cyl_y(i), r if pin_up(i) else -r)
    return ob


def build_piston(i):
    R = P.PISTON_RADIUS
    top, bot = P.PIN_TO_CROWN, -P.PIN_TO_SKIRT
    g = R - 1.6
    prof = [(0, top), (R, top),
            (R, top - 4), (g, top - 4), (g, top - 5.5), (R, top - 5.5),
            (R, top - 8.5), (g, top - 8.5), (g, top - 10), (R, top - 10),
            (R, top - 13), (g, top - 13), (g, top - 15.5), (R, top - 15.5),
            (R, bot), (R - 4, bot), (R - 4, top - 9), (0, top - 9)]
    ob = lathe(f"Piston_{i}", prof, seg=64)
    boolean_many(ob, [cyl_y("tmp", 14, 0, 0, -(R - 3), R - 3, seg=32)], "UNION")
    boolean_many(ob, [cyl_y("tmp", P.PIN_RADIUS + 0.05, 0, 0, -R - 2, R + 2, seg=32),
                      box("tmp", (-16, -12, bot - 1), (16, 12, 2))], "DIFFERENCE")
    pin = cyl_y(f"Piston_Pin_{i}", P.PIN_RADIUS, 0, 0, -(R - 4), R - 4, seg=32)
    r, l = P.CRANK_RADIUS, P.CONROD_LENGTH
    z = (r + l) if pin_up(i) else (l - r)
    for o in (ob, pin):
        o.location = (0, P.cyl_y(i), z)
    return ob, pin


def build_valve(name, seat, d, radius):
    rh = radius
    sr = P.VALVE_STEM_RADIUS
    prof = [(0, 0), (rh, 0), (rh, 1.4), (rh - 2.2, 3.6), (6.5, 8), (4.2, 13),
            (sr, 18), (sr, P.BUCKET_TOP_T - 0.5), (0, P.BUCKET_TOP_T - 0.5)]
    ob = lathe(name, prof, seg=40)
    retainer = cyl("tmp", 11, (0, 0, P.RETAINER_T), (0, 0, P.RETAINER_T + 3), seg=32)
    bucket = lathe("tmp", [(0, P.BUCKET_TOP_T), (13.5, P.BUCKET_TOP_T), (13.5, P.BUCKET_TOP_T - 13),
                           (12, P.BUCKET_TOP_T - 13), (12, P.BUCKET_TOP_T - 1.5), (0, P.BUCKET_TOP_T - 1.5)], seg=40)
    boolean_many(ob, [retainer, bucket], "UNION")
    ob.location = seat
    ob.rotation_euler = (0, angle_xz(d), 0)

    t_seat = (P.HEAD_TOP_Z - seat.z) / d.z
    length = P.RETAINER_T - t_seat
    turns, coil_r, n = 6, 9, 150
    pts = [(coil_r * math.cos(2 * math.pi * turns * k / n), coil_r * math.sin(2 * math.pi * turns * k / n),
            1.5 + (length - 3) * k / n) for k in range(n + 1)]
    spring = tube_along(name.replace("Valve", "Valve_Spring"), pts, 1.5, ring=6)
    spring.location = seat + t_seat * d
    spring.rotation_euler = ob.rotation_euler
    spring["rest_length"] = length
    return ob, spring


def cam_profile(peak_angle, n=120):
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        rel = math.atan2(math.sin(a - peak_angle), math.cos(a - peak_angle))
        r = P.CAM_BASE_RADIUS
        if abs(rel) < math.radians(45):
            r += P.VALVE_LIFT * math.cos(2 * rel)
        pts.append((r * math.sin(a), r * math.cos(a)))
    return pts


def build_camshaft(name, center, d, kind):
    """Satu camshaft untuk keempat silinder; fase lobe tiap silinder mengikuti firing order."""
    ob = cyl_y(name, 11, 0, 0, P.TIMING_Y - 6, BLOCK_HALF_Y - 4, seg=32)
    parts = []
    window = P.INTAKE_OPEN_DEG if kind == "Intake" else P.EXHAUST_OPEN_DEG
    for i in CYLS:
        peak_crank = P.CYL_OFFSET_DEG[i] + (window[0] + window[1]) / 2
        peak = angle_xz(-d) - math.radians(peak_crank / 2)
        for t, sv in seats(i).items():
            if t.startswith(kind):
                y = sv.y
                parts.append(prism_xz("tmp", cam_profile(peak), y - 8, y + 8))
    parts += [cyl_y("tmp", P.CAM_SPROCKET_RADIUS, 0, 0, P.TIMING_Y - 5, P.TIMING_Y + 5, seg=64),
              cyl_y("tmp", P.CAM_SPROCKET_RADIUS + 3, 0, 0, P.TIMING_Y + 5, P.TIMING_Y + 6.5, seg=64)]
    boolean_many(ob, parts, "UNION")
    holes = [cyl_y("tmp", 6, 19 * math.cos(k * math.pi / 2), 19 * math.sin(k * math.pi / 2),
                   P.TIMING_Y - 8, P.TIMING_Y + 8, seg=24) for k in range(4)]
    boolean_many(ob, holes, "DIFFERENCE")
    ob.location = (center.x, 0, center.z)
    return ob


def build_timing_chain():
    t = 4.0
    w0, w1 = P.TIMING_Y - 5, P.TIMING_Y + 5

    def loop(extra):
        return hull2d(circle_pts(0, 0, P.CRANK_SPROCKET_RADIUS + extra, 64)
                      + circle_pts(CAM_IN_XZ.x, CAM_IN_XZ.z, P.CAM_SPROCKET_RADIUS + extra, 96)
                      + circle_pts(CAM_EX_XZ.x, CAM_EX_XZ.z, P.CAM_SPROCKET_RADIUS + extra, 96))

    chain = prism_xz("Timing_Chain", loop(0.2 + t), w0, w1)
    boolean_many(chain, [prism_xz("tmp", loop(0.2), w0 - 1, w1 + 1)], "DIFFERENCE")

    # Pemandu rantai (chain guide) di sisi exhaust
    c1 = Vector((0, 0))
    c2 = Vector((CAM_EX_XZ.x, CAM_EX_XZ.z))
    u = (c2 - c1).normalized()
    n = Vector((u.y, -u.x))                       # normal ke luar (sisi +X)
    a = c1 + (P.CRANK_SPROCKET_RADIUS + t + 3) * n + 0.25 * (c2 - c1)
    b = c1 + (P.CAM_SPROCKET_RADIUS + t + 3) * n + 0.8 * (c2 - c1)
    pts = [tuple(a), tuple(b), tuple(b + 6 * n), tuple(a + 6 * n)]
    guide = prism_xz("Chain_Guide", pts, w0 - 1, w1 + 1)
    return chain, guide


def build_spark_plug_and_coil(i):
    yc = P.cyl_y(i)
    tip = Vector((0, yc, P.DECK_Z + P.DOME_HEIGHT - 0.6))
    hex_z = P.HEAD_TOP_Z - 14 - tip.z
    prof = [(0, -2), (1, -2), (1, 0), (6, 0), (6, hex_z), (8, hex_z), (8, hex_z + 8),
            (5.5, hex_z + 8), (5.5, hex_z + 34), (3, hex_z + 34), (3, hex_z + 40), (0, hex_z + 40)]
    plug = lathe(f"Spark_Plug_{i}", prof, seg=36)
    boolean_many(plug, [box("tmp", (-1, -1, -4), (1, 2.6, 0.2))], "UNION")
    plug.location = tip

    z0 = tip.z + hex_z + 30
    coil = cyl(f"Ignition_Coil_{i}", 11, (0, 0, 0), (0, 0, 72), seg=40)
    boolean_many(coil, [box("tmp", (-16, -13, 66), (16, 13, 88)),          # kepala koil + konektor
                        box("tmp", (-26, -6, 72), (-16, 6, 82))], "UNION")
    coil.location = (0, yc, z0)
    return plug, coil


def build_intake_system():
    """Throttle body -> plenum -> 4 runner -> kepala silinder; fuel rail + 4 injektor."""
    ys = [P.cyl_y(i) for i in CYLS]
    plenum_y0, plenum_y1 = ys[0] - 26, ys[-1] + 26
    man = cyl_y("Intake_Manifold", 38, -150, 300, plenum_y0, plenum_y1, seg=48)
    runners = []
    for i in CYLS:
        ip = intake_points(i)
        runners.append(tube_path("tmp", [ip["exit"] + Vector((2, 0, 0)), ip["b"], ip["c"]], 14.5, 12))
    boolean_many(man, runners, "UNION")
    inner = [cyl_y("tmp", 35, -150, 300, plenum_y0 + 3, plenum_y1 - 3, seg=48)]
    for i in CYLS:
        ip = intake_points(i)
        inner.append(cyl("tmp", 12, ip["c"], ip["plenum"]))
    inner.append(cyl_y("tmp", 26, -150, 300, plenum_y0 - 2, plenum_y0 + 4, seg=48))   # lubang dari throttle body
    boolean_many(man, inner, "DIFFERENCE")

    tb = tube_path("Throttle_Body", [(-150, plenum_y0 + 2, 300), (-150, plenum_y0 - 48, 300)], 30, 26)
    plate = cyl_y("Throttle_Plate", 25.5, 0, 0, -1, 1, seg=48)
    plate.location = (-150, plenum_y0 - 26, 300)
    plate.rotation_euler = (math.radians(35), 0, 0)   # setengah terbuka

    injectors = []
    rail_pts = []
    for i in CYLS:
        tip, d = injector_geometry(i)
        INJ_TIP[i], INJ_DIR[i] = tip, d
        back = tip - 46 * d
        body = cyl(f"Injector_{i}", 4, tip, tip - 16 * d, seg=24)
        boolean_many(body, [cyl("tmp", 7, tip - 14 * d, back, seg=24),
                            box("tmp", back - Vector((5, 5, 2)), back + Vector((5, 5, 10)))], "UNION")
        injectors.append(body)
        rail_pts.append(back + Vector((0, 0, 8)))
    rail = cyl_y("Fuel_Rail", 8, rail_pts[0].x, rail_pts[0].z, ys[0] - 40, ys[-1] + 20, seg=32)
    return man, tb, plate, injectors, rail


def build_exhaust_manifold():
    pipes = []
    for i in CYLS:
        ep = exhaust_points(i)
        pipes.append(tube_path("tmp" if i > 1 else "Exhaust_Manifold",
                               [ep["exit"] - Vector((2, 0, 0)), ep["b"], ep["c"], ep["collector"]], 13, 11))
    man = pipes[0]
    out = tube_path("tmp", [exhaust_points(1)["collector"], exhaust_points(1)["outlet"]], 20, 17.5)
    boolean_many(man, pipes[1:] + [out, sphere("tmp", 22, exhaust_points(1)["collector"], 40)], "UNION")
    # Lubangi kembali bagian dalam collector yang tertutup bola
    boolean_many(man, [sphere("tmp", 19, exhaust_points(1)["collector"], 40)], "DIFFERENCE")
    return man


def build_gas(i):
    yc = P.cyl_y(i)
    gas = cyl(f"Combustion_Gas_{i}", R_BORE - 0.3, (0, 0, -1), (0, 0, 0), seg=64)
    gas.location = (0, yc, P.DECK_Z)
    dome = sphere(f"Combustion_Gas_Dome_{i}", DOME_R - 0.3, (0, yc, DOME_CZ), seg=96)
    boolean_many(dome, [cyl("tmp", R_BORE - 0.3, (0, yc, P.DECK_Z), (0, yc, P.DECK_Z + P.DOME_HEIGHT + 1), seg=64)],
                 "INTERSECT")
    return gas, dome


def flow_empties(i):
    """Jalur aliran gas per silinder untuk partikel di web (koordinat Three.js, searah aliran)."""
    yc = P.cyl_y(i)
    ip = intake_points(i)
    inside = Vector((-8, yc, P.DECK_Z - 8))
    path_in = [ip["plenum"], ip["c"], ip["b"], ip["exit"], ip["mid"], (ip["mid"] + inside) / 2 + Vector((0, 0, 4)), inside]
    ep = exhaust_points(i)
    inside_ex = Vector((8, yc, P.DECK_Z - 8))
    path_ex = [inside_ex, (ep["mid"] + inside_ex) / 2 + Vector((0, 0, 4)), ep["mid"], ep["exit"], ep["b"], ep["c"],
               ep["collector"], ep["outlet"]]
    e_in = empty(f"Intake_Flow_{i}")
    e_in["flow_path"] = [c for v in path_in for c in to_three(v)]
    e_in["flow_radius"] = 8.0
    e_ex = empty(f"Exhaust_Flow_{i}")
    e_ex["flow_path"] = [c for v in path_ex for c in to_three(v)]
    e_ex["flow_radius"] = 7.0
    return e_in, e_ex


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
        "plug": material("MAT_Plug", (0.95, 0.95, 0.95, 1.0)),
        "belt": material("MAT_Belt", (0.12, 0.12, 0.15, 1.0)),
        "port": material("MAT_Port", (0.5, 0.6, 0.7, 0.35)),
        "fuel": material("MAT_Fuel", (0.9, 0.4, 0.6, 1.0)),
        "gas": material("MAT_Gas", (0.3, 0.6, 1.0, 0.4)),
    }
    engine = empty("Engine")

    styled = []          # (objek, material)
    parent_engine = []
    parts = {"pistons": {}, "rods": {}, "valves": [], "gas": {}, "housing": [], "cams": []}

    block = build_block()
    head = build_head()
    styled += [(block, "housing"), (head, "housing")]
    parts["housing"] += [block, head]

    crank, fly = build_crankshaft()
    styled += [(crank, "crank"), (fly, "crank")]
    parts["crank"] = crank

    for i in CYLS:
        rod = build_conrod(i)
        piston, pin = build_piston(i)
        plug, coil = build_spark_plug_and_coil(i)
        gas, dome = build_gas(i)
        styled += [(rod, "crank"), (piston, "moving"), (pin, "crank"), (plug, "plug"), (coil, "belt"),
                   (gas, "gas"), (dome, "gas")]
        parent_engine += [rod, piston, plug, coil, gas, dome]
        parts["pistons"][i] = piston
        parts["rods"][i] = rod
        parts["gas"][i] = gas
        set_parent_later = (pin, piston)
        parts.setdefault("pins", []).append(set_parent_later)
        for tag, seat in seats(i).items():
            kind = tag.split("_")[0]
            d = D_INTAKE if kind == "Intake" else D_EXHAUST
            rad = P.INTAKE_VALVE_RADIUS if kind == "Intake" else P.EXHAUST_VALVE_RADIUS
            v, s = build_valve(f"Valve_{tag}", seat, d, rad)
            styled += [(v, "valve"), (s, "crank")]
            parent_engine += [v, s]
            window = P.INTAKE_OPEN_DEG if kind == "Intake" else P.EXHAUST_OPEN_DEG
            parts["valves"].append((v, s, d, seat, window, i))

    cam_in = build_camshaft("Camshaft_Intake", CAM_IN_XZ, D_INTAKE, "Intake")
    cam_ex = build_camshaft("Camshaft_Exhaust", CAM_EX_XZ, D_EXHAUST, "Exhaust")
    chain, guide = build_timing_chain()
    man, tb, plate, injectors, rail = build_intake_system()
    exman = build_exhaust_manifold()
    styled += [(cam_in, "cam"), (cam_ex, "cam"), (chain, "belt"), (guide, "belt"), (man, "port"), (tb, "port"),
               (plate, "crank"), (rail, "fuel"), (exman, "port")] + [(j, "fuel") for j in injectors]
    parts["cams"] = [cam_in, cam_ex]
    parts["housing"] += [man, tb, exman]

    for ob, m in styled:
        assign(ob, mats[m])
        ob.data.set_sharp_from_angle(angle=math.radians(30))

    flows = []
    for i in CYLS:
        flows += list(flow_empties(i))
        INJ = injectors[i - 1]
        INJ["spray_tip"] = to_three(INJ_TIP[i])
        INJ["spray_dir"] = to_three(INJ_DIR[i])

    bpy.context.view_layer.update()
    for ob in [block, head, crank, cam_in, cam_ex, chain, guide, man, tb, plate, rail, exman] \
            + injectors + parent_engine + flows:
        set_parent(ob, engine)
    bpy.context.view_layer.update()
    set_parent(fly, crank)
    for pin, piston in parts["pins"]:
        set_parent(pin, piston)

    total_cc = DISPLACEMENT_CYL_CC * P.CYLINDERS
    for key, val in {
        "units": "mm", "engine_kind": "car_i4",
        "cylinders": P.CYLINDERS, "firing_order": "-".join(map(str, P.FIRING_ORDER)),
        "cyl_offsets": [P.CYL_OFFSET_DEG[i] for i in CYLS],
        "cyl_positions": [-P.cyl_y(i) for i in CYLS],          # koordinat Z Three.js tiap silinder
        "bore": P.BORE, "stroke": P.STROKE,
        "crank_radius": P.CRANK_RADIUS, "conrod_length": P.CONROD_LENGTH,
        "pin_to_crown": P.PIN_TO_CROWN, "pin_z_tdc": P.PIN_Z_TDC, "deck_z": P.DECK_Z,
        "valve_lift": P.VALVE_LIFT, "valve_tilt_deg": P.VALVE_TILT_DEG,
        "displacement_cc": total_cc, "displacement_cyl_cc": DISPLACEMENT_CYL_CC, "clearance_cc": CLEARANCE_CC,
        "compression_ratio": (DISPLACEMENT_CYL_CC + CLEARANCE_CC) / CLEARANCE_CC,
        "intake_open_start": P.INTAKE_OPEN_DEG[0], "intake_open_end": P.INTAKE_OPEN_DEG[1],
        "exhaust_open_start": P.EXHAUST_OPEN_DEG[0], "exhaust_open_end": P.EXHAUST_OPEN_DEG[1],
    }.items():
        engine[key] = val
    print(f"Kapasitas {total_cc:.0f} cc, compression ratio {engine['compression_ratio']:.2f} : 1")
    return parts


def export_glb():
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB_PATH, export_format="GLB", export_extras=True,
                              export_yup=True, export_apply=True)
    print(f"GLB tersimpan: {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.0f} KB)")


# =============================================================================
# Pratinjau
# =============================================================================

def valve_lift(theta_deg, window):
    t0, t1 = window
    th = theta_deg % 720
    if t0 <= th <= t1:
        return P.VALVE_LIFT * math.sin(math.pi * (th - t0) / (t1 - t0))
    return 0.0


def pose(parts, theta_deg):
    r, l = P.CRANK_RADIUS, P.CONROD_LENGTH
    parts["crank"].rotation_euler.y = math.radians(theta_deg)
    for cam in parts["cams"]:
        cam.rotation_euler.y = math.radians(theta_deg) / 2
    for i in CYLS:
        phi = math.radians(theta_deg - P.CYL_OFFSET_DEG[i])
        z = r * math.cos(phi) + math.sqrt(l * l - (r * math.sin(phi)) ** 2)
        yc = P.cyl_y(i)
        parts["pistons"][i].location = (0, yc, z)
        parts["rods"][i].location = (r * math.sin(phi), yc, r * math.cos(phi))
        parts["rods"][i].rotation_euler.y = math.asin(-r * math.sin(phi) / l)
        parts["gas"][i].scale.z = P.DECK_Z - (z + P.PIN_TO_CROWN)
    for v, s, d, seat, window, i in parts["valves"]:
        lift = valve_lift(theta_deg - P.CYL_OFFSET_DEG[i], window)
        v.location = seat - lift * d
        s.scale.z = (s["rest_length"] - lift) / s["rest_length"]


def render_previews(parts):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1400, 1050
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.06, 0.14, 1)
    scene.world = world
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    scene.collection.objects.link(sun)
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.clip_end = 10000
    cam_data.lens = 50
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def look(loc, target):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    shots = [
        ("car_assembled.png", 90, (-1100, -1050, 700), (0, 0, 160), False),
        ("car_internals.png", 90, (-1100, -1050, 700), (0, 0, 160), True),
        ("car_side.png", 90, (-1500, 0, 180), (0, 0, 160), True),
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
