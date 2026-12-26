# GoWhispe · 超越幻影

项目从 Google AI Studio 的 DeskRace 原型发展而来。见[项目首页](../README.md)。

## 双击运行

双击上一级目录的 `GoWhispe.html` 即可开始游戏。离线版内置 3D 模型、纹理和合成音效，背景音乐从同级 `music/` 文件夹加载。修改源码后，在 `GoWhispe-Source/` 运行 `npm.cmd run build:standalone`，即可重新生成游戏和音乐包。

品牌文件见 [brand](brand/)。默认英文，可在车库和改装页切换中文。存档沿用旧版浏览器存储键。

## 本地开发

安装 Node.js 和 npm。Windows PowerShell 可运行以下命令启动游戏。

```powershell
npm.cmd ci
npm.cmd run dev
```

在浏览器打开终端显示的本地地址，默认是 `http://localhost:3000/`。游戏无需 Gemini API Key。按 `1` 切换到第三人称跟车视角，按 `2` 切换到第一人称座舱视角，也可在菜单里点击切换。

## 检查与构建

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

构建产物位于 `dist/`。如果本地拥有 GLB 模型，可放在 `public/assets/models/`，Vite 会将其一同打包。游戏优先加载本地模型，也可尝试从远程加载。无法加载时使用内置模型。
