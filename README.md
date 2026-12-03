# 奶蛙圣诞树

## 版本

- 线上已发布版本：第 6 版
- 源码提交：`9acef995c91764d7e950ac699efd1cc184416a2a`
- 原站：https://golden-christmas-126da4.hybrid-j9y56-1505.chatgpt.site/
- `src/`、`worker/`、`scripts/`、`drizzle/` 和 `.openai/hosting.json` 对应该提交。便携版启动适配和部署配置来自完整导出包。构建命令可重建对应的 Worker 发布产物。

## 文件

| 路径 | 用途 |
| --- | --- |
| `src/` | 访问密码页、登录注册、圣诞树场景、九角度奶蛙原画、提示、上传与删除、分享、拍立得、贺卡、兼容渲染。部分图像以内嵌 WebP 保存于场景源文件中。 |
| `src/vendor/` | 随站打包的 Three.js、canvas-confetti 及许可。 |
| `@mediapipe/hands` | 原站使用的 MediaPipe Hands 0.4.1675469240，含模型、WASM、加载器及许可。便携版从本站加载这些资源，原始 Worker 构建保留其 CDN 地址。 |
| `worker/index.js` | 服务端路由、站点密码、用户注册和登录、会话、设置、照片、分享。 |
| `drizzle/` | SQLite/D1 初始化 SQL 和迁移日志。 |
| `dist/` | 已发布 Worker 成品、托管清单及迁移文件。 |
| `portable/server.mjs` | Node.js HTTP 与 SQLite 适配器，复用同一 Worker。 |
| `Dockerfile`、`railway.json` | 容器和 Railway 部署配置。 |
| `package.json`、`package-lock.json` | Node.js 运行要求及构建命令。手势依赖由锁文件固定，使用 `npm ci --ignore-scripts` 安装。 |

## 本地运行

在解压目录的 `mochi-tree/` 下使用 Node.js 24 或更新版本。

1. 将 `.env.example` 复制为 `.env`。填入你自己设定的 `MOCHI_PIN` 和随机 `MOCHI_PEPPER`。可用 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` 生成 Pepper。已有账户数据库要求保留原 Pepper，切换会导致旧的密码校验失效。
2. 运行 `npm ci --ignore-scripts` 和 `npm run build`。
3. 运行 `node --env-file=.env portable/server.mjs`，打开 http://127.0.0.1:8080。数据库会在配置的数据目录内初始化。
4. 摄像头手势需要浏览器授予摄像头权限、可用的 WebGL 和 HTTPS 或 localhost。

## 部署

- **Railway / Docker**：使用根目录 Dockerfile。为服务挂载持久卷到 `/data`，保持单实例，设置 `MOCHI_PIN`、`MOCHI_PEPPER`，并启用公开 HTTPS 地址。Railway 的默认地址由 `RAILWAY_PUBLIC_DOMAIN` 自动识别。自定义域名或普通 Docker 部署时设置 `MOCHI_ORIGIN=https://实际域名`。容器服务端口默认 8080，优先使用平台注入的 `PORT`。持久化路径可由 `MOCHI_DATA_DIR` 指定，默认 `/data`。
- **原 Sites / Worker**：提供原项目的托管清单、Worker 成品和 D1 迁移。如发布到新的项目，使用新项目 ID，配置名为 `DB` 的 D1 绑定，应用 `drizzle/` 迁移，设置上述两个运行时加密变量，再部署 `dist/server/index.js`。根目录执行 `npm run build` 可重建 Worker，迁移保留在 `drizzle/`。

仓库不含线上账户记录、已上传的私人照片、会话、分享数据或实际密钥。新实例从空数据库开始。若另行迁移数据库，请将数据库备份和原密钥经私密渠道导入。原域名的分享链接仍指向原站。
