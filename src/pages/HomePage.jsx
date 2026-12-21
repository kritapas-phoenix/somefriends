import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { useApp } from '../context/app'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { formatChatTime, messagePreview } from '../lib/format'
import { uid } from '../lib/id'
import Avatar from '../components/Avatar'
import Wordmark from '../components/Wordmark'
import ProfileSheet from '../components/ProfileSheet'

function ChatListSkeleton() {
  return (
    <ul className="chat-list" aria-busy="true" aria-label="Loading chats">
      {Array.from({ length: 5 }, (_, index) => (
        <li key={index} className="chat-row">
          <span className="skeleton skeleton-avatar" />
          <span className="chat-row-main">
            <span className="skeleton skeleton-line" style={{ width: `${38 + ((index * 17) % 30)}%` }} />
            <span className="skeleton skeleton-line skeleton-line-sm" style={{ width: `${55 + ((index * 23) % 35)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function HomePage() {
  const { account, refreshAccount } = useAuth()
  const { match, startMatching, cancelMatching, openInterests } = useApp()
  const navigate = useNavigate()
  const [chats, setChats] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)

  const applyChats = useCallback(({ data, error }) => {
    if (error) {
      setLoadError(friendlyError(error))
      setLoadState('error')
      return
    }
    setChats(data ?? [])
    setLoadState('ready')
  }, [])

  const loadChats = useCallback(() => supabase.rpc('get_my_chats').then(applyChats), [applyChats])

  useEffect(() => {
    let active = true
    supabase.rpc('get_my_chats').then((result) => {
      if (active) applyChats(result)
    })
    refreshAccount()
    return () => {
      active = false
    }
  }, [applyChats, refreshAccount])

  useEffect(() => {
    const channel = supabase
      .channel(`home-${uid()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => loadChats())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chats' }, () => {
        loadChats()
        refreshAccount()
      })
      .subscribe()
    const timer = setInterval(() => {
      if (!document.hidden) loadChats()
    }, 15000)
    return () => {
      clearInterval(timer)
      supabase.removeChannel(channel)
    }
  }, [loadChats, refreshAccount])

  const searching = match.status === 'searching'
  const activeChat = account.active_random_chat_id
  const count = account.interest_count

  function handleRandomChat() {
    if (activeChat) navigate(`/chat/${activeChat}`)
    else startMatching()
  }

  return (
    <div className="home">
      <header className="home-header">
        <Wordmark />
        <button type="button" className="avatar-btn" onClick={() => setProfileOpen(true)} aria-label="Open your profile">
          <Avatar name={account.username} size={40} />
        </button>
      </header>

      <section className="home-body" aria-labelledby="chats-heading">
        <h1 id="chats-heading" className="section-label">
          Private chats
        </h1>

        {loadState === 'loading' && <ChatListSkeleton />}

        {loadState === 'error' && (
          <div className="empty-state">
            <p className="empty-title">Couldn’t load your chats</p>
            <p className="muted small">{loadError}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setLoadState('loading')
                loadChats()
              }}
            >
              Try again
            </button>
          </div>
        )}

        {loadState === 'ready' && chats.length === 0 && (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true" />
            <p className="empty-title">No private chats yet</p>
            <p className="muted small">Tap Random Chat. If you and your match both press Continue, your chat moves here.</p>
          </div>
        )}

        {loadState === 'ready' && chats.length > 0 && (
          <ul className="chat-list">
            {chats.map((chat) => {
              const time = chat.last_message_at ?? chat.became_private_at
              return (
                <li key={chat.id}>
                  <Link to={`/chat/${chat.id}`} className={`chat-row ${chat.status === 'closed' || chat.blocked_by_me ? 'chat-row-ended' : ''}`}>
                    <Avatar name={chat.partner_name} />
                    <span className="chat-row-main">
                      <span className="chat-row-name">{chat.partner_name}</span>
                      <span className="chat-row-preview">{messagePreview(chat)}</span>
                    </span>
                    <time className="chat-row-time" dateTime={time}>
                      {formatChatTime(time)}
                    </time>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="dock">
        {activeChat && !searching && <p className="dock-note">You still have a random chat open.</p>}
        {searching ? (
          <button type="button" className="btn btn-cream btn-block btn-lg" onClick={cancelMatching}>
            <span className="spinner" aria-hidden="true" />
            Searching… tap to cancel
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block btn-lg" onClick={handleRandomChat}>
            {activeChat ? 'Back to your chat' : 'Random Chat'}
          </button>
        )}
        <button type="button" className="text-link dock-link" onClick={openInterests}>
          Change interest{count > 0 ? ` (${count})` : ''}
        </button>
      </div>

      <ProfileSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onEditInterests={() => {
          setProfileOpen(false)
          openInterests()
        }}
      />
    </div>
  )
}