const $ = (s) => document.querySelector(s)
const plant = $('#plant'),
  slider = $('input'),
  video = $('video')
const camera = $('#camera'),
  auto = $('#auto'),
  statusText = $('[role=status]')
const flowers = [
  ['牡丹', 'Paeonia', '富贵 · 圆满'],
  ['山茶', 'Camellia japonica', '谦逊 · 挚爱'],
  ['鸢尾', 'Iris germanica', '希望 · 信念'],
]
let progress = 100,
  playing = false,
  session = 0,
  active = false,
  model
function render(value) {
  progress = Math.min(100, Math.max(0, value))
  slider.value = Math.round(progress)
  $('output').value = slider.value + '%'
  if (window.bloom) return window.bloom(+plant.dataset.kind, progress / 100)
  const phase = progress * 0.03
  Array.from(plant.children).forEach((layer, i) => {
    const mix = Math.min(1, Math.max(0, phase - i + 1))
    layer.style.opacity = mix * mix * (3 - 2 * mix)
  })
  plant.style.transform = 'scale(' + (0.84 + progress * 0.0016) + ')'
}
const tabs = document.querySelectorAll('nav button')
tabs.forEach(
  (tab, i) =>
    (tab.onclick = () => {
      tabs.forEach((t) => t.setAttribute('aria-pressed', t === tab))
      const [name, latin, meaning] = flowers[i]
      plant.dataset.kind = i
      render(progress)
      plant.style.setProperty('--photo', 'url(flower' + i + '.png)')
      plant.setAttribute('aria-label', name + '，左右拖动调节开合')
      $('#number').textContent = 'FIG. 0' + (i + 1)
      $('h2').textContent = name
      $('#latin').textContent = latin
      $('#meaning').textContent = meaning
    }),
)
tabs[0].click()
render(100)
function stop(message = '捏合收拢，张开盛放') {
  session++
  playing = active = false
  video.srcObject?.getTracks().forEach((t) => t.stop())
  video.srcObject = null
  video.hidden = true
  statusText.textContent = message
  camera.setAttribute('aria-pressed', false)
  $('#camera span').textContent = '开启手势'
  auto.setAttribute('aria-pressed', false)
  auto.textContent = '自动播放'
}
slider.oninput = () => {
  stop()
  render(+slider.value)
}
function drag(e) {
  const rect = plant.getBoundingClientRect()
  render(
    50 + (100 * (e.clientX - rect.left - rect.width / 2)) / plant.offsetWidth,
  )
}
plant.onpointerdown = (e) => {
  stop()
  plant.setPointerCapture(e.pointerId)
  drag(e)
}
plant.onpointermove = (e) => {
  if (plant.hasPointerCapture(e.pointerId)) drag(e)
}
auto.onclick = () => {
  if (playing) return stop()
  stop('正在循环开合')
  playing = true
  auto.setAttribute('aria-pressed', true)
  auto.textContent = '暂停播放'
  const id = session,
    start = performance.now(),
    offset = Math.acos(progress / 50 - 1)
  function frame(now) {
    if (session !== id) return
    render(50 + 50 * Math.cos(offset + ((now - start) * Math.PI) / 4000))
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
async function loadModel() {
  const { FilesetResolver, HandLandmarker } = await import(
    './lib/vision_bundle.mjs'
  )
  return HandLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks('./lib/wasm'),
    {
      baseOptions: { modelAssetPath: './lib/hand.task' },
      runningMode: 'VIDEO',
      numHands: 1,
    },
  )
}
function openness(points, ratio) {
  const distance = (a, b) =>
    Math.hypot((points[a].x - points[b].x) * ratio, points[a].y - points[b].y)
  const palm = Math.max(distance(5, 17), distance(0, 9) * 0.8, 0.001)
  return Math.min(100, Math.max(0, (distance(4, 8) / palm - 0.18) * 108))
}
camera.onclick = async () => {
  if (active) return stop()
  stop('请允许摄像头访问')
  active = true
  const id = session
  camera.setAttribute('aria-pressed', true)
  $('#camera span').textContent = '关闭手势'
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640 },
      audio: false,
    })
    if (id !== session) return stream.getTracks().forEach((t) => t.stop())
    video.srcObject = stream
    stream.getVideoTracks()[0].onended = () => {
      if (id === session) stop()
    }
    await video.play()
    if (id !== session) return
    video.hidden = false
    statusText.textContent = '正在加载手势识别…'
    model ??= await loadModel()
    let last = -1,
      target = progress,
      previous = performance.now()
    function detect(now) {
      if (id !== session) return
      if (video.readyState >= 2 && now - last > 40) {
        last = now
        try {
          const hand = model.detectForVideo(video, now).landmarks[0]
          statusText.textContent = hand
            ? '捏合收拢，张开盛放'
            : '请将手放入画面'
          if (hand) {
            const next = openness(hand, video.videoWidth / video.videoHeight)
            if (Math.abs(next - target) > 3 || next === 100 || next === 0)
              target = next
          } else {
            target = progress
          }
        } catch {
          stop('识别中断，请重试')
          return
        }
      }
      const dt = Math.min(50, Math.max(0, now - previous))
      previous = now
      if (target !== progress) {
        const fraction = 1 - Math.exp(-dt / 95)
        render(
          Math.abs(target - progress) < 0.15
            ? target
            : progress + (target - progress) * fraction,
        )
      }
      requestAnimationFrame(detect)
    }
    requestAnimationFrame(detect)
  } catch (e) {
    if (id === session)
      stop(
        e.name === 'NotAllowedError'
          ? '未获授权，可拖动滑杆'
          : '手势不可用，可拖动滑杆',
      )
  }
}
window.addEventListener('pagehide', () => stop())
