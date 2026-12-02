export type AdminDialog = {
  kind: 'ok' | 'err' | 'confirm';
  title: string;
  message: string;
  yes?: string;
  no?: string;
  resolve?: (ok: boolean) => void;
};

type Listener = (dialog: AdminDialog | null) => void;
let listener: Listener | null = null;

export function subscribeAdminDialog(fn: Listener) {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

export function showOk(message: string, title = 'Success') {
  listener?.({ kind: 'ok', title, message, yes: 'OK' });
}

export function showErr(message: string, title = 'Error') {
  listener?.({ kind: 'err', title, message, yes: 'OK' });
}

export function showConfirm(message: string, title = 'Confirm', yes = 'Yes', no = 'Cancel') {
  return new Promise<boolean>(resolve => {
    listener?.({ kind: 'confirm', title, message, yes, no, resolve });
  });
}

export function closeAdminDialog() {
  listener?.(null);
}
