import { Module } from '@nestjs/common';
import { AdminController } from './interface/http/admin.controller.js';

/** /admin — registered last, see ProfileModule about the order. */
@Module({ controllers: [AdminController] })
export class AdminModule {}
