import { Module } from '@nestjs/common';
import { LastWorkoutDays } from '../training/last-workout.js';
import { ListUsers, SetUserRole } from './application/admin-users.use-cases.js';
import { LAST_WORKOUT_READER } from './domain/ports.js';
import { IdentityModule } from './identity.module.js';
import { AdminController } from './interface/http/admin.controller.js';
import { AdminUsersController } from './interface/http/admin-users.controller.js';

/** /admin — registered last, see ProfileModule about the order. */
@Module({
  imports: [IdentityModule],
  controllers: [AdminController, AdminUsersController],
  providers: [
    LastWorkoutDays,
    { provide: LAST_WORKOUT_READER, useExisting: LastWorkoutDays },
    ListUsers,
    SetUserRole,
  ],
})
export class AdminModule {}
