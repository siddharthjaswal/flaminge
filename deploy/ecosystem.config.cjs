// How pm2 runs the app. Lives in <root>/releases/<release>/deploy, so <root> is three folders up.
const { resolve } = require("node:path");
const root = resolve(__dirname, "../../..");

module.exports = {
  apps: [
    {
      name: "flaminge-web",
      cwd: `${root}/current/web`,
      script: "server.js",
      interpreter: "node",
      node_args: `--env-file=${root}/shared/.env`,
      env: { NODE_ENV: "production", PORT: "3301", HOSTNAME: "127.0.0.1" },
      max_memory_restart: "500M",
      // Lets a try-on that's under way finish before a reload.
      kill_timeout: 20000,
      time: true,
    },
  ],
};
