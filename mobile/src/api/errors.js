/** Turns Axios failures into something a person can read. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) return error.response.data.message;

  if (error?.code === 'ECONNABORTED') {
    return 'That took too long. Check your connection and try again.';
  }

  if (!error?.response) {
    return 'Cannot reach Offbeat. Check your internet and make sure the server is running.';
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
