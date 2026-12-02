'use client'
import { useEffect, useRef, useState } from 'react'
import axios from 'axios'

const API = process.env.NEXT_PUBLIC_API_URL

const typeConfig = {
  group:     { icon: '👥', label: 'Groupe',     desc: 'Un seul groupe WhatsApp',            color: '#667eea' },
  community: { icon: '🌐', label: 'Communauté', desc: 'Tous les groupes d\'une communauté', color: '#25D366' },
  private:   { icon: '👤', label: 'Privé',      desc: 'Un contact par numéro',              color: '#f093fb' },
}

const ACCEPTED = 'image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar'

/* ── Select avec recherche ── */
function SearchableSelect({ options, value, onChange, placeholder }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef(null)
  const inputRef = useRef(null)
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    function onClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])
  useEffect(() => { if (open && inputRef.current) inputRef.current.focus() }, [open])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="input-field"
        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1a1d27', color: selected ? '#e2e8f0' : '#4a5568' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected ? selected.label : placeholder}</span>
        <span style={{ marginLeft: 8, fontSize: 12, color: '#4a5568', flexShrink: 0 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 999, background: '#1a1d27', border: '1px solid #2d3748', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.5)', overflow: 'hidden' }}>
          <div style={{ padding: '10px 12px', borderBottom: '1px solid #2d3748' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#4a5568', fontSize: 14 }}>🔍</span>
              <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher…"
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#e2e8f0', fontSize: 13 }} />
              {query && <button onClick={() => setQuery('')} style={{ background: 'none', border: 'none', color: '#4a5568', cursor: 'pointer', fontSize: 14 }}>×</button>}
            </div>
          </div>
          <div style={{ maxHeight: 260, overflowY: 'auto' }}>
            {filtered.length === 0
              ? <div style={{ padding: '16px 14px', color: '#4a5568', fontSize: 13, textAlign: 'center' }}>Aucun résultat</div>
              : filtered.map((o) => (
                <button key={o.value} type="button"
                  onClick={() => { onChange(o.value); setOpen(false); setQuery('') }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none', cursor: 'pointer', background: o.value === value ? 'rgba(37,211,102,0.1)' : 'transparent', color: o.value === value ? '#25D366' : '#cbd5e0', fontSize: 13 }}
                  onMouseEnter={(e) => { if (o.value !== value) e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                  onMouseLeave={(e) => { if (o.value !== value) e.currentTarget.style.background = 'transparent' }}
                >{o.label}</button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Page principale ── */
export default function MessagesPage() {
  const [type, setType] = useState('group')
  const [groups, setGroups] = useState([])
  const [communities, setCommunities] = useState([])
  const [targetId, setTargetId] = useState('')
  const [privateNumber, setPrivateNumber] = useState('')
  const [message, setMessage] = useState('')
  const [delay, setDelay] = useState(2000)
  const [sending, setSending] = useState(false)
  const [history, setHistory] = useState([])
  const [file, setFile] = useState(null)
  const [filePreview, setFilePreview] = useState(null)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const [g, c, h] = await Promise.all([
      axios.get(`${API}/api/groups`),
      axios.get(`${API}/api/communities`),
      axios.get(`${API}/api/messages/history`),
    ])
    setGroups(g.data)
    setCommunities(c.data)
    setHistory(h.data)
  }

  function applyFile(f) {
    if (!f) return
    setFile(f)
    if (f.type.startsWith('image/')) setFilePreview({ kind: 'image', url: URL.createObjectURL(f) })
    else if (f.type.startsWith('video/')) setFilePreview({ kind: 'video', url: URL.createObjectURL(f) })
    else setFilePreview({ kind: 'file', name: f.name, size: (f.size / 1024).toFixed(1) + ' KB' })
  }

  function clearFile() {
    setFile(null); setFilePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function onDragOver(e) { e.preventDefault(); setDragging(true) }
  function onDragLeave() { setDragging(false) }
  function onDrop(e) { e.preventDefault(); setDragging(false); applyFile(e.dataTransfer.files[0]) }

  async function send() {
    if (type !== 'private' && !targetId) return alert('Sélectionne une cible')
    if (type === 'private' && !privateNumber.trim()) return alert('Saisis un numéro')

    setSending(true)
    try {
      if (file) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('type', type)
        formData.append('target_id', type === 'private' ? privateNumber : targetId)
        if (message.trim()) formData.append('caption', message.trim())
        if (type === 'community') formData.append('delay', String(delay))
        await axios.post(`${API}/api/messages/send-file`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
        clearFile()
      } else {
        if (!message.trim()) return alert('Écris un message')
        await axios.post(`${API}/api/messages/send`, { type, target_id: type === 'private' ? privateNumber : targetId, message, delay })
      }
      setMessage('')
      loadData()
    } catch (err) {
      alert('Erreur : ' + (err.response?.data?.error || err.message))
    } finally { setSending(false) }
  }

  const groupOptions = groups.map((g) => ({ value: g.id, label: `${g.name} (${g.participant_count || 0} membres)` }))
  const communityOptions = communities.map((c) => ({ value: c.id, label: `🌐 ${c.name} — ${(c.community_groups || []).length} groupes` }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: '#e2e8f0', marginBottom: 4 }}>Messages</h1>
        <p style={{ color: '#718096', fontSize: 14 }}>Envoie un message ou un fichier à un groupe, une communauté ou un contact</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Type */}
          <div className="card" style={{ padding: 20 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#718096', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 }}>Type de destinataire</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {Object.entries(typeConfig).map(([key, cfg]) => (
                <button key={key} onClick={() => { setType(key); setTargetId('') }}
                  style={{ padding: '14px 12px', borderRadius: 12, border: `1px solid ${type === key ? cfg.color : '#2d3748'}`, background: type === key ? `rgba(${hexToRgb(cfg.color)}, 0.1)` : 'transparent', cursor: 'pointer', textAlign: 'center' }}>
                  <div style={{ fontSize: 24, marginBottom: 6 }}>{cfg.icon}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: type === key ? cfg.color : '#718096' }}>{cfg.label}</div>
                  <div style={{ fontSize: 11, color: '#4a5568', marginTop: 2, lineHeight: 1.4 }}>{cfg.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Destinataire */}
          <div className="card" style={{ padding: 20 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#718096', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 }}>Destinataire</p>
            {type === 'group' && <SearchableSelect options={groupOptions} value={targetId} onChange={setTargetId} placeholder="Sélectionne un groupe…" />}
            {type === 'community' && <SearchableSelect options={communityOptions} value={targetId} onChange={setTargetId} placeholder="Sélectionne une communauté…" />}
            {type === 'private' && <input className="input-field" placeholder="Numéro avec indicatif, ex: 33612345678" value={privateNumber} onChange={(e) => setPrivateNumber(e.target.value)} />}
          </div>

          {/* Composer unifié */}
          <div className="card" style={{ padding: 20 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#718096', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 }}>Message</p>

            {/* Aperçu fichier (si sélectionné) */}
            {file && (
              <div style={{ marginBottom: 12, position: 'relative' }}
                onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
                {filePreview?.kind === 'image' && (
                  <img src={filePreview.url} alt="preview" style={{ width: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 10, background: '#0f1117' }} />
                )}
                {filePreview?.kind === 'video' && (
                  <video src={filePreview.url} controls style={{ width: '100%', maxHeight: 200, borderRadius: 10, background: '#0f1117' }} />
                )}
                {filePreview?.kind === 'file' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#1a1d27', borderRadius: 10, padding: '12px 14px' }}>
                    <span style={{ fontSize: 28 }}>📄</span>
                    <div>
                      <p style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 13 }}>{filePreview.name}</p>
                      <p style={{ color: '#4a5568', fontSize: 11 }}>{filePreview.size}</p>
                    </div>
                  </div>
                )}
                <button onClick={clearFile} style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: '50%', background: 'rgba(0,0,0,0.75)', border: 'none', color: '#FC8181', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
              </div>
            )}

            {/* Zone de texte + bouton pièce jointe */}
            <div
              onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}
              style={{ position: 'relative', border: `1px solid ${dragging ? '#25D366' : '#2d3748'}`, borderRadius: 12, background: dragging ? 'rgba(37,211,102,0.04)' : '#1a1d27', transition: 'border-color 0.2s' }}>
              <textarea
                className="input-field"
                placeholder={file ? 'Ajoute une légende (optionnelle)…' : 'Écris ton message ici… ou glisse un fichier'}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                style={{ resize: 'none', fontFamily: 'inherit', border: 'none', background: 'transparent', borderRadius: 12, paddingRight: 52 }}
              />
              {/* Bouton pièce jointe */}
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Joindre un fichier"
                style={{
                  position: 'absolute', bottom: 10, right: 10,
                  width: 36, height: 36, borderRadius: 10,
                  background: file ? 'rgba(37,211,102,0.15)' : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${file ? '#25D366' : '#2d3748'}`,
                  cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#25D366'; e.currentTarget.style.background = 'rgba(37,211,102,0.15)' }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = file ? '#25D366' : '#2d3748'; e.currentTarget.style.background = file ? 'rgba(37,211,102,0.15)' : 'rgba(255,255,255,0.05)' }}
              >📎</button>
              <input ref={fileInputRef} type="file" accept={ACCEPTED} onChange={(e) => applyFile(e.target.files[0])} style={{ display: 'none' }} />
            </div>

            {!file && (
              <p style={{ fontSize: 11, color: '#4a5568', marginTop: 8 }}>
                📎 Tu peux aussi glisser-déposer un fichier directement dans la zone de texte
              </p>
            )}
          </div>

          {/* Délai communauté */}
          {type === 'community' && (
            <div className="card animate-fade-in" style={{ padding: 20, borderColor: 'rgba(246,201,14,0.3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#F6C90E', textTransform: 'uppercase', letterSpacing: 1 }}>⏱ Délai entre groupes</p>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#F6C90E' }}>{delay / 1000}s</span>
              </div>
              <input type="range" min={1000} max={10000} step={500} value={delay}
                onChange={(e) => setDelay(Number(e.target.value))} style={{ width: '100%', accentColor: '#F6C90E' }} />
              <p style={{ fontSize: 11, color: '#4a5568', marginTop: 8 }}>Recommandé : 2–5s pour éviter les détections</p>
            </div>
          )}

          {/* Bouton envoi */}
          <button className="btn-primary" onClick={send} disabled={sending}
            style={{ width: '100%', padding: '16px', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            {sending
              ? <><span style={{ animation: 'spin 1s linear infinite' }}>⏳</span>Envoi en cours…</>
              : <><span>📤</span>{file ? 'Envoyer le fichier' : 'Envoyer le message'}</>}
          </button>
        </div>

        {/* Historique */}
        <div>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#718096', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 }}>Historique récent</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.length === 0
              ? <div className="card" style={{ padding: 32, textAlign: 'center' }}><div style={{ fontSize: 32, marginBottom: 8 }}>💬</div><p style={{ color: '#4a5568', fontSize: 13 }}>Aucun message envoyé</p></div>
              : history.map((msg, i) => (
                <div key={msg.id} className="card animate-fade-in" style={{ padding: 14, animationDelay: `${i * 40}ms` }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <div style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, background: 'rgba(37,211,102,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>
                      {typeConfig[msg.type]?.icon || '💬'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: '#cbd5e0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{msg.target_name}</span>
                        <span style={{ fontSize: 10, color: '#4a5568', whiteSpace: 'nowrap' }}>
                          {new Date(msg.sent_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p style={{ fontSize: 12, color: '#718096', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{msg.message}</p>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function hexToRgb(hex) {
  return `${parseInt(hex.slice(1,3),16)}, ${parseInt(hex.slice(3,5),16)}, ${parseInt(hex.slice(5,7),16)}`
}
