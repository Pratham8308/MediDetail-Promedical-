import type { Doctor, MedicalProduct, VisitLog } from '../types/index.ts';

async function apiFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let message = 'Request failed. Please try again.';
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore non-json body
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export interface CrmBootstrapResponse {
  doctors: Doctor[];
  products: MedicalProduct[];
  visits: VisitLog[];
  isEmpty: boolean;
}

export const crmApi = {
  bootstrap: (token: string) =>
    apiFetch<CrmBootstrapResponse>('/api/crm/bootstrap', token),

  seed: (
    token: string,
    payload: { doctors: Doctor[]; products: MedicalProduct[]; visits: VisitLog[] }
  ) =>
    apiFetch<CrmBootstrapResponse>('/api/crm/seed', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  restoreAll: (
    token: string,
    payload: { doctors: Doctor[]; products: MedicalProduct[]; visits: VisitLog[] }
  ) =>
    apiFetch<{ ok: boolean }>('/api/crm/restore', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveDoctor: (token: string, doctor: Doctor) =>
    apiFetch<Doctor>('/api/doctors', token, {
      method: 'POST',
      body: JSON.stringify(doctor),
    }),

  updateDoctor: (token: string, doctor: Doctor) =>
    apiFetch<Doctor>(`/api/doctors/${encodeURIComponent(doctor.id)}`, token, {
      method: 'PUT',
      body: JSON.stringify(doctor),
    }),

  deleteDoctor: (token: string, doctorId: string) =>
    apiFetch<{ ok: boolean }>(`/api/doctors/${encodeURIComponent(doctorId)}`, token, {
      method: 'DELETE',
    }),

  importDoctors: (
    token: string,
    doctors: Doctor[],
    replaceAll: boolean
  ) =>
    apiFetch<{ ok: boolean }>('/api/doctors/import', token, {
      method: 'POST',
      body: JSON.stringify({ doctors, replaceAll }),
    }),

  saveProduct: (token: string, product: MedicalProduct) =>
    apiFetch<MedicalProduct>('/api/products', token, {
      method: 'POST',
      body: JSON.stringify(product),
    }),

  updateProduct: (token: string, product: MedicalProduct) =>
    apiFetch<MedicalProduct>(`/api/products/${encodeURIComponent(product.id)}`, token, {
      method: 'PUT',
      body: JSON.stringify(product),
    }),

  deleteProduct: (token: string, productId: string) =>
    apiFetch<{ ok: boolean }>(`/api/products/${encodeURIComponent(productId)}`, token, {
      method: 'DELETE',
    }),

  saveVisit: (token: string, visit: VisitLog) =>
    apiFetch<VisitLog>('/api/visits', token, {
      method: 'POST',
      body: JSON.stringify(visit),
    }),
};
