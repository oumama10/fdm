import { apiClient } from './axios';

export const getAlertes = (params = {}) => apiClient.get('/alerts/alertes/', { params });
export const acquitterAlerte = (id, data = { acquitte: true }) =>
	apiClient.patch(`/alerts/alertes/${id}/`, data);
