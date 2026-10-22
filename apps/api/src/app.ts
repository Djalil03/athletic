import 'reflect-metadata';
import { Controller, Get, Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { CatalogModule } from './modules/catalog/index.js';
import { AdminModule, IdentityModule, ProfileModule } from './modules/identity/index.js';
import { Public } from './shared/http/auth.js';
import { CONFIG, loadConfig, type AppConfig } from './shared/config/config.js';
import { DomainErrorFilter } from './shared/http/domain-error.filter.js';
import { DbModule } from './shared/db/db.module.js';
import { NutritionModule } from './modules/nutrition/index.js';
import { TrainingModule } from './modules/training/index.js';

@Controller('health')
class HealthController {
  @Public()
  @Get()
  health() {
    return { ok: true };
  }
}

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
      // Order = path order in openapi.json (the generated clients follow it).
      IdentityModule,
      CatalogModule,
      ProfileModule,
      TrainingModule,
      NutritionModule,
      AdminModule,
    ],
    controllers: [HealthController],
  })
  class AppModule {}
  return AppModule;
}

export async function createApp(config: AppConfig = loadConfig()): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(buildAppModule(config), {
    logger: ['error', 'warn', 'log'],
  });
  app.setGlobalPrefix('api');
  // Exercise images (task 024): content-addressed by slug and position, so cached for a year.
  app.useStaticAssets(config.mediaDir, { prefix: '/media/', maxAge: '365d', immutable: true });
  app.enableCors({ origin: config.webOrigin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new DomainErrorFilter());
  app.enableShutdownHooks();
  return app;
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
