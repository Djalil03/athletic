import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../../shared/http/auth.js';
import { ListUsers, SetUserRole } from '../../application/admin-users.use-cases.js';
import { IssuePasswordLink } from '../../application/password-reset.use-cases.js';
import { AdminUsersDto, AdminUsersQueryDto, PasswordLinkDto, SetUserRoleDto } from './admin.dto.js';

/** «Пользователи» (task 064): who they are; never workouts, body weight or food. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly list: ListUsers,
    private readonly setRole: SetUserRole,
    private readonly link: IssuePasswordLink,
  ) {}

  @Get()
  @ApiOkResponse({ type: AdminUsersDto })
  async listUsers(@Query() query: AdminUsersQueryDto): Promise<AdminUsersDto> {
    const page = await this.list.execute(query.q ?? '', query.offset ?? 0);
    return {
      more: page.more,
      items: page.items.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
        lastWorkoutOn: u.lastWorkoutOn,
      })),
    };
  }

  @Post(':id/password-link')
  @ApiOkResponse({
    type: PasswordLinkDto,
    description: 'One-time, 24 hours; the earlier link of the user stops working',
  })
  async issuePasswordLink(@Param('id', ParseUUIDPipe) id: string): Promise<PasswordLinkDto> {
    const { token, expiresAt } = await this.link.execute(id);
    return { token, expiresAt: expiresAt.toISOString() };
  }

  @Put(':id/role')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'The role is set; routes of the admin area see it at once' })
  @ApiConflictResponse({ description: 'last_admin: the only administrator keeps the role' })
  async setUserRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserRoleDto,
  ): Promise<void> {
    await this.setRole.execute(id, dto.role);
  }
}
