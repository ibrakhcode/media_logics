export type RouterConnectionStatus = {
  status: 'connected' | 'disconnected' | 'error' | 'unconfigured';
  lastSuccessAt?: string;
  message?: string;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };
