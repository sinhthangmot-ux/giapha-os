// Temporary: logs how long a step took (Cloudflare logs, `wrangler tail`).
export async function timed<T>(
  label: string,
  run: () => Promise<T>
): Promise<T> {
  const start = Date.now()
  try {
    return await run()
  } finally {
    console.log(`[timing] ${label} ${Date.now() - start}ms`)
  }
}
