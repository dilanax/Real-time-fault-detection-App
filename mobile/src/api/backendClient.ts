import axios from 'axios';
import { SeverityLevel } from '@/types/diagnostic';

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

export interface PublicScanPayload {
  vin: string;
  make: string;
  model: string;
  year: number;
  dtcs: Array<{
    code: string;
    title: string;
    severity: SeverityLevel;
    affectedSystem: string;
    isCombinedFault: boolean;
  }>;
}

export interface BackendScanHistoryRow {
  id: string;
  health_score: number;
  status: 'open' | 'resolved';
  scanned_at: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  dtcs: Array<{
    code: string;
    title: string;
    severity: SeverityLevel;
    affected_system: string;
  }>;
}

export async function fetchVehiclesFromDb(): Promise<VehicleCatalogItem[]> {
  const response = await axios.get<VehicleCatalogItem[]>(`${API_URL}/diagnostics/vehicles`, {
    timeout: 4000,
  });
  return response.data;
}

export async function fetchAllDtcsFromDb(): Promise<DtcKnowledgeItem[]> {
  const response = await axios.get<DtcKnowledgeItem[]>(`${API_URL}/diagnostics/dtc`, {
    timeout: 4000,
  });
  return response.data;
}

export async function fetchDtcFromDb(code: string): Promise<DtcKnowledgeItem> {
  const response = await axios.get<DtcKnowledgeItem>(`${API_URL}/diagnostics/dtc/${code}`, {
    timeout: 4000,
  });
  return response.data;
}

export async function savePublicScanToDb(payload: PublicScanPayload): Promise<{ id: string }> {
  const response = await axios.post<{ id: string }>(`${API_URL}/diagnostics/public-scans`, payload, {
    timeout: 5000,
  });
  return response.data;
}

export async function fetchPublicHistoryFromDb(): Promise<BackendScanHistoryRow[]> {
  const response = await axios.get<BackendScanHistoryRow[]>(`${API_URL}/diagnostics/public-history`, {
    timeout: 5000,
  });
  return response.data;
}

export async function resolveScanInDb(scanId: string): Promise<void> {
  await axios.patch(`${API_URL}/diagnostics/scans/${scanId}/resolve`, {}, { timeout: 4000 });
}
