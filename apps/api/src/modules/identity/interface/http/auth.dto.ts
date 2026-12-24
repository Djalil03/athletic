import { EQUIPMENT, LOCALES, type Equipment, type Locale } from '@athletic/core';
import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../../../shared/http/validation.js';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'djalil@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @ApiProperty({ example: 'Джалиль' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  displayName: string;

  @ApiProperty({ enum: LOCALES, required: false })
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;

  @ApiProperty({ required: false, description: 'Needed when GET /auth/registration says so' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  inviteCode?: string;
}

export class RegistrationRulesDto {
  @ApiProperty({ description: 'Registration asks for an invite code (REGISTRATION_CODE)' })
  codeRequired: boolean;
}

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  password: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  refreshToken: string;
}

export class UserDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() displayName: string;
  @ApiProperty({ enum: LOCALES }) locale: Locale;
  @ApiProperty({ enum: ['user', 'admin'] }) role: 'user' | 'admin';
  @ApiProperty({ enum: EQUIPMENT, isArray: true, nullable: true, description: '«Мой зал»' })
  gymEquipment: Equipment[] | null;
  @ApiProperty({ description: 'Dumbbell / kettlebell weight step, kg per hand (1, 2 or 2,5)' })
  dumbbellStep: number;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Own water goal a day, ml; null — by body weight',
  })
  waterGoalMl: number | null;
}

export class AuthResponseDto {
  @ApiProperty() accessToken: string;
  @ApiProperty() refreshToken: string;
  @ApiProperty({ description: 'Access token lifetime, seconds' }) expiresIn: number;
  @ApiProperty({ type: UserDto }) user: UserDto;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'The token of the link /reset/:token' })
  @IsString()
  @MaxLength(200)
  token: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
