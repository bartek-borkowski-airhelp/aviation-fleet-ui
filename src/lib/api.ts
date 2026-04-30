import type { components } from 'aviation-fleet-ts-sdk/src/schema'

export type Manufacturer = components['schemas']['Manufacturer']
export type AircraftFamily = components['schemas']['AircraftFamily']
export type AircraftVariant = components['schemas']['AircraftVariant']
export type Airline = components['schemas']['Airline']
export type FleetEntry = components['schemas']['FleetEntry']
export type ManufacturerInput = components['schemas']['ManufacturerInput']
export type AircraftFamilyInput = components['schemas']['AircraftFamilyInput']
export type AircraftVariantInput = components['schemas']['AircraftVariantInput']
export type AirlineInput = components['schemas']['AirlineInput']
export type FleetEntryInput = components['schemas']['FleetEntryInput']

function base(): string {
  return import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')
}

function toQuery(params?: Record<string, unknown>): string {
  if (!params) return ''
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== null) p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

function authHeader(): Record<string, string> {
  const u = import.meta.env.VITE_API_USERNAME
  const p = import.meta.env.VITE_API_PASSWORD
  if (!u || !p) return {}
  return { Authorization: `Basic ${btoa(`${u}:${p}`)}` }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method,
    headers: {
      ...authHeader(),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return undefined as T
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data?.errors ? JSON.stringify(data.errors) : `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const manufacturersApi = {
  list: (params?: { country?: string }) =>
    request<Manufacturer[]>('GET', `/manufacturers${toQuery(params)}`),
  create: (data: ManufacturerInput) =>
    request<Manufacturer>('POST', '/manufacturers', data),
  update: (id: number, data: ManufacturerInput) =>
    request<Manufacturer>('PUT', `/manufacturers/${id}`, data),
  delete: (id: number) =>
    request<void>('DELETE', `/manufacturers/${id}`),
}

export const familiesApi = {
  list: (manufacturerId: number) =>
    request<AircraftFamily[]>('GET', `/manufacturers/${manufacturerId}/families`),
  create: (manufacturerId: number, data: AircraftFamilyInput) =>
    request<AircraftFamily>('POST', `/manufacturers/${manufacturerId}/families`, data),
  update: (id: number, data: AircraftFamilyInput) =>
    request<AircraftFamily>('PUT', `/families/${id}`, data),
  delete: (id: number) =>
    request<void>('DELETE', `/families/${id}`),
}

export const variantsApi = {
  search: (params?: { body_type?: string; engine_type?: string; range_category?: string; min_range_km?: number; max_passengers?: number; status?: string }) =>
    request<AircraftVariant[]>('GET', `/variants${toQuery(params as Record<string, unknown>)}`),
  listForFamily: (familyId: number) =>
    request<AircraftVariant[]>('GET', `/families/${familyId}/variants`),
  create: (familyId: number, data: AircraftVariantInput) =>
    request<AircraftVariant>('POST', `/families/${familyId}/variants`, data),
  update: (id: number, data: AircraftVariantInput) =>
    request<AircraftVariant>('PUT', `/variants/${id}`, data),
  delete: (id: number) =>
    request<void>('DELETE', `/variants/${id}`),
  discontinue: (id: number) =>
    request<AircraftVariant>('POST', `/variants/${id}/discontinue`),
  operators: (id: number) =>
    request<Airline[]>('GET', `/variants/${id}/operators`),
}

export const airlinesApi = {
  list: (params?: { country?: string; iata_code?: string }) =>
    request<Airline[]>('GET', `/airlines${toQuery(params as Record<string, unknown>)}`),
  create: (data: AirlineInput) =>
    request<Airline>('POST', '/airlines', data),
  update: (id: number, data: AirlineInput) =>
    request<Airline>('PUT', `/airlines/${id}`, data),
  delete: (id: number) =>
    request<void>('DELETE', `/airlines/${id}`),
}

export const fleetApi = {
  list: (airlineId: number) =>
    request<FleetEntry[]>('GET', `/airlines/${airlineId}/fleet`),
  add: (airlineId: number, data: FleetEntryInput) =>
    request<FleetEntry>('POST', `/airlines/${airlineId}/fleet`, data),
  update: (airlineId: number, id: number, data: FleetEntryInput) =>
    request<FleetEntry>('PUT', `/airlines/${airlineId}/fleet/${id}`, data),
  delete: (airlineId: number, id: number) =>
    request<void>('DELETE', `/airlines/${airlineId}/fleet/${id}`),
  phaseOut: (airlineId: number, id: number) =>
    request<FleetEntry>('POST', `/airlines/${airlineId}/fleet/${id}/phase-out`),
}
