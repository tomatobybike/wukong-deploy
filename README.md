## 📦 `wukong-deploy`

<p align="center">
  <img src="https://raw.githubusercontent.com/tomatobybike/wukong-deploy/main/images/logo.svg" width="200" alt="wukong-dev Logo" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/wukong-deploy"><img src="https://img.shields.io/npm/v/wukong-deploy.svg" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/wukong-deploy"><img src="https://img.shields.io/npm/dm/wukong-deploy.svg" alt="downloads"></a>
  <a href="https://github.com/tomatobybike/wukong-deploy/blob/master/LICENSE"><img src="https://img.shields.io/github/license/tomatobybike/wukong-deploy.svg" alt="license"></a>
  <a href="https://github.com/tomatobybike/wukong-deploy"><img src="https://img.shields.io/github/stars/tomatobybike/wukong-deploy.svg?style=social" alt="GitHub stars"></a>
  <a href="https://github.com/tomatobybike/wukong-deploy/issues"><img src="https://img.shields.io/github/issues/tomatobybike/wukong-deploy.svg" alt="issues"></a>
</p>

> ⚡️ A lightweight Node.js CLI for remote server deployment — run any command queue with a single line.

English | [简体中文](./README.zh-CN.md)

---

## 📚 Table of Contents

- [📦 `wukong-deploy`](#-wukong-deploy)
- [📚 Table of Contents](#-table-of-contents)
- [✨ Features](#-features)
- [🧱 Requirements](#-requirements)
- [📦 Installation](#-installation)
- [🚀 Usage](#-usage)
  - [CLI Commands](#cli-commands)
- [⚙️ Configuration](#️-configuration)
  - [`.wukong-deploy/config.mjs`](#wukong-deployconfigmjs)
    - [Upload Command (SPA Frontend Deployment) (version \>=1.2.42)](#upload-command-spa-frontend-deployment-version-1242)
- [➕ Adding Multiple Servers](#-adding-multiple-servers)
- [🌱 Environment Variables](#-environment-variables)
  - [Example `.env`](#example-env)
- [📷 Demo](#-demo)
- [🖥 Supported Platforms](#-supported-platforms)
- [📦 Upgrade](#-upgrade)
- [🌏 Multi-language Support](#-multi-language-support)
- [📜 Changelog](#-changelog)
- [🐛 Troubleshooting](#-troubleshooting)
- [📄 License](#-license)
- [🔍 Keywords](#-keywords)

---

## ✨ Features

- 🚀 One-command deployment to remote servers
- 🔐 Secure SSH + SCP support
- 📁 Custom file/folder inclusion
- 📦 Easily configurable with `config.mjs` and `.env`
- 🌍 Multilingual CLI: English / 简体中文
- 🧪 Robust stderr error matching

---

## 🧱 Requirements

- Node.js >= 18.0.0
- Linux / macOS (recommended)
- Windows

---

## 📦 Installation

```bash
npm install -g wukong-deploy
# or
yarn global add wukong-deploy
```

---

## 🚀 Usage

### CLI Commands

```bash
wukong-deploy init       # Generate .wukong-deploy/config.mjs and .wukong-deploy/.env.wukong
wukong-deploy deploy     # Interactive deployment
wukong-deploy deploy dev # Deploy using specific server key
wukong-deploy backup     # Back up config & env to ~/.wukong-deploy/backups/
wukong-deploy clear      # Clear backups in ~/.wukong-deploy/backups/
```

> Backups go to `~/.wukong-deploy/backups/`, never into the project directory, so passwords in `.env.wukong` cannot be committed or packed with a public project.

Set environment variables on the fly:

```bash
WUKONG_LANG=en WUKONG_DEBUG=1 wukong-deploy deploy
```

---

## ⚙️ Configuration

### `.wukong-deploy/config.mjs`

> Legacy `config/config.mjs` and root `.env.wukong` are still read as fallbacks. Run `wukong-deploy init` to migrate them into `.wukong-deploy/` (original files are kept).

```js
export default {
  showCommandLog: true,
  servers: {
    dev: {
      name: 'Dev Server',
      host: '192.168.0.123',
      username: 'root',
      passwordEnv: 'SERVER_DEV_PASSWORD',
      commands: [
        {
          cmd: 'git pull',
          cwd: '/your/project',
          description: 'Update code',
          exitOnStdErr: false,
          errorMatch: /Permission denied/
        },
        {
          cmd: 'npm run build',
          cwd: '/your/project',
          description: 'Build project',
          exitOnStdErr: false,
          errorMatch: /Permission denied/
        }
      ],
      finishMsg: '🎉 Deployment completed'
    }
  }
}
```

version >=1.2.8

you can run local commands:

```js
export default {
  showCommandLog: true,
  servers: {
    dev: {
      name: 'Dev Server',
      host: '192.168.0.123',
      username: 'root',
      passwordEnv: 'SERVER_DEV_PASSWORD',
      commands: [
        {
          cmd: 'git pull',
          cwd: '/your/project',
          description: 'Update code',
          exitOnStdErr: false,
          errorMatch: /Permission denied/
        },
        {
          cmd: 'npm run build',
          cwd: '/your/project',
          description: 'Build project',
          exitOnStdErr: false,
          errorMatch: /Permission denied/
        },
        {
          cmd: 'curl http://www.google.com/',
          description: 'curl url',
          isLocal: true
        },
        {
          cmd: 'yarn -v',
          description: 'show yarn version',
          isLocal: true
        },
        {
          cmd: 'open http://www.google.com/',
          description: 'open url',
          isLocal: true
        }
      ],
      finishMsg: '🎉 Deployment completed'
    }
  }
}
```

#### Upload Command (SPA Frontend Deployment) (version >=1.2.42)

For SPA (Single Page Application) projects, you can use the `upload` command type to compress the local build output, upload it to the server, and extract it automatically:

```js
{
  upload: {
    local: './dist',                // local directory to upload
    remote: '/www/wwwroot/app/dist/', // remote target directory
    backup: true,                    // backup existing remote dir before overwrite
    format: 'tar'                    // backup format: 'tar' (default, tar.gz) or 'zip'
  },
  description: 'Compress and upload dist'
}
```

The upload pipeline:
1. **Backup** (if `backup: true`): backs up existing remote directory as `dist_backup_<timestamp>.tar.gz` (or `.zip`, depending on `format`)
2. **Compress** local directory to `.zip` (cross-platform, uses Node.js `archiver`)
3. **Upload** the zip file to server `/tmp`
4. **Extract** with `unzip -o` to the target path (auto-installs `unzip` if missing)
5. **Cleanup** temporary zip files on both local and remote

Full SPA deployment example:

```js
export default {
  servers: {
    dev: {
      name: 'Dev Server',
      host: '123.45.67.89',
      username: 'root',
      passwordEnv: 'SERVER_DEV_PASSWORD',
      commands: [
        {
          cmd: 'rm -rf dist/',
          isLocal: true,
          description: 'Clean local dist'
        },
        {
          cmd: 'pnpm run build:dev',
          isLocal: true,
          description: 'Build project'
        },
        {
          upload: {
            local: './dist',
            remote: '/www/wwwroot/ai/dist/',
            backup: true,
            format: 'tar'
          },
          description: 'Compress & upload dist'
        }
      ],
      finishMsg: '🎉 Deployment completed'
    }
  }
}
```

---

## ➕ Adding Multiple Servers

To deploy to more environments, simply add more entries in the `servers` field:

```js
export default {
  servers: {
    dev: {
      /* ... */
    },
    staging: {
      name: 'Staging Server',
      host: '123.45.67.89',
      username: 'deploy',
      passwordEnv: 'SERVER_STAGING_PASSWORD',
      commands: [
        {
          cmd: 'npm run build',
          cwd: '/srv/app',
          description: 'Build app',
          exitOnStdErr: false,
          errorMatch: /Permission denied/
        }
      ],
      finishMsg: '🚀 Staging deployment done'
    },
    prod: {
      /* ... */
    }
  }
}
```

Then, define each server's password (or other secrets) in your `.env.wukong` file:

```env
SERVER_DEV_PASSWORD=your_dev_password
SERVER_STAGING_PASSWORD=your_staging_password
SERVER_PROD_PASSWORD=your_prod_password
```

To deploy to a specific server:

```bash
wukong-deploy deploy staging
```

---

## 🌱 Environment Variables

You can define these variables in `.env.wukong`, or export them in `.bashrc` / `.zshrc`:

| Variable          | Description                 | Example |
| ----------------- | --------------------------- | ------- |
| `WUKONG_DEV_MODE` | Enable verbose/dev mode     | `1`     |
| `WUKONG_LANG`     | CLI language (`zh` or `en`) | `zh`    |
| `WUKONG_NO_EMOJI` | Disable emoji output        | `1`     |
| `WUKONG_DEBUG`    | Enable internal debug logs  | `1`     |

💡 `WUKONG_NO_EMOJI`: 某些 Windows 终端（如旧版 CMD）对 emoji 显示不友好，建议设置为 `1` 禁用。

### Example `.env.wukong`

```env
WUKONG_DEV_MODE=1
WUKONG_LANG=zh
WUKONG_NO_EMOJI=1
WUKONG_DEBUG=1

# Server login credentials
SERVER_DEV_PASSWORD=your_password
SERVER_STAGING_PASSWORD=your_password
```

> **Compatibility**: Prior to v1.2.42, `.env` was used. The current version still reads `.env` as a fallback, but `.env.wukong` (generated by `wukong-deploy init`) takes precedence.

---

## 📷 Demo

```bash
wukong-deploy deploy
```

![Demo](./images/demo.svg)

---

## 🖥 Supported Platforms

- macOS
- Linux
- Windows (Windows Terminal or Git Bash recommended to avoid encoding and emoji problems in CMD)

---

## 📦 Upgrade

```bash
npm update -g wukong-deploy
# or
yarn global upgrade wukong-deploy
```

---

## 🌏 Multi-language Support

Automatically switches between Chinese and English based on your terminal's system language, no extra configuration needed.

| Language Environment Variable | Language |
| ----------------------------- | -------- |
| `LANG=zh_CN.UTF-8`            | Chinese  |
| `LANG=en_US.UTF-8`            | English  |

You can also force the language via command-line argument:

```bash
wukong-deploy --lang=zh   # 强制中文
wukong-deploy --lang=en   # Force English
```

Or configure it in your `.env.wukong` file similarly:

```bash
WUKONG_LANG=zh   # 强制中文
WUKONG_LANG=en   # Force English
```

---

## 📜 Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release history.

---

## 🐛 Troubleshooting

- **Garbled characters in Windows terminal**: It is recommended to use a UTF-8 capable terminal, such as Windows Terminal.

- **Emoji not displaying**: Set `WUKONG_NO_EMOJI=1`

- **Server login failure**:

  - Please verify that the password in `.wukong-deploy/.env.wukong` and the username in `.wukong-deploy/config.mjs` are correct.

- **PowerShell Error: Cannot load file `wukong-deploy.ps1` (execution policy restriction)**:

  - **Cause**:
    By default, PowerShell blocks the execution of `.ps1` script files. When installing global packages via `npm install -g`, a `.ps1` launcher is created, which may be blocked on your system.

  - **Solution 1 (recommended)**:
    Set a more permissive execution policy for the current user:

    ```powershell
    Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
    ```

    ✅ Run PowerShell as Administrator when executing this command.

  - **Solution 2**:
    Use `yarn` for global installation (no `.ps1` script generated):

    ```bash
    npm uninstall -g wukong-deploy
    yarn global add wukong-deploy
    ```

  - **Solution 3**:
    Manually delete the `.ps1` launcher script. PowerShell will then use the `.cmd` file instead.

    Default global path:

    ```
    C:\Users\<YourUsername>\AppData\Roaming\npm\wukong-deploy.ps1
    ```

    ⚠️ This file may be regenerated if you reinstall the package via npm.

  - **Solution 4**:
    Run the CLI directly via Node.js (bypasses shell script entirely):

    ```bash
    node "$(npm root -g)/wukong-deploy/bin/cli.js"
    ```

---

## 📄 License

[MIT](./LICENSE)

---

## 🔍 Keywords

<!-- cli, deploy, deployment, ssh ,multi-server ,automation ,javascript, nodejs ,command-line ,script ,frontend ,remote server, server management ,server deployment -->
