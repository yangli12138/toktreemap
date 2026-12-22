<div align="center">

<img src="web/public/favicon.svg" alt="TokTreemap Logo" width="72" height="72" />

# TokTreemap

**AI 编程上下文可视化打包、Token 矩形树图与密钥自动脱敏工具（CLI + 本地 Web UI）**

*一眼看清代码库的 Token 占比，自动识别并脱敏敏感密钥，一键打包精准上下文投喂给 Claude、ChatGPT、Gemini、DeepSeek 等任意大模型。*

[English](README.md) · [简体中文](README_zh.md)

[![npm version](https://img.shields.io/npm/v/toktreemap?color=10b981)](https://www.npmjs.com/package/toktreemap)
[![npm downloads](https://img.shields.io/npm/dm/toktreemap?color=6366f1)](https://www.npmjs.com/package/toktreemap)
[![CI](https://github.com/yangli12138/toktreemap/actions/workflows/ci.yml/badge.svg)](https://github.com/yangli12138/toktreemap/actions/workflows/ci.yml)
[![Zero Dependencies](https://img.shields.io/badge/运行时依赖-0-06b6d4.svg)](#核心特性)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](package.json)

<br />

<img src="docs/screenshot.png" alt="TokTreemap 交互式 Token 矩形树图与密钥安全护盾界面" width="100%" />

</div>

---

## 为什么做 TokTreemap？

几乎所有在日常使用 ChatGPT / Claude / DeepSeek / Gemini 辅助编程的开发者，每天都会遇到三个痛点：

1. **不知道谁吃掉了上下文额度**：打包完才发现超出 128K 窗口，翻半天才发现是某个测试 JSON 或历史目录占了 60% 的 Token。
2. **担心不小心把密钥贴给大模型**：代码里残留的 API Key、`.env` 密码、数据库连接串、私钥一不小心就跟着剪贴板发了出去。
3. **手动挑选关联文件太繁琐**：排查一个 Bug 时，需要手动把目标文件以及它 `import` 的模块和调用方挨个勾选出来。

**TokTreemap** 用**零配置 + 零运行时依赖**彻底解决以上问题：

### 核心特性

- **交互式 Token 矩形树图（Treemap）**：就像“大模型 Token 版 WizTree / SpaceSniffer”。一眼锁定 Token 大户，**双击目录钻取查看内部**，**单击方块勾选/排除**，支持按**编程语言 / 选中状态 / 密钥风险**三种模式着色。
- **内置密钥与隐私自动脱敏护盾（默认开启）**：内置 24 条高精度检测规则（AWS、GCP、OpenAI、Anthropic、GitHub、GitLab、Stripe、Slack、PEM 私钥块、带密码数据库连接串、JWT、`.env` 敏感配置、高熵硬编码赋值），支持自定义正则，并替换为确定性占位符 `[REDACTED:RULE#N]`（既不泄露真密钥，又保留语义引用关系）。
- **多语言依赖智能扩展（`+关联依赖`）**：悬停在任意文件上点击 `+关联依赖`，自动解析静态导入图（支持 TS/JS 含 `@/` 别名与 NodeNext、Python、Go、Rust、C/C++、CSS/SCSS），一键拉入上下游关联文件。
- **智能 Token 压缩模式**：支持**完整代码**、**精简去注释**（安全保留字符串中的 URL，节省约 20%–35% Token）与**骨架大纲**（仅提取导入/类/接口/函数签名，节省约 60%–85% Token）。
- **实时大模型窗口预算条**：实时对比所选文件在 Claude 200K / GPT-4o 128K / DeepSeek 128K / Gemini 1M 下的窗口占用率与预估输入费用。
- **4 种输出格式 + 6 套提示词模板 + Git Diff**：支持 Claude XML、Markdown、JSON、Plain，支持仅选 Git 变更文件并嵌入已脱敏的 `git diff`，支持保存 `.toktreemap.json` 预设方案。
- **100% 本地运行 & 安全加固**：零云端上传、零遥测、零运行时依赖。本地 Web 服务仅监听 `127.0.0.1`，并内置防路径穿越、防 DNS 重绑定与跨源校验。

---

## 快速上手

```bash
# 1. 启动本地可视化工作台（自动打开浏览器，支持中英文一键切换）
npx toktreemap

# 2. 命令行一键打包、自动脱敏密钥并直接复制到剪贴板
npx toktreemap pack --copy

# 3. 仅打包当前 Git 改动文件 + 附带 Git Diff，用于快速 AI Code Review
npx toktreemap pack --changed --diff --recipe code-review --copy

# 4. 在终端查看 Token 占比分布与主流大模型上下文窗口占用情况
npx toktreemap scan

# 5. 扫描仓库硬编码密钥（检测到密钥时返回退出码 1，可直接接入 CI / pre-commit）
npx toktreemap audit --fail-on-secrets
```

也可以全局安装：

```bash
npm install -g toktreemap
```

---

## 常用命令行参数

| 命令 / 参数 | 说明 |
| --- | --- |
| `toktreemap [dir]` | 启动本地交互式 Web UI（支持 `-p/--port` 和 `--no-open`） |
| `toktreemap pack [dir]` | 命令行打包上下文 |
| `toktreemap scan [dir]` | 终端展示 Token 分布柱状图与大模型窗口适配度 |
| `toktreemap audit [dir]` | 终端输出密钥安全审计报告（支持 `--fail-on-secrets` 和 `--json`） |
| `-f, --format <type>` | 输出格式：`xml`（默认，推荐给 Claude/Gemini）、`markdown`/`md`、`json`、`plain` |
| `-c, --copy` | 直接复制到系统剪贴板（完整支持 Windows/macOS/Linux UTF-8 中文） |
| `-o, --output <file>` | 输出到指定文件 |
| `--stdout` | 输出到标准输出（方便管道组合） |
| `--compress <mode>` | 压缩模式：`compact`（去注释空行）或 `outline`（代码骨架大纲） |
| `--changed` / `--diff [ref]` | 仅选 Git 变更文件 / 嵌入已脱敏的 `git diff` |
| `-i, --include` / `-e, --exclude` | 按 Glob 过滤包含或排除的文件 |
| `--preset <name>` | 加载 `.toktreemap.json` 中保存的命名预设 |
| `--recipe <id>` | 置顶内置提示词模板（`bug-hunt`、`code-review`、`architecture`、`refactor`、`unit-tests`） |
| `--max-tokens <n>` | 设置最大 Token 上限 |
| `--no-redact` | 关闭自动密钥脱敏（不建议） |

---

## 预设方案（`.toktreemap.json`）

在 Web UI 点击右上角「预设方案」即可把当前勾选的文件组合、格式、压缩模式保存到项目根目录的 `.toktreemap.json`，方便团队共享或在 CLI 中一键复用：

```bash
npx toktreemap pack --preset auth-flow --copy
```

---

## 参与贡献

欢迎提交 PR 来补充更多密钥检测规则、更多编程语言的依赖解析器、或者优化可视化体验！详情请见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开源协议

基于 [MIT](LICENSE) 协议开源。
