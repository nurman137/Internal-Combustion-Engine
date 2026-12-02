"""
Utilitas geometri bersama untuk skrip pembuat model (build_engine.py, build_car_engine.py).
Semua fungsi membuat objek Blender baru di scene aktif; boolean memakai solver EXACT.
"""

import math

import bpy  # harus diimpor sebelum bmesh/mathutils
import bmesh
from mathutils import Matrix, Vector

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


def boolean_many(target, cutters, op):
    """Boolean dengan banyak objek sekaligus (operand koleksi) — jauh lebih cepat daripada satu per satu."""
    coll = bpy.data.collections.new("tmp_bool")
    bpy.context.scene.collection.children.link(coll)
    for c in cutters:
        for uc in list(c.users_collection):
            uc.objects.unlink(c)
        coll.objects.link(c)
    mod = target.modifiers.new("bool", "BOOLEAN")
    mod.operation = op
    mod.solver = "EXACT"
    mod.operand_type = "COLLECTION"
    mod.collection = coll
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    new_me = bpy.data.meshes.new_from_object(target.evaluated_get(dg))
    old = target.data
    target.modifiers.clear()
    target.data = new_me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    new_me.name = target.name
    for c in cutters:
        delete(c)
    bpy.data.collections.remove(coll)
    return target


def tube_path(name, points, r_out, r_in, seg=32):
    """Pipa berongga mengikuti polyline (segmen silinder + bola di sambungan)."""
    pts = [Vector(p) for p in points]
    outer = cyl(name, r_out, pts[0], pts[1], seg)
    parts = []
    for a, b in zip(pts[1:-1], pts[2:]):
        parts.append(sphere("tmp", r_out, a, seg))
        parts.append(cyl("tmp", r_out, a, b, seg))
    if parts:
        boolean_many(outer, parts, "UNION")
    d0 = (pts[1] - pts[0]).normalized()
    d1 = (pts[-1] - pts[-2]).normalized()
    end0 = pts[1] + (d1 if len(pts) == 2 else Vector())   # pipa lurus: buka kedua ujung
    inner = [cyl("tmp", r_in, pts[0] - d0, end0, seg)]
    for a, b in zip(pts[1:-1], pts[2:]):
        inner.append(sphere("tmp", r_in, a, seg))
        inner.append(cyl("tmp", r_in, a, b + (d1 if b is pts[-1] else Vector()), seg))
    boolean_many(outer, inner, "DIFFERENCE")
    return outer


def empty(name, location=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.location = location
    scene_coll().objects.link(ob)
    return ob
