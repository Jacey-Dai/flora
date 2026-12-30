# FLORA · 指尖花园

[打开花园](https://jacey-dai.github.io/flora/) · [产品设计](PRD.md)

一只手就能控制牡丹、山茶和鸢尾的开合。点击「开启手势」，手掌朝向摄像头，慢慢分开拇指和食指。外层花瓣先舒展，内层随后打开。捏合两指，花瓣会沿原来的轨迹收拢。

也可以横向拖动花朵、用滑杆和方向键控制开合度，或点击「自动播放」。切换花种会保留进度。

## 动画与隐私

- Three.js 将写实花材的纹理映射到分层曲面。花苞和半开外瓣依次翻开，露出内层花瓣与花心。山茶的两朵花错时开放。没有 WebGL 2 时回退到四阶段图片混合。
- MediaPipe 在浏览器本地计算手部关键点。应用不上传摄像头画面。切换到手动或自动播放模式会关闭摄像头。
- 手势控制需要 HTTPS 或 localhost。摄像头权限被拒绝时，其他操作仍然可用。

## 本地开发

运行 `python3 -m http.server 5173 --bind 127.0.0.1`，然后打开 http://127.0.0.1:5173 。

修改 `garden.js` 后运行 `npm ci` 和 `npm run build`，将生成的 `lib/garden.min.js` 一起提交。页面和交互逻辑分别位于 `index.html`、`style.css` 和 `app.js`。

## 依赖

- [Three.js](https://github.com/mrdoob/three.js) r180，见 [MIT 许可](lib/THREE-LICENSE.txt)。
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) Tasks Vision 0.10.22-rc.20250304 和 Hand Landmarker float16 v1 模型，见 [Apache 2.0 许可](lib/Apache-2.0.txt)。
