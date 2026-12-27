'use server'

import { revalidatePath } from 'next/cache'

import { getServerTranslations } from '@/lib/i18n/server'
import { UserRole } from '@/types'
import {
  notifyAdminIfPending,
  notifyApproversOfLinkRequest
} from '@/utils/approval-notification'
import {
  getIsAdmin,
  getProfile,
  getSupabase,
  getUser
} from '@/utils/supabase/queries'
import {
  knownUserAdminErrorKey,
  UserAdminAction,
  UserAdminDatabaseError,
  userAdminErrorKey
} from '@/utils/userAdminErrors'

// Called by the login page after a password sign-in or a sign-up that returns a
// session (Supabase "Confirm email" off): those never pass through
// /auth/callback, so this is where the administrators hear about the account.
// Does nothing for active accounts; never fails the sign-in.
export async function notifyAdminIfAccountPending(): Promise<void> {
  try {
    const [user, profile] = await Promise.all([getUser(), getProfile()])
    await notifyAdminIfPending(user, profile)
  } catch (error) {
    console.error('Cannot notify administrators of a pending account:', error)
  }
}

// Same minimum as public.admin_create_user in docs/schema.sql.
const MIN_PASSWORD_LENGTH = 8

type UserAdminResult = { error?: string; success?: boolean }

type Translate = Awaited<ReturnType<typeof getServerTranslations>>['t']

// The database functions check public.is_admin() too; this check stops a
// non-admin before any call reaches the database.
async function checkAdmin() {
  const [isAdmin, { t }] = await Promise.all([
    getIsAdmin(),
    getServerTranslations()
  ])
  return { isAdmin, t }
}

function failure(
  t: Translate,
  action: UserAdminAction,
  error: UserAdminDatabaseError,
  logMessage: string
): UserAdminResult {
  if (!knownUserAdminErrorKey(error)) {
    console.error(logMessage, error)
  }
  return { error: t(userAdminErrorKey(action, error)) }
}

export async function changeUserRole(
  userId: string,
  newRole: UserRole
): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { error } = await supabase.rpc('set_user_role', {
    target_user_id: userId,
    new_role: newRole
  })

  if (error) {
    return failure(t, 'role', error, 'Failed to change user role:')
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}

export async function setUserElder(
  userId: string,
  flag: boolean
): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { error } = await supabase.rpc('set_user_elder', {
    target_user_id: userId,
    flag
  })
  if (error) {
    return failure(t, 'role', error, 'Failed to change elder flag:')
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}

export async function deleteUser(userId: string): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { error } = await supabase.rpc('delete_user', {
    target_user_id: userId
  })

  if (error) {
    return failure(t, 'delete', error, 'Failed to delete user:')
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}

export async function adminCreateUser(
  formData: FormData
): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const email = formData.get('email')?.toString()
  const password = formData.get('password')?.toString()
  const role = formData.get('role')?.toString() || 'member'

  if (role !== 'admin' && role !== 'editor' && role !== 'member') {
    return { error: t('invalidUserRole') }
  }

  const isActiveStr = formData.get('is_active')?.toString()
  const isActive = isActiveStr === 'false' ? false : true

  if (!email || !password) {
    return { error: t('emailPasswordRequired') }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: t('userAdminPasswordTooShort') }
  }

  const supabase = await getSupabase()

  const { error } = await supabase.rpc('admin_create_user', {
    new_email: email,
    new_password: password,
    new_role: role,
    new_active: isActive
  })

  if (error) {
    return failure(t, 'create', error, 'Failed to create user:')
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}

export async function toggleUserStatus(
  userId: string,
  newStatus: boolean
): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { error } = await supabase.rpc('set_user_active_status', {
    target_user_id: userId,
    new_status: newStatus
  })

  if (error) {
    return failure(t, 'status', error, 'Failed to change user status:')
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}

// Sets the signed-in user's display name and the person they are in the tree
// (for anyone but an admin, a new person waits for approval).
// The database function also checks the caller, so this is not the only guard.
export async function updateMyProfile(
  displayName: string,
  personId: string | null
): Promise<UserAdminResult> {
  const [user, { t }] = await Promise.all([getUser(), getServerTranslations()])
  if (!user) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { data: before } = await supabase
    .from('profiles')
    .select('requested_person_id')
    .eq('id', user.id)
    .maybeSingle()
  const { error } = await supabase.rpc('set_profile_link', {
    target_user_id: user.id,
    new_display_name: displayName,
    new_person_id: personId
  })

  if (error) {
    console.error('Failed to save profile:', error)
    return {
      error: t(
        error.code === '23505' ? 'profilePersonTaken' : 'profileSaveError'
      )
    }
  }

  // One email per open request: saving again or picking someone else while it
  // waits sends nothing. A failed email never fails the save.
  if (personId && !before?.requested_person_id) {
    try {
      await notifyApproversOfLinkRequest(user)
    } catch (notifyError) {
      console.error('Cannot notify approvers of a link request:', notifyError)
    }
  }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

// An admin, elder or editor confirms who another account is in the tree. The
// database function checks the caller.
export async function decideLinkRequest(
  userId: string,
  personId: string,
  approve: boolean
): Promise<UserAdminResult> {
  const [supabase, { t }] = await Promise.all([
    getSupabase(),
    getServerTranslations()
  ])
  const { error } = await supabase.rpc('decide_link_request', {
    target_user_id: userId,
    expected_person_id: personId,
    approve
  })

  revalidatePath('/dashboard', 'layout')
  if (error) {
    console.error('Failed to decide link request:', error)
    return {
      error: t(
        error.code === '23505'
          ? 'profilePersonTaken'
          : error.code === 'P0002'
            ? 'linkRequestChanged'
            : error.code === '42501'
              ? 'userAdminAccessDenied'
              : 'profileSaveError'
      )
    }
  }
  return { success: true }
}

// An administrator links (or unlinks) another account to a person in the tree.
// The display name is kept: set_profile_link writes both fields, so the current
// one is read first.
export async function adminLinkUserToPerson(
  userId: string,
  personId: string | null
): Promise<UserAdminResult> {
  const { isAdmin, t } = await checkAdmin()
  if (!isAdmin) return { error: t('userAdminAccessDenied') }

  const supabase = await getSupabase()
  const { data: current } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .single()

  const { error } = await supabase.rpc('set_profile_link', {
    target_user_id: userId,
    new_display_name: current?.display_name ?? '',
    new_person_id: personId
  })

  if (error) {
    console.error('Failed to link user to person:', error)
    return {
      error: t(
        error.code === '23505' ? 'profilePersonTaken' : 'profileSaveError'
      )
    }
  }

  revalidatePath('/dashboard/users')
  return { success: true }
}
