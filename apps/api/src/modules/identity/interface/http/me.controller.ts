import { EQUIPMENT } from '@athletic/core';
import { Body, Controller, Delete, Get, HttpCode, Ip, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { ChangePassword, DeleteAccount } from '../../application/account.use-cases.js';
import { GetMe } from '../../application/get-me.use-case.js';
import { UpdateMe } from '../../application/update-me.use-case.js';
import { AuthResponseDto, UserDto } from './auth.dto.js';
import { toAuthResponseDto, toUserDto } from './mappers.js';
import { ChangePasswordDto, DeleteAccountDto, UpdateMeDto } from './me.dto.js';

/** The profile part of /me; the training part lives in the training module under the same tag. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(
    private readonly me: GetMe,
    private readonly update: UpdateMe,
    private readonly changePassword: ChangePassword,
    private readonly deleteAccount: DeleteAccount,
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

  @Post('password')
  @HttpCode(200)
  @ApiOkResponse({
    type: AuthResponseDto,
    description:
      'The password is changed; this device gets a new session, the refresh tokens of the others are revoked. 400 wrong_password',
  })
  @ApiTooManyRequestsResponse({ description: 'too_many_attempts, as a sign-in' })
  async changeMyPassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Ip() ip: string,
  ): Promise<AuthResponseDto> {
    return toAuthResponseDto(
      await this.changePassword.execute({
        userId: user.id,
        currentPassword: dto.currentPassword,
        newPassword: dto.newPassword,
        ip,
      }),
    );
  }

  @Delete()
  @HttpCode(204)
  @ApiNoContentResponse({
    description: 'The account and everything of it are gone at once. 400 wrong_password',
  })
  @ApiConflictResponse({ description: 'last_admin: the only administrator stays' })
  @ApiTooManyRequestsResponse({ description: 'too_many_attempts, as a sign-in' })
  async deleteMyAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeleteAccountDto,
    @Ip() ip: string,
  ): Promise<void> {
    await this.deleteAccount.execute({ userId: user.id, password: dto.password, ip });
  }
}
