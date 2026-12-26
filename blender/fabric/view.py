# 快速看形狀，不含材質，存成 out/*.png。用法：blender -b --factory-startup -P view.py -- cl|cr|duvet|pillow|cushion
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from mathutils import Vector
def shoot(out, eye, at, fov=40, res=(900, 900)):
    sc = bpy.context.scene; c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if c.name not in sc.collection.objects: sc.collection.objects.link(c)
    c.location = eye; c.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = math.radians(fov); c.data.clip_start = .01; sc.camera = c; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True; sc.display.shading.cavity_type = 'BOTH'; sc.display.shading.show_shadows = True; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    os.chdir(OUT); w = sys.argv[-1]; clean()
    if w[:2] in ('cl', 'cr'):
        z = np.load(f'curtain_{w[1]}.npz'); 
        for i, k in enumerate(('1.00', '0.75', '0.50', '0.25', '0.00')): V = z[k]; mesh(k, V.reshape(-1, 3) + [i * 1.25, 0, 0], grid(*V.shape[:2]))
        s = -.8 if w[1] == 'l' else .3; shoot(w + '.png', (s + 2.4, -4.6, 1.3), (s + 2.5, 2, 1.15), 56, (1800, 800))
    elif w.startswith('duvet'):
        z = np.load(w + '.npz'); mesh('d', z['V'], z['F']); s = np.load('sheet.npz'); mesh('sheet', s['V'], s['F']); shoot(w + '.png', (-1.5, -1.6, 1.7), (0, -.1, .35), 45, (1300, 1000)); shoot(w + '_b.png', (-1.3, 1.1, 1.5), (0, .2, .45), 45, (1100, 850))
    else: z = np.load(w + '.npz'); mesh('p', z['V'], z['F']); c = z['V'].mean(0); shoot(w + '.png', c + [-.5, -.75, .5], c, 40, (800, 600))
