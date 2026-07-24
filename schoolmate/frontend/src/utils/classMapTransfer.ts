export type ClassMapTransferSession = {
  transferId: string;
  transferToken: string;
  returnUrl: string;
  classId: string;
};

const TRANSFER_KEY = 'schoolmate.classmap-transfer';
const ALLOWED_RETURN_ORIGINS = new Set([
  'https://suhang-moa-2026.web.app',
  'https://suhang-moa-2026.firebaseapp.com',
  'https://chabin0000.github.io',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
]);

function isAllowedReturnUrl(value: string) {
  try {
    return ALLOWED_RETURN_ORIGINS.has(new URL(value).origin);
  } catch {
    return false;
  }
}

export function captureClassMapTransfer(): ClassMapTransferSession | null {
  const params = new URLSearchParams(window.location.search);
  const transferId = params.get('transfer')?.trim() ?? '';
  const transferToken = params.get('token')?.trim() ?? '';
  const returnUrl = params.get('return')?.trim() ?? '';
  const classId = params.get('class')?.trim() ?? '';

  if (!transferId || !transferToken || !returnUrl) {
    return loadClassMapTransfer();
  }
  if (
    transferToken.length < 16 ||
    !/^grade-[1-3]-class-(?:[1-9]|1[0-2])$/.test(classId) ||
    !isAllowedReturnUrl(returnUrl)
  ) {
    window.sessionStorage.removeItem(TRANSFER_KEY);
    return null;
  }

  const session = { transferId, transferToken, returnUrl, classId };
  window.sessionStorage.setItem(TRANSFER_KEY, JSON.stringify(session));
  params.delete('token');
  const cleanSearch = params.toString();
  window.history.replaceState(
    {},
    '',
    `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`,
  );
  return session;
}

export function loadClassMapTransfer(): ClassMapTransferSession | null {
  try {
    const raw = window.sessionStorage.getItem(TRANSFER_KEY);
    return raw ? JSON.parse(raw) as ClassMapTransferSession : null;
  } catch {
    window.sessionStorage.removeItem(TRANSFER_KEY);
    return null;
  }
}

export function clearClassMapTransfer() {
  window.sessionStorage.removeItem(TRANSFER_KEY);
}

export function buildClassMapReturnUrl(session: ClassMapTransferSession) {
  const returnUrl = new URL(session.returnUrl);
  returnUrl.searchParams.set('schoolmateTransfer', session.transferId);
  return returnUrl.toString();
}
