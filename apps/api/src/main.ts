import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApi, createApp } from './app.js';
import { loadConfig } from './shared/config/config.js';

const config = loadConfig();
const app = await createApp(config);
SwaggerModule.setup('api/docs', app, buildOpenApi(app));
await app.listen(config.port);
console.log(`Athletic API on http://localhost:${config.port}/api  (docs: /api/docs)`);
