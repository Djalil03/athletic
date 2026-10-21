import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { TrainingController } from './training.controller.js';
import { TrainingService } from './training.service.js';

@Module({
  imports: [CatalogModule],
  controllers: [TrainingController],
  providers: [TrainingService],
})
export class TrainingModule {}
