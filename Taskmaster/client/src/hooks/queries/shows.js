import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

const SHOWS_KEY = ['shows'];
const showKey = (id) => ['shows', 'detail', id];

export const useShowsMeta = (enabled = true) => useQuery({
  queryKey: ['shows', 'meta'],
  queryFn: async () => (await axios.get('/api/shows/meta')).data,
  enabled,
  staleTime: 1000 * 60 * 30,
});

export const useShows = (filters = {}, enabled = true) => useQuery({
  queryKey: [...SHOWS_KEY, 'list', filters],
  queryFn: async () => (await axios.get('/api/shows', { params: filters })).data,
  enabled,
  staleTime: 1000 * 30,
});

export const useShow = (id) => useQuery({
  queryKey: showKey(id),
  queryFn: async () => (await axios.get(`/api/shows/${id}`)).data,
  enabled: Boolean(id),
  staleTime: 1000 * 15,
});

/** Every write returns the fresh show (or part of it) — refresh list + detail. */
function useShowWrite(mutationFn, { waitForRefresh = true } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // SHOWS_KEY also covers the detail query. Waiting means a save finishes once the screen has fresh data.
    onSuccess: () => {
      const refresh = queryClient.invalidateQueries({ queryKey: SHOWS_KEY });
      return waitForRefresh ? refresh : undefined;
    },
  });
}

export const useCreateShow = () => useShowWrite(async ({ data }) => (await axios.post('/api/shows', data)).data);
export const useUpdateShow = () => useShowWrite(async ({ id, data }) => (await axios.patch(`/api/shows/${id}`, data)).data);
export const useDeleteShow = () => useShowWrite(async ({ id }) => (await axios.delete(`/api/shows/${id}`)).data, { waitForRefresh: false });
export const useUpdateShowStep = () => useShowWrite(
  async ({ id, stepKey, data }) => (await axios.patch(`/api/shows/${id}/steps/${stepKey}`, data)).data,
);
export const useAddTechRiderVersion = () => useShowWrite(
  async ({ id, data }) => (await axios.post(`/api/shows/${id}/tech-rider`, data)).data,
);
export const useSaveItinerary = () => useShowWrite(
  async ({ id, items }) => (await axios.put(`/api/shows/${id}/itinerary`, { items })).data,
);
export const useUpdateShowLogistics = () => useShowWrite(
  async ({ id, fields }) => (await axios.patch(`/api/shows/${id}/logistics`, { fields })).data,
);
export const useIssueLogisticsLink = () => useShowWrite(
  async ({ id }) => (await axios.post(`/api/shows/${id}/logistics-link`)).data,
);
export const useDisableLogisticsLink = () => useShowWrite(
  async ({ id }) => (await axios.delete(`/api/shows/${id}/logistics-link`)).data,
);

export const useShowBrandGuides = (enabled = true) => useQuery({
  queryKey: ['shows', 'brand-guides'],
  queryFn: async () => (await axios.get('/api/shows/brand-guides')).data,
  enabled,
  staleTime: 1000 * 60 * 5,
});

export const useSaveShowBrandGuide = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ brand, data }) => (await axios.put(`/api/shows/brand-guides/${brand}`, data)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['shows', 'brand-guides'] }),
  });
};
