import 'reflect-metadata';
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { CatalogModule } from './modules/catalog/index.js';
import { AdminModule, IdentityModule, ProfileModule } from './modules/identity/index.js';
import { CONFIG, loadConfig, type AppConfig } from './shared/config/config.js';
import { DomainErrorFilter } from './shared/http/domain-error.filter.js';
import { DbModule } from './shared/db/db.module.js';
import { Drain } from './shared/health/drain.js';
import { HealthModule } from './shared/health/health.module.js';
import { validationException } from './shared/http/validation.js';
import { UnhandledErrorFilter } from './shared/http/unhandled-error.filter.js';
import { NutritionModule } from './modules/nutrition/index.js';
import { TrainingModule } from './modules/training/index.js';

export function buildAppModule(config: AppConfig) {
  @Module({
    imports: [
      {
        module: class ConfigModule {},
        global: true,
        providers: [{ provide: CONFIG, useValue: config }],
        exports: [CONFIG],
      },
      DbModule,
      HealthModule,
      // Order = path order in openapi.json (the generated clients follow it).
      IdentityModule,
      CatalogModule,
      ProfileModule,
      TrainingModule,
      NutritionModule,
      AdminModule,
    ],
  })
  class AppModule {}
  return AppModule;
}

export async function createApp(config: AppConfig = loadConfig()): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(buildAppModule(config), {
    logger: ['error', 'warn', 'log'],
  });
  app.setGlobalPrefix('api');
  // Behind nginx and the like: req.ip and req.protocol from X-Forwarded-* (task 059).
  app.set('trust proxy', config.trustProxy);
  app.use(app.get(Drain).closeConnections);
  // Exercise images (task 024): content-addressed by slug and position, so cached for a year.
  app.useStaticAssets(config.mediaDir, { prefix: '/media/', maxAge: '365d', immutable: true });
  app.enableCors({ origin: config.webOrigin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // The target gives the bounds of a failed field (task 062).
      validationError: { target: true, value: false },
      exceptionFactory: validationException,
    }),
  );
  // The catch-all first: Nest tries the global filters from the last one registered.
  app.useGlobalFilters(
    new UnhandledErrorFilter(app.get(HttpAdapterHost).httpAdapter),
    new DomainErrorFilter(),
  );
  // SIGTERM / SIGINT: stop (Drain), close the pool, exit 0 — not re-raise the signal (task 059).
  app.enableShutdownHooks(['SIGTERM', 'SIGINT'], { useProcessExit: true });
  return app;
}

/** /api/docs, when the config allows it (off in production unless API_DOCS=true). */
export function setupDocs(app: INestApplication, config: AppConfig): void {
  if (config.apiDocs) SwaggerModule.setup('api/docs', app, buildOpenApi(app));
}

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const doc = new DocumentBuilder()
    .setTitle('Athletic API')
    .setDescription(
      'Training periodisation, logs and nutrition. Clients are generated from this spec.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  // Plain method names → readable generated clients (useGetToday, logWorkout, …).
  return SwaggerModule.createDocument(app, doc, {
    operationIdFactory: (_controller, method) => method,
  });
}
