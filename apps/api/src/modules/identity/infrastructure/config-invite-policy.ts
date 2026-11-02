import { createHash, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type AppConfig } from '../../../shared/config/config.js';
import type { InvitePolicy } from '../domain/ports.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** REGISTRATION_CODE: empty — open registration; else the code, compared in constant time. */
@Injectable()
export class ConfigInvitePolicy implements InvitePolicy {
  private readonly code: Buffer | null;

  constructor(@Inject(CONFIG) config: AppConfig) {
    this.code = config.registrationCode ? digest(config.registrationCode) : null;
  }

  codeRequired(): boolean {
    return this.code !== null;
  }

  accepts(code: string | undefined): boolean {
    // Digests have one length, so the comparison takes the same time for any code sent.
    return this.code === null || timingSafeEqual(digest(code ?? ''), this.code);
  }
}
