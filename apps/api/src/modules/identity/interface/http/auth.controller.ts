import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../shared/http/auth.js';
import { Login } from '../../application/login.use-case.js';
import { Logout } from '../../application/logout.use-case.js';
import { RefreshSession } from '../../application/refresh-session.use-case.js';
import { Register } from '../../application/register.use-case.js';
import { AuthResponseDto, LoginDto, RefreshDto, RegisterDto } from './auth.dto.js';
import { toAuthResponseDto } from './mappers.js';

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUser: Register,
    private readonly loginUser: Login,
    private readonly refreshSession: RefreshSession,
    private readonly logoutUser: Logout,
  ) {}

  @Post('register')
  @ApiOkResponse({ type: AuthResponseDto })
  async register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return toAuthResponseDto(await this.registerUser.execute(dto));
  }

  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthResponseDto })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return toAuthResponseDto(await this.loginUser.execute(dto));
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOkResponse({ type: AuthResponseDto })
  async refresh(@Body() dto: RefreshDto): Promise<AuthResponseDto> {
    return toAuthResponseDto(await this.refreshSession.execute(dto.refreshToken));
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Body() dto: RefreshDto): Promise<void> {
    return this.logoutUser.execute(dto.refreshToken);
  }
}
