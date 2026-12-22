import { defineCloudflareConfig } from '@opennextjs/cloudflare'

// Every page reads the Supabase session cookie, so nothing is cached at the edge.
const config = {
  ...defineCloudflareConfig(),
  // The repo has bun.lock and package-lock.json; build with npm.
  buildCommand: 'npm run build'
}
export default config
