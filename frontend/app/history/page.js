'use client'
import { useEffect, useState, useRef } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL

export default function HistoryPage() {
  const [chats, setChats] = useState([])
  const [selectedChat, setSelectedChat] = useState(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [search, setSearch] = useState('')

  // PIN modal
  const [pinModal, setPinModal] = useState(null) // { type: 'message'|'chat'|'all', id?, chatJid? }
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [pinLoading, setPinLoading] = useState(false)

  const messagesEndRef = useRef(null)

  useEffect(() => { loadChats() }, [])
  useEffect(() => {
    if (messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function loadChats() {
    setLoading(true)
    try {
      const r = await fetch(`${API}/api/messages/conversations`)
      const data = await r.json()
      setChats(Array.isArray(data) ? data : [])
    } catch (e) { setChats([]) }
    finally { setLoading(false) }
  }

  async function loadMessages(chat) {
    setSelectedChat(chat)
    setLoadingMsgs(true)
    try {
      const r = await fetch(`${API}/api/messages/conversations/${encodeURIComponent(chat.chat_jid)}`)
      const data = await r.json()
      setMessages(Array.isArray(data) ? data : [])
    } catch (e) { setMessages([]) }
    finally { setLoadingMsgs(false) }
  }

  async function confirmDelete() {
    if (!pin) { setPinError('Saisis le code'); return }
    setPinLoading(true)
    setPinError('')
    try {
      let url, method = 'DELETE'
      if (pinModal.type === 'message') url = `${API}/api/messages/conversations/message/${pinModal.id}`
      else if (pinModal.type === 'chat') url = `${API}/api/messages/conversations/chat/${encodeURIComponent(pinModal.chatJid)}`
      else url = `${API}/api/messages/conversations`

      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      })
      const data = await r.json()
      if (!r.ok) { setPinError(data.error || 'Erreur'); return }

      setPinModal(null)
      setPin('')
      if (pinModal.type === 'message') {
        setMessages((prev) => prev.filter((m) => m.id !== pinModal.id))
        await loadChats()
      } else if (pinModal.type === 'chat') {
        setSelectedChat(null)
        setMessages([])
        await loadChats()
      } else {
        setSelectedChat(null)
        setMessages([])
        setChats([])
      }
    } catch (e) { setPinError('Erreur réseau') }
    finally { setPinLoading(false) }
  }

  function openPin(type, extra = {}) {
    setPin('')
    setPinError('')
    setPinModal({ type, ...extra })
  }

  const filteredChats = chats.filter((c) =>
    (c.chat_name || c.chat_jid).toLowerCase().includes(search.toLowerCase())
  )

  function formatTime(ts) {
    const d = new Date(ts)
    const now = new Date()
    const diff = now - d
    if (diff < 86400000) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    if (diff < 604800000) return d.toLocaleDateString('fr-FR', { weekday: 'short' })
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
  }

  function formatFullDate(ts) {
    return new Date(ts).toLocaleString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  }

  const chatInitials = (name) => (name || '?').slice(0, 2).toUpperCase()
  const chatColor = (jid) => {
    const colors = ['#667eea', '#25D366', '#f093fb', '#f5af19', '#4facfe', '#FF6B6B', '#43E97B']
    const hash = (jid || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    return colors[hash % colors.length]
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0, height: 'calc(100vh - 48px)' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: '#e2e8f0', marginBottom: 4 }}>Historique</h1>
          <p style={{ color: '#718096', fontSize: 14 }}>Conversations envoyées et reçues</p>
        </div>
        <button
          onClick={() => openPin('all')}
          style={{
            background: 'rgba(252,129,129,0.1)', border: '1px solid rgba(252,129,129,0.3)',
            color: '#FC8181', padding: '8px 16px', borderRadius: 10, cursor: 'pointer',
            fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8,
          }}
        >
          🗑 Tout effacer
        </button>
      </div>

      {/* Main layout */}
      <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>

        {/* Sidebar chats */}
        <div style={{
          width: 300, flexShrink: 0,
          background: '#13151f', border: '1px solid #1e2233', borderRadius: 16,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          {/* Search */}
          <div style={{ padding: '14px 14px 10px' }}>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔍</span>
              <input
                placeholder="Rechercher…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%', background: 'rgba(255,255,255,0.04)', border: '1px solid #2d3748',
                  borderRadius: 10, padding: '8px 10px 8px 32px', color: '#e2e8f0',
                  fontSize: 13, outline: 'none', boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: 32, textAlign: 'center', color: '#4a5568', fontSize: 13 }}>Chargement…</div>
            ) : filteredChats.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center' }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>💬</div>
                <p style={{ color: '#4a5568', fontSize: 13 }}>Aucune conversation</p>
              </div>
            ) : (
              filteredChats.map((chat) => {
                const active = selectedChat?.chat_jid === chat.chat_jid
                const color = chatColor(chat.chat_jid)
                return (
                  <div
                    key={chat.chat_jid}
                    onClick={() => loadMessages(chat)}
                    style={{
                      padding: '12px 14px', cursor: 'pointer',
                      background: active ? 'rgba(37,211,102,0.06)' : 'transparent',
                      borderLeft: active ? '3px solid #25D366' : '3px solid transparent',
                      transition: 'all 0.15s',
                      display: 'flex', gap: 12, alignItems: 'center',
                    }}
                    onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.03)' }}
                    onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent' }}
                  >
                    <div style={{
                      width: 42, height: 42, borderRadius: 12, background: `linear-gradient(135deg, ${color}, ${color}99)`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 14, fontWeight: 700, color: 'white', flexShrink: 0,
                    }}>
                      {chatInitials(chat.chat_name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: active ? '#25D366' : '#cbd5e0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                          {chat.chat_name || chat.chat_jid.split('@')[0]}
                        </span>
                        <span style={{ fontSize: 10, color: '#4a5568', marginLeft: 8, whiteSpace: 'nowrap' }}>
                          {formatTime(chat.last_timestamp)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <p style={{ fontSize: 12, color: '#718096', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                          {chat.last_message}
                        </p>
                        {chat.unread > 0 && (
                          <span style={{
                            marginLeft: 6, background: '#25D366', color: 'white',
                            borderRadius: 999, fontSize: 10, fontWeight: 700,
                            padding: '1px 6px', flexShrink: 0,
                          }}>
                            {chat.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Zone messages */}
        <div style={{
          flex: 1, background: '#13151f', border: '1px solid #1e2233', borderRadius: 16,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          {!selectedChat ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 52, opacity: 0.3 }}>💬</div>
              <p style={{ color: '#4a5568', fontSize: 14 }}>Sélectionne une conversation</p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div style={{
                padding: '14px 20px', borderBottom: '1px solid #1e2233',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 10,
                    background: `linear-gradient(135deg, ${chatColor(selectedChat.chat_jid)}, ${chatColor(selectedChat.chat_jid)}99)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 700, color: 'white',
                  }}>
                    {chatInitials(selectedChat.chat_name)}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: '#e2e8f0' }}>
                      {selectedChat.chat_name || selectedChat.chat_jid.split('@')[0]}
                    </div>
                    <div style={{ fontSize: 11, color: '#4a5568' }}>
                      {messages.length} message{messages.length > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => openPin('chat', { chatJid: selectedChat.chat_jid })}
                  style={{
                    background: 'rgba(252,129,129,0.08)', border: '1px solid rgba(252,129,129,0.2)',
                    color: '#FC8181', padding: '6px 14px', borderRadius: 8,
                    cursor: 'pointer', fontSize: 12, fontWeight: 600,
                  }}
                >
                  🗑 Effacer la conversation
                </button>
              </div>

              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {loadingMsgs ? (
                  <div style={{ textAlign: 'center', color: '#4a5568', paddingTop: 40 }}>Chargement…</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#4a5568', paddingTop: 40 }}>Aucun message</div>
                ) : (
                  messages.map((msg) => {
                    const isSent = msg.direction === 'sent'
                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: 'flex',
                          flexDirection: isSent ? 'row-reverse' : 'row',
                          alignItems: 'flex-end', gap: 8,
                        }}
                      >
                        {!isSent && (
                          <div style={{
                            width: 28, height: 28, borderRadius: 8, background: `linear-gradient(135deg, ${chatColor(msg.sender_jid)}, ${chatColor(msg.sender_jid)}99)`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 10, fontWeight: 700, color: 'white', flexShrink: 0,
                          }}>
                            {chatInitials(msg.sender_name)}
                          </div>
                        )}
                        <div style={{ maxWidth: '68%', display: 'flex', flexDirection: 'column', gap: 2, alignItems: isSent ? 'flex-end' : 'flex-start' }}>
                          {!isSent && (
                            <span style={{ fontSize: 10, color: '#4a5568', marginLeft: 2 }}>{msg.sender_name}</span>
                          )}
                          <div
                            style={{
                              background: isSent ? 'linear-gradient(135deg, #25D366, #128C7E)' : '#1e2233',
                              borderRadius: isSent ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                              padding: '10px 14px',
                              position: 'relative',
                            }}
                          >
                            <p style={{ fontSize: 13, color: isSent ? 'white' : '#e2e8f0', lineHeight: 1.5, margin: 0, wordBreak: 'break-word' }}>
                              {msg.message}
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 4 }}>
                              <span style={{ fontSize: 10, color: isSent ? 'rgba(255,255,255,0.6)' : '#4a5568' }}>
                                {formatFullDate(msg.timestamp)}
                              </span>
                              <button
                                onClick={() => openPin('message', { id: msg.id })}
                                style={{
                                  background: 'none', border: 'none', cursor: 'pointer',
                                  fontSize: 11, color: isSent ? 'rgba(255,255,255,0.5)' : '#4a5568',
                                  padding: '0 2px', lineHeight: 1,
                                }}
                                title="Supprimer"
                              >
                                🗑
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal PIN */}
      {pinModal && (
        <div
          onClick={() => { setPinModal(null); setPin(''); setPinError('') }}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(8px)',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#13151f', border: '1px solid #2d3748',
              borderRadius: 20, padding: 32, width: 320, textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 12 }}>🔒</div>
            <h2 style={{ fontWeight: 700, fontSize: 18, color: '#e2e8f0', marginBottom: 6 }}>Code requis</h2>
            <p style={{ fontSize: 13, color: '#718096', marginBottom: 24, lineHeight: 1.6 }}>
              {pinModal.type === 'all'
                ? 'Supprimer tout l\'historique ?'
                : pinModal.type === 'chat'
                ? 'Supprimer cette conversation ?'
                : 'Supprimer ce message ?'}
              <br />Saisis le code pour confirmer.
            </p>

            {/* 4 cases PIN */}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 16 }}>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 52, height: 60, borderRadius: 12,
                    border: `2px solid ${pin.length > i ? '#25D366' : '#2d3748'}`,
                    background: pin.length > i ? 'rgba(37,211,102,0.1)' : 'rgba(255,255,255,0.02)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 22, color: '#e2e8f0', fontWeight: 700, transition: 'all 0.15s',
                  }}
                >
                  {pin.length > i ? '●' : ''}
                </div>
              ))}
            </div>

            {/* Clavier numérique */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
              {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((k, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (k === '') return
                    if (k === '⌫') { setPin((p) => p.slice(0, -1)); setPinError('') }
                    else if (pin.length < 4) { setPin((p) => p + k); setPinError('') }
                  }}
                  style={{
                    padding: '14px', borderRadius: 12, border: '1px solid #2d3748',
                    background: k === '' ? 'transparent' : 'rgba(255,255,255,0.04)',
                    color: '#e2e8f0', fontSize: 18, fontWeight: 600, cursor: k === '' ? 'default' : 'pointer',
                    transition: 'all 0.1s',
                  }}
                  onMouseEnter={(e) => { if (k !== '') e.currentTarget.style.background = 'rgba(255,255,255,0.08)' }}
                  onMouseLeave={(e) => { if (k !== '') e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                >
                  {k}
                </button>
              ))}
            </div>

            {pinError && (
              <p style={{ color: '#FC8181', fontSize: 12, marginBottom: 12 }}>{pinError}</p>
            )}

            <button
              onClick={confirmDelete}
              disabled={pin.length < 4 || pinLoading}
              style={{
                width: '100%', padding: '14px', borderRadius: 12, border: 'none',
                background: pin.length === 4 ? 'linear-gradient(135deg, #FC8181, #c53030)' : '#2d3748',
                color: pin.length === 4 ? 'white' : '#4a5568',
                fontSize: 15, fontWeight: 700, cursor: pin.length === 4 ? 'pointer' : 'default',
                transition: 'all 0.2s',
              }}
            >
              {pinLoading ? 'Suppression…' : 'Confirmer la suppression'}
            </button>

            <button
              onClick={() => { setPinModal(null); setPin(''); setPinError('') }}
              style={{ marginTop: 12, fontSize: 13, color: '#4a5568', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
