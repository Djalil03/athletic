import type { Session } from '../../application/session-issuer.js';
import type { User } from '../../domain/user.js';
import type { AuthResponseDto, UserDto } from './auth.dto.js';

export const toUserDto = (u: User): UserDto => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName,
  locale: u.locale,
  role: u.role,
  gymEquipment: u.gymEquipment,
  dumbbellStep: u.dumbbellStep,
  waterGoalMl: u.waterGoalMl,
});

export const toAuthResponseDto = (s: Session): AuthResponseDto => ({
  accessToken: s.accessToken,
  refreshToken: s.refreshToken,
  expiresIn: s.expiresIn,
  user: toUserDto(s.user),
});
