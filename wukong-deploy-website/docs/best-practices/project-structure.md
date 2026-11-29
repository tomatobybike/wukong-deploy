---
sidebar_position: 1
---

# Project Structure

A well-organized project structure is crucial for efficient deployment. Below is a recommended project structure:

```
project-root/
├── .wukong-deploy/        # wukong-deploy config & env directory (gitignored)
│   ├── config.mjs         # Deployment config
│   ├── .env.wukong        # Environment variables (server password)
├── logs/                  # Deployment logs directory
│   ├── 2020-08-08/     # year-month-day logs directory
│       ├── wukong.log     # log
```

> Backups are stored in `~/.wukong-deploy/backups/`, outside the project directory. Old `backup/` folders left by earlier versions are left untouched.

## Best Practices

1. **Use Environment Variables**
   - Store sensitive information in `.env.wukong` files
