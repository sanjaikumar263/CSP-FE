import { API_BASE_URL } from '../config';
import { toastError } from '../context/ToastContext';

function getRequestUrl(input) {
  if (typeof input === 'string') return input;
  if (input && typeof input.url === 'string') return input.url;
  return '';
}

function isAppApiUrl(url) {
  if (!url) return false;
  if (API_BASE_URL && url.startsWith(API_BASE_URL)) return true;
  if (url.startsWith('/api/')) return true;
  return false;
}

function getContextualTitle(url, status) {
  const path = url.toLowerCase();
  if (status === 401) return 'Session / Auth Error';
  if (status === 403) return 'Access Denied';
  if (path.includes('/auth/')) return 'Authentication Error';
  if (path.includes('/orders/track')) return 'Order Tracking Error';
  if (path.includes('/orders/lookup')) return 'Order Lookup Error';
  if (path.includes('/admin/courier')) return 'Pos Laju / Courier Error';
  if (path.includes('/orders')) return 'Order Error';
  if (path.includes('/products')) return 'Product Error';
  if (path.includes('/upload')) return 'Image Upload Error';
  if (path.includes('/banners')) return 'Banner Error';
  if (path.includes('/offers')) return 'Offer Error';
  if (path.includes('/store-info')) return 'Store Settings Error';
  if (status >= 500) return 'Server Error';
  return 'API Error';
}

function getDefaultStatusMessage(status) {
  switch (status) {
    case 400:
      return 'Invalid request. Please check the entered details.';
    case 401:
      return 'Your session has expired or credentials are invalid. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record or endpoint was not found.';
    case 409:
      return 'This action conflicts with an existing record.';
    case 413:
      return 'The uploaded file is too large. Please choose a smaller image.';
    case 422:
      return 'Validation failed. Please review your input fields.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 500:
      return 'Internal server error. Please try again shortly.';
    case 502:
    case 503:
    case 504:
      return 'Backend service is temporarily unavailable. Please try again shortly.';
    default:
      return `Request failed with status ${status}.`;
  }
}

function extractMessageFromData(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
  if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
  if (typeof data.reason === 'string' && data.reason.trim()) return data.reason.trim();
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    const first = data.errors[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
    if (first && typeof first.msg === 'string' && first.msg.trim()) return first.msg.trim();
    if (first && typeof first.message === 'string' && first.message.trim()) return first.message.trim();
  }
  return '';
}

async function inspectResponseAndToast(res, url) {
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    let message = '';
    try {
      const cloned = res.clone();
      if (isJson) {
        const data = await cloned.json();
        message = extractMessageFromData(data);
      } else {
        const text = (await cloned.text()).trim();
        if (text && !text.startsWith('<') && text.length < 220) {
          message = text;
        }
      }
    } catch {
      // Fall back to default HTTP message
    }

    toastError(message || getDefaultStatusMessage(res.status), {
      title: getContextualTitle(url, res.status),
      status: String(res.status)
    });
    return;
  }

  // Also catch 200 OK payloads that explicitly signal { success: false }
  if (isJson) {
    try {
      const data = await res.clone().json();
      if (data && data.success === false) {
        const message = extractMessageFromData(data) || 'The request could not be completed.';
        toastError(message, {
          title: getContextualTitle(url, res.status)
        });
      }
    } catch {
      // Ignore non-JSON bodies
    }
  }
}

/**
 * Installs a global fetch interceptor once for all backend API requests so
 * every failed HTTP response, { success: false } payload, or network error
 * automatically triggers an error toaster without altering caller responses.
 */
export function installApiToastInterceptor() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  if (window.fetch.__cspApiToastWrapped) return;

  const nativeFetch = window.fetch.bind(window);

  const wrappedFetch = async (input, init) => {
    const url = getRequestUrl(input);
    const shouldSkip = Boolean(init && init.skipErrorToast);

    if (!isAppApiUrl(url) || shouldSkip) {
      if (init && 'skipErrorToast' in init) {
        const { skipErrorToast: _ignored, ...cleanInit } = init;
        return nativeFetch(input, cleanInit);
      }
      return nativeFetch(input, init);
    }

    try {
      const res = await nativeFetch(input, init);
      // Inspect cloned response asynchronously without disturbing the original body stream
      inspectResponseAndToast(res, url);
      return res;
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toastError(
          'Unable to connect to the server. Please check your internet connection or ensure the backend is running.',
          {
            title: 'Connection Error',
            status: 'OFFLINE'
          }
        );
      }
      throw err;
    }
  };

  wrappedFetch.__cspApiToastWrapped = true;
  window.fetch = wrappedFetch;
}
