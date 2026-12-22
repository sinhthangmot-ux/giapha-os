import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { nextParamFor, safeNextPath } from '@/utils/safeNextPath'

import { supabaseUrl as readSupabaseUrl, supabasePublishableKey } from './env'

// A redirect is a new response: carry over the session cookies that
// supabase.auth.getUser() may have just refreshed on supabaseResponse,
// otherwise the browser keeps the old (already rotated) refresh token.
function redirectWithCookies(url: URL, supabaseResponse: NextResponse) {
  const response = NextResponse.redirect(url)
  supabaseResponse.cookies
    .getAll()
    .forEach((cookie) => response.cookies.set(cookie))
  return response
}

// Set once the profiles table has answered without error. The schema does not
// disappear while the server runs, so later requests skip the probe instead of
// paying an extra Supabase query each. Until then (fresh install, /setup not
// run yet) every dashboard or login request still checks and redirects.
let schemaReady = false

// For tests: forget a previous successful probe.
export function resetSchemaCheck() {
  schemaReady = false
}

const SCHEMA_COOKIE = 'schema_ok'

export async function updateSession(request: NextRequest) {
  const supabaseUrl = readSupabaseUrl()
  const supabaseKey = supabasePublishableKey()

  // If env vars are missing, we cannot create a supabase client
  if (!supabaseUrl || !supabaseKey) {
    if (request.nextUrl.pathname !== '/missing-db-config') {
      const url = request.nextUrl.clone()
      url.pathname = '/missing-db-config'
      return NextResponse.redirect(url)
    }
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({
    request
  })

  const supabase = createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        supabaseResponse = NextResponse.next({
          request
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      }
    }
  })

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with cross-browser cookies across mobile browsers.
  // https://supabase.com/docs/guides/auth/server-side/nextjs

  const t0 = Date.now()
  const {
    data: { user }
  } = await supabase.auth.getUser()
  const tAuth = Date.now() - t0
  let tProbe = 0

  // Protected routes
  const protectedPaths = ['/dashboard']
  const isProtectedPath = protectedPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path)
  )

  const isLoginPage = request.nextUrl.pathname.startsWith('/login')

  // Check if DB schema is initialized by checking if profiles table exists
  // The probe costs 200-600 ms, and the in-memory flag is lost whenever the
  // Worker isolate is replaced, so a cookie remembers a successful probe.
  let probedNow = false
  if (
    (isProtectedPath || isLoginPage) &&
    !schemaReady &&
    request.cookies.get(SCHEMA_COOKIE)?.value !== '1'
  ) {
    const probeStart = Date.now()
    const { error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .limit(1)
    tProbe = Date.now() - probeStart

    if (
      profileError &&
      (profileError.code === 'PGRST205' || profileError.code === '42P01')
    ) {
      const url = request.nextUrl.clone()
      url.pathname = '/setup'
      return redirectWithCookies(url, supabaseResponse)
    }

    // 42501: a visitor without a session is not allowed to read profiles, which
    // also means the table exists.
    if (!profileError || (!user && profileError.code === '42501')) {
      schemaReady = true
      probedNow = true
    }
  }

  if (isProtectedPath && !user) {
    // no user, potentially respond by redirecting the user to the login page
    // ?next= brings them back to this page after signing in (a shared link
    // to a member or event page).
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    const next = nextParamFor(request.nextUrl.pathname, request.nextUrl.search)
    if (next) url.searchParams.set('next', next)
    return redirectWithCookies(url, supabaseResponse)
  }

  // Redirect users who are already logged in away from the login page, to
  // the page in ?next= when it is a safe dashboard page. A server action
  // posted from /login right after sign-in (notifyAdminIfAccountPending) is
  // not a page visit: a redirect would hand it HTML and the action fails.
  const isServerAction = request.headers.has('next-action')
  if (isLoginPage && user && !isServerAction) {
    const url = new URL(
      safeNextPath(request.nextUrl.searchParams.get('next')),
      request.nextUrl.origin
    )
    return redirectWithCookies(url, supabaseResponse)
  }

  if (probedNow) {
    supabaseResponse.cookies.set(SCHEMA_COOKIE, '1', {
      path: '/',
      maxAge: 86400,
      httpOnly: true,
      sameSite: 'lax'
    })
  }
  supabaseResponse.headers.set(
    'Server-Timing',
    `mw-auth;dur=${tAuth}, mw-probe;dur=${tProbe}, mw-total;dur=${Date.now() - t0}`
  )
  console.log(`[timing] middleware auth ${tAuth}ms probe ${tProbe}ms`)
  return supabaseResponse
}
