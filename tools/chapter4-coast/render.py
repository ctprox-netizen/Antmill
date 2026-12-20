# Offline 3D preview: use the authored game tile heights, ramps, and obstacle positions.
import bpy, json, math, random, os
from mathutils import Vector
from math import sin,cos,pi,sqrt
random.seed(401)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
d=json.load(open(os.path.join(os.path.dirname(__file__),'coast.json')))
tiles=d['island']['tiles']; lookup={(t['q'],t['r']):t for t in tiles}
dirs=[(1,0),(1,-1),(0,-1),(-1,0),(-1,1),(0,1)]
def xyz(t):return (3*(t['q']+t['r']/2),-1.5*sqrt(3)*t['r'],.35+1.3*t['h'])
def mat(n,c,rough=0.9):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;return m
grass=[mat('grass '+str(i),(.22+i*.014,.27+i*.014,.115+i*.007)) for i in range(8)]
sand=[mat('sand '+str(i),(.49+i*.016,.39+i*.014,.23+i*.012)) for i in range(6)]
road=mat('worn gravel',(.37,.3,.19)); rock=[mat('rock '+str(i),(.21+i*.026,.22+i*.024,.20+i*.024)) for i in range(5)]
wood=mat('weathered cedar',(.19,.112,.061)); timber=mat('timber beams',(.31,.187,.10)); stone=mat('fort masonry',(.42,.40,.34)); darkstone=mat('stone shadow',(.26,.25,.22)); iron=mat('iron',(.14,.14,.14)); fabric=mat('dark crimson',(.29,.045,.035)); sail=mat('linen',(.65,.53,.35)); leaves=[mat('leaves '+str(i),(.07+i*.018,.15+i*.026,.065+i*.009)) for i in range(4)]; foam=mat('foam',(.59,.72,.68))
def mesh(n,vs,fs,m):
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(ob);ob.data.materials.append(m);return ob
def box(n,pos,scale,m,rz=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=n;o.dimensions=scale;o.rotation_euler.z=rz;o.data.materials.append(m);return o
def cyl(n,pos,rad,h,m,rad2=None,v=8):
 bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=rad,radius2=rad if rad2 is None else rad2,depth=h,location=pos);o=bpy.context.object;o.name=n;o.data.materials.append(m);return o
def beam(a,b,w,m):
 a,b=Vector(a),Vector(b);o=box('beam',(a+b)/2,(w,w,(a-b).length),m);o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
# A pointy hex mesh with the ramp edge exactly facing the higher neighbour.
R=1.5*2/sqrt(3)
for t in tiles:
 x,y,z=xyz(t); corners=[]
 up=None
 if t['ramp']>=0:
  dq,dr=dirs[t['ramp']];hi=lookup.get((t['q']+dq,t['r']+dr))
  if hi and hi['h']==t['h']+1:
   hx,hy,_=xyz(hi);up=Vector((hx-x,hy-y)).normalized()
 for i in range(6):
  ang=pi/6+i*pi/3;dx,dy=R*cos(ang),R*sin(ang);zz=z
  if up:zz+=1.3*max(0,(dx*up.x+dy*up.y)/1.5)
  corners.append((x+dx,y+dy,zz))
 surface=road if t.get('road') else random.choice(sand if t['r']>=6 or (t['coast'] and t['r']>=4) else grass)
 vs=[(x,y,z+(.35 if up else 0))]+corners
 # varying faces only at cliff edges; contiguous tops share the same height.
 mesh('terrain top',vs,[(0,1+i,1+(i+1)%6) for i in range(6)],surface)
 for i in range(6):
  a,b=corners[i],corners[(i+1)%6];mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2
  nearest=min(dirs,key=lambda dr:(xyz({'q':t['q']+dr[0],'r':t['r']+dr[1],'h':0})[0]-mx)**2+(xyz({'q':t['q']+dr[0],'r':t['r']+dr[1],'h':0})[1]-my)**2)
  other=lookup.get((t['q']+nearest[0],t['r']+nearest[1]));low=xyz(other)[2] if other else -.7
  if min(a[2],b[2])>low+.05:mesh('exposed cliff',[a,b,(b[0],b[1],low),(a[0],a[1],low)],[(0,1,2,3)],random.choice(rock) if other else random.choice(sand))
  if not other and t['r']>=4:
   # thin surf parallel to the beach
   for k in range(2):
    off=Vector((mx-x,my-y)).normalized()*(.26+k*.40)
    aa=(a[0]+off.x,a[1]+off.y,.015);bb=(b[0]+off.x,b[1]+off.y,.015)
    mesh('wash',[aa,bb,(bb[0]+off.x*.30,bb[1]+off.y*.30,.015),(aa[0]+off.x*.30,aa[1]+off.y*.30,.015)],[(0,1,2,3)],foam)
 if t.get('rock'):
  for k in range(3):
   bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(.26,.53),location=(x+random.uniform(-.75,.75),y+random.uniform(-.65,.65),z+.18));o=bpy.context.object;o.scale=(1.15,.8,.75);o.data.materials.append(random.choice(rock))
 if t.get('tree'):
  for k in range(2):
   tx=x+random.uniform(-.6,.6);ty=y+random.uniform(-.6,.6);sz=random.uniform(.8,1.15)
   cyl('trunk',(tx,ty,z+.6*sz),.12*sz,1.2*sz,wood)
   for j in range(3):cyl('pine',(tx,ty,z+(1.1+j*.53)*sz),(.72-j*.15)*sz,1.25*sz,random.choice(leaves),.04,7)
# Walls use the exact blocked tiles, low-profile first line and stone fort beyond.
for p in d['defenses']:
 t=p['tile'];x,y,z=xyz(t);kind=p['kind']
 if kind=='palisade':
  for j in range(6):
   xx=x-1.25+j*.5
   cyl('palisade stake',(xx,y,z+.66),.22,1.32,wood,v=6)
   cyl('point',(xx,y,z+1.49),.22,.34,timber,0,6)
  box('brace',(x,y+.19,z+.64),(2.85,.18,.18),timber)
 elif kind=='tower':
  box('tower',(x,y,z+1.2),(2.65,2.45,2.4),stone)
  box('cornice',(x,y,z+2.45),(2.9,2.65,.22),darkstone)
  for dx in [-1.08,0,1.08]:
   for dy in [-1.05,1.05]:box('merlon',(x+dx,y+dy,z+2.78),(.58,.48,.55),stone)
  for dy in [0]: 
   for dx in [-1.12,1.12]:box('merlon',(x+dx,y+dy,z+2.78),(.5,.64,.55),stone)
  box('arrow slit',(x,y-1.23,z+1.6),(.15,.025,.62),iron)
 else:
  box('wall',(x,y,z+.9),(2.92,2.65,1.8),stone)
  box('wall top',(x,y,z+1.84),(2.96,2.7,.16),darkstone)
  for j in range(3):box('merlon',(x-1+j,y-1.07,z+2.08),(.56,.52,.45),stone)
  for j in range(3):
   for k in range(2):box('masonry joint',(x+(k-.5)*1.45+(j%2)*.3,y-1.326,z+.32+j*.5),(.018,.018,.49),darkstone)
# A recognisable objective flag and two markers for first defense; neutral placeholder heraldry.
def flag(x,y,z):
 cyl('flagstaff',(x,y,z+1.7),.06,3.4,timber)
 mesh('banner',[(x,y,z+3.22),(x+1.15,y+.10,z+3.12),(x+1.15,y+.10,z+2.28),(x,y,z+2.39)],[(0,1,2,3)],fabric)
x,y,z=xyz(d['objective']);flag(x,y,z)
for xx in [-6,6]:
 t=min(tiles,key=lambda t:(xyz(t)[0]-xx)**2+(xyz(t)[1])**2);x,y,z=xyz(t);flag(x,y,z)
# Shore boats for visual context, not gameplay collision.
def boat(x,y,ang):
 def tr(p):a,b,c=p;return (x+a*cos(ang)-b*sin(ang),y+a*sin(ang)+b*cos(ang),c)
 rings=[]
 for zz,wide,length in [(-.25,.52,2.2),(.22,1.05,3.08),(.60,1.0,3.20)]:
  rings.append([tr((wide*cos(i*pi/6)*(.45+.55*abs(cos(i*pi/6))),length*sin(i*pi/6),zz)) for i in range(12)])
 verts=sum(rings,[]);faces=[tuple(range(11,-1,-1))]+[(j*12+i,j*12+(i+1)%12,(j+1)*12+(i+1)%12,(j+1)*12+i) for j in range(2) for i in range(12)]
 mesh('landing boat hull',verts,faces,wood)
 for i in range(12):beam(rings[-1][i],rings[-1][(i+1)%12],.13,timber)
 for k in [-1.7,-.8,.2,1.15]:beam(tr((-.79,k,.48)),tr((.79,k,.48)),.18,timber)
 beam(tr((0,0,.12)),tr((0,0,3.2)),.14,wood)
 beam(tr((-.94,0,2.9)),tr((.94,0,2.9)),.09,timber)
 mesh('furled canvas',[tr((-.95,-.05,2.92)),tr((.95,-.05,2.92)),tr((.90,.18,2.62)),tr((-.88,.18,2.62))],[(0,1,2,3)],sail)
boat(-9,-25,-.16);boat(0,-25,.08);boat(9,-25,.18)
water=mat('cold blue sea',(.055,.21,.26),.32)
n=water.node_tree.nodes; l=water.node_tree.links;p=n.get('Principled BSDF');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=8;noise.inputs['Detail'].default_value=2; bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.19;bump.inputs['Distance'].default_value=.26;l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
box('sea',(0,0,-.11),(260,260,.2),water)
# Add scattered non-blocking sand pebbles and grass tufts for visual scale.
for i in range(195):
 t=random.choice(tiles)
 if t['wall'] or t.get('road') or t.get('tree') or t['ramp']>=0 or t['coast']:continue
 x,y,z=xyz(t);x+=random.uniform(-.95,.95);y+=random.uniform(-.95,.95)
 if t['r']>=6: continue
 h=random.uniform(.09,.26);cyl('grass tuft',(x,y,z+h/2),.10,h,random.choice(leaves),0,4)
# Lighting and orthographic tactical screenshot
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.render.resolution_x=1400;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.world.color=(.42,.46,.55)
bpy.ops.object.light_add(type='SUN',location=(0,0,20));sun=bpy.context.object;sun.rotation_euler=(math.radians(29),math.radians(-34),math.radians(-28));sun.data.energy=2.5;sun.data.angle=.12
bpy.ops.object.light_add(type='AREA',location=(0,-8,24));bpy.context.object.data.energy=1100;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=28
bpy.ops.object.camera_add(location=(30,-55,58));cam=bpy.context.object;cam.rotation_euler=(Vector((0,-2,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=71;scene.camera=cam
scene.view_settings.view_transform='AgX';scene.render.filepath=os.path.join(os.path.dirname(__file__),'ISLES-ch4-coast-preview.png');bpy.ops.render.render(write_still=True)
