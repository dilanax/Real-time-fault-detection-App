import axios from 'axios';
import dtcDatabase from '../../assets/dtc.json';
import { getServerConfig } from '@/config/serverConfig';
import { detectOnDeviceSensorFaults, ObdReadings } from '@/obd/pidParser';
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

function mlApiUrl(): string {
  return getServerConfig().mlApiUrl;
}

export async function fetchMlHealth(): Promise<MlHealthResponse | null> {
  try {
    const response = await axios.get<MlHealthResponse>(`${mlApiUrl()}/v1/health`, {
      timeout: 5000,
    });
    return response.data;
  } catch {
    return null;
  }
}

export async function fetchVehiclesFromMl(): Promise<MlVehicleGroup[]> {
  const response = await axios.get<MlVehicleGroup[]>(`${mlApiUrl()}/v1/vehicles`, {
    timeout: 3500,
  });
  return response.data;
}

export async function fetchDtcCatalogFromMl(brand?: string, model?: string): Promise<DtcKnowledgeItem[]> {
  const params: Record<string, string> = {};
  if (brand) params.brand = brand;
  if (model) params.model = model;
  const response = await axios.get<DtcKnowledgeItem[]>(`${mlApiUrl()}/v1/dtc`, {
    params,
    timeout: 3500,
  });
  return response.data;
}

function fallbackFromLocalJson(code: string, modelVersion = 'offline-dtc-json'): PredictResponse {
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
    model_version: modelVersion,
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
 * Falls back to PostgreSQL backend DTC lookup, on-device sensor rules, and embedded dtc.json.
 */
export async function predictFault(payload: PredictRequest): Promise<PredictResponse> {
  try {
    const response = await axios.post<PredictResponse>(`${mlApiUrl()}/v1/predict`, payload, {
      timeout: 3000,
    });
    return response.data;
  } catch {
    const firstCode = payload.obd_dtcs[0];
    if (firstCode) {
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

    const hasAnyReading = Object.values(payload.readings).some((v) => v !== null);
    if (!hasAnyReading) {
      return { status: 'unknown', confidence: 0, model_version: 'offline-unavailable', fault: null };
    }

    const ruleCodes = detectOnDeviceSensorFaults(payload.readings);
    if (ruleCodes.length > 0) {
      return fallbackFromLocalJson(ruleCodes[0], 'on-device-sensor-rules');
    }

    return {
      status: 'normal',
      confidence: 0.9,
      model_version: 'on-device-threshold-check',
      fault: null,
    };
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
