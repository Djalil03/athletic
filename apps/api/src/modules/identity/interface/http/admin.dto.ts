import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class AdminPingDto {
  @ApiProperty() ok: boolean;
}

/** One user of the list (task 064): who, when they came, when they last trained. */
export class AdminUserDto {
  @ApiProperty() id: string;
  @ApiProperty() displayName: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: ['user', 'admin'] }) role: 'user' | 'admin';
  @ApiProperty({ description: 'ISO date and time of the registration' }) createdAt: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'YYYY-MM-DD of the last workout; null for none. Nothing else of the training.',
  })
  lastWorkoutOn: string | null;
}

export class AdminUsersDto {
  @ApiProperty({ type: [AdminUserDto] }) items: AdminUserDto[];
  @ApiProperty({ description: 'There are more: ask with the next offset' }) more: boolean;
}

export class AdminUsersQueryDto {
  @ApiPropertyOptional({ description: 'In the name or the address' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  offset?: number;
}

export class SetUserRoleDto {
  @ApiProperty({ enum: ['user', 'admin'] }) @IsIn(['user', 'admin']) role: 'user' | 'admin';
}

export class PasswordLinkDto {
  @ApiProperty({ description: 'In the link /reset/<token>; shown once, not kept' }) token: string;
  @ApiProperty({ description: 'ISO date and time it stops working (24 hours)' }) expiresAt: string;
}
