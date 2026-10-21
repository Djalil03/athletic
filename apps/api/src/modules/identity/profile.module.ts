import { Module } from '@nestjs/common';
import { IdentityModule } from './identity.module.js';
import { MeController } from './interface/http/me.controller.js';

/**
 * GET/PATCH /me. A module of its own only so the app can register it after the catalog:
 * module order is the path order in openapi.json, which the clients are generated from.
 */
@Module({ imports: [IdentityModule], controllers: [MeController] })
export class ProfileModule {}
