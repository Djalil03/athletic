import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DatabaseProbe } from '../db/probe.js';
import { Public } from '../http/auth.js';
import { Drain } from './drain.js';

class HealthDto {
  @ApiProperty() ok: boolean;
}

class LivenessDto {
  @ApiProperty({ enum: ['ok'] }) status: 'ok';
}

class ReadinessDto {
  @ApiProperty({ enum: ['ok', 'error', 'stopping'] }) status: 'ok' | 'error' | 'stopping';
  @ApiProperty({ enum: ['ok', 'down'], required: false, description: 'Absent while stopping' })
  db?: 'ok' | 'down';
}

/** For the proxy, the process manager and the orchestrator; no auth, nothing logged (task 059). */
@ApiTags('health')
@Public()
@Controller('health')
class HealthController {
  constructor(
    private readonly probe: DatabaseProbe,
    private readonly drain: Drain,
  ) {}

  @Get()
  @ApiOperation({ deprecated: true, summary: 'Use /health/live and /health/ready' })
  @ApiOkResponse({ type: HealthDto })
  health(): HealthDto {
    return { ok: true };
  }

  @Get('live')
  @ApiOperation({ summary: 'The process is alive; the database is not asked' })
  @ApiOkResponse({ type: LivenessDto })
  getLiveness(): LivenessDto {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({
    summary: 'Ready for traffic: the database answers and the process is not stopping',
  })
  @ApiOkResponse({ type: ReadinessDto })
  @ApiServiceUnavailableResponse({ type: ReadinessDto })
  async getReadiness(): Promise<ReadinessDto> {
    if (this.drain.stopping) throw new ServiceUnavailableException({ status: 'stopping' });
    if (!(await this.probe.answers()))
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    return { status: 'ok', db: 'ok' };
  }
}

@Module({ controllers: [HealthController], providers: [DatabaseProbe, Drain], exports: [Drain] })
export class HealthModule {}
