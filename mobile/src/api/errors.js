import { API_URL } from '../config';

/** Turns Axios failures into something a person can read. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) return error.response.data.message;

  if (error?.code === 'ECONNABORTED') {
    return 'That took too long. Check your connection and try again.';
  }

  if (!error?.response) {
    // In development, name the URL that failed. It turns "cannot reach the API" into
    // something you can paste into the phone's browser to isolate the problem.
    return __DEV__
      ? `Cannot reach Offbeat at ${API_URL}. Make sure the server is running and your phone is on the same network.`
      : 'Cannot reach Offbeat. Check your internet and try again.';
  }

  if (error.response.status >= 500) {
    return 'Offbeat is having a moment. Please try again shortly.';
  }

  return fallback;
}

/** Server-side field errors raised by the API's validation layer. */
export function getFieldErrors(error) {
  return error?.response?.data?.fields ?? {};
}
