import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { useApp } from '../context/app'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { parseTime } from '../lib/format'
import { acceptedTypes, prepareMedia, sendMediaMessage } from '../lib/media'
import { uid } from '../lib/id'
import AsyncButton from '../components/AsyncButton'
import Avatar from '../components/Avatar'
import Composer from '../components/Composer'
import MessageBubble from '../components/MessageBubble'
import { Loader } from '../components/RouteGuards'
import { BlockSheet, ChatMenuSheet, PartnerSheet, ReportSheet } from '../components/ChatSheets'
import { BackIcon, MoreIcon } from '../components/Icons'

const POLL_MS = 4000

function sortKey(message) {
  return message.local ? Number.POSITIVE_INFINITY : parseTime(message.created_at).getTime()
}

function mergeMessages(list, incoming) {
  const byId = new Map(list.map((message) => [message.id, message]))
  for (const message of incoming) byId.set(message.id, { ...byId.get(message.id), ...message })
  return [...byId.values()].sort((a, b) => sortKey(a) - sortKey(b))
}

function fetchChat(chatId) {
  return supabase.rpc('get_chat', { p_chat: chatId })
}

async function fetchMessages(chatId, limit) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: false })
    .limit(limit)
  return { data: data ? data.reverse() : null, error }
}

function PrivateDivider() {
  return <p className="chat-divider">You both pressed Continue. This chat is now private.</p>
}

export default function ChatPage({ chatId }) {
  const { account, refreshAccount } = useAuth()
  const { startMatching } = useApp()
  const navigate = useNavigate()
  const [chat, setChat] = useState(null)
  const [messages, setMessages] = useState([])
  const [settings, setSettings] = useState(null)
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [sheet, setSheet] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const endRef = useRef(null)
  const firstScroll = useRef(true)

  const handleFailure = useCallback(
    (error) => {
      if (error?.message?.includes('account_restricted')) refreshAccount()
    },
    [refreshAccount],
  )

  const reloadChat = useCallback(async () => {
    const { data, error } = await fetchChat(chatId)
    if (error) {
      handleFailure(error)
      return
    }
    setChat(data)
  }, [chatId, handleFailure])

  useEffect(() => {
    let active = true
    Promise.all([fetchChat(chatId), fetchMessages(chatId, 200), supabase.from('app_settings').select('*').single()]).then(
      ([chatResult, messageResult, settingsResult]) => {
        if (!active) return
        const failure = chatResult.error || messageResult.error || settingsResult.error
        if (failure) {
          handleFailure(failure)
          setLoadError(friendlyError(failure))
          setLoadState(failure.message?.includes('chat_not_found') ? 'missing' : 'error')
          return
        }
        setChat(chatResult.data)
        setMessages(messageResult.data)
        setSettings(settingsResult.data)
        setLoadState('ready')
      },
    )
    return () => {
      active = false
    }
  }, [chatId, reloadKey, handleFailure])

  useEffect(() => {
    if (loadState !== 'ready') return undefined
    const channel = supabase
      .channel(`chat-${chatId}-${uid()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` },
        (payload) => setMessages((prev) => mergeMessages(prev, [payload.new])),
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats', filter: `id=eq.${chatId}` }, () =>
        reloadChat(),
      )
      .subscribe()

    const timer = setInterval(async () => {
      if (document.hidden) return
      const [recent] = await Promise.all([fetchMessages(chatId, 50), reloadChat()])
      if (recent.data) setMessages((prev) => mergeMessages(prev, recent.data))
    }, POLL_MS)

    return () => {
      clearInterval(timer)
      supabase.removeChannel(channel)
    }
  }, [loadState, chatId, reloadChat])

  const messageCount = messages.length
  const chatStatus = chat?.status

  useEffect(() => {
    if (loadState !== 'ready') return
    endRef.current?.scrollIntoView({ block: 'end', behavior: firstScroll.current ? 'auto' : 'smooth' })
    firstScroll.current = false
  }, [messageCount, chatStatus, loadState])

  function settle(temp, data, error) {
    if (error) {
      handleFailure(error)
      if (/chat_closed|chat_not_found|you_blocked_user/.test(error.message ?? '')) reloadChat()
      setMessages((prev) =>
        prev.map((message) =>
          message.id === temp.id ? { ...message, status: 'failed', error: friendlyError(error) } : message,
        ),
      )
      return
    }
    setMessages((prev) =>
      mergeMessages(
        prev.filter((message) => message.id !== temp.id),
        [{ ...data, previewUrl: temp.previewUrl }],
      ),
    )
  }

  async function sendText(text) {
    setNotice('')
    const temp = {
      id: `local-${uid()}`,
      local: true,
      status: 'sending',
      sender_id: account.id,
      type: 'text',
      content: text,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => mergeMessages(prev, [temp]))
    const { data, error } = await supabase
      .from('messages')
      .insert({ chat_id: chatId, sender_id: account.id, type: 'text', content: text })
      .select()
      .single()
    settle(temp, data, error)
  }

  async function sendFile(file) {
    setNotice('')
    const media = await prepareMedia(file, settings)
    if (media.error) {
      setNotice(media.error)
      return
    }
    const temp = {
      id: `local-${uid()}`,
      local: true,
      status: 'sending',
      sender_id: account.id,
      type: media.kind,
      file,
      previewUrl: URL.createObjectURL(file),
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => mergeMessages(prev, [temp]))
    const { data, error } = await sendMediaMessage(chatId, account.id, file, media)
    settle(temp, data, error)
  }

  function discard(message) {
    setMessages((prev) => prev.filter((item) => item.id !== message.id))
  }

  function retry(message) {
    discard(message)
    if (message.type === 'text') sendText(message.content)
    else sendFile(message.file)
  }

  async function handleContinue() {
    setBusy(true)
    setNotice('')
    const { data, error } = await supabase.rpc('press_continue', { p_chat: chatId })
    setBusy(false)
    if (error) {
      handleFailure(error)
      setNotice(friendlyError(error))
      reloadChat()
      return
    }
    if (data.status === 'private') reloadChat()
    else setChat((current) => ({ ...current, my_continue: true }))
  }

  async function handleNext() {
    setBusy(true)
    setNotice('')
    const { error } = await supabase.rpc('end_random_chat', { p_chat: chatId })
    if (error) {
      setBusy(false)
      handleFailure(error)
      setNotice(friendlyError(error))
      return
    }
    startMatching()
    navigate('/', { replace: true })
  }

  function findSomeoneNew() {
    startMatching()
    navigate('/', { replace: true })
  }

  async function handleBlock() {
    const { error } = await supabase.rpc('block_user_in_chat', { p_chat: chatId })
    if (error) {
      handleFailure(error)
      return friendlyError(error)
    }
    setSheet(null)
    await reloadChat()
    return ''
  }

  async function handleUnblock() {
    setNotice('')
    const { error } = await supabase.rpc('unblock_in_chat', { p_chat: chatId })
    if (error) {
      handleFailure(error)
      setNotice(friendlyError(error))
      return
    }
    await reloadChat()
  }

  function handleMenu(choice) {
    if (choice === 'unblock') {
      setSheet(null)
      handleUnblock()
      return
    }
    setSheet(choice)
  }

  if (loadState === 'loading') return <Loader label="Opening chat" />

  if (loadState !== 'ready') {
    const missing = loadState === 'missing'
    return (
      <div className="screen-center">
        <div className="card status-card">
          <h1 className="display status-title">{missing ? 'Chat not found' : 'Couldn’t open this chat'}</h1>
          <p className="muted">{missing ? 'It may have ended, or you may not have access to it.' : loadError}</p>
          <div className="status-actions">
            {!missing && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setLoadState('loading')
                  setReloadKey((key) => key + 1)
                }}
              >
                Try again
              </button>
            )}
            <Link to="/" className="btn btn-secondary btn-sm">
              Back to home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isPrivate = Boolean(chat.became_private_at)
  const isRandom = chat.status === 'random'
  const closed = chat.status === 'closed'
  const blockedByMe = Boolean(chat.blocked_by_me)
  const partnerName = isPrivate ? chat.partner_name : null
  const privateAt = isPrivate ? parseTime(chat.became_private_at).getTime() : 0

  const timeline = []
  let dividerShown = !isPrivate
  for (const message of messages) {
    if (!dividerShown && (message.local || parseTime(message.created_at).getTime() >= privateAt)) {
      timeline.push(<PrivateDivider key="private-divider" />)
      dividerShown = true
    }
    timeline.push(
      <MessageBubble
        key={message.id}
        message={message}
        mine={message.sender_id === account.id}
        onRetry={retry}
        onDiscard={discard}
      />,
    )
  }
  if (!dividerShown) timeline.push(<PrivateDivider key="private-divider" />)

  let endTitle = 'Chat ended'
  let endText = isPrivate ? 'You can’t send messages here anymore.' : 'Your match moved on. Let’s find you someone new.'
  if (blockedByMe) {
    endTitle = 'You blocked this account'
    endText = 'They weren’t told. You can unblock them any time.'
  }

  let headerStatus = 'Private chat · tap for profile'
  if (closed) headerStatus = 'Chat ended'
  else if (blockedByMe) headerStatus = 'Blocked'

  return (
    <div className="chat-page">
      <div className="chat-top">
        <header className="chat-header">
          <Link to="/" className="icon-btn" aria-label="Back to home">
            <BackIcon />
          </Link>
          {isPrivate ? (
            <button type="button" className="chat-who chat-who-btn" onClick={() => setSheet('partner')}>
              <Avatar name={partnerName} size={38} />
              <span className="chat-who-text">
                <strong>{partnerName}</strong>
                <span>{headerStatus}</span>
              </span>
            </button>
          ) : (
            <div className="chat-who">
              <span className="anon-avatar" aria-hidden="true">
                ?
              </span>
              <span className="chat-who-text">
                <strong>Anonymous</strong>
                <span>{closed ? 'Chat ended' : 'Random chat'}</span>
              </span>
            </div>
          )}
          <button type="button" className="icon-btn" onClick={() => setSheet('menu')} aria-label="Chat options">
            <MoreIcon />
          </button>
        </header>

        {isRandom && (
          <div className="decision-bar">
            <div className="decision-buttons">
              <button type="button" className="btn btn-secondary" onClick={handleNext} disabled={busy}>
                Next person
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleContinue}
                disabled={busy || chat.my_continue}
              >
                {chat.my_continue ? 'Waiting for them…' : 'Continue'}
              </button>
            </div>
            <p className="decision-hint">
              {chat.my_continue
                ? 'If they press Continue too, this chat becomes private. They can’t see that you pressed it.'
                : 'If you both press Continue, this chat becomes private.'}
            </p>
          </div>
        )}
      </div>

      <div className="chat-body">
        {isRandom && messages.length === 0 && (
          <p className="chat-intro">You matched with someone who shares at least one of your interests. Say hi!</p>
        )}
        {timeline}
        {closed && (
          <div className="chat-end">
            <p className="empty-title">{endTitle}</p>
            <p className="muted small">{endText}</p>
            <div className="chat-end-actions">
              {!isPrivate && (
                <button type="button" className="btn btn-primary btn-block" onClick={findSomeoneNew}>
                  Find someone new
                </button>
              )}
              {blockedByMe && (
                <AsyncButton className="btn btn-secondary btn-block" pendingLabel="Unblocking" onClick={handleUnblock}>
                  Unblock
                </AsyncButton>
              )}
              <Link to="/" className="btn btn-ghost btn-block">
                Back to home
              </Link>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {notice && (
        <div className="chat-notice alert alert-error" role="alert">
          {notice}
        </div>
      )}

      {!closed && blockedByMe && (
        <div className="blocked-bar">
          <p>
            <strong>You blocked {partnerName ?? 'this person'}.</strong> They don’t know. Messages they send while
            blocked won’t reach you.
          </p>
          <AsyncButton className="btn btn-secondary btn-sm" pendingLabel="Unblocking" onClick={handleUnblock}>
            Unblock
          </AsyncButton>
        </div>
      )}

      {!closed && !blockedByMe && (
        <Composer
          onSendText={sendText}
          onSendFile={sendFile}
          accept={acceptedTypes(settings)}
          maxLength={settings.message_max_length}
        />
      )}

      <ChatMenuSheet
        open={sheet === 'menu'}
        onClose={() => setSheet(null)}
        onSelect={handleMenu}
        canViewProfile={isPrivate}
        blockedByMe={blockedByMe}
      />
      <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} chatId={chatId} />
      <BlockSheet
        open={sheet === 'block'}
        onClose={() => setSheet(null)}
        name={partnerName}
        isPrivate={isPrivate}
        onConfirm={handleBlock}
      />
      <PartnerSheet open={sheet === 'partner'} onClose={() => setSheet(null)} chatId={chatId} />
    </div>
  )
}