import * as T from 'three'

function init() {
  const host = document.querySelector('#plant')
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1.55, 1.55, 1.55, -1.55, 0.1, 30)
  const light = new T.DirectionalLight(0xfff5ed, 2.1)
  light.position.set(-4, 6, 3)
  scene.add(light, new T.HemisphereLight(0xfffaff, 0xffdfeb, 1.55))
  const group = new T.Group()
  scene.add(group)
  host.prepend(renderer.domElement)
  const { sin, cos, PI, pow } = Math
  const smooth = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x))
  const blend = (a, b, t) => a + (b - a) * t
  const petals = []
  let species = -1,
    last = -1
  const cols = 32,
    rows = 26
  const surface = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.72,
  })
  const palettes = [
    ['#941932', '#ec657c', '#ffcec9'],
    ['#ad7440', '#f3dfbf', '#fffef8'],
    ['#5b327f', '#ad80dc', '#f3deff'],
  ]

  function petal(layer, index, count, depth, iris) {
    const phase = layer * 12.82 + index * 5.39
    const azimuth = (2 * PI * index) / count + layer * 2.41 + 0.07 * sin(phase)
    const length =
      (iris ? 1.32 : 1.29 - 0.78 * depth) * (1 + 0.052 * cos(phase))
    const width = length * (iris ? 0.38 : species === 1 ? 0.54 : 0.46)
    const ripple = species === 1 ? 0.013 : iris ? 0.032 : 0.038
    const geometry = new T.PlaneGeometry(1, 1, cols, rows)
    const pos = geometry.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const [dark, mid, edge] = palettes[species].map((c) => new T.Color(c))
    const samples = []
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1,
          k = j * (cols + 1) + i
        const vein = sin(53 * u + phase + 2 * v) + 0.45 * sin(91 * u + phase)
        const wave =
          sin(11 * u + phase + v) + 0.48 * sin(24 * u + phase) + 0.21 * vein
        const color = dark
          .clone()
          .lerp(mid, smooth(v * 1.55))
          .lerp(edge, smooth(v * 0.99 + 0.08 * wave) * (1 - 0.53 * depth))
        if (iris && !layer && v < 0.69)
          color.lerp(
            new T.Color('#ffba35'),
            smooth((0.15 - Math.abs(u)) * 12) * smooth((0.69 - v) * 8),
          )
        color
          .multiplyScalar(1 + 0.045 * vein + 0.07 * wave + 0.08 * sin(phase))
          .toArray(colors, k * 3)
        samples.push({
          u,
          v,
          wave,
          span:
            width * u * pow(Math.max(0, sin(PI * pow(v, 1.42) * 0.76)), 0.64),
        })
      }
    }
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    const mesh = new T.Mesh(geometry, surface)
    mesh.rotation.y = azimuth
    mesh.frustumCulled = false
    group.add(mesh)
    let previousOpen = -1
    petals.push((t) => {
      const start = 0.36 * depth + 0.022 * (1 + sin(phase))
      const open = smooth(
        (t - start) / (0.82 - 0.23 * depth + 0.065 * cos(phase) ** 2),
      )
      if (previousOpen === open) return
      previousOpen = open
      let y = 0.1 * depth,
        z = 0.135 * (1 - depth)
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        // Integrate the tangent from base to tip so bending preserves petal length.
        const folded = 0.96 - 2.14 * v
        const unfurled = iris
          ? layer
            ? 0.1 + 0.84 * v
            : 0.52 + 2.38 * v
          : 0.85 + 1.27 * v - 1.18 * depth + 0.13 * sin(phase)
        const angle = blend(folded, unfurled, open)
        if (j) {
          y += (cos(angle) * length) / rows
          z += (sin(angle) * length) / rows
        }
        for (let i = 0; i <= cols; i++) {
          const k = j * (cols + 1) + i
          const { u, wave, span } = samples[k]
          const along =
            length *
            v ** 4 *
            (ripple * wave * (0.28 + 0.72 * open) - 0.18 * u ** 4)
          const cup =
            length *
            v *
            (0.1 * u * u + ripple * wave * v + 0.06 * u * sin(phase))
          const radius = Math.max(0.055, z)
          const wrap = span / (radius + 0.19)
          const x = blend((radius + 0.07) * sin(wrap), span, open)
          const r = blend(radius * cos(wrap), z, open)
          pos.setXYZ(
            k,
            x,
            y + along * cos(angle) + cup * sin(angle),
            r + along * sin(angle) - cup * cos(angle),
          )
        }
      }
      pos.needsUpdate = true
      geometry.computeVertexNormals()
    })
  }
  function build(kind) {
    species = kind
    for (const child of group.children) {
      child.geometry.dispose()
      child.dispose?.()
    }
    group.clear()
    petals.length = 0
    const rings = [
      [9, 10, 10, 9, 8, 7, 6],
      [7, 7, 6, 5],
      [3, 3],
    ][kind]
    rings.forEach((count, layer) => {
      for (let i = 0; i < count; i++)
        petal(layer, i, count, layer / (rings.length - 1), kind === 2)
    })
    camera.position.set(0, kind === 2 ? 2 : 7, 6)
    camera.lookAt(0, 0, 0)
    if (kind === 2) {
      const base = new T.Mesh(new T.SphereGeometry(1, 24, 16), green)
      base.scale.set(0.163, 0.24, 0.163)
      base.position.y = -0.022
      const stem = new T.Mesh(
        new T.CylinderGeometry(0.073, 0.052, 0.41, 20),
        green,
      )
      stem.position.y = -0.29
      group.add(base, stem)
    } else {
      const pollen = new T.InstancedMesh(
        new T.SphereGeometry(1, 8, 6),
        surfacePollen,
        85,
      )
      const tmp = new T.Object3D()
      for (let i = 0; i < 85; i++) {
        const r = 0.205 * Math.sqrt(i / 85)
        tmp.position.set(
          r * cos(i * 2.4),
          0.42 + 0.06 * sin(i * 3),
          r * sin(i * 2.4),
        )
        tmp.scale.set(0.018, 0.084, 0.018)
        tmp.rotation.z = -tmp.position.x * 2
        tmp.rotation.x = tmp.position.z * 2
        tmp.updateMatrix()
        pollen.setMatrixAt(i, tmp.matrix)
      }
      group.add(pollen)
    }
  }
  const green = new T.MeshStandardMaterial({ color: 0x79923f })
  const surfacePollen = new T.MeshStandardMaterial({ color: 0xffaa29 })
  window.bloom = (kind, t) => {
    if (species === kind && t === last) return
    if (kind !== species) build(kind)
    last = t
    petals.forEach((update) => update(t))
    const scale = blend(1.31, 0.95, smooth(t * 1.42))
    group.scale.setScalar(scale)
    group.position.y = scale * (species === 2 ? -0.52 : blend(-0.54, -0.28, t))
    renderer.render(scene, camera)
  }
  new ResizeObserver(() => {
    const size = Math.min(1440, Math.round(host.clientWidth * devicePixelRatio))
    renderer.setSize(size, size, false)
    renderer.render(scene, camera)
  }).observe(host)
}
if (document.createElement('canvas').getContext('webgl2')) init()
