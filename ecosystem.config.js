// PM2 process config — keeps all dev servers running indefinitely.
// Start:   pm2 start ecosystem.config.js
// Stop:    pm2 stop all
// Logs:    pm2 logs
// Restart: pm2 restart all
// Status:  pm2 status
module.exports = {
  apps: [
    {
      name: "www",
      cwd: "/home/grit/code/restassured-s2/apps/www",
      script: "pnpm",
      args: "dev --port 3000",
      env: { NODE_ENV: "development" },
      watch: false,
      autorestart: true,
    },
    {
      name: "app",
      cwd: "/home/grit/code/restassured-s2/apps/app",
      script: "pnpm",
      args: "dev --port 3001",
      env: { NODE_ENV: "development" },
      watch: false,
      autorestart: true,
    },
    {
      name: "django",
      cwd: "/home/grit/code/restassured-s2/api",
      script: "/home/grit/code/restassured/api/.venv/bin/python3.12",
      args: "manage.py runserver 8000",
      env: { DJANGO_SETTINGS_MODULE: "restassured_api.settings" },
      watch: false,
      autorestart: true,
    },
    {
      name: "chain",
      cwd: "/home/grit/code/restassured-s2/services/chain",
      script: "pnpm",
      args: "dev",
      env: { NODE_ENV: "development", PORT: "4000" },
      watch: false,
      autorestart: true,
    },
  ],
};
