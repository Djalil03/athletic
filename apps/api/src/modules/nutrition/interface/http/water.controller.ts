import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../../../shared/http/auth.js';
import { Water } from '../../application/water.use-cases.js';
import { DateParamDto } from './diary.dto.js';
import { WaterDto, WaterInputDto } from './water.dto.js';

// The application view has exactly the response DTO shape, so no mapping step is needed.
/** Water by glasses (task 052, SPEC app-v2 H4, N8): one value a day. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('me/water')
export class WaterController {
  constructor(private readonly water: Water) {}

  @Get(':date')
  @ApiOkResponse({ type: WaterDto, description: '400 date_out_of_range — after tomorrow' })
  getWater(@CurrentUser() user: AuthUser, @Param() { date }: DateParamDto): Promise<WaterDto> {
    return this.water.get(user.id, date);
  }

  @Put(':date')
  @ApiOkResponse({ type: WaterDto, description: 'The same value again changes nothing' })
  putWater(
    @CurrentUser() user: AuthUser,
    @Param() { date }: DateParamDto,
    @Body() dto: WaterInputDto,
  ): Promise<WaterDto> {
    return this.water.set(user.id, date, dto.glasses);
  }
}
