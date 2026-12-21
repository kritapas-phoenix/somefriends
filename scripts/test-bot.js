import process from 'node:process'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const email = process.env.BOT_EMAIL
const password = process.env.BOT_PASSWORD
const botName = process.env.BOT_NAME || 'TestBot'
const autoContinue = process.env.BOT_AUTO_CONTINUE !== 'false'

const TICK_MS = 2000
const EPOCH = '1970-01-01T00:00:00Z'
const HELP =
  'Commands: /next makes me leave this chat, /continue makes me press Continue, /help shows this list.'
const REPLIES = [
  'Nice! Tell me more 😊',
  'Haha, same here.',
  'Interesting! What got you into that?',
  'I’m just a test bot, but I’m enjoying this chat.',
  'Cool. What else do you like?',
]

if (!url || !key || !email || !password) {
  console.error('Missing VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, BOT_EMAIL or BOT_PASSWORD in .env.local')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })
const chats = new Map()
let botId = null
let currentRandom = null
let replyIndex = 0

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const short = (id) => id.slice(0, 8)
const log = (...parts) => console.log(new Date().toLocaleTimeString(), ...parts)

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data
}

async function signIn() {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    throw new Error(
      `Bot login failed (${error.message}). Create the user in Supabase → Authentication → Users with "Auto Confirm User" ticked.`,
    )
  }
  return data.user
}

async function setup() {
  const account = await rpc('get_my_account')
  if (account.status !== 'active') throw new Error(`The bot account is ${account.status}.`)
  if (!account.onboarded) {
    try {
      await rpc('complete_onboarding', { p_username: botName, p_confirm_age: true })
    } catch (error) {
      if (error.message.includes('username_taken')) {
        throw new Error(`Username "${botName}" is taken. Set BOT_NAME.`, { cause: error })
      }

      throw error
    }
  }
  const { data: interests, error } = await supabase.from('interests').select('id')
  if (error) throw error
  await rpc('set_my_interests', { p_interest_ids: interests.map((item) => item.id) })
  log(`Signed in as ${account.username ?? botName} with all ${interests.length} interests.`)
}

async function latestTimestamp(chatId) {
  const { data, error } = await supabase
    .from('messages')
    .select('created_at')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw error
  return data[0]?.created_at ?? EPOCH
}

async function send(chatId, content) {
  await sleep(600)
  const { error } = await supabase.from('messages').insert({ chat_id: chatId, sender_id: botId, type: 'text', content })
  if (!error) return
  if (/chat_closed|chat_not_found/.test(error.message)) {
    chats.delete(chatId)
    return
  }
  throw error
}

async function respond(chatId, message) {
  if (message.type === 'image') return send(chatId, 'Got your photo 📷 Photos work!')
  if (message.type === 'audio') return send(chatId, 'Got your audio clip 🎧 Audio works!')

  const text = message.content.trim()
  const command = text.toLowerCase()

  if (command === '/help') return send(chatId, HELP)

  if (command === '/continue') {
    const result = await rpc('press_continue', { p_chat: chatId })
    return send(chatId, result.status === 'private' ? 'We’re private now 🎉' : 'I pressed Continue. Press it too to go private.')
  }

  if (command === '/next') {
    if (chatId !== currentRandom) return send(chatId, '/next only works in a random chat.')
    await send(chatId, 'Okay, I’m leaving. Bye! 👋')
    await rpc('end_random_chat', { p_chat: chatId })
    chats.delete(chatId)
    currentRandom = null
    log(`Left random chat ${short(chatId)}`)
    return undefined
  }

  const quoted = text.length > 60 ? `${text.slice(0, 60)}…` : text
  const reply = REPLIES[replyIndex++ % REPLIES.length]
  return send(chatId, `${reply}\n(you said: “${quoted}”)`)
}

async function tick() {
  const result = await rpc('queue_poll')

  if (currentRandom && result.chat_id !== currentRandom) {
    const chat = await rpc('get_chat', { p_chat: currentRandom })
    if (chat.status === 'private') {
      log(`Chat ${short(currentRandom)} is now private`)
    } else {
      log(`Random chat ${short(currentRandom)} ended`)
      chats.delete(currentRandom)
    }
    currentRandom = null
  }

  if (result.chat_id && !currentRandom) {
    currentRandom = result.chat_id
    chats.set(currentRandom, { cursor: EPOCH })
    log(`Matched! Random chat ${short(currentRandom)}`)
    if (autoContinue) await rpc('press_continue', { p_chat: currentRandom })
    await send(currentRandom, `Hi! I’m ${botName}, a test bot 🤖 Send me text, a photo or an audio file. ${HELP}`)
  } else if (!result.chat_id) {
    process.stdout.write(`\r${new Date().toLocaleTimeString()} Waiting in queue… ${result.waiting_count} other(s) waiting   `)
  }

  const privateChats = await rpc('get_my_chats')
  for (const chat of privateChats) {
    if (chat.status === 'closed') {
      chats.delete(chat.id)
    } else if (!chats.has(chat.id)) {
      chats.set(chat.id, { cursor: await latestTimestamp(chat.id) })
    }
  }

  for (const [chatId, state] of chats) {
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, type, content, created_at')
      .eq('chat_id', chatId)
      .gt('created_at', state.cursor)
      .order('created_at')
    if (error) throw error
    for (const message of data) {
      state.cursor = message.created_at
      if (message.sender_id === botId) continue
      log(`\nChat ${short(chatId)} ← ${message.type === 'text' ? message.content : `[${message.type}]`}`)
      await respond(chatId, message)
      if (!chats.has(chatId)) break
    }
  }
}

async function main() {
  const user = await signIn()
  botId = user.id
  await setup()
  log(`${botName} is online. Auto-Continue is ${autoContinue ? 'ON' : 'OFF'}. Press Ctrl+C to stop.`)

  process.on('SIGINT', async () => {
    await supabase.rpc('leave_queue')
    console.log('\nBot stopped.')
    process.exit(0)
  })

  for (;;) {
    try {
      await tick()
    } catch (error) {
      log('\nError:', error.message)
    }
    await sleep(TICK_MS)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})