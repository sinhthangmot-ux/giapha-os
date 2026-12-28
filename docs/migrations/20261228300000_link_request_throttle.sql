-- When approvers were last mailed about this member's "who I am" request.
-- Only the service role writes it (clients have no UPDATE on profiles), so a
-- member cannot reset it by withdrawing the request. Safe to run twice.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS link_request_notified_at TIMESTAMPTZ;
