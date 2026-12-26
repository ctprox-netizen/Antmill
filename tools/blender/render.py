import bpy, sys, math
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3.5; sun.rotation_euler = (math.radians(45), 0, math.radians(-30)); sc.collection.objects.link(sun)
sc.render.resolution_x, sc.render.resolution_y = 1400, 700
bpy.ops.mesh.primitive_plane_add(size=200); 
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; import mathutils; ms=[o for o in sc.objects if o.type == 'MESH' and not o.name.startswith('Plane')]; xs=[(o.matrix_world @ mathutils.Vector(c)).x for o in ms for c in o.bound_box]; ys=[(o.matrix_world @ mathutils.Vector(c)).y for o in ms for c in o.bound_box]; dims = max(max(xs)-min(xs), max(ys)-min(ys), max(max(o.dimensions) for o in ms)); cam.ortho_scale = dims * 0.75
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (dims * 0.45, -dims * 0.6, dims * 0.5); co.rotation_euler = (math.radians(55), 0, math.radians(38))
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
