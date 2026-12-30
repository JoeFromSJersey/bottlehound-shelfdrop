/** True on Amplify compute / deployed ShelfDrop (not local vitest unless forced). */
export function isDeployedRuntime(): boolean {
  if (process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR === '1') return false;
  return Boolean(
    process.env.AMPLIFY_BACKEND_URL ||
      process.env.AWS_LAMBDA_HTTP_ENDPOINT ||
      process.env.AWS_EXECUTION_ENV ||
      process.env.SHELFDROP_DEPLOYED === '1',
  );
}

export function allowMockExtractor(): boolean {
  return process.env.SHELFDROP_ALLOW_MOCK_EXTRACTOR === '1' && !isDeployedRuntime();
}