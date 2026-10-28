import { EQUIPMENT } from '@athletic/core';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { GetMe } from '../../application/get-me.use-case.js';
import { UpdateMe } from '../../application/update-me.use-case.js';
import { UserDto } from './auth.dto.js';
import { toUserDto } from './mappers.js';
import { UpdateMeDto } from './me.dto.js';

/** The profile part of /me; the training part lives in the training module under the same tag. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(
    private readonly me: GetMe,
    private readonly update: UpdateMe,
  ) {}

  @Get()
  @ApiOkResponse({ type: UserDto })
  async getMe(@CurrentUser() user: AuthUser): Promise<UserDto> {
    return toUserDto(await this.me.execute(user.id));
  }

  @Patch()
  @ApiOkResponse({ type: UserDto })
  async updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto): Promise<UserDto> {
    return toUserDto(
      await this.update.execute(user.id, {
        displayName: dto.displayName,
        locale: dto.locale,
        // Unique and in the vocabulary's order, so the profile reads the same however it was picked.
        gymEquipment:
          dto.gymEquipment === undefined
            ? undefined
            : dto.gymEquipment && EQUIPMENT.filter((e) => dto.gymEquipment!.includes(e)),
        dumbbellStep: dto.dumbbellStep,
        waterGoalMl: dto.waterGoalMl,
      }),
    );
  }
}
