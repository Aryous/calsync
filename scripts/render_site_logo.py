"""Build calsync's glass mark in a fresh headless Blender 5.1 scene.

Run from a dedicated output directory. Use --factory-startup to avoid loading an open scene.
LAYER=mark SIZE=1350 SAMPLES=25 OUT=mark.png blender -b --factory-startup --offline-mode -P render_site_logo.py
LAYER=orb SIZE=450 SAMPLES=35 OUT=orb.png blender -b --factory-startup --offline-mode -P render_site_logo.py
cwebp -q 95 -m 6 -alpha_q 98 mark.png -o mark.webp
cwebp -q 95 -m 6 -alpha_q 98 orb.png -o orb.webp
"""

import math
import os
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Euler, Vector

if not bpy.app.background:
    raise RuntimeError("Run with Blender in background mode.")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", 6))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 10
scene.cycles.glossy_bounces = 7
scene.cycles.diffuse_bounces = 2
scene.cycles.sample_clamp_indirect = 30
scene.cycles.transparent_max_bounces = 16
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = scene.render.resolution_y = int(os.getenv("SIZE", 550))
scene.render.resolution_percentage = 100
scene.render.filepath = os.getenv("OUT", "flow-sculpture.png")
world = bpy.data.worlds.new("Gallery")
scene.world = world
if world.node_tree is None:
    world.use_nodes = True
tree = world.node_tree
bg = tree.nodes.get("Background")
env = tree.nodes.new("ShaderNodeTexEnvironment")
w, h = 1536, 768
env.image = bpy.data.images.new("Light rig", width=w, height=h, float_buffer=True)
a, e = np.meshgrid(np.linspace(-pi, pi, w), np.linspace(-pi / 2, pi / 2, h))
a += 1.64
x = np.cos(a) * np.cos(e)
y = np.sin(a) * np.cos(e)
z = np.sin(e)


def panel(pos, r1, r2, amt, edge=6, twist=0):
    p = Vector(pos).normalized()
    f = Vector((0, 1, 0)).cross(p).normalized()
    g = p.cross(f).normalized()
    u = f * cos(twist) + g * sin(twist)
    v = g * cos(twist) - f * sin(twist)

    def dot(t):
        return x * t.x + y * t.y + z * t.z

    return (
        np.exp(-np.power(np.abs(dot(u) / r1), edge) - np.power(np.abs(dot(v) / r2), edge))
        * (dot(p) > 0)
        * amt
    )


c = (0.24 + 0.74 * np.abs(z) ** 4) * (0.58 + y * 0.40)
c += panel((-1, 1, 1.1), 0.64, 0.15, 3, 12, -0.14)
c += panel((1, 0.15, 1), 0.095, 0.85, 4, 18, -0.25)
c += panel((0, 1, -0.8), 0.85, 0.25, 3.5, 10, 0.15)
c += panel((0.1, -0.82, -1), 0.92, 0.27, 2, 8, -0.2)
c += panel((-0.85, -0.45, 0.2), 0.055, 0.98, 6, 20, 0.15)
c += panel((0, 0.18, -1), 0.8, 0.57, 0.4, 8)
c += panel((0.25, -1, 0.36), 0.95, 0.035, 3, 10, -0.2)
c += panel((-0.35, 0.29, 1), 0.59, 0.021, 6, 14, 0.89)
c += panel((-0.34, 0.92, 0.6), 0.48, 0.125, 2.6, 12, 0.6)
c += panel((0.38, 0.5, 1), 0.44, 0.017, 4, 14, -0.18)
c += panel((-0.47, -0.17, 1), 0.12, 0.71, 1.8, 8, -0.36)
color = np.stack([c * 0.92, c * 0.98, c * 1.10, np.ones_like(c)], axis=-1)
env.image.pixels.foreach_set(color.astype("f").ravel())
tree.links.new(env.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 0.9
bpy.ops.object.camera_add(location=(0, 0, 160))
cam = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 82
cam.data.clip_end = 500
scene.camera = cam


def mat(name, inks, weight=0.91):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    t = m.node_tree

    def node(n):
        return t.nodes.new("ShaderNode" + n)

    def link(a, b):
        t.links.new(a, b)

    b = t.nodes.get("Principled BSDF")
    p = node("TexCoord")
    xyz = node("SeparateXYZ")
    link(p.outputs["Generated"], xyz.inputs[0])
    grad = node("ValToRGB")
    r = grad.color_ramp
    r.elements.remove(r.elements[1])
    for i, (pos, col) in enumerate(inks):
        v = r.elements.new(pos) if i else r.elements[0]
        v.position = pos
        v.color = (*col, 1)
    link(xyz.outputs["Y"], grad.inputs[0])
    link(grad.outputs[0], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 0.08
    b.inputs["Roughness"].default_value = 0.061
    b.inputs["IOR"].default_value = 1.455
    b.inputs["Transmission Weight"].default_value = weight
    b.inputs["Coat Weight"].default_value = 0.25
    b.inputs["Coat Roughness"].default_value = 0.049
    b.inputs["Emission Strength"].default_value = 0.08
    link(grad.outputs[0], b.inputs["Emission Color"])
    return m


top = mat(
    "Cerulean",
    [
        (0, (0.016, 0.009, 0.35)),
        (0.28, (0.009, 0.014, 0.61)),
        (0.53, (0.014, 0.055, 0.8)),
        (0.84, (0.015, 0.275, 1)),
        (1, (0.13, 0.72, 1)),
    ],
    0.89,
)
bottom = mat(
    "Lapis",
    [
        (0, (0.041, 0.004, 0.57)),
        (0.16, (0.044, 0.005, 0.94)),
        (0.53, (0.02, 0.10, 0.98)),
        (1, (0.14, 0.77, 1)),
    ],
    0.91,
)
aquamarine = mat(
    "Aqua",
    [(0, (0.004, 0.14, 0.75)), (0.3, (0.008, 0.58, 0.89)), (0.65, (0.004, 0.85, 0.75)), (1, (0.34, 1, 1))],
    0.6,
)


def point(x, y, z=0):
    # Control points use the 100 x 100 coordinate system of docs/images/logo.svg.
    return Vector((x - 50, 50 - y, z))


angle = Euler((radians(-20), radians(-22), radians(10)), "XYZ").to_matrix()


def sample(paths):
    a = []
    for p in paths:
        n, p0, p1, p2, p3 = p
        for i in range(n):
            t = i / n
            v = 1 - t
            a.append(
                point(*p0) * v**3
                + point(*p1) * (3 * t * v * v)
                + point(*p2) * (3 * t * t * v)
                + point(*p3) * t**3
            )
    a.append(point(*p3))
    return a


def ribbon(outer, inner, m, side, depth, exponent=0.58):
    """Sweep a rounded cross-section between two matching runs of cubic Béziers."""
    a = sample(outer)
    b = sample(inner)
    verts = []
    faces = []
    count = 96

    def signed(t):
        return math.copysign(abs(t) ** exponent, t)

    for i, (f, g) in enumerate(zip(a, b, strict=True)):
        t = i / (len(a) - 1)
        center = (f + g) / 2
        span = (f - g) / 2
        z0 = depth(t) + 1.05 * sin(2 * pi * t)
        radius = 6.45 * min(1, (max(0.0001, span.length) / 8.5) ** 0.68)
        for k in range(count):
            q = 2 * pi * k / count
            p = center + span * signed(cos(q))
            p.z = z0 + radius * signed(sin(q))
            verts.append(angle @ p)
            if i:
                j = (i - 1) * count + k
                h = (i - 1) * count + (k + 1) % count
                face = (j, h, h + count, j + count)
                faces.append(face if side else tuple(reversed(face)))
    mesh = bpy.data.meshes.new(m.name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(m.name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(m)
    for p in mesh.polygons:
        p.use_smooth = True
    sub = obj.modifiers.new("Polish", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    return obj


ribbon(
    [
        (38, (39, 65), (27, 64), (17, 60), (17, 51)),
        (88, (17, 51), (17, 32), (31, 18), (52, 18)),
        (29, (52, 18), (56, 18), (60, 18), (64, 18)),
        (56, (64, 18), (71, 18), (80, 18), (83, 18.25)),
    ],
    [
        (38, (39, 65), (35, 62), (33, 58), (33, 53)),
        (88, (33, 53), (33, 43), (41, 36), (51, 36)),
        (29, (51, 36), (55, 36), (60, 36), (64, 36)),
        (56, (64, 36), (75, 36), (77, 28), (83, 18.25)),
    ],
    top,
    True,
    lambda t: 3.8 * math.exp(-(((t - 0.10) / 0.25) ** 2)) + 3 * t,
)
ribbon(
    [
        (96, (17, 51), (17, 69), (30, 82), (49, 82)),
        (30, (49, 82), (53, 82), (57, 82), (61, 82)),
        (56, (61, 82), (74, 82), (77, 71), (81, 64.25)),
    ],
    [
        (96, (17, 51), (23, 59), (34, 64), (49, 64)),
        (30, (49, 64), (53, 64), (57, 64), (61, 64)),
        (56, (61, 64), (68, 64), (79, 64), (81, 64.25)),
    ],
    bottom,
    False,
    lambda t: -7 + 8 * t,
)
bpy.ops.mesh.primitive_uv_sphere_add(
    segments=128, ring_count=64, radius=8.8, location=angle @ point(63, 50, 4)
)
orb = bpy.context.object
orb.data.materials.append(aquamarine)
for p in orb.data.polygons:
    p.use_smooth = True
# Project the sphere centre into the mark image. These ratios locate the
# independently rendered orb in the hero at rest (left and top in CSS).
print("Orb center", 0.5 + orb.location.x / 82, 0.5 - orb.location.y / 82)
if os.getenv("LAYER") == "orb":
    for obj in scene.objects:
        if obj.type == "MESH" and obj != orb:
            obj.hide_render = True
    orb.location = (0, 0, 0)
    cam.data.ortho_scale = 18
if os.getenv("LAYER") == "mark":
    orb.hide_render = True
bpy.ops.render.render(write_still=True)
