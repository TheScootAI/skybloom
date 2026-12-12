"""Generate the original Skybloom cast and set in Blender 4.3 from the repository root.
blender -b -t 4 --factory-startup --python-exit-code 1 -P art/grove.py
npx --yes gltfpack@1.3.0 -i dist/grove.glb -o public/grove.glb -kn -kv -cc -ce ext -vpf
"""

import bpy, bmesh, math, random
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector as V, Euler
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path.cwd() / "dist"
out.mkdir(exist_ok=True)
rng = random.Random(6384)
rand = rng.uniform
pick = rng.choice
coords, faces, colors = [], [], []


def rgb(col):
    if not isinstance(col, str):
        return col
    return V(tuple((int(col[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)))


def vert(p, c):
    # Work in the game's Y-up basis. Blender uses Z up.
    x, y, z = p
    coords.append((x, -z, y))
    colors.append(rgb(c))
    return len(coords) - 1


def finish(name, ao=0.38, reach=0.72):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(coords, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for f in mesh.polygons:
        f.use_smooth = True
    # Bake short-range ambient occlusion into the vertex paint.
    paint = mesh.color_attributes.new(name="Paint", type="FLOAT_COLOR", domain="POINT")
    mesh.color_attributes.active_color = paint
    bvh = BVHTree.FromPolygons(coords, faces)
    rays = []
    for j in range(16):
        z = (j + 0.5) / 8 - 1
        r = sqrt(1 - z * z)
        rays.append(V((r * sin(j * 2.4), r * cos(j * 2.4), z)))
    for i, v in enumerate(mesh.vertices):
        n = v.normal
        p = v.co + n * 0.008
        acc = 0
        for d in rays:
            dot = d.dot(n)
            if dot <= 0:
                continue
            hit = bvh.ray_cast(p, d, reach)[3]
            if hit is not None:
                acc += dot * (1 - hit / reach)
        f = max(0.38, 1 - ao * acc / 4)
        color = colors[i]
        paint.data[i].color = (color.x * f, color.y * f, color.z * (0.12 + 0.88 * f), 1)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    print(name, len(coords), len(faces), flush=True)
    coords.clear()
    faces.clear()
    colors.clear()


def surface(rows, n, fn, closed=True):
    base = len(coords)
    for j in range(rows):
        for i in range(n):
            vert(*fn(j, i * tau / n))
    for j in range(rows - 1):
        for i in range(n if closed else n - 1):
            a = base + j * n + i
            b = base + j * n + (i + 1) % n
            faces.append((a, a + n, b + n, b))


def spin(x, z, profile, n=16, wave=0):
    # Rows are height, radius, color, lateral offset, depth, depth offset.
    def row(j, a):
        y, r, c, *args = profile[j]
        dx, dz, oz = (args + [0, 1, 0])[:3] if not args else (args + [1, 0])[:3]
        r *= 1 + wave * 0.34 * sin(a * 5)
        return (
            x + dx + r * cos(a),
            y + wave * r * (sin(a * 3 + 0.5) + 0.4 * cos(a * 5)),
            z + oz + r * dz * sin(a),
        ), c

    surface(len(profile), n, row)


def ball(p, size, c, n=8, h=5, rough=0):
    x, y, z = p
    u, v, w = size if isinstance(size, tuple) else (size,) * 3

    def row(j, a):
        b = pi * (j / h - 0.5)
        m = 1 + rough * (
            0.5 * sin(3 * a + 2 * b) + 0.25 * sin(5 * a - 4 * b) + 0.25 * cos(8 * a + b)
        ) * cos(b)
        return (
            x + u * cos(a) * cos(b) * m,
            y + v * sin(b) * m,
            z + w * sin(a) * cos(b) * m,
        ), rgb(c) * (0.79 + 0.25 * sin(b))

    surface(h + 1, n, row)


def stem(nodes, c, n=7):
    points = [V(v[:3]) for v in nodes]
    axes = []
    x = V((1, 0, 0))
    for j, p in enumerate(points):
        d = (points[min(len(nodes) - 1, j + 1)] - points[max(j - 1, 0)]).normalized()
        if abs(d.dot(x)) > 0.98:
            x = V((0, 0, 1))
        z = x.cross(d).normalized()
        x = d.cross(z)
        axes.append((x, z))

    def row(j, a):
        x, z = axes[j]
        return points[j] + (x * cos(a) + z * sin(a)) * nodes[j][3], rgb(c) * (
            0.88 + 0.12 * cos(3 * a)
        )

    surface(len(points), n, row)


def rod(a, b, r, c, n=7):
    stem([(*a, r), (*b, r)], c, n)


def leaf(p, d, width, c, arch=0.15):
    p = V(p)
    d = V(d)
    side = d.cross(V((0, 1, 0.28))).normalized() * width
    mid = p + d * 0.48 + V((0, arch, 0))
    col = rgb(c)
    a = vert(p, col * 0.49)
    b = vert(mid + side, col * 0.8)
    t = vert(p + d, col * 1.18)
    f = vert(mid - side, col * 0.87)
    m = vert(mid + V((0, width * 0.48, 0)), col)
    faces.extend([(a, b, m), (b, t, m), (t, f, m), (f, a, m), (a, f, t, b)])


def flower(p, r, c, count=7, tilt=0.45):
    x, y, z = p
    for j in range(count):
        a = j * tau / count
        leaf(
            (x, y, z),
            (cos(a) * r, r * (sin(a) * tilt + 0.21), -sin(a) * r * sqrt(1 - tilt**2)),
            r * 0.29,
            c,
            r * 0.12,
        )
    ball((x, y + r * 0.19, z + r * 0.12), r * 0.31, "ffb526", 7, 4)


def box(p, s, c, rot=0):
    x, y, z = p
    w, h, d = s
    i = len(coords)
    for dz in [-1, 1]:
        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            vert(
                (
                    x + a * w * 0.5 * cos(rot) - b * h * 0.5 * sin(rot),
                    y + a * w * 0.5 * sin(rot) + b * h * 0.5 * cos(rot),
                    z + dz * d * 0.5,
                ),
                c,
            )
    for face in [
        (0, 1, 2, 3),
        (4, 7, 6, 5),
        (0, 4, 5, 1),
        (2, 6, 7, 3),
        (1, 5, 6, 2),
        (3, 7, 4, 0),
    ]:
        faces.append(tuple(i + j for j in face))


gold = "ffbb25"
sun = "fff196"
brown = "844329"
bark = "5d3130"
ivory = "fff0cf"
teal = "088a92"
pine = "06485d"


def guardian():
    for s in (-1, 1):
        x = 0.195 * s
        ball((x, 0.15, 0.06), (0.15, 0.15, 0.24), bark)
        spin(
            x,
            0,
            [
                (0.12, 0.125, bark),
                (0.37, 0.14, brown),
                (0.39, 0.17, "bc6c35"),
                (0.44, 0.16, "77412c"),
                (0.48, 0.11, ivory),
            ],
            10,
        )
        ball((x, 0.27, 0.145), 0.047, gold)
    spin(
        0,
        0,
        [
            (0.3, 0.08, pine),
            (0.35, 0.48, pine),
            (0.38, 0.52, gold),
            (0.42, 0.51, "ffe684"),
            (0.45, 0.49, teal),
            (0.64, 0.38, teal),
            (0.95, 0.34, pine),
        ],
        24,
        0.096,
    )

    # Scalloped travelling cape and a forked silk scarf.
    def cape(j, a):
        t = j / 8
        x = a * 18 / pi / 17 - 1
        return (
            (0.33 + 0.46 * t) * x - 0.23 * t * t,
            1.02 - 0.67 * t + 0.105 * t * sin(8 * x),
            -0.15 - t * 0.84 * (1 - x * x * 0.7) + 0.084 * sin(x * 11) * t,
        ), [pine, teal, teal, teal, teal, teal, teal, gold, pine][j]

    surface(9, 18, cape, False)
    for j in range(2):
        pts = []
        for i in range(12):
            t = i / 11
            pts.append(
                (
                    -0.19 - t * (1.37 - 0.56 * j),
                    1.07 + 0.22 * sin(t * 7 + j * 2) - 0.03 * t,
                    -0.22 - t * (1 + 0.33 * j),
                    0.112 - 0.031 * t,
                )
            )
        stem(pts, gold if j else "ffda48", 6)
    for s in (-1, 1):
        ball((s * 0.4, 0.86, 0.06), (0.19, 0.21, 0.2), ivory)
        rod((s * 0.42, 0.86, 0), (s * 0.59, 0.79, 0.25), 0.11, brown)
        ball((s * 0.59, 0.8, 0.25), 0.122, "ffc189")
    ball((0, 0.99, 0), (0.51, 0.16, 0.46), gold, 14, 6)
    ball((0, 1.36, 0), (0.55, 0.5, 0.5), "6c362b", 16, 9)
    ball((0, 1.28, 0.22), (0.445, 0.4, 0.386), "ffc694", 14, 8)
    for s in (-1, 1):
        ball((s * 0.17, 1.29, 0.571), (0.048, 0.085, 0.04), "281d33")
        ball((s * 0.153, 1.32, 0.601), 0.018, "fffafa", 5, 3)
        ball((s * 0.27, 1.215, 0.532), (0.067, 0.035, 0.017), "ef855c")
    for i in range(13):
        a = i * 4.91 / 12 + 0.69
        ball(
            (0.475 * sin(a), 1.23 + 0.05 * sin(i * 2), 0.44 * cos(a)),
            (0.142, 0.24, 0.142),
            pick(["71322a", "9e492a", "b05c35"]),
            8,
            5,
            0.12,
        )
    box((0, 0.82, -0.53), (0.56, 0.52, 0.29), "884021")
    box((0, 0.93, -0.68), (0.59, 0.21, 0.075), "c47838")
    for x in [-0.15, 0.15]:
        box((x, 0.83, -0.73), (0.072, 0.35, 0.03), bark)
        box((x, 0.82, -0.75), (0.087, 0.084, 0.025), gold)
    rod((-0.34, 0.57, -0.66), (0.34, 0.57, -0.66), 0.086, "ffdfa2", 12)
    # Soft bent crown, rolled edge and gold hat ribbon.
    spin(
        0,
        0,
        [
            (1.53, 0.03, pine),
            (1.54, 0.8, pine),
            (1.55, 1, pine),
            (1.59, 1.035, "3da9a0"),
            (1.62, 0.99, teal),
            (1.65, 0.69, "087078"),
            (1.66, 0.59, pine),
        ],
        36,
        0.088,
    )
    spin(
        0,
        0,
        [
            (1.55, 0.62, pine),
            (1.72, 0.586, "085563"),
            (1.75, 0.605, "d8870b"),
            (1.88, 0.556, "ffcf28", -0.042),
            (1.91, 0.55, "ffec6c", -0.053),
            (1.925, 0.533, pine, -0.055),
            (2.06, 0.481, "058087", -0.11),
            (2.245, 0.414, teal, -0.205),
            (2.39, 0.302, "18a69a", -0.345),
            (2.46, 0.17, teal, -0.455),
            (2.48, 0.035, teal, -0.5),
        ],
        26,
        0.043,
    )
    stem(
        [
            (-0.36, 2.28, 0, 0.255),
            (-0.58, 2.31, 0, 0.182),
            (-0.77, 2.23, -0.03, 0.129),
            (-0.93, 2.03, -0.02, 0.063),
            (-1, 2.0, 0, 0.014),
        ],
        teal,
        13,
    )
    ball((-0.99, 1.975, 0), 0.069, gold)
    rod((-0.17, 2.3, 0), (-0.1, 2.66, 0.018), 0.025, "509138")
    for s in [-1, 1]:
        leaf((-0.11, 2.59, 0), (s * 0.29, 0.16, 0.03), 0.102, "a9d435", 0.07)
        for a in [0.42, 2.48]:
            x = 0.55 * sin(a) * s
            z = 0.55 * cos(a)
            flower((x - 0.04, 1.95, z), 0.219, ivory, 7, 0.55)
    for s in [-1, 1]:
        x = s * 0.33
        leaf((x, 1.95, -0.49), (0.24 * s, 0.11, -0.13), 0.082, "aece36", 0.086)
        flower((x, 1.97, -0.49), 0.149, ivory, 6, 0.29)
    # Twisting vine and sunflower focus.
    stem(
        [
            (0.52, 0.04, 0.27, 0.034),
            (0.6, 0.93, 0.24, 0.057),
            (1.09, 1.37, 0.21, 0.066),
            (1.01, 1.64, 0.14, 0.054),
            (1.29, 1.97, 0.12, 0.069),
        ],
        brown,
        9,
    )
    for i in range(6):
        leaf(
            (0.99 + 0.059 * i, 1.23 + 0.103 * i, 0.17),
            (0.23 * (-1) ** i, 0.14, 0.12),
            0.072,
            "84b937",
            0.04,
        )
    flower((1.32, 2.02, 0.11), 0.437, "f18d09", 12, 0.11)
    flower((1.32, 2.09, 0.11), 0.36, "ffde32", 10, 0.17)
    ball((1.32, 2.18, 0.11), 0.182, "ffa012", 10, 6)
    ball((1.26, 2.31, 0.12), 0.096, "fff799")
    finish("Guardian", 0.45, 0.36)


guardian()


def tree():
    stem(
        [
            (0, -0.12, 0, 0.67),
            (-0.22, 0.5, 0, 0.47),
            (-0.17, 1.2, 0.08, 0.35),
            (0.17, 1.9, 0.04, 0.31),
            (0.25, 2.52, 0, 0.22),
            (-0.2, 3.5, 0, 0.14),
        ],
        "834332",
        12,
    )
    for i in range(7):
        a = i * 2.4
        x, z = cos(a), sin(a)
        stem(
            [
                (x * 1.37, 0, z, 0.038),
                (x * 0.64, 0.18, z * 0.5, 0.19),
                (-0.12, 0.83, 0, 0.27),
            ],
            brown,
        )
        stem(
            [
                (-0.08, 1.15 + 0.2 * (i % 4), 0, 0.21),
                (x * 0.69, 1.75 + 0.11 * i, z * 0.56, 0.185),
                (x * 1.38, 2.15 + 0.11 * i, z * 1.16, 0.115),
                (x * 1.79, 2.86 + 0.12 * i, z * 1.44, 0.064),
            ],
            "713833",
        )
    # Crown clusters with broad color planes and tapered sunlit leaf fans.
    for j in range(14):
        a = j * 2.4
        rad = 1.54 if j < 8 else 0.95 if j < 13 else 0.14
        x, z = cos(a) * rad, sin(a) * rad
        y = (
            2.61
            + 0.22 * sin(j * 13)
            + (0.95 if j >= 8 else 0)
            + (0.65 if j == 13 else 0)
        )
        palette = ["117052", "257e42", "358c40", "57a536", "94c831", "c0e546", "e1f675"]
        level = 0 if j < 8 else 1 if j < 13 else 2
        ball((x, y, z), (1.18, 0.86, 1.09), palette[level], 10, 6, 0.19)
        for l in range(9):
            b = l * 2.4
            h = rand(0.04, 0.93)
            r = sqrt(1 - h * h)
            dx, dz = cos(b) * r, sin(b) * r
            bx = x + dx * 0.89
            by = y + h * 0.71
            bz = z + dz * 0.81
            tone = min(5, level + int(h * 2) + 1)
            ball((bx, by, bz), (0.57, 0.39, 0.49), palette[tone], 7, 4, 0.25)
            for i in range(6):
                d = b + rand(-1.7, 1.7)
                leaf(
                    (bx + 0.21 * cos(d), by + 0.31, bz + 0.21 * sin(d)),
                    (0.43 * cos(d), rand(-0.21, 0.16), 0.39 * sin(d)),
                    rand(0.064, 0.124),
                    palette[tone + pick([0, 0, 1])],
                    0.14,
                )
        for i in range(6):
            a = i * 1.047 + rand(0, 0.5)
            leaf(
                (x + cos(a), y + 0.17, z + sin(a)),
                (0.6 * cos(a), -0.37, 0.61 * sin(a)),
                0.19,
                palette[level + 1],
            )
    for j in range(43):
        a = j * 2.4
        r = rand(1.04, 2.4)
        h = 5.2 - 0.86 * (r - 1) - 0.34 * r
        flower((r * cos(a), h + 0.14, r * sin(a)), rand(0.113, 0.213), "d1f56d", 5)
    finish("Canopy", 0.45, 1)


def meadow():
    for i in range(33):
        a = i * 2.4
        r = rand(0.1, 0.68)
        leaf(
            (r * 0.54 * sin(a), 0, r * 0.54 * cos(a)),
            (r * sin(a), rand(0.1, 0.6), r * cos(a)),
            rand(0.07, 0.18),
            pick(["147658", "287535", "60b331", "b0db3e"]),
            0.18,
        )
    for i in range(14):
        a = i * 2.4
        r = rand(0.125, 0.74)
        x, z = r * sin(a), r * cos(a)
        y = rand(0.42, 0.76)
        rod((x * 0.76, 0, z * 0.76), (x, y, z), 0.016, "518931", 4)
        flower(
            (x, y, z),
            rand(0.113, 0.238),
            pick(["ff4f83", "fff8da", "ff769b", "ffc024", "fff6e8"]),
            6,
        )
    finish("Asters", 0.28, 0.4)
    for x, z, r in [(0.07, 0.05, 0.65), (0.49, 0.24, 0.38), (-0.53, 0.26, 0.277)]:
        ball((x, 0.22 * r, z), (1.14 * r, 0.84 * r, r), "798897", 10, 6, 0.19)
        ball(
            (x - 0.09 * r, 0.74 * r, z),
            (1.03 * r, 0.465 * r, 0.95 * r),
            "78ac3c",
            10,
            6,
            0.23,
        )
        for i in range(5):
            a = i * 2.4
            leaf(
                (x, 0.93 * r, z),
                (r * cos(a), rand(0.13, 0.39), r * sin(a)),
                0.075,
                "b5db43",
                0.11,
            )
    flower((0.24, 0.72, 0.25), 0.139, "fff5e2")
    finish("Moss", 0.4, 0.46)
    for i, (x, z, r) in enumerate(
        [
            (-0.44, 0.2, 0.271),
            (0.05, -0.24, 0.49),
            (0.46, 0.3, 0.24),
            (-0.05, 0.49, 0.16),
        ]
    ):
        spin(
            x,
            z,
            [
                (0, 0.44 * r, "edaf70"),
                (0.62 * r, 0.31 * r, "fff1ce"),
                (1.27 * r, 0.24 * r, "eeb892"),
                (1.32 * r, 0.81 * r, ivory),
                (1.48 * r, r, "ba2a31"),
                (1.88 * r, 0.76 * r, "ff4531"),
                (2.11 * r, 0.4 * r, "ff7637"),
                (2.13 * r, 0.005, "ff9750"),
            ],
            13,
            0.057,
        )
        for j in range(7):
            a = j * tau / 7
            ball(
                (x + 0.646 * r * sin(a), 1.948 * r, z + 0.646 * r * cos(a)),
                0.146 * r,
                ivory,
                6,
                4,
            )
        ball((x, 2.132 * r, z), (0.231 * r, 0.051 * r, 0.21 * r), ivory)
    for i in range(15):
        a = i * 2.4
        leaf(
            (0.23 * cos(a), 0, 0.24 * sin(a)),
            (0.68 * cos(a), rand(0.06, 0.37), 0.68 * sin(a)),
            0.083,
            "62b33e",
            0.13,
        )
    finish("Toadstools", 0.42, 0.33)


def mill():
    spin(
        0,
        0,
        [
            (0, 1.93, "93594a"),
            (0.32, 1.94, "c19165"),
            (0.39, 1.88, "ffedc9"),
            (2.15, 1.63, "ffdfac"),
            (2.26, 1.72, bark),
            (2.35, 1.69, "fff6da"),
            (4.38, 1.41, "ffeac7"),
            (4.49, 1.54, brown),
            (4.63, 1.78, "893d30"),
        ],
        32,
    )
    for j in range(7):
        r = 1.93 - j * 0.23
        y = 4.61 + j * 0.37
        spin(
            0,
            0,
            [
                (y, r - 0.13, "732d2a"),
                (y + 0.06, r, "ba4022"),
                (y + 0.16, r - 0.075, "f9792d"),
                (y + 0.49, r - 0.34, "c63c21"),
            ],
            24,
            0.023,
        )
        for i in range(18):
            a = i * tau / 18
            rod(
                (r * cos(a), y + 0.08, r * sin(a)),
                ((r - 0.26) * cos(a), y + 0.4, (r - 0.26) * sin(a)),
                0.026,
                "f18b48",
                4,
            )
    stem([(0, 7.2, 0, 0.31), (0, 7.54, 0, 0.04), (0, 8.04, 0, 0.026)], brown)
    ball((0, 7.62, 0), 0.128, gold)
    box((0.45, 7.93, 0), (0.92, 0.295, 0.065), teal)
    for i in range(12):
        a = i * tau / 12
        rod(
            (1.72 * sin(a), 2.34, 1.72 * cos(a)),
            (1.5 * sin(a), 4.61, 1.5 * cos(a)),
            0.061,
            brown,
        )
        x, z = 1.61 * sin(a + 0.261), 1.61 * cos(a + 0.261)
        ball((x, 3.39, z), (0.254, 0.46, 0.254), pine, 10, 7)
        rod((x, 2.91, z), (x, 3.89, z), 0.032, gold)
    box((0, 0.8, 1.82), (1.14, 1.62, 0.27), bark)
    ball((0, 1.54, 1.81), (0.576, 0.52, 0.16), bark)
    for i in range(7):
        x = (i - 3) * 0.134
        box((x, 0.74, 2), (0.125, 1.5, 0.1), teal)
    ball((0, 1.41, 1.985), (0.48, 0.49, 0.097), pine)
    ball((0.3, 0.81, 2.07), 0.081, gold)
    for s in [-1, 1]:
        box((1.03 * s, 1.18, 1.59), (0.46, 0.65, 0.19), pine)
        for j in range(9):
            x = s * rand(0.81, 1.54)
            flower(
                (x, rand(0.14, 0.73), rand(1.28, 1.71)),
                0.15,
                pick(["ff6593", "fff7cc"]),
            )
    finish("Mill")
    for i in range(4):
        a = i * tau / 4 + 0.18

        def slat(x, y, w, h, z, c):
            box(
                (x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z),
                (w, h, 0.082),
                c,
                a,
            )

        slat(0, 1.59, 0.13, 3.28, 0, bark)
        slat(0.39, 2.026, 0.72, 2.41, 0.016, ivory)
        slat(0.759, 2.01, 0.07, 2.47, 0.059, brown)
        for j in range(7):
            slat(0.4, 0.83 + 0.4 * j, 0.824, 0.066, 0.078, brown)
        slat(0.36, 1.99, 0.045, 2.48, 0.076, "dfb471")
    ball((0, 0, 0.06), 0.311, brown)
    ball((0, 0, 0.24), 0.201, gold)
    finish("Sails")
    spin(
        0,
        0,
        [
            (0, 0.24, bark),
            (0.11, 0.25, "a55f33"),
            (0.14, 0.112, bark),
            (1.21, 0.088, brown),
            (1.25, 0.37, "874335"),
            (1.32, 0.295, gold),
            (1.77, 0.327, "fff5a4"),
            (1.85, 0.46, teal),
            (2.04, 0.16, pine),
            (2.19, 0.029, gold),
        ],
        9,
    )
    for j in range(5):
        a = j * tau / 5
        rod(
            (0.31 * sin(a), 1.26, 0.31 * cos(a)),
            (0.36 * sin(a), 1.86, 0.36 * cos(a)),
            0.022,
            bark,
        )
        leaf((0, 0.54, 0), (0.43 * sin(a), 0.265, 0.43 * cos(a)), 0.13, "7fb737")
    ball((0, 2.18, 0), 0.104, gold)
    finish("Lantern")


tree()
meadow()
mill()


def eyes(y, z, d, scale, color):
    for s in (-1, 1):
        x = d * s
        ball((x, y, z), (0.105 * scale, 0.18 * scale, 0.094 * scale), "261c37", 10, 6)
        ball(
            (x, y + 0.026 * scale, z + 0.06 * scale),
            (0.055 * scale, 0.125 * scale, 0.055 * scale),
            color,
        )
        ball(
            (x - 0.026 * scale, y + 0.086 * scale, z + 0.108 * scale),
            0.028 * scale,
            ivory,
            6,
            3,
        )


def beasts():
    for magical in (False, True):
        col = "6645bc" if magical else "ca2851"
        ball((0, 0.59, 0), (0.57, 0.57, 0.52), col, 14, 9, 0.061)
        for s in (-1, 1):
            ball((s * 0.26, 0.18, 0.12), (0.2, 0.15, 0.27), "45203f")
            ball((s * 0.53, 0.58, 0), (0.145, 0.15, 0.24), col)
        eyes(0.66, 0.46, 0.19, 1, "ffe871")
        if magical:
            for j in range(10):
                a = j * tau / 10
                leaf(
                    (0, 1, 0),
                    (0.8 * cos(a), 0.05 + 0.14 * (j % 2), 0.8 * sin(a)),
                    0.24,
                    "c181f5" if j % 2 else "8745cc",
                    0.29,
                )
            ball((0, 1.2, 0), (0.29, 0.27, 0.29), "ff934a")
            ball((0, 1.33, 0), 0.161, "ffe772")
        else:
            for j in range(7):
                a = j * tau / 7
                leaf(
                    (0, 0.95, 0),
                    (0.53 * cos(a), 0.25 * sin(a * 2), 0.53 * sin(a)),
                    0.165,
                    "75b32c",
                    0.26,
                )
            stem(
                [(0, 1, 0, 0.084), (0.024, 1.31, 0, 0.053), (-0.08, 1.5, 0.12, 0.042)],
                "7abc34",
            )
            leaf((0, 1.3, 0), (0.41, 0.24, -0.03), 0.14, "bcdf3b")
            flower((-0.115, 1.44, 0.1), 0.159, ivory)
        finish("Wisp" if magical else "Bud", 0.41, 0.41)
    for i in [-1, 1]:
        for j in [-1, 0, 1]:
            stem(
                [
                    (i * 0.31, 0.35, j * 0.38, 0.122),
                    (i * 0.71, 0.4, j * 0.46, 0.1),
                    (i * 0.79, 0.08, j * 0.52, 0.054),
                ],
                "442132",
            )
        ball((i * 0.31, 0.57, -0.16), (0.406, 0.56, 0.73), "de3a39", 13, 7)
        for z in [-0.5, -0.08]:
            ball((i * 0.42, 1.047, z), (0.116, 0.065, 0.117), "461545")
    ball((0, 0.48, 0.51), (0.593, 0.41, 0.43), "282b54", 12, 7)
    eyes(0.51, 0.87, 0.22, 1, "fff771")
    stem(
        [(0, 0.61, 0.71, 0.186), (0, 0.9, 0.91, 0.121), (0, 1.36, 1.08, 0.025)],
        "f19a2f",
    )
    for s in (-1, 1):
        stem(
            [
                (s * 0.36, 0.48, 0.57, 0.113),
                (s * 0.57, 0.71, 0.84, 0.08),
                (s * 0.5, 0.95, 0.97, 0.013),
            ],
            gold,
        )
    finish("Scarab")
    # Crownroot, a walking orchard stump with a broken crown and bramble fists.
    for s in (-1, 1):
        stem(
            [
                (s * 1.04, 0, 0.62, 0.48),
                (s * 0.84, 0.54, 0.15, 0.44),
                (s * 0.61, 1.47, 0, 0.53),
            ],
            bark,
            10,
        )
        stem(
            [
                (s * 0.67, 2.37, 0, 0.59),
                (s * 1.6, 2.36, 0.15, 0.48),
                (s * 1.93, 1.41, 0.6, 0.34),
            ],
            brown,
            10,
        )
        ball((s * 1.97, 1.22, 0.64), (0.67, 0.81, 0.78), "854634", 10, 7, 0.18)
        for j in range(3):
            ball((s * (1.66 + j * 0.34), 1.16, 1.27), (0.18, 0.46, 0.27), "aa5830")
        for j in range(7):
            a = j * tau / 7
            leaf(
                (s * 1.54, 2.42, 0),
                (0.81 * cos(a), 0.38, 0.87 * sin(a)),
                0.24,
                "98ac24",
                0.59,
            )
    spin(
        0,
        0,
        [
            (0.32, 0.88, bark),
            (0.88, 1, brown),
            (2.21, 1.33, "9e5732"),
            (3.16, 1.24, bark),
            (3.32, 1.46, "d38749"),
            (3.36, 0.06, "98442a"),
        ],
        17,
        0.073,
    )
    eyes(2.22, 1.23, 0.45, 2.25, "ffdc44")
    for s in (-1, 1):
        stem(
            [
                (0, 2.39, 1.37, 0.094),
                (0.61 * s, 2.72, 1.14, 0.21),
                (1.23 * s, 2.87, 0.83, 0.034),
            ],
            "55273a",
            9,
        )
    for j in range(11):
        a = j * tau / 11
        x, z = cos(a), sin(a)
        stem(
            [
                (x, 2.92, z, 0.31),
                (1.38 * x, 3.77, 1.35 * z, 0.19),
                (1.82 * x, 4.28 + 0.3 * cos(j * 3), 1.64 * z, 0.027),
            ],
            brown,
        )
        leaf((x, 3.22, z), (x * 1.13, 0.57, z * 1.13), 0.38, "9bc230", 0.71)
        ball((1.34 * x, 3.65, 1.29 * z), 0.285, "ff3544")
        leaf(
            (0.13 * x, 3.27, 0.13 * z), (x * 1.25, 1.38, z * 1.25), 0.32, "ff8130", 0.15
        )
    ball((0, 4.06, 0), 0.66, "ffc42a")
    flower((0, 4.62, 0), 0.77, "fff18c", 9, 0.19)
    finish("Crownroot", 0.52, 1.1)


def crossings():
    for j in range(15):
        z = (j - 7) * 0.523
        box((0, 0.083, z), (4.42, 0.179, 0.496), pick(["ce7941", "d99248", "f4ae54"]))
        for s in [-1, 1]:
            ball((s * 1.86, 0.19, z), 0.064, bark, 5, 3)
    for s in [-1, 1]:
        x = s * 2.22
        for i in range(5):
            z = -3.84 + 1.92 * i
            spin(
                x,
                z,
                [
                    (0, 0.165, bark),
                    (0.77, 0.15, brown),
                    (0.86, 0.21, gold),
                    (0.92, 0.21, bark),
                    (1.14, 0.022, teal),
                ],
                8,
            )
            if i != 4:
                stem(
                    [
                        (x, 0.72, z, 0.069),
                        (x, 0.46, z + 0.96, 0.069),
                        (x, 0.72, z + 1.92, 0.069),
                    ],
                    "f5c87d",
                )
    finish("Bridge")
    for j in range(8):
        a = j * 2.4
        x, z = cos(a) * 0.78, sin(a) * 0.78
        h = rand(1.13, 2.5)
        spin(
            x,
            z,
            [
                (0, 0.38, "232369"),
                (h * 0.81, 0.35, "4651df", x * 0.42),
                (h, 0.22, "3adce2", x * 0.68),
                (h + 0.41, 0.006, "f5fffb", x * 0.81),
            ],
            6,
        )
    spin(
        0, 0, [(0, 0.63, "4d2472"), (2.94, 0.51, "597fee"), (3.63, 0.017, "affff9")], 7
    )
    finish("Quartz")
    for j in range(2):
        for s in ([-1, 1] if j else [0]):
            x = 1.74 * s
            spin(
                x,
                0,
                [
                    (0, 0.68, "42546c"),
                    (0.23, 0.64, "82909a"),
                    (0.32, 0.49, ivory),
                    (0.51, 0.47, "c98430"),
                    (0.6, 0.413, "fffbc6"),
                    (1.43, 0.39, "e8ad65"),
                    (1.48, 0.49, gold),
                    (1.65, 0.53, ivory),
                    (1.91, 0.57, "33727d"),
                    (1.96, 0.49, "6bc9b0"),
                ],
                9,
            )
            spin(
                x,
                0,
                [
                    (1.96, 0.081, teal),
                    (2.48, 0.395, "35d6de"),
                    (2.91, 0.094, "b6fff4"),
                    (3.02, 0.01, "fffedb"),
                ],
                7,
            )
            for i in range(8):
                a = i * tau / 8
                leaf(
                    (x, 0.14, 0),
                    (0.76 * cos(a), 0.24, 0.79 * sin(a)),
                    0.22,
                    "479241",
                    0.41,
                )
                leaf(
                    (x, 1.83, 0),
                    (0.53 * cos(a), 0.48, 0.53 * sin(a)),
                    0.165,
                    gold,
                    0.07,
                )
            flower((x, 0.46, 0.5), 0.25, "ff83be")
        if j:
            for s in [-1, 1]:
                stem(
                    [
                        (1.78 * s, 1.76, 0, 0.19),
                        (1.91 * s, 3, 0, 0.159),
                        (0.87 * s, 3.8, 0, 0.163),
                        (0, 4.01, 0, 0.154),
                    ],
                    brown,
                )
                for i in range(8):
                    u = i / 8
                    flower(
                        (s * 2 * u, 4.07 - 0.94 * u * u, 0),
                        0.395,
                        pick(["fff0b1", "ff77a2", "fb446d"]),
                        7,
                        0.68,
                    )
            ball((0, 3.57, 0), 0.294, gold)
        finish("Gate" if j else "Beacon")
    box((0, 0.41, 0), (1.37, 0.77, 0.94), brown)
    ball((0, 0.78, 0), (0.71, 0.384, 0.483), "b65d2d", 14, 9)
    for s in (-1, 1):
        box((0.52 * s, 0.534, 0), (0.113, 1.04, 1), gold)
    box((0, 0.73, 0), (1.44, 0.105, 1.01), gold)
    ball((0, 0.69, 0.51), 0.184, "ffe476")
    ball((0, 0.69, 0.63), 0.104, "15cabb")
    finish("Coffer")


beasts()
crossings()
def moth(queen):
    size = 2.16 if queen else 1
    def gem(x,y,z,w,h,d,c):
        ball((x*size,y*size,z*size),(w*size,h*size,d*size),c,12,8)
    for s in (-1,1):
        for j in range(2):
            x,y = s*(.83-j*.18),1.34-j*.65
            for layer,c in enumerate(["392456", gold, "a13991" if queen else "2668ac"]):
                gem(x,y,-.15+layer*.092,.66-j*.16-layer*.066,.52-j*.13-layer*.055,.17,c)
            gem(x,y,.145,.21,.245,.085,"452165")
            gem(x,y,.205,.14,.173,.078,"72fff5")
            gem(x*.96,y+.058,.264,.05,.06,.042,ivory)
        for j in range(6):
            gem(s*(.18+.048*j),1.58+j*.067,.12,.036,.07,.04,gold)
        gem(s*.45,2,.12,.106,.106,.106,"7effea")
        if queen:
            for i in range(6):
                gem(s*(1.05+i*.048),.62-i*.095,-.16,.10-i*.011,.125,.09,gold)
    gem(0,.85,0,.28,.62,.27,"412366")
    gem(0,1.32,.23,.439,.41,.382,"53276d")
    eyes(1.37*size,.565*size,.18*size,size,"ffdf62")
    gem(0,1,.3,.32,.108,.192,gold)
    gem(0,.87,.41,.132,.16,.11,"50ffe3")
    if queen:
        for i in range(-2,3):
            gem(.133*i,1.70,.45,.094,.226-abs(i)*.043,.095,gold)
        gem(0,1.754,.55,.095,.125,.08,"64fff3")
    finish("Vespera" if queen else "Glowmoth")


moth(False)
moth(True)

# Vertex colors remain editable in the generated Blender file.
mat = bpy.data.materials.new("Hand-painted garden")
mat.use_nodes = True
node = mat.node_tree.nodes.new("ShaderNodeVertexColor")
node.layer_name = "Paint"
mat.node_tree.links.new(
    node.outputs["Color"],
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"],
)
for i, o in enumerate(bpy.context.scene.objects):
    o.data.materials.append(mat)
    o.location = (9 * (i % 5), 10 * (i // 5), 0)
# Open in an orthographic model gallery with the painted colors visible.
bpy.context.view_layer.objects.active = bpy.data.objects["Guardian"]
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.type = "SOLID"
            space.shading.color_type = "VERTEX"
            space.shading.show_cavity = True
            space.overlay.show_floor = False
            space.overlay.show_axis_x = False
            space.overlay.show_axis_y = False
            space.region_3d.view_location = (18, 15, 1.35)
            space.region_3d.view_distance = 39
            space.region_3d.view_perspective = "ORTHO"
            space.region_3d.view_rotation = Euler((0.86, 0, 0.04)).to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=str(out / "grove.blend"), compress=True)
for o in bpy.context.scene.objects:
    o.location = (0, 0, 0)
bpy.ops.export_scene.gltf(
    filepath=str(out / "grove.glb"),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_materials="NONE",
    export_active_vertex_color_when_no_material=True,
    export_animations=False,
    export_texcoords=False,
)
