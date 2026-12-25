import bpy, numpy as np, sys, math
n=int(sys.argv[1]); m=int(sys.argv[2]); px=int(sys.argv[3]); out=sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; z=np.load('malla.npz'); me=bpy.data.meshes.new('m'); me.from_pydata(z['v'].tolist(),[],z['f'][:,::-1].tolist()); me.update(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new('m',me); S.collection.objects.link(o)
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
M=bpy.data.materials.new('p'); M.use_nodes=True; N=M.node_tree.nodes; L=M.node_tree.links; B=N['Principled BSDF']
g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); mp.vector_type='POINT'; mp.inputs['Scale'].default_value=(100/390,100/500,1); mp.inputs['Location'].default_value=(15/390,1-35/500,0); L.new(g.outputs['Position'],mp.inputs['Vector'])
def im(f,cs):
    t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(__import__('os').path.abspath(f)); t.image.colorspace_settings.name=cs; t.interpolation='Cubic'; t.extension='EXTEND'; L.new(mp.outputs['Vector'],t.inputs['Vector']); return t
c=im(f'piel{n}.png','sRGB'); a=im('alto.png','Non-Color'); bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=1; bu.inputs['Distance'].default_value=.042; L.new(a.outputs['Color'],bu.inputs['Height']); L.new(bu.outputs['Normal'],B.inputs['Normal']); L.new(c.outputs['Color'],B.inputs['Base Color'])
B.inputs['Subsurface Weight'].default_value=.45 if n<3 else .25; B.inputs['Subsurface Radius'].default_value=(1,.32,.18); B.inputs['Subsurface Scale'].default_value=.07; B.inputs['Roughness'].default_value=.5 if n<3 else .44; B.inputs['Specular IOR Level'].default_value=.42; me.materials.append(M)
def lz(loc,e,sz,col=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=sz; l.color=col; b=bpy.data.objects.new('l',l); b.location=loc; from mathutils import Vector; b.rotation_euler=(Vector((1.8,-2.2,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(b)
lz((-3.2,2.6,4.2),420,1.7,(1,.965,.92)); lz((6.6,-1.6,4.2),95,4.5,(.92,.96,1)); lz((2.5,5.2,1.2),70,2.2)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.97,.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=.36
ca=bpy.data.cameras.new('c'); ca.type='ORTHO'; ca.ortho_scale=4.8; co=bpy.data.objects.new('c',ca); co.location=(1.82,-2.14,8); S.collection.objects.link(co); S.camera=co
S.render.engine='CYCLES'; S.cycles.samples=m; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.render.film_transparent=True; S.render.resolution_x=px; S.render.resolution_y=round(px*480/380); S.view_settings.view_transform='Standard'; S.render.threads_mode='FIXED'; S.render.threads=2; S.render.filepath=out; S.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(write_still=True)
