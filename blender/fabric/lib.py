# 共用：建網格、布料與碰撞設定、讀寫頂點
import bpy, numpy as np, math, os, sys, time
OUT = os.environ.get('FABRIC_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mesh(name, V, F, uv=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); return o
def grid(nr, nc): i = np.arange(nr * nc).reshape(nr, nc); return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
def box(name, a, b, bevel=0, seg=4):
    import bmesh
    x0, y0, z0 = a; x1, y1, z1 = b; o = mesh(name, [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, profile=.5, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    return o
def collider(o, thick=.002, friction=8):
    o.modifiers.new('Collision', 'COLLISION'); c = o.collision; c.thickness_outer = thick; c.thickness_inner = .05; c.cloth_friction = friction; c.damping = .3; c.use_culling = False; return o
def cloth(o, pin=None, mass=.15, tension=20, shear=10, bend=.3, air=1.5, quality=10, dist=.003, selfd=None, shrink=0, cq=3, damp=5, bdamp=.5):
    if pin is not None:
        g = o.vertex_groups.new(name='pin')
        for w in np.unique(pin):
            if w > 0: g.add([int(i) for i in np.where(pin == w)[0]], float(w), 'REPLACE')
    m = o.modifiers.new('Cloth', 'CLOTH'); s, c = m.settings, m.collision_settings
    s.quality = quality; s.mass = mass; s.air_damping = air; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = shear; s.bending_model = 'ANGULAR'; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = s.shear_damping = damp; s.bending_damping = bdamp
    if pin is not None: s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    s.shrink_min = shrink; c.use_collision = True; c.distance_min = dist; c.collision_quality = cq
    if selfd: c.use_self_collision = True; c.self_distance_min = selfd; c.self_friction = 2
    m.point_cache.frame_start = 1; m.point_cache.frame_end = 5000; return m
def pos(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); a = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', a); e.to_mesh_clear(); return a.reshape(-1, 3)
def setpos(o, V): o.data.vertices.foreach_set('co', np.asarray(V, 'f').ravel()); o.data.update()
