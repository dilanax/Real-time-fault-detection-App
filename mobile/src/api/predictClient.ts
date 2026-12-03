import axios from 'axios';
import dtcDatabase from '../../assets/dtc.json';
import { ObdReadings } from '@/obd/pidParser';
import { DtcKnowledgeItem, fetchDtcFromDb } from './backendClient';

export interface PredictRequest {
  vehicle: { brand: string; model: string };
  timestamp: string;
  readings: ObdReadings;
  obd_dtcs: string[];
}

export interface PredictFaultDetail {
  sensor: string;
  dtc: string;
  description: string;
  possible_causes: string[];
  recommended_actions: string[];
}

export interface PredictResponse {
  status: 'normal' | 'fault' | 'unknown';
  confidence: number;
  model_version: string;
  fault: PredictFaultDetail | null;
}

export interface MlHealthResponse {
  status: 'ok' | 'degraded';
  model_ready: boolean;
  catalog_ready: boolean;
  model_version: string | null;
}

export interface MlVehicleGroup {
  brand: string;
  models: string[];
}

const ML_API_URL = process.env.EXPO_PUBLIC_ML_API_URL || 'http://localhost:8000';

export async function fetchMlHealth(): Promise<MlHealthResponse | null> {
  try {
    const response = await axios.get<MlHealthResponse>(`${ML_API_URL}/v1/health`, {
      timeout: 5000,
    });
    return response.data;
  } catch {
    return null;
  }
}

export async function fetchVehiclesFromMl(): Promise<MlVehicleGroup[]> {
  const response = await axios.get<MlVehicleGroup[]>(`${ML_API_URL}/v1/vehicles`, {
    timeout: 3500,
  });
  return response.data;
}

export async function fetchDtcCatalogFromMl(brand?: string, model?: string): Promise<DtcKnowledgeItem[]> {
  const params: Record<string, string> = {};
  if (brand) params.brand = brand;
  if (model) params.model = model;
  const response = await axios.get<DtcKnowledgeItem[]>(`${ML_API_URL}/v1/dtc`, {
    params,
    timeout: 3500,
  });
  return response.data;
}

function fallbackFromLocalJson(code: string): PredictResponse {
  const normalized = code.trim().toUpperCase();
  const match = dtcDatabase.find((item) => item.code === normalized);
  if (!match) {
    return {
      status: 'fault',
      confidence: 0.75,
      model_version: 'offline-fallback',
      fault: {
        sensor: 'UNKNOWN',
        dtc: normalized,
        description: `Stored OBD-II fault code ${normalized}`,
        possible_causes: ['Consult vehicle service manual'],
        recommended_actions: ['Perform professional diagnostic scan'],
      },
    };
  }

  return {
    status: 'fault',
    confidence: 0.9,
    model_version: 'offline-dtc-json',
    fault: {
      sensor: match.sensor,
      dtc: match.code,
      description: match.description,
      possible_causes: match.possible_causes,
      recommended_actions: match.recommended_actions,
    },
  };
}

/**
 * Calls POST /v1/predict on the FastAPI ML service.
 * Falls back to PostgreSQL backend DTC lookup and finally offline dtc.json if unreachable.
 */
export async function predictFault(payload: PredictRequest): Promise<PredictResponse> {
  try {
    const response = await axios.post<PredictResponse>(`${ML_API_URL}/v1/predict`, payload, {
      timeout: 3000,
    });
    return response.data;
  } catch {
    const firstCode = payload.obd_dtcs[0];
    if (!firstCode) {
      return { status: 'unknown', confidence: 0, model_version: 'offline-unavailable', fault: null };
    }

    try {
      const dbMatch = await fetchDtcFromDb(firstCode);
      return {
        status: 'fault',
        confidence: 0.95,
        model_version: 'backend-dtc-db',
        fault: {
          sensor: dbMatch.sensor,
          dtc: dbMatch.code,
          description: dbMatch.description,
          possible_causes: dbMatch.possible_causes,
          recommended_actions: dbMatch.recommended_actions,
        },
      };
    } catch {
      return fallbackFromLocalJson(firstCode);
    }
  }
}

export async function resolveAllDtcs(
  vehicle: { brand: string; model: string },
  readings: ObdReadings,
  codes: string[]
): Promise<PredictResponse[]> {
  if (codes.length === 0) {
    return [
      await predictFault({
        vehicle,
        timestamp: new Date().toISOString(),
        readings,
        obd_dtcs: [],
      }),
    ];
  }

  return Promise.all(
    codes.map((code) =>
      predictFault({
        vehicle,
        timestamp: new Date().toISOString(),
        readings,
        obd_dtcs: [code],
      })
    )
  );
}
