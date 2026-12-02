import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';

export interface VehicleCatalogItem {
  id: number;
  brand: string;
  model: string;
}

export interface DtcKnowledgeItem {
  code: string;
  sensor: string;
  description: string;
  possible_causes: string[];
  recommended_actions: string[];
}

export async function fetchVehiclesFromDb(): Promise<VehicleCatalogItem[]> {
  const response = await axios.get<VehicleCatalogItem[]>(`${API_URL}/diagnostics/vehicles`, {
    timeout: 5000,
  });
  return response.data;
}

export async function fetchDtcFromDb(code: string): Promise<DtcKnowledgeItem> {
  const response = await axios.get<DtcKnowledgeItem>(`${API_URL}/diagnostics/dtc/${code}`, {
    timeout: 5000,
  });
  return response.data;
}
