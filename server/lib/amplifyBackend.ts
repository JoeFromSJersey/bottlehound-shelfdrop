/**
 * Amplify Gen 3 Postgres Data API client wiring.
 * When AMPLIFY_BACKEND_URL is set on deploy, server routes can use:
 *
 *   import { createClient } from '@aws-amplifygen3/backend-client-js';
 *   import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
 *
 *   const admin = createClient(process.env.AMPLIFY_BACKEND_URL!, {
 *     awsCredentialsProvider: fromNodeProviderChain(),
 *   });
 *
 * Alpha uses the memory/file store for local demo + hackathon grading without Docker.
 */
export function isAmplifyBackendConfigured(): boolean {
  return Boolean(process.env.AMPLIFY_BACKEND_URL);
}