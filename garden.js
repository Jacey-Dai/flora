import * as T from 'three'

// Coordinates in a 500-unit botanical atlas. Each entry describes a flower
// head, its closed and open coronas, then the position of its receptacle.
const species = [
  [
    {
      middle: [370, 109, 99, 96],
      bud: [122, 116, 82, 85],
      flower: [362, 357, 134, 130],
      at: [0, 0],
      size: [0.46, 0.447],
      layers: 4,
    },
  ],
  [
    {
      middle: [67, 317, 47, 49],
      bud: [68, 71, 34, 39],
      flower: [315, 315, 61, 55],
      at: [-0.19, -0.19],
      size: [0.223, 0.201],
      layers: 3,
    },
    {
      middle: [167, 407, 54, 52],
      bud: [161, 165, 37, 40],
      flower: [414, 412, 73, 67],
      at: [0.172, 0.165],
      size: [0.267, 0.245],
      layers: 3,
      delay: 0.09,
    },
  ],
  [
    {
      middle: [369, 124, 55, 112],
      bud: [125, 125, 33, 110],
      flower: [365, 375, 121, 116],
      at: [0, 0],
      size: [0.456, 0.438],
      layers: 2,
    },
  ],
]
const { sin, cos, PI } = Math
const smooth = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x))
const mix = (a, b, t) => a + (b - a) * t
function init() {
  const host = document.querySelector('#plant')
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setClearColor(0xffffff, 1)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 12)
  camera.position.z = 5
  host.prepend(renderer.domElement)
  const loader = new T.TextureLoader()
  const textures = []
  let kind = -1,
    progress = 1,
    updates = []
  function draw() {
    renderer.render(scene, camera)
  }
  function surface(nx, ny, update, shell = false) {
    const geo = new T.PlaneGeometry(1, 1, nx, ny)
    const material = new T.MeshBasicMaterial({
      map: textures[kind],
      side: T.DoubleSide,
      transparent: shell,
      alphaTest: 0.01,
      vertexColors: true,
    })
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        if (min(sampledDiffuseColor.r,min(sampledDiffuseColor.g,sampledDiffuseColor.b)) > .957) discard;
      `,
      )
    }
    const mesh = new T.Mesh(geo, material)
    mesh.frustumCulled = false
    scene.add(mesh)
    const { position, uv } = geo.attributes
    let mapped = false
    const color = new T.BufferAttribute(new Float32Array(position.count * 4), 4)
    geo.setAttribute('color', color)
    updates.push((t) => {
      let n = 0
      const point = (x, y, z, u, v, shade = 1, opacity = 1) => {
        position.setXYZ(n, x, -y, z)
        if (!mapped) uv.setXY(n, u / 500, 1 - v / 500)
        color.setXYZW(n, shade, shade, shade, opacity)
        n++
      }
      update(t, point)
      position.needsUpdate = color.needsUpdate = true
      if (!mapped) {
        uv.needsUpdate = true
        mapped = true
      }
    })
  }
  function head({ middle, bud, flower, at, size, layers, delay = 0 }) {
    const [cx, cy] = at,
      [rx, ry] = size
    const [fx, fy, fw, fh] = flower
    const iris = kind === 2
    const time = (t) => {
      const p = Math.max(0, (t - delay) / (1 - delay))
      return 0.76 * p + 0.24 * p ** 4
    }
    const nx = 20,
      ny = 18
    // Overlapping whorls. The projected UVs meet exactly at full bloom.
    for (let l = 0; l < layers; l++) {
      const count = iris ? 6 : 10 - l
      const reach = 0.999 - l * (0.82 / layers)
      for (let i = 0; i < count; i++) {
        const axis = (2 * PI * i) / count + l * 2.4
        const phase = i * 3.7 + l
        const start =
          0.075 + (0.3 * l) / (layers - 1) + 0.026 * (1 + sin(phase))
        const samples = []
        for (let j = 0; j <= ny; j++) {
          const v = j / ny
          for (let k = 0; k <= nx; k++) {
            const u = (2 * k) / nx - 1
            const a = axis + ((u * PI) / count) * 1.19
            const edge =
              l === 0
                ? reach
                : reach * (1 - 0.19 * u ** 4 + 0.025 * sin(7 * u + phase))
            const r = v * edge
            const x = r * cos(a),
              y = r * sin(a)
            samples.push({ x, y, r, v, u })
          }
        }
        surface(nx, ny, (t, point) => {
          const open = smooth(
            (time(t) - start) / (0.93 - (0.32 * l) / (layers - 1)),
          )
          // A hinged base and a softer distal tip bend at different rates.
          const bend = (1 - open) * (iris ? 1.26 : 1.05)
          for (const { x, y, r, v, u } of samples) {
            const angle = bend * (0.82 + 0.36 * v + 0.055 * cos(u * PI))
            const span = cos(angle)
            const z =
              0.19 * r * sin(angle) +
              0.028 * l +
              0.012 * (1 - u * u) * v * (1 - open)
            const shade = 1 - (1 - open) * (0.11 + 0.18 * v * u * u)
            point(
              cx + rx * x * span,
              cy + ry * y * (iris ? 0.87 + 0.13 * open : span),
              z,
              fx + fw * x,
              fy + fh * y,
              shade,
            )
          }
        })
      }
    }
    // Each protective petal is a section of an ellipsoidal shell.
    // Rotate it about its own tangent at the base, uncovering the heart.
    for (const outer of [false, true]) {
      const [tx, ty, tw, th] = outer ? bud : middle
      const count = iris ? 4 : 6
      for (let i = 0; i < count; i++) {
        const axis = (2 * PI * i) / count - 0.5 * PI
        const dx = cos(axis),
          dy = sin(axis)
        const samples = []
        for (let j = 0; j <= ny; j++) {
          const p = ((j / ny) * PI) / 2,
            r = sin(p)
          for (let k = 0; k <= nx; k++) {
            const u = (k / nx) * 2 - 1
            const a =
              ((u * PI) / count) * (1.05 + 0.48 * (1 - r)) +
              0.22 * (1 - r) +
              0.05 * sin(p * 5)
            const radial = r * cos(a),
              side = r * sin(a)
            samples.push({
              radial,
              side,
              height: cos(p),
              u,
              x: dx * radial - dy * side,
              y: dy * radial + dx * side,
            })
          }
        }
        surface(
          nx,
          ny,
          (t, point) => {
            const onset = (outer ? 0 : 0.23) + 0.044 * (1 + sin(i * 4.3))
            const open = smooth((time(t) - onset) / 0.54)
            const growth = outer ? 1 : mix(0.69, 1, smooth(time(t) / 0.35))
            const angle = 2.25 * open
            const c = cos(angle),
              s = sin(angle),
              flex = sin(open * PI)
            for (const { radial, side, height, u, x, y } of samples) {
              const d =
                radial +
                ((1 - radial) * (1 - c) * 0.24 + height * s * 0.53) *
                  (1 - 0.45 * u ** 4) -
                open * 0.11
              const arc = side * (1 + 0.39 * flex)
              const curl = 0.045 * flex * u ** 4

              const z =
                (outer ? 0.68 : 0.32) +
                0.076 * (height * c + (radial - 1) * s) -
                0.07 * open
              const rim = smooth((1 - Math.abs(u)) / 0.29)
              const seam = smooth((radial - 0.02) / 0.27)
              const opacity =
                mix(1, rim * seam, smooth(open / 0.32)) *
                (1 - smooth((open - 0.32 - height * 0.15) / 0.29))
              const sx = (growth * rx * tw) / fw,
                sy = ((iris ? 0.65 + 0.35 * growth : growth) * ry * th) / fh
              point(
                cx +
                  sx *
                    (dx * (d - curl) - dy * arc) *
                    (1 - smooth((open - 0.48) / 0.48)),
                cy +
                  sy *
                    mix(
                      dy * (d - curl) + dx * arc,
                      y,
                      iris ? smooth((y - 0.22) / 0.58) : 0,
                    ) *
                    (1 - smooth((open - 0.48) / 0.48)),
                z - 0.047 * u * u * flex,
                tx + tw * x,
                ty + th * y,
                1 - 0.14 * open,
                opacity,
              )
            }
          },
          true,
        )
      }
    }
  }
  function build(index) {
    kind = index
    for (const mesh of scene.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    scene.clear()
    updates = []
    if (!textures[kind]) {
      const tex = loader.load('flower' + kind + '.png', draw)
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      tex.colorSpace = T.SRGBColorSpace
      textures[kind] = tex
    }
    if (kind === 1)
      surface(1, 1, (_, point) => {
        for (const [x, y] of [
          [60, 100],
          [81, 80],
          [123, 164],
          [141, 144],
        ])
          point((x - 116) * 0.00388, (y - 117) * 0.00388, -0.1, x, y)
      })
    species[kind].forEach(head)
  }
  window.bloom = (index, t) => {
    if (index !== kind) build(index)
    else if (t === progress) return
    progress = t
    updates.forEach((fn) => fn(t))
    draw()
  }
  new ResizeObserver(() => {
    const width = Math.min(
      1440,
      Math.round(host.clientWidth * devicePixelRatio),
    )
    renderer.setSize(width, width, false)
    draw()
  }).observe(host)
}
if (document.createElement('canvas').getContext('webgl2')) init()
