import axios from 'axios';
import { getServerConfig } from '@/config/serverConfig';
import { SeverityLevel } from '@/types/diagnostic';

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

function apiUrl(): string {
  return getServerConfig().apiUrl;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const base = apiUrl().replace(/\/api\/?$/, '');
    const res = await axios.get<{ status?: string }>(`${base}/health`, { timeout: 3000 });
    return res.data?.status === 'ok';
  } catch {
    return false;
  }
}

export async function fetchVehiclesFromDb(): Promise<VehicleCatalogItem[]> {
  const response = await axios.get<VehicleCatalogItem[]>(`${apiUrl()}/diagnostics/vehicles`, {
    timeout: 4000,
  });
  return response.data;
}

export async function fetchAllDtcsFromDb(): Promise<DtcKnowledgeItem[]> {
  const response = await axios.get<DtcKnowledgeItem[]>(`${apiUrl()}/diagnostics/dtc`, {
    timeout: 4000,
  });
  return response.data;
}

export async function fetchDtcFromDb(code: string): Promise<DtcKnowledgeItem> {
  const response = await axios.get<DtcKnowledgeItem>(`${apiUrl()}/diagnostics/dtc/${code}`, {
    timeout: 4000,
  });
  return response.data;
}

export async function savePublicScanToDb(payload: PublicScanPayload): Promise<{ id: string }> {
  const response = await axios.post<{ id: string }>(`${apiUrl()}/diagnostics/public-scans`, payload, {
    timeout: 5000,
  });
  return response.data;
}

export async function fetchPublicHistoryFromDb(): Promise<BackendScanHistoryRow[]> {
  const response = await axios.get<BackendScanHistoryRow[]>(`${apiUrl()}/diagnostics/public-history`, {
    timeout: 5000,
  });
  return response.data;
}

export async function resolveScanInDb(scanId: string): Promise<void> {
  await axios.patch(`${apiUrl()}/diagnostics/scans/${scanId}/resolve`, {}, { timeout: 4000 });
}
