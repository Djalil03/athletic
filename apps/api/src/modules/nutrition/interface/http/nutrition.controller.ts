import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { NutritionProfiles } from '../../application/nutrition-profile.use-cases.js';
import type { NutritionProfile } from '../../domain/nutrition-profile.js';
import {
  DailyTargetsDto,
  NutritionProfileDto,
  NutritionProfileInputDto,
  TargetsQueryDto,
} from './nutrition.dto.js';

const toProfileDto = (p: NutritionProfile): NutritionProfileDto => ({
  sex: p.sex,
  birthDate: p.birthDate,
  heightCm: p.heightCm,
  activity: p.activity,
  goal: p.goal,
  customTargets: p.customTargets,
});

/** «Питание»: the profile and the daily targets (task 039, SPEC nutrition 4). */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/nutrition')
export class NutritionController {
  constructor(private readonly profiles: NutritionProfiles) {}

  @Get('profile')
  @ApiOkResponse({ type: NutritionProfileDto, description: 'null before the questionnaire' })
  async getNutritionProfile(@CurrentUser() user: AuthUser): Promise<NutritionProfileDto | null> {
    const p = await this.profiles.get(user.id);
    return p ? toProfileDto(p) : null;
  }

  @Put('profile')
  @ApiOkResponse({
    type: NutritionProfileDto,
    description: '400 invalid_profile with field errors',
  })
  async saveNutritionProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: NutritionProfileInputDto,
  ): Promise<NutritionProfileDto> {
    return toProfileDto(
      await this.profiles.save(user.id, { ...dto, customTargets: dto.customTargets ?? null }),
    );
  }

  @Get('targets')
  @ApiOkResponse({
    type: DailyTargetsDto,
    description:
      '409 profile_required before the questionnaire; 409 weight_required with no weight',
  })
  getNutritionTargets(
    @CurrentUser() user: AuthUser,
    @Query() query: TargetsQueryDto,
  ): Promise<DailyTargetsDto> {
    return this.profiles.targets(user.id, query.date);
  }
}
