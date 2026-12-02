"""
Membuat model 3D mesin 1 silinder secara prosedural dengan Blender (bpy),
lalu mengekspornya ke public/models/engine.glb.

Jalankan (butuh modul bpy, lihat README):
    python blender/build_engine.py            # ekspor GLB saja
    python blender/build_engine.py --preview  # ekspor GLB + render gambar pratinjau

Model diekspor dalam pose crank 0 deg (TDC awal intake). Semua gerakan
dihitung di web; lihat CLAUDE.md bagian "Konvensi model 3D".
"""

import math
import os
import sys

import bpy  # harus diimpor sebelum bmesh/mathutils
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import params as P  # noqa: E402

ROOT = os.path.dirname(HERE)
# Ekspor mentah; scripts/compress-model.mjs mengompresnya ke public/models/engine.glb
GLB_PATH = os.path.join(HERE, "build", "engine.raw.glb")
PREVIEW_DIR = os.path.join(ROOT, "docs", "previews")

SEG = 48  # jumlah segmen lingkaran


# =============================================================================
# Utilitas geometri
# =============================================================================

def scene_coll():
    return bpy.context.scene.collection


def obj_from_bm(name, bm, matrix=None):
    if matrix is not None:
        bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene_coll().objects.link(ob)
    return ob


def align_z_to(direction):
    """Matriks rotasi yang memutar sumbu +Z ke arah `direction`."""
    return Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized()).to_matrix().to_4x4()


def cyl(name, r, p0, p1, seg=SEG):
    p0, p1 = Vector(p0), Vector(p1)
    axis = p1 - p0
    m = Matrix.Translation((p0 + p1) / 2) @ align_z_to(axis)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r, radius2=r, depth=axis.length, matrix=m)
    return obj_from_bm(name, bm)


def cyl_y(name, r, x, z, y0, y1, seg=SEG):
    return cyl(name, r, (x, y0, z), (x, y1, z), seg)


def box(name, mn, mx):
    mn, mx = Vector(mn), Vector(mx)
    size = mx - mn
    m = Matrix.Translation((mn + mx) / 2) @ Matrix.Diagonal((size.x, size.y, size.z, 1.0))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    return obj_from_bm(name, bm)


def sphere(name, r, center, seg=SEG):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r,
                              matrix=Matrix.Translation(center))
    return obj_from_bm(name, bm)


def prism_xz(name, pts, y0, y1):
    """Ekstrusi poligon 2D (bidang XZ) sepanjang sumbu Y."""
    bm = bmesh.new()
    v0 = [bm.verts.new((x, y0, z)) for x, z in pts]
    v1 = [bm.verts.new((x, y1, z)) for x, z in pts]
    bm.faces.new(v0)
    bm.faces.new(list(reversed(v1)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((v0[i], v0[j], v1[j], v1[i]))
    return obj_from_bm(name, bm)


def lathe(name, profile, seg=SEG, matrix=None):
    """Benda putar: profil (r, z) dari sumbu ke sumbu, diputar mengelilingi Z."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1),
                   dvec=(0, 0, 0), angle=2 * math.pi, steps=seg, use_merge=True)
    return obj_from_bm(name, bm, matrix)


def tube_along(name, points, radius, ring=8):
    """Pipa tipis mengikuti kurva (dipakai untuk pegas katup)."""
    bm = bmesh.new()
    rings = []
    up = Vector((0, 0, 1))
    for i, p in enumerate(points):
        a = points[max(i - 1, 0)]
        b = points[min(i + 1, len(points) - 1)]
        t = (Vector(b) - Vector(a)).normalized()
        n = t.cross(up).normalized()
        bn = t.cross(n)
        rv = []
        for k in range(ring):
            ang = 2 * math.pi * k / ring
            rv.append(bm.verts.new(Vector(p) + radius * (math.cos(ang) * n + math.sin(ang) * bn)))
        rings.append(rv)
    for i in range(len(rings) - 1):
        for k in range(ring):
            k2 = (k + 1) % ring
            bm.faces.new((rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    return obj_from_bm(name, bm)


def circle_pts(cx, cz, r, n=SEG):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def hull2d(points):
    """Convex hull 2D (monotone chain), hasil berlawanan arah jarum jam."""
    pts = sorted(set((round(x, 5), round(z, 5)) for x, z in points))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def delete(ob):
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    if me and me.users == 0:
        bpy.data.meshes.remove(me)


def boolean(target, cutters, op):
    if not isinstance(cutters, (list, tuple)):
        cutters = [cutters]
    for c in cutters:
        mod = target.modifiers.new("bool", "BOOLEAN")
        mod.operation = op
        mod.solver = "EXACT"
        mod.object = c
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        new_me = bpy.data.meshes.new_from_object(target.evaluated_get(dg))
        old = target.data
        target.modifiers.clear()
        target.data = new_me
        if old.users == 0:
            bpy.data.meshes.remove(old)
        new_me.name = target.name
        delete(c)
    return target


def union(target, others):
    return boolean(target, others, "UNION")


def subtract(target, cutters):
    return boolean(target, cutters, "DIFFERENCE")


def intersect(target, other):
    return boolean(target, other, "INTERSECT")


def material(name, rgba):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = 0.45
    bsdf.inputs["Metallic"].default_value = 0.3
    if rgba[3] < 1.0:
        bsdf.inputs["Alpha"].default_value = rgba[3]
    return m


def assign(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)


def set_parent(child, parent):
    """Parenting tanpa mengubah posisi dunia anak."""
    world = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = world


# =============================================================================
# Geometri turunan
# =============================================================================

TILT = math.radians(P.VALVE_TILT_DEG)
# Sumbu batang katup (arah dari muka katup ke atas)
D_INTAKE = Vector((-math.sin(TILT), 0, math.cos(TILT)))
D_EXHAUST = Vector((math.sin(TILT), 0, math.cos(TILT)))

R_BORE = P.BORE / 2
# Kubah ruang bakar = tutup bola yang memotong bidang deck tepat di keliling bore
DOME_R = (R_BORE ** 2 + P.DOME_HEIGHT ** 2) / (2 * P.DOME_HEIGHT)
DOME_CZ = P.DECK_Z + P.DOME_HEIGHT - DOME_R


# Volume (cc) untuk materi "Lebih dalam": displacement & clearance volume (celah TDC + kubah)
DISPLACEMENT_CC = math.pi / 4 * P.BORE ** 2 * P.STROKE / 1000
CLEARANCE_CC = (math.pi * R_BORE ** 2 * P.TDC_CLEARANCE
                + math.pi * P.DOME_HEIGHT ** 2 * (3 * DOME_R - P.DOME_HEIGHT) / 3) / 1000


def dome_z(x, y=0.0):
    return DOME_CZ + math.sqrt(DOME_R ** 2 - x * x - y * y)


SEAT_INTAKE = Vector((-P.VALVE_SEAT_X, 0, dome_z(P.VALVE_SEAT_X)))
SEAT_EXHAUST = Vector((P.VALVE_SEAT_X, 0, dome_z(P.VALVE_SEAT_X)))
CAM_INTAKE = SEAT_INTAKE + P.CAM_AXIS_T * D_INTAKE
CAM_EXHAUST = SEAT_EXHAUST + P.CAM_AXIS_T * D_EXHAUST
PLUG_TIP = Vector((0, P.SPARK_PLUG_Y, dome_z(0, P.SPARK_PLUG_Y) - 0.5))


def angle_xz(v):
    """Sudut arah di bidang XZ, diukur dari +Z menuju +X (konvensi rotasi Y Blender)."""
    return math.atan2(v.x, v.z)


# =============================================================================
# Komponen
# =============================================================================

def build_block():
    cw = 50.0   # setengah lebar crankcase (X)
    hy = 32.0   # setengah tebal blok (Y)
    wall = 5.0
    ob = box("Cylinder_Block", (-cw, -hy, -50), (cw, hy, 40))
    barrel = box("tmp", (-40, -hy, 39), (40, hy, P.DECK_Z))
    union(ob, barrel)
    cavity = box("tmp", (-cw + wall, -hy + wall, -50 + wall), (cw - wall, hy - wall, 41))
    bore = cyl("tmp", R_BORE, (0, 0, 30), (0, 0, P.DECK_Z + 1))
    bearings = cyl_y("tmp", 9.3, 0, 0, -hy - 1, hy + 1)
    subtract(ob, [cavity, bore, bearings])
    return ob


def build_head():
    hy = 32.0
    ob = box("Cylinder_Head", (-40, -hy, P.DECK_Z), (40, hy, P.HEAD_TOP_Z))

    # Menara bantalan camshaft
    towers = []
    for c in (CAM_INTAKE, CAM_EXHAUST):
        for y0, y1 in ((12, 20), (-30, -22)):
            towers.append(box("tmp", (c.x - 9, y0, P.HEAD_TOP_Z - 1), (c.x + 9, y1, c.z)))
            towers.append(cyl_y("tmp", 9, c.x, c.z, y0, y1))
    union(ob, towers)

    cutters = [sphere("tmp", DOME_R, (0, 0, DOME_CZ), seg=96)]
    # Saluran intake & exhaust (bengkok: naik sepanjang sumbu katup, lalu keluar ke samping)
    for seat, d, r, side in ((SEAT_INTAKE, D_INTAKE, 8.0, -1), (SEAT_EXHAUST, D_EXHAUST, 7.0, 1)):
        bend = seat + 11 * d
        exit_pt = Vector((side * 45, 0, 157))
        cutters += [
            cyl("tmp", r, seat - 1 * d, bend),
            sphere("tmp", r, bend, seg=32),
            cyl("tmp", r, bend, exit_pt),
            cyl("tmp", 3.2, seat, seat + 45 * d, seg=24),  # valve guide
        ]
    # Lubang busi
    cutters.append(cyl("tmp", 5.1, PLUG_TIP - Vector((0, 0, 2)), PLUG_TIP + Vector((0, 0, 40)), seg=32))
    # Lubang poros camshaft
    for c in (CAM_INTAKE, CAM_EXHAUST):
        cutters.append(cyl_y("tmp", 6.2, c.x, c.z, -35, 25))
    subtract(ob, cutters)
    return ob


def build_crankshaft():
    r = P.CRANK_RADIUS
    ob = cyl_y("Crankshaft", 9, 0, 0, -46, 46)
    web_pts = hull2d(
        [(30 * math.cos(math.radians(a)), 30 * math.sin(math.radians(a))) for a in range(200, 341, 5)]
        + circle_pts(0, r, 13)
    )
    parts = [
        prism_xz("tmp", web_pts, -13, -7),
        prism_xz("tmp", web_pts, 7, 13),
        cyl_y("tmp", 9, 0, r, -8, 8),                    # crank pin
        cyl_y("tmp", P.CRANK_PULLEY_RADIUS, 0, 0, P.TIMING_Y - 4.5, P.TIMING_Y + 4.5),
        cyl_y("tmp", P.CRANK_PULLEY_RADIUS + 2, 0, 0, P.TIMING_Y + 4.5, P.TIMING_Y + 5.5),
    ]
    union(ob, parts)
    # Tanda timing (alur kecil di pulley) agar putaran terlihat
    subtract(ob, box("tmp", (-1.2, P.TIMING_Y - 5, P.CRANK_PULLEY_RADIUS - 2.5),
                     (1.2, P.TIMING_Y + 4.6, P.CRANK_PULLEY_RADIUS + 1)))

    fly = lathe("Flywheel", [(0, -4), (45, -4), (45, 4), (20, 4), (20, 6), (0, 6)],
                seg=64, matrix=Matrix.Translation((0, 44, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    holes = []
    for k in range(6):
        a = 2 * math.pi * k / 6
        holes.append(cyl_y("tmp", 6, 28 * math.cos(a), 28 * math.sin(a), 30, 60, seg=24))
    subtract(fly, holes)
    return ob, fly


def build_conrod():
    l = P.CONROD_LENGTH
    pts = hull2d(circle_pts(0, 0, 15) + circle_pts(0, l, 9))
    ob = prism_xz("Connecting_Rod", pts, -6, 6)
    cutters = [
        cyl_y("tmp", 9.05, 0, 0, -10, 10),
        cyl_y("tmp", P.PIN_RADIUS + 0.05, 0, l, -10, 10, seg=32),
        # kantong I-beam di kedua sisi
        box("tmp", (-3.5, 3.5, 24), (3.5, 7, l - 16)),
        box("tmp", (-3.5, -7, 24), (3.5, -3.5, l - 16)),
    ]
    subtract(ob, cutters)
    ob.location = (0, 0, P.CRANK_RADIUS)   # pivot di big end (crank pin) saat TDC
    return ob


def build_piston():
    R = P.PISTON_RADIUS
    top, bot = P.PIN_TO_CROWN, -P.PIN_TO_SKIRT
    g = R - 1.2  # kedalaman alur ring
    prof = [(0, top), (R, top),
            (R, top - 2.5), (g, top - 2.5), (g, top - 3.7), (R, top - 3.7),
            (R, top - 6.0), (g, top - 6.0), (g, top - 7.2), (R, top - 7.2),
            (R, top - 9.5), (g, top - 9.5), (g, top - 11.0), (R, top - 11.0),
            (R, bot), (R - 3.3, bot), (R - 3.3, top - 6), (0, top - 6)]
    ob = lathe("Piston", prof, seg=64)
    union(ob, cyl_y("tmp", 8, 0, 0, -(R - 2), R - 2, seg=32))       # pin boss
    subtract(ob, [cyl_y("tmp", P.PIN_RADIUS + 0.05, 0, 0, -R - 2, R + 2, seg=32),
                  box("tmp", (-7, -6.5, bot - 1), (7, 6.5, 0))])     # celah untuk conrod
    pin = cyl_y("Piston_Pin", P.PIN_RADIUS, 0, 0, -(R - 3), R - 3, seg=32)
    ob.location = (0, 0, P.PIN_Z_TDC)
    pin.location = (0, 0, P.PIN_Z_TDC)
    return ob, pin


def build_valve(name, seat, d, radius):
    rh = radius
    prof = [(0, 0), (rh, 0), (rh, 1.0), (rh - 1.6, 2.6), (4.5, 6), (3.0, 10),
            (P.VALVE_STEM_RADIUS, 14), (P.VALVE_STEM_RADIUS, P.BUCKET_TOP_T - 0.5), (0, P.BUCKET_TOP_T - 0.5)]
    ob = lathe(name, prof, seg=48)
    retainer = cyl("tmp", 8, (0, 0, P.RETAINER_T), (0, 0, P.RETAINER_T + 2.5), seg=32)
    bucket = lathe("tmp", [(0, P.BUCKET_TOP_T), (10, P.BUCKET_TOP_T), (10, P.BUCKET_TOP_T - 9),
                           (9, P.BUCKET_TOP_T - 9), (9, P.BUCKET_TOP_T - 1), (0, P.BUCKET_TOP_T - 1)], seg=48)
    union(ob, [retainer, bucket])
    ob.location = seat
    ob.rotation_euler = (0, angle_xz(d), 0)

    # Pegas: dari dudukan di atas kepala silinder sampai bawah retainer
    t_seat = (P.HEAD_TOP_Z - seat.z) / d.z
    length = P.RETAINER_T - t_seat
    turns, coil_r, n = 5.5, 6.5, 160
    pts = [(coil_r * math.cos(2 * math.pi * turns * i / n),
            coil_r * math.sin(2 * math.pi * turns * i / n),
            1.2 + (length - 2.4) * i / n) for i in range(n + 1)]
    spring = tube_along(name.replace("Valve", "Valve_Spring"), pts, 1.1)
    spring.location = seat + t_seat * d
    spring.rotation_euler = ob.rotation_euler
    spring["rest_length"] = length
    return ob, spring


def cam_profile(peak_angle, n=144):
    """Profil cam (bidang XZ) dengan puncak lobe ke arah `peak_angle` (radian)."""
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rel = math.atan2(math.sin(a - peak_angle), math.cos(a - peak_angle))
        r = P.CAM_BASE_RADIUS
        if abs(rel) < math.radians(45):
            r += P.VALVE_LIFT * math.cos(2 * rel)
        pts.append((r * math.sin(a), r * math.cos(a)))
    return pts


def build_camshaft(name, center, d, peak_crank_deg):
    # Lobe dibangun sudah "berputar mundur" sejauh setengah sudut crank saat bukaan maksimum,
    # sehingga pada pose crank 0 deg (pose ekspor) fasenya sudah benar.
    peak = angle_xz(-d) - math.radians(peak_crank_deg / 2)
    ob = cyl_y(name, 6, 0, 0, P.TIMING_Y - 4, 24, seg=32)
    lobe = prism_xz("tmp", cam_profile(peak), -5, 5)
    pulley = cyl_y("tmp", P.CAM_PULLEY_RADIUS, 0, 0, P.TIMING_Y - 4.5, P.TIMING_Y + 4.5, seg=64)
    flange = cyl_y("tmp", P.CAM_PULLEY_RADIUS + 2, 0, 0, P.TIMING_Y + 4.5, P.TIMING_Y + 5.5, seg=64)
    union(ob, [lobe, pulley, flange])
    holes = [cyl_y("tmp", 4.5, 12 * math.cos(k * math.pi / 2), 12 * math.sin(k * math.pi / 2),
                   P.TIMING_Y - 6, P.TIMING_Y + 6, seg=24) for k in range(4)]
    subtract(ob, holes)
    ob.location = center
    return ob


def build_timing_belt():
    t = 1.6
    w0, w1 = P.TIMING_Y - 4, P.TIMING_Y + 4

    def loop(extra):
        return hull2d(circle_pts(0, 0, P.CRANK_PULLEY_RADIUS + extra, 64)
                      + circle_pts(CAM_INTAKE.x, CAM_INTAKE.z, P.CAM_PULLEY_RADIUS + extra, 96)
                      + circle_pts(CAM_EXHAUST.x, CAM_EXHAUST.z, P.CAM_PULLEY_RADIUS + extra, 96))

    ob = prism_xz("Timing_Belt", loop(0.1 + t), w0, w1)
    subtract(ob, prism_xz("tmp", loop(0.1), w0 - 1, w1 + 1))
    return ob


def build_spark_plug():
    h_thread = P.HEAD_TOP_Z - PLUG_TIP.z
    prof = [(0, -1.5), (0.8, -1.5), (0.8, 0), (4.9, 0), (4.9, h_thread), (8, h_thread), (8, h_thread + 7),
            (4.5, h_thread + 7), (4.5, h_thread + 26), (2, h_thread + 26), (2, h_thread + 33), (0, h_thread + 33)]
    ob = lathe("Spark_Plug", prof, seg=6 * 6)
    # elektroda massa (ground electrode)
    union(ob, box("tmp", (-0.8, -0.8, -3.2), (0.8, 2.2, 0.2)))
    ob.location = PLUG_TIP
    return ob


def build_ports():
    objs = []
    for name, seat, d, r, side in (("Intake_Port", SEAT_INTAKE, D_INTAKE, 8.0, -1),
                                   ("Exhaust_Port", SEAT_EXHAUST, D_EXHAUST, 7.0, 1)):
        bend = seat + 11 * d
        exit_pt = Vector((side * 45, 0, 157))
        dirv = (exit_pt - bend).normalized()
        p0 = bend + dirv * ((40 - abs(bend.x)) / abs(dirv.x))
        p1 = bend + dirv * ((78 - abs(bend.x)) / abs(dirv.x))
        ob = cyl(name, r + 1.6, p0, p1)
        subtract(ob, cyl("tmp", r, p0 - dirv, p1 + dirv))
        # Jalur aliran gas untuk partikel di web, searah aliran, sudah dalam koordinat Three.js.
        # intake: ujung pipa -> belokan -> katup -> masuk silinder; exhaust: kebalikannya.
        path = [p1, p0, bend, seat + 2 * d, seat - 10 * d]
        if side > 0:
            path = list(reversed(path))
        ob["flow_path"] = [c for v in path for c in (v.x, v.z, -v.y)]
        ob["flow_radius"] = r - 1.5
        objs.append(ob)
    return objs


def build_gas():
    gas = cyl("Combustion_Gas", R_BORE - 0.2, (0, 0, -1), (0, 0, 0), seg=64)
    gas.location = (0, 0, P.DECK_Z)
    gas["note"] = "skala Z = jarak deck ke crown piston"
    dome = sphere("Combustion_Gas_Dome", DOME_R - 0.2, (0, 0, DOME_CZ), seg=96)
    intersect(dome, cyl("tmp", R_BORE - 0.2, (0, 0, P.DECK_Z), (0, 0, P.DECK_Z + P.DOME_HEIGHT + 1), seg=64))
    return gas, dome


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
        "gas": material("MAT_Gas", (0.3, 0.6, 1.0, 0.4)),
    }

    engine = bpy.data.objects.new("Engine", None)
    scene_coll().objects.link(engine)

    block = build_block()
    head = build_head()
    crank, fly = build_crankshaft()
    rod = build_conrod()
    piston, pin = build_piston()
    v_in, s_in = build_valve("Valve_Intake", SEAT_INTAKE, D_INTAKE, P.INTAKE_VALVE_RADIUS)
    v_ex, s_ex = build_valve("Valve_Exhaust", SEAT_EXHAUST, D_EXHAUST, P.EXHAUST_VALVE_RADIUS)
    cam_in = build_camshaft("Camshaft_Intake", CAM_INTAKE, D_INTAKE, 90)
    cam_ex = build_camshaft("Camshaft_Exhaust", CAM_EXHAUST, D_EXHAUST, 630)
    belt = build_timing_belt()
    plug = build_spark_plug()
    ports = build_ports()
    gas, gas_dome = build_gas()

    for ob, m in [(block, "housing"), (head, "housing"), (crank, "crank"), (fly, "crank"),
                  (rod, "crank"), (piston, "moving"), (pin, "crank"), (v_in, "valve"), (v_ex, "valve"),
                  (s_in, "crank"), (s_ex, "crank"), (cam_in, "cam"), (cam_ex, "cam"), (belt, "belt"),
                  (plug, "plug"), (gas, "gas"), (gas_dome, "gas")] + [(p, "port") for p in ports]:
        assign(ob, mats[m])
        # Halus di permukaan lengkung, tajam di sudut > 30 deg: tampilan lebih bersih dan
        # verteks bisa dipakai bersama (file lebih kecil dibanding flat shading)
        ob.data.set_sharp_from_angle(angle=math.radians(30))

    bpy.context.view_layer.update()
    for ob in [block, head, crank, rod, piston, v_in, v_ex, s_in, s_ex, cam_in, cam_ex,
               belt, plug, gas, gas_dome] + ports:
        set_parent(ob, engine)
    bpy.context.view_layer.update()
    set_parent(fly, crank)
    set_parent(pin, piston)

    # Parameter disimpan sebagai "extras" glTF agar web memakai angka yang sama
    for key, val in {
        "units": "mm",
        "bore": P.BORE, "stroke": P.STROKE,
        "crank_radius": P.CRANK_RADIUS, "conrod_length": P.CONROD_LENGTH,
        "pin_to_crown": P.PIN_TO_CROWN, "pin_z_tdc": P.PIN_Z_TDC, "deck_z": P.DECK_Z,
        "valve_lift": P.VALVE_LIFT, "valve_tilt_deg": P.VALVE_TILT_DEG,
        "displacement_cc": DISPLACEMENT_CC, "clearance_cc": CLEARANCE_CC,
        "compression_ratio": (DISPLACEMENT_CC + CLEARANCE_CC) / CLEARANCE_CC,
        "intake_open_start": P.INTAKE_OPEN_DEG[0], "intake_open_end": P.INTAKE_OPEN_DEG[1],
        "exhaust_open_start": P.EXHAUST_OPEN_DEG[0], "exhaust_open_end": P.EXHAUST_OPEN_DEG[1],
    }.items():
        engine[key] = val

    return {
        "crank": crank, "rod": rod, "piston": piston, "cams": (cam_in, cam_ex),
        "valves": ((v_in, s_in, D_INTAKE, SEAT_INTAKE, P.INTAKE_OPEN_DEG),
                   (v_ex, s_ex, D_EXHAUST, SEAT_EXHAUST, P.EXHAUST_OPEN_DEG)),
        "gas": gas, "housing": [block, head], "ports": ports,
    }


def export_glb():
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB_PATH, export_format="GLB", export_extras=True,
                              export_yup=True, export_apply=True)
    print(f"GLB tersimpan: {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.0f} KB)")


# =============================================================================
# Pratinjau (render Cycles, hanya untuk dicek; pose di sini = logika yang sama dengan web)
# =============================================================================

def valve_lift(theta_deg, window):
    t0, t1 = window
    th = theta_deg % 720
    if t0 <= th <= t1:
        return P.VALVE_LIFT * math.sin(math.pi * (th - t0) / (t1 - t0))
    return 0.0


def pose(parts, theta_deg):
    th = math.radians(theta_deg)
    r, l = P.CRANK_RADIUS, P.CONROD_LENGTH
    pin_z = r * math.cos(th) + math.sqrt(l * l - (r * math.sin(th)) ** 2)
    parts["crank"].rotation_euler.y = th
    parts["piston"].location.z = pin_z
    parts["rod"].location = (r * math.sin(th), 0, r * math.cos(th))
    parts["rod"].rotation_euler.y = math.asin(-r * math.sin(th) / l)
    for cam in parts["cams"]:
        cam.rotation_euler.y = th / 2
    for valve, spring, d, seat, window in parts["valves"]:
        lift = valve_lift(theta_deg, window)
        valve.location = seat - lift * d
        spring.scale.z = (spring["rest_length"] - lift) / spring["rest_length"]
    parts["gas"].scale.z = P.DECK_Z - (pin_z + P.PIN_TO_CROWN)


def render_previews(parts):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1200, 1200
    scene.render.film_transparent = False

    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.06, 0.14, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    scene.world = world

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    scene.collection.objects.link(sun)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.clip_end = 5000
    cam_data.lens = 68
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def look(loc, target):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    shots = [
        ("preview_assembled.png", 60, (-420, -560, 330), (0, 0, 85), False),
        ("preview_internals.png", 420, (-420, -560, 330), (0, 0, 85), True),
        ("preview_front.png", 300, (0, -760, 95), (0, 0, 95), True),
    ]
    for fname, theta, loc, target, hide_housing in shots:
        pose(parts, theta)
        for h in parts["housing"] + parts["ports"]:
            h.hide_render = hide_housing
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
