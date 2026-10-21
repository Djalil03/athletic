import { ApiProperty } from '@nestjs/swagger';

export class AdminPingDto {
  @ApiProperty() ok: boolean;
}
