const { getConfig } = require('./config');
const { WorkbenchDatabase } = require('./db/database');
const { createApp } = require('./app');

function startServer() {
  const config = getConfig();
  const db = new WorkbenchDatabase(config.dbPath);
  const app = createApp({ db, config });

  const server = app.listen(config.port, config.host, () => {
    console.log(
      `Germany Jobs Self Prompt Structure running at http://${config.host}:${config.port}`
    );
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { app, db, server };
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
