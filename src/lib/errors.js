const MESSAGES = {
  not_authenticated: 'Your session has expired. Please log in again.',
  account_restricted: 'Your account is currently restricted.',
  onboarding_required: 'Finish setting up your profile first.',
  interests_required: 'Pick at least one interest first.',
  username_taken: 'That username is already taken.',
  invalid_username: 'Usernames must be 2–24 characters and can’t contain @.',
  age_confirmation_required: 'You must confirm you are 18 or older.',
  chat_not_found: 'This chat is no longer available.',
  chat_closed: 'This chat has ended.',
  already_reported: 'You have already reported this chat.',
  you_blocked_user: 'You blocked this person. Unblock them to send messages.',
  cannot_moderate_self: 'You can’t take action on your own account.',
  cannot_moderate_admin: 'You can’t take action on another admin.',
  reason_required: 'Add a note of at least 3 characters.',
  invalid_duration: 'Choose 1, 3, 7 or 30 days.',
  invalid_action: 'That action isn’t available.',
  not_restricted: 'This account is already active.',
  report_not_found: 'This report no longer exists.',
  report_already_resolved: 'This report has already been resolved.',
  user_not_found: 'This user no longer exists.',
  invalid_message_length: 'That message is too long.',
  invalid_media_type: 'That file type is not supported.',
  media_too_large: 'That file is too large.',
  audio_too_long: 'That audio clip is too long.',
  media_not_found: 'The upload didn’t finish. Please try again.',
  invalid_media_path: 'The upload didn’t finish. Please try again.',
  profile_hidden: 'This profile is only visible in private chats.',
  forbidden: 'You do not have permission to do that.',
  'mime type': 'That file type is not supported.',
  'maximum allowed size': 'That file is too large.',
  'Invalid login credentials': 'Incorrect username, email or password.',
  'User already registered': 'An account with this email already exists.',
  'Email not confirmed': 'Confirm your email first. Check your inbox for the link.',
  'Password should be at least': 'Password must be at least 8 characters.',
  'Database error saving new user': 'We couldn’t create your account. Please try again.',
  'Edge Function': 'Username login is unavailable right now. Try logging in with your email.',
  'Failed to fetch': 'Network error. Check your connection and try again.',
}

export function friendlyError(error) {
  const message = error?.message ?? String(error ?? '')
  const match = Object.keys(MESSAGES).find((key) => message.includes(key))
  if (match) return MESSAGES[match]
  return message || 'Something went wrong. Please try again.'
}