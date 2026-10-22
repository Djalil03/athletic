import type { Equipment } from '@athletic/core';
import { useQueryClient } from '@tanstack/react-query';
import { getGetMeQueryKey, useGetMe, useUpdateMe, type UserDto } from '@/shared/api';

/** «Мой зал» of the profile (task 025): null while not set. */
export function useMyGym(): Equipment[] | null {
  const me = useGetMe({ query: { staleTime: 5 * 60_000 } });
  return me.data?.gymEquipment ?? null;
}

/** PATCH /me { gymEquipment }; the profile query takes the answer at once. */
export function useSaveGym() {
  const qc = useQueryClient();
  const update = useUpdateMe();
  const save = async (gym: Equipment[] | null): Promise<UserDto> => {
    const me = await update.mutateAsync({ data: { gymEquipment: gym } });
    qc.setQueryData(getGetMeQueryKey(), me);
    return me;
  };
  return { save, saving: update.isPending, error: update.error };
}
