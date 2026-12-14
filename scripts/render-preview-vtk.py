#!/usr/bin/env python3
"""Offline 3D preview renderer for environments without the Three.js toolchain.

The deliverable app itself is Three.js. This VTK script is a local rendering
fallback used only to produce the attached 15-second proof-of-concept preview.
"""
from __future__ import annotations
import math
import os
import random
import shutil
import subprocess
from pathlib import Path
import vtk

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs"
FRAMES = OUT / "_vtk_frames"
FPS = 8
DURATION = 15
WIDTH, HEIGHT = 960, 540


def color(hex_color: str):
    h = hex_color.lstrip('#')
    return tuple(int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))


def set_material(actor, hex_color, roughness=0.78, metallic=0.0, opacity=1.0):
    prop = actor.GetProperty()
    prop.SetColor(*color(hex_color))
    prop.SetOpacity(opacity)
    prop.SetInterpolationToPhong()
    prop.SetAmbient(0.22)
    prop.SetDiffuse(0.78)
    prop.SetSpecular(0.12 if metallic else 0.06)
    prop.SetSpecularPower(24 if roughness < 0.6 else 12)
    return actor


def add_box(parent, center, size, hex_color, orient=(0, 0, 0), opacity=1.0):
    src = vtk.vtkCubeSource()
    src.SetXLength(size[0]); src.SetYLength(size[1]); src.SetZLength(size[2])
    mapper = vtk.vtkPolyDataMapper(); mapper.SetInputConnection(src.GetOutputPort())
    actor = vtk.vtkActor(); actor.SetMapper(mapper)
    actor.SetPosition(*center); actor.SetOrientation(*orient)
    set_material(actor, hex_color, opacity=opacity)
    parent.AddPart(actor) if isinstance(parent, vtk.vtkAssembly) else parent.AddActor(actor)
    return actor


def add_sphere(parent, center, radius, hex_color, scale=(1, 1, 1), resolution=24):
    src = vtk.vtkSphereSource(); src.SetRadius(radius); src.SetThetaResolution(resolution); src.SetPhiResolution(max(12, resolution // 2))
    mapper = vtk.vtkPolyDataMapper(); mapper.SetInputConnection(src.GetOutputPort())
    actor = vtk.vtkActor(); actor.SetMapper(mapper); actor.SetPosition(*center); actor.SetScale(*scale)
    set_material(actor, hex_color)
    parent.AddPart(actor) if isinstance(parent, vtk.vtkAssembly) else parent.AddActor(actor)
    return actor


def add_rod(parent, start, end, radius, hex_color, sides=12):
    line = vtk.vtkLineSource(); line.SetPoint1(*start); line.SetPoint2(*end)
    tube = vtk.vtkTubeFilter(); tube.SetInputConnection(line.GetOutputPort()); tube.SetRadius(radius); tube.SetNumberOfSides(sides); tube.CappingOn()
    mapper = vtk.vtkPolyDataMapper(); mapper.SetInputConnection(tube.GetOutputPort())
    actor = vtk.vtkActor(); actor.SetMapper(mapper); set_material(actor, hex_color)
    parent.AddPart(actor) if isinstance(parent, vtk.vtkAssembly) else parent.AddActor(actor)
    return actor


def add_circle_tube(parent, center, radius, tube_radius, hex_color, plane='xy', steps=80):
    points = vtk.vtkPoints(); lines = vtk.vtkCellArray()
    for i in range(steps + 1):
        a = 2 * math.pi * i / steps
        if plane == 'xy': p = (center[0] + radius * math.cos(a), center[1] + radius * math.sin(a), center[2])
        else: p = (center[0] + radius * math.cos(a), center[1], center[2] + radius * math.sin(a))
        points.InsertNextPoint(*p)
    polyline = vtk.vtkPolyLine(); polyline.GetPointIds().SetNumberOfIds(steps + 1)
    for i in range(steps + 1): polyline.GetPointIds().SetId(i, i)
    lines.InsertNextCell(polyline)
    poly = vtk.vtkPolyData(); poly.SetPoints(points); poly.SetLines(lines)
    tube = vtk.vtkTubeFilter(); tube.SetInputData(poly); tube.SetRadius(tube_radius); tube.SetNumberOfSides(10); tube.CappingOn()
    mapper = vtk.vtkPolyDataMapper(); mapper.SetInputConnection(tube.GetOutputPort())
    actor = vtk.vtkActor(); actor.SetMapper(mapper); set_material(actor, hex_color)
    parent.AddPart(actor) if isinstance(parent, vtk.vtkAssembly) else parent.AddActor(actor)
    return actor


def add_window(renderer, x, y, z, flower=True):
    add_box(renderer, (x, y, z), (1.42, .18, 1.30), '#f5ead0')
    add_box(renderer, (x, y - .115, z), (1.12, .07, 1.03), '#354f59')
    add_box(renderer, (x, y - .16, z), (.075, .04, 1.03), '#f7efdc')
    add_box(renderer, (x, y - .16, z), (1.12, .04, .075), '#f7efdc')
    for side in (-1, 1):
        sx = x + side * .91
        add_box(renderer, (sx, y + .015, z), (.34, .15, 1.36), '#678c6b')
        for i in range(4):
            add_box(renderer, (sx, y - .075, z - .42 + i * .28), (.31, .17, .035), '#4f7758')
    if flower:
        add_box(renderer, (x, y - .27, z - .84), (1.35, .34, .22), '#b85b32')
        for i in range(3):
            fx = x - .30 + i * .30
            add_rod(renderer, (fx, y - .29, z - .75), (fx, y - .29, z - .48), .022, '#3e8548', 7)
            add_sphere(renderer, (fx, y - .30, z - .45), .085, '#d34d43', (1, 1, .82), 12)


def add_tree(renderer, x, y, height=5.2):
    add_rod(renderer, (x, y, 0), (x + .14, y, height * .78), .29, '#95603a')
    clusters = [(0, height*.75, 0, 1.35, '#3d8b48'), (-.8, height*.70, .2, 1.0, '#4d9b50'), (.72, height*.78, -.12, 1.1, '#347b42'), (.08, height*1.02, .1, 1.0, '#58a451')]
    for dx, z, dy, r, c in clusters:
        add_sphere(renderer, (x + dx, y + dy, z), r, c, (1.05, .95, .88), 20)


def add_neighbor(renderer, x, y, scale=.75):
    g = vtk.vtkAssembly(); g.SetPosition(x, y, 0); g.SetScale(scale, scale, scale)
    add_box(g, (0, 0, 2.55), (7.6, 5.6, 5.1), '#e7e2d4')
    add_box(g, (0, -1.45, 5.0), (8.0, 3.8, .28), '#b84f34', (32, 0, 0))
    add_box(g, (0, 1.45, 5.0), (8.0, 3.8, .28), '#b84f34', (-32, 0, 0))
    add_box(g, (-1.8, -2.85, 3.3), (1.05, .10, 1.15), '#f4ead4')
    add_box(g, (-1.8, -2.92, 3.3), (.84, .06, .94), '#405862')
    add_box(g, (1.7, -2.85, 3.3), (1.05, .10, 1.15), '#f4ead4')
    add_box(g, (1.7, -2.92, 3.3), (.84, .06, .94), '#405862')
    renderer.AddActor(g)
    return g


def create_walker(jacket='#1677e6', pants='#202d49', stilt='#d8a04b', scale=1.0):
    g = vtk.vtkAssembly(); g.SetScale(scale, scale, scale)
    stilt_pivots = []
    # Each wooden stilt is its own pivot so the feet can alternate in a gentle step cycle.
    for side in (-1, 1):
        x = side * .48
        pivot = vtk.vtkAssembly(); pivot.SetPosition(x, 0, 0)
        add_rod(pivot, (0, 0.08, .02), (side * .045, .05, 3.16), .072, stilt, 10)
        add_rod(pivot, (-.20, -.01, 2.72), (.20, -.01, 2.72), .052, stilt, 10)
        add_rod(pivot, (0, -.01, 2.72), (0, -.01, 3.15), .043, stilt, 10)
        add_box(pivot, (0, -.03, 3.19), (.48, .62, .23), '#26344d')
        add_box(pivot, (0, -.03, 3.08), (.49, .63, .07), '#e8e0cc')
        g.AddPart(pivot)
        add_rod(g, (x, .0, 3.34), (side * .25, .0, 3.94), .13, pants, 12)
        stilt_pivots.append(pivot)
    # Hoodie torso and hood.
    add_sphere(g, (0, .02, 4.45), .68, jacket, (.83, .55, 1.15), 28)
    add_sphere(g, (0, .23, 4.93), .42, '#1559b3' if jacket == '#1677e6' else '#744b32', (.92, .55, .7), 24)
    add_rod(g, (-.42, .02, 4.75), (-.75, -.02, 4.28), .17, jacket, 14)
    add_rod(g, (.42, .02, 4.75), (.75, -.02, 4.28), .17, jacket, 14)
    add_sphere(g, (-.78, -.03, 4.20), .16, '#f2c4b9', resolution=14)
    add_sphere(g, (.78, -.03, 4.20), .16, '#f2c4b9', resolution=14)
    add_box(g, (0, -.31, 4.98), (.62, .12, .11), '#1455a8' if jacket == '#1677e6' else '#744b32')
    # Smooth white head, back-facing to camera.
    add_sphere(g, (0, .03, 5.62), .57, '#fffdf8', (1, .98, 1.02), 32)
    return g, stilt_pivots


def build_scene():
    renderer = vtk.vtkRenderer()
    renderer.SetBackground(.69, .80, .83)
    renderer.SetBackground2(.93, .84, .67)
    renderer.SetGradientBackground(True)
    renderer.SetUseDepthPeeling(True)

    # Warm sun and cool sky fill.
    key = vtk.vtkLight(); key.SetLightTypeToSceneLight(); key.SetPosition(-10, -13, 20); key.SetFocalPoint(0, 0, 3); key.SetColor(1.0, .91, .76); key.SetIntensity(1.05); renderer.AddLight(key)
    fill = vtk.vtkLight(); fill.SetLightTypeToSceneLight(); fill.SetPosition(10, 7, 13); fill.SetFocalPoint(0, 0, 3); fill.SetColor(.70, .83, 1.0); fill.SetIntensity(.48); renderer.AddLight(fill)

    # Grass ground and pale walkway.
    add_box(renderer, (0, 0, -.13), (100, 100, .22), '#6ea449')
    add_box(renderer, (-1.8, -8.0, -.005), (3.2, 15, .05), '#b8a58c')

    # Main yellow house.
    add_box(renderer, (0, 0, 3.12), (13, 6.2, 6.24), '#f0d36e')
    add_box(renderer, (0, 0, .14), (13.2, 6.35, .24), '#b9b3a7')
    add_box(renderer, (0, -1.77, 6.9), (13.9, 4.55, .34), '#c65334', (32, 0, 0))
    add_box(renderer, (0, 1.77, 6.9), (13.9, 4.55, .34), '#c65334', (-32, 0, 0))
    for i in range(7):
        yy = -.12 - i * .62; zz = 8.1 - abs(yy) * .58
        add_box(renderer, (0, yy, zz), (13.55, .055, .075), '#e17749' if i % 2 == 0 else '#a9442e', (32, 0, 0))
        yy2 = .12 + i * .62; zz2 = 8.1 - abs(yy2) * .58
        add_box(renderer, (0, yy2, zz2), (13.55, .055, .075), '#a9442e' if i % 2 == 0 else '#e17749', (-32, 0, 0))
    add_rod(renderer, (-6.8, 0, 8.14), (6.8, 0, 8.14), .13, '#a9442e')

    # Front facade windows, shutters and flower boxes.
    for x, z, flower in [(-3.25, 4.5, True), (0, 4.5, False), (3.25, 4.5, True), (-2.25, 1.55, True), (2.25, 1.55, True)]:
        add_window(renderer, x, -3.18, z, flower)

    # Main door and tiny porch/balcony.
    add_box(renderer, (-5.2, -3.24, 1.65), (1.45, .20, 2.65), '#214d45')
    add_box(renderer, (-4.72, -3.37, 1.55), (.11, .07, .11), '#d6b45e')
    add_box(renderer, (-5.1, -4.0, 2.75), (2.25, 1.12, .18), '#9d6b43')
    for x in (-6.05, -4.15): add_rod(renderer, (x, -4.0, 2.72), (x, -4.0, 1.35), .045, '#35423b')
    add_box(renderer, (-4.2, -3.4, 4.35), (.65, .18, .40), '#d9432e')

    # Dormers on the roof.
    for x in (-3.5, 3.5):
        add_box(renderer, (x, -2.45, 7.22), (1.1, .78, 1.15), '#f0d36e')
        add_box(renderer, (x, -2.52, 7.87), (1.35, 1.05, .18), '#c65334', (22, 0, 0))
        add_box(renderer, (x, -2.91, 7.32), (.78, .12, .82), '#f5ead0')
        add_box(renderer, (x, -3.0, 7.32), (.59, .06, .64), '#405762')
        add_box(renderer, (x, -3.05, 7.32), (.06, .04, .65), '#f5ead0')
        add_box(renderer, (x, -3.05, 7.32), (.62, .04, .06), '#f5ead0')

    # Resident peeking out from the upper middle window.
    add_sphere(renderer, (0, -3.58, 5.06), .27, '#fff0df', resolution=20)
    add_sphere(renderer, (0, -3.57, 5.20), .28, '#382e39', (1.02, .55, .56), 18)
    add_box(renderer, (0, -3.57, 4.68), (.55, .16, .48), '#b94f60')
    add_sphere(renderer, (-.18, -3.69, 5.06), .045, '#29232a', resolution=10)
    add_sphere(renderer, (.18, -3.69, 5.06), .045, '#29232a', resolution=10)

    # Spinning red rooftop rotor on a short mast.
    rotor = vtk.vtkAssembly(); rotor.SetPosition(3.45, -.05, 8.35)
    add_rod(renderer, (3.45, -.05, 8.1), (3.45, -.05, 9.18), .075, '#63523d')
    add_circle_tube(rotor, (0, 0, 0), 1.28, .075, '#e04d3a', 'xy')
    for i in range(8):
        a = 2 * math.pi * i / 8
        add_rod(rotor, (0, 0, 0), (1.23 * math.cos(a), 1.23 * math.sin(a), 0), .035, '#e04d3a', 8)
    add_sphere(rotor, (0, 0, 0), .16, '#55493d', resolution=16)
    renderer.AddActor(rotor)

    # Neighbor houses and trees frame the central house.
    add_neighbor(renderer, -10.5, 1.8, .78)
    add_neighbor(renderer, 10.8, 2.5, .70)
    add_tree(renderer, 8.3, -4.8, 5.8)
    add_tree(renderer, -9.2, -3.0, 4.7)

    # Main blue walker and smaller second walker.
    main, main_pivots = create_walker('#1677e6', '#202d49', '#d8a04b', 1.0)
    main.SetPosition(-.55, -8.0, 0)
    renderer.AddActor(main)
    second, second_pivots = create_walker('#90613f', '#263b5a', '#c99148', .82)
    second.SetPosition(5.45, -7.3, 0)
    renderer.AddActor(second)

    # Soft oval contact shadows beneath the stilts.
    for x, y in [(-1.0, -8.0), (-.05, -8.0), (5.0, -7.3), (5.9, -7.3)]:
        shadow = vtk.vtkRegularPolygonSource(); shadow.SetNumberOfSides(40); shadow.SetRadius(.55); shadow.SetCenter(x, y, .006); shadow.GeneratePolygonOn()
        mapper = vtk.vtkPolyDataMapper(); mapper.SetInputConnection(shadow.GetOutputPort())
        actor = vtk.vtkActor(); actor.SetMapper(mapper); actor.SetScale(1.25, .7, 1); set_material(actor, '#31472a', opacity=.16); renderer.AddActor(actor)

    camera = vtk.vtkCamera()
    camera.SetPosition(7.0, -24.5, 12.0)
    camera.SetFocalPoint(0, -1.0, 4.0)
    camera.SetViewUp(0, 0, 1)
    camera.SetViewAngle(37)
    renderer.SetActiveCamera(camera)
    return renderer, camera, main, second, rotor, main_pivots, second_pivots


def ease(p): return p * p * (3 - 2 * p)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    if FRAMES.exists(): shutil.rmtree(FRAMES)
    FRAMES.mkdir(parents=True)

    renderer, camera, main_walker, second_walker, rotor, main_pivots, second_pivots = build_scene()
    window = vtk.vtkRenderWindow(); window.SetOffScreenRendering(1); window.SetSize(WIDTH, HEIGHT); window.SetMultiSamples(0); window.AddRenderer(renderer); window.SetWindowName('3D Stickman Studio Preview')
    window.Render()
    capture = vtk.vtkWindowToImageFilter(); capture.SetInput(window); capture.SetInputBufferTypeToRGB(); capture.ReadFrontBufferOff()
    writer = vtk.vtkPNGWriter(); writer.SetInputConnection(capture.GetOutputPort())

    start_cam = (7.0, -24.5, 12.0); end_cam = (5.8, -21.4, 10.5)
    start_focal = (0.0, -1.0, 4.0); end_focal = (0.4, -1.2, 4.05)
    total = FPS * DURATION
    for frame in range(total):
        t = frame / FPS
        p = ease(t / DURATION)
        camera.SetPosition(*[a + (b - a) * p for a, b in zip(start_cam, end_cam)])
        camera.SetFocalPoint(*[a + (b - a) * p for a, b in zip(start_focal, end_focal)])
        main_walker.SetPosition(-.55 + .12 * math.sin(t * 1.25), -8.0 + .85 * p, .025 * abs(math.sin(t * 2.5)))
        main_walker.SetOrientation(0, 0, 2.5 * math.sin(t * 1.1))
        for i, pivot in enumerate(main_pivots):
            phase = t * 3.1 + i * math.pi
            pivot.SetOrientation(5.0 * math.sin(phase), 0, 1.5 * math.cos(phase))
        second_walker.SetPosition(5.45, -7.3 + .15 * math.sin(t * .7), .02 * abs(math.sin(t * 2.1 + 1)))
        second_walker.SetOrientation(0, 0, -7 + 4 * math.sin(t * .8))
        for i, pivot in enumerate(second_pivots):
            pivot.SetOrientation(3.5 * math.sin(t * 2.6 + i * math.pi + 1), 0, 0)
        rotor.SetOrientation(0, 0, t * 38.0)
        window.Render()
        capture.Modified(); capture.Update()
        writer.SetFileName(str(FRAMES / f'frame_{frame:05d}.png')); writer.Write()
        if frame % 60 == 0: print(f'Rendered {frame}/{total} frames', flush=True)
        if frame == 150:
            writer.SetFileName(str(OUT / 'preview-frame.png')); writer.Write()

    output = OUT / 'stickman-stilt-walker-threejs-preview.mp4'
    cmd = ['ffmpeg', '-y', '-framerate', str(FPS), '-i', str(FRAMES / 'frame_%05d.png'), '-vf', 'fps=24', '-r', '24', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(output)]
    subprocess.run(cmd, check=True)
    shutil.rmtree(FRAMES, ignore_errors=True)
    print(f'Created {output}', flush=True)


if __name__ == '__main__': main()
