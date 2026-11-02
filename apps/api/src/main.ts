import { createApp, setupDocs } from './app.js';
import { ConfigError, describeConfig, loadConfig } from './shared/config/config.js';

function configOrExit() {
  try {
    return loadConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}

const config = configOrExit();
const app = await createApp(config);
setupDocs(app, config);
await app.listen(config.port);
console.log(describeConfig(config));
