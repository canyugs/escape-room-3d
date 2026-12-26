"""把 blender/props/*.blend 匯出成 public/models/props/*.glb 與 manifest.json。
只讀取 .blend，絕不存檔；每個檔案先寫到暫存名稱再改名。

  blender -b --factory-startup --python blender/props/export.py            # 全部
  blender -b --factory-startup --python blender/props/export.py -- desk    # 指定 .blend

規則：最上層的 Empty 是一個物件（檔名相同）；底下有網格的 Empty 是活動部件（原點＝轉軸），
沒有網格的 Empty 是標記點；其餘網格在匯出時於記憶體內合併，.blend 內仍分開、可編輯。
"""
import bpy, sys, os, glob, json, struct
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('PROPS_SRC', HERE)
OUT = os.environ.get('PROPS_OUT', os.path.join(HERE, '..', '..', 'public', 'models', 'props'))

def meshes_of(empty):
    found = []
    def walk(o):
        for c in o.children:
            if c.type == 'EMPTY' or c.get('_part'): continue  # 活動部件不併入本體
            if c.type in {'MESH', 'CURVE'} and not c.hide_render: found.append(c)
            walk(c)
    walk(empty)
    return found

def bake_part(empty):
    """合併 empty 之下的網格，並以同名網格物件取代 empty。"""
    src = meshes_of(empty)
    if not src: return
    name, dg, scene = empty.name, bpy.context.evaluated_depsgraph_get(), bpy.context.scene
    new = []
    for o in src:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        n = bpy.data.objects.new('tmp', me); n.matrix_world = o.matrix_world.copy(); new.append(n)
    host = bpy.data.objects.new('host', bpy.data.meshes.new(name))
    host.data.uv_layers.new(name='UVMap')  # 沒有這層，匯出的 texCoord 會變成無效的 -1
    scene.collection.objects.link(host)
    host.parent = empty.parent; host.matrix_parent_inverse = empty.matrix_parent_inverse.copy(); host.matrix_basis = empty.matrix_basis.copy()
    for n in new: scene.collection.objects.link(n)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for n in new + [host]: n.select_set(True)
    bpy.context.view_layer.objects.active = host
    bpy.ops.object.join()
    for c in [c for c in empty.children if c.type == 'EMPTY' or c.get('_part')]:
        basis, inv = c.matrix_basis.copy(), c.matrix_parent_inverse.copy()
        c.parent = host; c.matrix_parent_inverse = inv; c.matrix_basis = basis
    for o in src + [empty]: bpy.data.objects.remove(o)  # 只移除記憶體中的副本，不存檔
    host.name = name; host['_part'] = 1
    return host

def stats(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n])
    tri = sum(j['accessors'][p['indices']]['count'] // 3 for m in j.get('meshes', []) for p in m['primitives'])
    assert b'"texCoord":-1' not in d, path + ' texCoord 無效'
    return tri, sorted(n['name'] for n in j['nodes'])

def main():
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    os.makedirs(OUT, exist_ok=True)
    mpath = os.path.join(OUT, 'manifest.json')
    man = {e['name']: e for e in json.load(open(mpath))['models']} if os.path.exists(mpath) else {}
    for f in sorted(glob.glob(os.path.join(SRC, '*.blend'))):
        if want and os.path.splitext(os.path.basename(f))[0] not in want: continue
        bpy.ops.wm.open_mainfile(filepath=f)
        for name in [o.name for o in bpy.data.objects if o.type == 'EMPTY' and not o.parent]:
            root = bpy.data.objects[name]; root.location = (0, 0, 0); bpy.context.view_layer.update()
            empties = [o.name for o in root.children_recursive if o.type == 'EMPTY']
            for e in reversed(empties): bake_part(bpy.data.objects[e])
            r = bake_part(root) or root
            bpy.context.view_layer.update()
            bpy.ops.object.select_all(action='DESELECT')
            for o in [r] + list(r.children_recursive): o.select_set(True)
            tmp = os.path.join(OUT, f'.{name}.tmp.glb'); dst = os.path.join(OUT, name + '.glb')
            bpy.ops.export_scene.gltf(filepath=tmp, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
                export_image_format='WEBP', export_image_quality=82, export_animations=False, export_extras=False, export_cameras=False, export_lights=False)
            os.replace(tmp, dst)
            tri, parts = stats(dst)
            c = [r.matrix_world.inverted() @ o.matrix_world @ v.co for o in [r, *r.children_recursive] if o.type == 'MESH' for v in o.data.vertices]
            ext = [(min(p[i] for p in c), max(p[i] for p in c)) for i in range(3)]
            size = [round(ext[i][1] - ext[i][0], 4) for i in (0, 2, 1)]
            man[name] = dict(name=name, file=name + '.glb', size=size, parts=[p for p in parts if p != name], triangles=tri, bytes=os.path.getsize(dst))
            print('EXPORTED', name, size, tri, os.path.getsize(dst) // 1024, 'KB', flush=True)
            for o in [r, *r.children_recursive]: o.name = 'done'
    tmp = mpath + '.tmp'
    json.dump({'units': 'metres', 'size_order': 'x,y,z (glTF)', 'models': sorted(man.values(), key=lambda e: e['name'])}, open(tmp, 'w'), indent=1)
    os.replace(tmp, mpath)
main()
