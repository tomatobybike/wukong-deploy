---
sidebar_position: 1
---

# 项目结构

一个良好的项目结构对于高效的部署至关重要。以下是推荐的项目结构：

```
project-root/
├── .wukong-deploy/        # wukong-deploy 配置与密钥目录（已加入 .gitignore）
│   ├── config.mjs         # 部署配置文件
│   ├── .env.wukong        # 环境变量文件（服务器登陆密码等）
├── logs/                  # 部署日志文件夹
│   ├── 2020-08-08/        # 年月日日志文件夹
│       ├── wukong.log     # 日志
```

> 备份存放在 `~/.wukong-deploy/backups/`，不在项目目录内；旧版本遗留的项目 `backup/` 不会被修改。

## 最佳实践

1. **使用环境变量**
   - 将敏感信息（服务器密码）存储在 `.env.wukong` 文件中
