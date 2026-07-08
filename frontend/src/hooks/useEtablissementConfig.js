import { useQuery } from '@tanstack/react-query';
import { getEtablissementConfig } from '../api/users';

export const ETABLISSEMENT_CONFIG_QUERY_KEY = ['etablissement-config'];

export function useEtablissementConfig() {
  return useQuery({
    queryKey: ETABLISSEMENT_CONFIG_QUERY_KEY,
    queryFn: () => getEtablissementConfig().then((r) => r.data),
    staleTime: 1000 * 60 * 10,
  });
}
