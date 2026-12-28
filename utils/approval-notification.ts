import { defaultLocale, translate } from '@/lib/i18n/messages'
import { parseSiteOrigin } from '@/lib/siteUrl'
import {
  APPROVAL_TOKEN_TTL_DAYS,
  createApprovalToken,
  getApprovalTokenExpiry,
  hashApprovalToken
} from '@/utils/approval'
import { getAdminSupabase } from '@/utils/supabase/admin'

interface PendingUser {
  id: string
  email: string
}

interface SignedInUser {
  id: string
  email?: string | null
}

interface ProfileStatus {
  role: string
  is_active: boolean
}

interface NotificationResult {
  sent: boolean
  configured: boolean
  reason?: string
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      })[character] || character
  )
}

function getConfiguredAdminEmails() {
  return (process.env.ADMIN_NOTIFICATION_EMAIL || '')
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean)
}

async function getAccountEmails(
  supabase: ReturnType<typeof getAdminSupabase>,
  accounts: { id: string }[] | null
) {
  const users = await Promise.all(
    (accounts || []).map(({ id }) => supabase.auth.admin.getUserById(id))
  )
  return users
    .map(({ data }) => data.user?.email)
    .filter((email): email is string => Boolean(email))
}

async function getAdminEmails(supabase: ReturnType<typeof getAdminSupabase>) {
  const configuredEmails = getConfiguredAdminEmails()
  if (configuredEmails.length > 0) return configuredEmails

  const { data: admins, error: adminsError } = await supabase
    .from('profiles')
    .select('id')
    .eq('role', 'admin')
    .eq('is_active', true)

  if (adminsError) {
    console.error('Cannot find active administrators:', adminsError)
    return []
  }

  return getAccountEmails(supabase, admins)
}

// Mails the administrators when a signed-in user still waits for approval:
// a member whose account is not active yet and not locked by an administrator
// (notifyAdminOfPendingUser checks profiles.locked_at). Called after every way an account
// can sign in (email confirmation or SSO callback, password sign-in, sign-up
// without email confirmation); notifyAdminOfPendingUser keeps it to one email
// per open approval request.
export async function notifyAdminIfPending(
  user: SignedInUser | null,
  profile: ProfileStatus | null
): Promise<NotificationResult> {
  if (!user?.email || profile?.role !== 'member' || profile.is_active) {
    return { sent: false, configured: true, reason: 'not_pending' }
  }
  return notifyAdminOfPendingUser({ id: user.id, email: user.email })
}

export async function notifyAdminOfPendingUser({
  id,
  email
}: PendingUser): Promise<NotificationResult> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL
  // Never derive an approval URL from the request Host header. APP_URL must be
  // an explicitly configured trusted origin to prevent poisoned email links.
  // A bare host gets https://; anything that is not http(s) is ignored.
  const appUrl = parseSiteOrigin(process.env.APP_URL)

  if (!apiKey || !from || !appUrl) {
    console.warn(
      'Pending-user email is not configured. Set RESEND_API_KEY, RESEND_FROM_EMAIL, and APP_URL.'
    )
    return { sent: false, configured: false, reason: 'missing_configuration' }
  }

  let supabase
  try {
    supabase = getAdminSupabase()
  } catch (error) {
    console.error('Cannot create the Supabase admin client:', error)
    return { sent: false, configured: false, reason: 'missing_service_key' }
  }

  // A locked account is not waiting for approval: signing in again must not
  // open a new request or mail the administrators.
  const { data: lockState, error: lockError } = await supabase
    .from('profiles')
    .select('locked_at')
    .eq('id', id)
    .maybeSingle()

  // 42703: the database has no locked_at column yet (migration
  // 20261031180000 not run), so it cannot tell a locked account apart.
  if (lockError && lockError.code !== '42703') {
    console.error('Cannot read the account lock state:', lockError)
    return { sent: false, configured: true, reason: 'database_lookup_failed' }
  }
  if (!lockError && lockState?.locked_at) {
    return { sent: false, configured: true, reason: 'locked' }
  }

  const adminEmails = await getAdminEmails(supabase)
  if (adminEmails.length === 0) {
    console.warn(
      'No active administrator email was found. Set ADMIN_NOTIFICATION_EMAIL or ensure the admin account has an email.'
    )
    return { sent: false, configured: false, reason: 'missing_admin_email' }
  }

  const { data: existingRequest, error: lookupError } = await supabase
    .from('user_approval_requests')
    .select('id, used_at, expires_at')
    .eq('user_id', id)
    .maybeSingle()

  if (lookupError) {
    console.error(
      'Cannot look up the pending-user approval request:',
      lookupError
    )
    return { sent: false, configured: true, reason: 'database_lookup_failed' }
  }

  if (
    existingRequest &&
    !existingRequest.used_at &&
    new Date(existingRequest.expires_at).getTime() > Date.now()
  ) {
    return { sent: false, configured: true, reason: 'already_notified' }
  }

  const token = createApprovalToken()
  const { data: approvalRequest, error: insertError } = await supabase
    .from('user_approval_requests')
    .upsert(
      {
        user_id: id,
        email,
        token_hash: hashApprovalToken(token),
        expires_at: getApprovalTokenExpiry(),
        used_at: null,
        notified_at: null
      },
      { onConflict: 'user_id' }
    )
    .select('id')
    .single()

  if (insertError || !approvalRequest) {
    console.error(
      'Cannot create the pending-user approval request:',
      insertError
    )
    return { sent: false, configured: true, reason: 'database_insert_failed' }
  }

  const approveUrl = `${appUrl}/api/admin/approve/${token}`
  const safeEmail = escapeHtml(email)
  const t = (
    key: Parameters<typeof translate>[1],
    values?: Record<string, string | number>
  ) => translate(defaultLocale, key, values)
  const subject = t('approvalEmailSubject', { email })
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#292524;max-width:640px">
      <h2 style="color:#b45309">${escapeHtml(t('approvalEmailTitle'))}</h2>
      <p>${escapeHtml(t('approvalEmailIntro'))}</p>
      <p><strong>${safeEmail}</strong></p>
      <p>
        <a href="${escapeHtml(approveUrl)}" style="display:inline-block;background:#d97706;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">
          ${escapeHtml(t('approvalEmailButton'))}
        </a>
      </p>
      <p style="color:#78716c;font-size:13px">${escapeHtml(t('approvalEmailExpiry', { days: APPROVAL_TOKEN_TTL_DAYS }))}</p>
    </div>
  `
  const text = t('approvalEmailText', { email, url: approveUrl })

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: adminEmails,
      subject,
      html,
      text
    })
  })

  if (!response.ok) {
    const errorBody = await response.text()
    console.error(
      'Resend rejected the pending-user email:',
      response.status,
      errorBody
    )
    await supabase
      .from('user_approval_requests')
      .delete()
      .eq('id', approvalRequest.id)
    return { sent: false, configured: true, reason: 'email_send_failed' }
  }

  const { error: markNotifiedError } = await supabase
    .from('user_approval_requests')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', approvalRequest.id)

  if (markNotifiedError) {
    console.error(
      'Pending-user email sent but could not be marked as notified:',
      markNotifiedError
    )
  }

  return { sent: true, configured: true }
}

// The member picks the display name, so it must not carry a link or forge extra
// lines in the email. The account email next to it is the verified identity.
function requesterLabel(displayName: string | null, email: string) {
  const name = (displayName || '').replace(/[\p{C}\s]+/gu, ' ').trim()
  const looksLikeLink = /:\/\/|www\.|[^\s.]\.[a-z]{2,}/i.test(name)
  return name && !looksLikeLink ? `${name} (${email})` : email
}

const LINK_REQUEST_EMAIL_INTERVAL_MS = 24 * 60 * 60 * 1000

// Mails everyone who may approve who an account is in the tree: the same people
// as public.can_approve_links(), minus the member who asks. At most one email per
// member per day, however often the request is changed or withdrawn.
export async function notifyApproversOfLinkRequest(
  user: SignedInUser
): Promise<NotificationResult> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL
  const appUrl = parseSiteOrigin(process.env.APP_URL)
  if (!apiKey || !from || !appUrl) {
    console.warn(
      'Link-request email is not configured. Set RESEND_API_KEY, RESEND_FROM_EMAIL, and APP_URL.'
    )
    return { sent: false, configured: false, reason: 'missing_configuration' }
  }

  const supabase = getAdminSupabase()
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('display_name, requested_person_id')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError) throw profileError
  // An administrator links directly and leaves no request.
  if (!profile?.requested_person_id) {
    return { sent: false, configured: true, reason: 'not_pending' }
  }

  const [person, approvers] = await Promise.all([
    supabase
      .from('persons')
      .select('full_name')
      .eq('id', profile.requested_person_id)
      .single(),
    supabase
      .from('profiles')
      .select('id')
      .eq('is_active', true)
      .or('role.in.(admin,editor),is_elder.eq.true')
      .neq('id', user.id)
  ])
  if (person.error) throw person.error
  if (approvers.error) throw approvers.error

  const emails = await getAccountEmails(supabase, approvers.data)
  if (emails.length === 0) {
    return { sent: false, configured: true, reason: 'missing_approver_email' }
  }

  // Claimed in one UPDATE before sending, so parallel saves send one email.
  const now = Date.now()
  const { data: claimed, error: claimError } = await supabase
    .from('profiles')
    .update({ link_request_notified_at: new Date(now).toISOString() })
    .eq('id', user.id)
    .or(
      `link_request_notified_at.is.null,link_request_notified_at.lt.${new Date(now - LINK_REQUEST_EMAIL_INTERVAL_MS).toISOString()}`
    )
    .select('id')
  if (claimError) throw claimError
  if (!claimed?.length) {
    return { sent: false, configured: true, reason: 'already_notified' }
  }

  const values = {
    user: requesterLabel(profile.display_name, user.email || '?'),
    person: person.data.full_name
  }
  const url = `${appUrl}/dashboard`
  const line = translate(defaultLocale, 'linkRequestLine', values)
  const intro = translate(defaultLocale, 'linkRequestEmailIntro')
  const button = translate(defaultLocale, 'linkRequestEmailButton')
  // One email each, so approvers do not see each other's address.
  // shortcut: Resend takes 100 emails per batch, split if approvers exceed that.
  const response = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(
      emails.map((email) => ({
        from,
        to: [email],
        subject: translate(defaultLocale, 'linkRequestEmailSubject', values),
        html: `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#292524;max-width:640px">
      <p><strong>${escapeHtml(line)}</strong></p>
      <p>${escapeHtml(intro)}</p>
      <p>
        <a href="${escapeHtml(url)}" style="display:inline-block;background:#d97706;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">
          ${escapeHtml(button)}
        </a>
      </p>
    </div>
  `,
        text: `${line}\n\n${intro}\n${url}`
      }))
    ),
    // The member is waiting for the profile page to save.
    signal: AbortSignal.timeout(5000)
  })
  if (!response.ok) {
    console.error(
      'Resend rejected the link-request email:',
      response.status,
      await response.text()
    )
    // Nothing was sent: let the next save try again.
    await supabase
      .from('profiles')
      .update({ link_request_notified_at: null })
      .eq('id', user.id)
    return { sent: false, configured: true, reason: 'email_send_failed' }
  }
  return { sent: true, configured: true }
}
