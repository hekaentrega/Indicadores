export type ToastType = 'ok' | 'info' | 'warn' | 'error';
export type ShowToast = (message: string, type?: ToastType) => void;
