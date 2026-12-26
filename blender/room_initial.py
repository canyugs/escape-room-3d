# 只在專案誕生時用過一次：產生房間外殼 room.blend。之後請直接用 Blender 改 room.blend。
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'room.blend')
if os.path.exists(OUT): sys.exit('room.blend 已存在，為了保護手動修改，停止執行。')
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from make_lib import *
OAK = wood('floor_oak', (.42, .30, .19), (.68, .53, .37), 1024, 8)
n = 512; r = noise(n, 60, 60); PAINT = material('wall_paint', lerp((.80, .775, .72), (.86, .84, .79), .5 + .2 * noise(n, 4, 4)), np.clip(.82 + .04 * r, 0, 1), 0, r * .1 + noise(n, 140, 140) * .05, .8)
CEIL = material('ceiling_paint', (.86, .85, .82), .95); WHITE = material('white_lacquer', lerp((.82, .81, .78), (.87, .86, .83), .5 + .2 * noise(256, 5, 5)), np.clip(.38 + .06 * noise(256, 7, 7), .2, .7)); PVC = material('white_plastic', (.84, .84, .82), .42)
STEEL = material('brushed_steel', (.6, .6, .6), np.clip(.33 + .06 * noise(256, 4, 90), .1, .7), 1); DARK = material('dark_slot', (.03, .03, .03), .6); GLASS = material('glass', (.8, .9, .95), .04, 0, alpha=.08)
RUGM = fabric('rug_wool', (.30, .35, .38), (.50, .55, .56), 50); RUGB = fabric('rug_edge', (.66, .62, .54), (.8, .76, .68), 50)
# 4.4 × 3.6 × 2.5 公尺；窗在 +Y 牆，門在 -Y 牆
box('floor', (3.8, 4.6, .1), (0, 0, -.05), OAK, 0, tile=1.2); box('ceiling', (3.8, 4.6, .1), (0, 0, 2.55), CEIL, 0)
w = box('wall_window', (3.8, .14, 2.5), (0, 2.27, 1.25), PAINT, 0); hole(w, (1.5, .5, 1.3), (-.3, 2.27, 1.55))
w = box('wall_door', (3.8, .14, 2.5), (0, -2.27, 1.25), PAINT, 0); hole(w, (.86, .5, 2.06), (-.95, -2.27, 1.0))
for s, t in ((-1, 'left'), (1, 'right')): box('wall_' + t, (.14, 4.4, 2.5), (s * 1.87, 0, 1.25), PAINT, 0); box('skirting_' + t, (.014, 4.4, .08), (s * 1.793, 0, .04), WHITE, .003)
box('skirting_window', (3.6, .014, .08), (0, 2.193, .04), WHITE, .003); box('skirting_door_a', (.42, .014, .08), (-1.59, -2.193, .04), WHITE, .003); box('skirting_door_b', (2.25, .014, .08), (.675, -2.193, .04), WHITE, .003)
# 推拉窗
for n_, s, l in (('top', (1.5, .1, .045), (-.3, 2.26, 2.178)), ('bottom', (1.5, .1, .045), (-.3, 2.26, .922)), ('left', (.045, .1, 1.3), (-1.028, 2.26, 1.55)), ('right', (.045, .1, 1.3), (.428, 2.26, 1.55))): box('window_frame_' + n_, s, l, PVC, .004)
for k, cx, cy in ((0, -.66, 2.24), (1, .06, 2.275)):
    for i, (s, l) in enumerate((((.05, .028, 1.21), (cx - .345, cy, 1.55)), ((.05, .028, 1.21), (cx + .345, cy, 1.55)), ((.64, .028, .05), (cx, cy, .97)), ((.64, .028, .05), (cx, cy, 2.13)))): box(f'window_sash_{k}_{i}', s, l, PVC, .004)
    box(f'window_glass_{k}', (.64, .005, 1.11), (cx, cy, 1.55), GLASS, 0)
box('window_latch', (.018, .03, .09), (-.31, 2.215, 1.5), STEEL, .004); box('window_sill', (1.6, .2, .03), (-.3, 2.17, .885), WHITE, .006)
rod('curtain_rod', (-1.35, 2.09, 2.34), (.75, 2.09, 2.34), .012, STEEL); [lathe(f'curtain_finial_{i}', [(0, -.022), (.016, -.015), (.021, 0), (.016, .015), (0, .022)], (a, 2.09, 2.34), STEEL, (1, 0, 0), 20) for i, a in enumerate((-1.36, .76))]; [box(f'curtain_bracket_{i}', (.02, .12, .03), (a, 2.14, 2.34), STEEL, .003) for i, a in enumerate((-1.3, .7))]
# 房門
box('door_leaf', (.82, .04, 2.03), (-.95, -2.235, 1.017), WHITE, .003)
for i, (z, h) in enumerate(((.52, .72), (1.45, .86))):
    for j, (s, l) in enumerate((((.6, .01, .018), (-.95, -2.212, z - h / 2)), ((.6, .01, .018), (-.95, -2.212, z + h / 2)), ((.018, .01, h), (-1.24, -2.212, z)), ((.018, .01, h), (-.66, -2.212, z)))): box(f'door_mould_{i}_{j}', s, l, WHITE, .004)
for i, a in enumerate((-1.405, -.495)): box(f'door_casing_{i}', (.065, .02, 2.09), (a, -2.19, 1.045), WHITE, .004)
box('door_casing_top', (.975, .02, .065), (-.95, -2.19, 2.09), WHITE, .004); lathe('door_rose', [(.026, 0), (.026, .008), (0, .01)], (-.61, -2.215, 1.0), STEEL, (0, 1, 0), 32); rod('door_handle_stem', (-.61, -2.215, 1.0), (-.61, -2.16, 1.0), .009, STEEL); rod('door_handle', (-.61, -2.165, 1.0), (-.73, -2.165, 1.0), .009, STEEL)
# 生活細節：冷氣、插座、地毯、畫框
box('aircon', (.82, .2, .29), (1.15, 2.09, 2.17), PVC, .03); box('aircon_slot', (.72, .06, .025), (1.15, 1.995, 2.045), DARK, .004); box('aircon_flap', (.74, .05, .006), (1.15, 1.985, 2.06), PVC, .002); box('aircon_line', (.8, .003, .003), (1.15, 1.9895, 2.12), DARK, 0); rod('aircon_pipe', (1.6, 2.14, 2.2), (1.77, 2.14, 2.2), .025, PVC)
for i, (a, b, c) in enumerate(((-1.795, .1, .3), (1.795, -1.35, .3), (-1.795, 1.75, 1.0))): box(f'outlet_{i}', (.01, .12, .075), (a, b, c), PVC, .003); [box(f'outlet_{i}_{j}', (.0105, .003, .011), (a - .0005 * (-1 if a < 0 else 1), b + j, c), DARK, 0) for j in (-.032, -.02, .02, .032)]
box('rug', (1.5, 1.7, .012), (-.05, -.75, .006), RUGM, .005, tile=.4); [box(f'rug_edge_{i}', s, l, RUGB, .003, tile=.4) for i, (s, l) in enumerate((((1.5, .05, .014), (-.05, .08, .007)), ((1.5, .05, .014), (-.05, -1.58, .007))))]
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print('OBJECTS', len(D.objects))
