import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../../shared/http/auth.js';
import { AdminPingDto } from './admin.dto.js';

/** Admin area. For now only a probe for the role guard; content editing arrives with task 002. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('admin')
@Controller('admin')
export class AdminController {
  @Get('ping')
  @ApiOkResponse({ type: AdminPingDto })
  pingAdmin(): AdminPingDto {
    return { ok: true };
  }
}
