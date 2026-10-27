const express = require('express')
const router = express.Router()
const multer = require('multer')
const { createClient } = require('@supabase/supabase-js')
const {
  sendMessageToGroup,
  sendMessageToContact,
  sendMessageToCommunity,
  sendFileToGroup,
  sendFileToContact,
  sendFileToCommunity,
} = require('../services/whatsapp')
require('dotenv').config()

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 64 * 1024 * 1024 } })

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
const DELETE_PIN = '1234'

// Envoyer un message
router.post('/send', async (req, res) => {
  try {
    const { type, target_id, message, delay } = req.body
    if (!message || !type || !target_id)
      return res.status(400).json({ error: 'type, target_id et message sont requis' })

    let results = []
    let targetName = target_id
    let chatJid = target_id

    if (type === 'group') {
      const { data: group } = await supabase.from('groups').select('*').eq('id', target_id).single()
      if (!group) return res.status(404).json({ error: 'Groupe introuvable' })
      await sendMessageToGroup(group.whatsapp_id, message)
      results = [{ group: group.name, status: 'sent' }]
      targetName = group.name
      chatJid = group.whatsapp_id
    }

    if (type === 'community') {
      const { data: community } = await supabase.from('communities').select('*').eq('id', target_id).single()
      if (!community) return res.status(404).json({ error: 'Communauté introuvable' })
      results = await sendMessageToCommunity(target_id, message, delay || 2000)
      targetName = community.name
      chatJid = 'community:' + target_id
    }

    if (type === 'private') {
      await sendMessageToContact(target_id, message)
      results = [{ contact: target_id, status: 'sent' }]
      targetName = target_id
      chatJid = target_id.includes('@') ? target_id : target_id + '@s.whatsapp.net'
    }

    // Sauvegarder dans message_history
    await supabase.from('message_history').insert({
      type,
      target_id: target_id.toString(),
      target_name: targetName,
      message,
      results: JSON.stringify(results),
      sent_at: new Date().toISOString(),
    })

    // Sauvegarder dans conversations
    try {
      await supabase.from('conversations').insert({
        direction: 'sent',
        sender_name: 'Moi',
        sender_jid: 'me',
        chat_jid: chatJid,
        chat_name: targetName,
        message: message,
        timestamp: new Date().toISOString(),
      })
    } catch (e) {
      console.error('conversations insert error:', e.message)
    }

    res.json({ success: true, results })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Envoyer un fichier
router.post('/send-file', upload.single('file'), async (req, res) => {
  try {
    const { type, target_id, caption, delay } = req.body
    if (!req.file) return res.status(400).json({ error: 'Fichier requis' })
    if (!type || !target_id) return res.status(400).json({ error: 'type et target_id sont requis' })

    const buffer = req.file.buffer
    const mimetype = req.file.mimetype
    const filename = req.file.originalname

    let results = []
    let targetName = target_id
    let chatJid = target_id

    if (type === 'group') {
      const { data: group } = await supabase.from('groups').select('*').eq('id', target_id).single()
      if (!group) return res.status(404).json({ error: 'Groupe introuvable' })
      await sendFileToGroup(group.whatsapp_id, buffer, mimetype, filename, caption || '')
      results = [{ group: group.name, status: 'sent' }]
      targetName = group.name
      chatJid = group.whatsapp_id
    }

    if (type === 'community') {
      const { data: community } = await supabase.from('communities').select('*').eq('id', target_id).single()
      if (!community) return res.status(404).json({ error: 'Communauté introuvable' })
      results = await sendFileToCommunity(target_id, buffer, mimetype, filename, caption || '', delay ? Number(delay) : 2000)
      targetName = community.name
      chatJid = 'community:' + target_id
    }

    if (type === 'private') {
      await sendFileToContact(target_id, buffer, mimetype, filename, caption || '')
      results = [{ contact: target_id, status: 'sent' }]
      targetName = target_id
      chatJid = target_id.includes('@') ? target_id : target_id + '@s.whatsapp.net'
    }

    const fileLabel = mimetype.startsWith('image/') ? '[Image]'
      : mimetype.startsWith('video/') ? '[Vidéo]'
      : mimetype.startsWith('audio/') ? '[Audio]'
      : `[Fichier: ${filename}]`
    const messageText = caption ? `${fileLabel} ${caption}` : fileLabel

    await supabase.from('message_history').insert({
      type,
      target_id: target_id.toString(),
      target_name: targetName,
      message: messageText,
      results: JSON.stringify(results),
      sent_at: new Date().toISOString(),
    })

    try {
      await supabase.from('conversations').insert({
        direction: 'sent',
        sender_name: 'Moi',
        sender_jid: 'me',
        chat_jid: chatJid,
        chat_name: targetName,
        message: messageText,
        message_type: mimetype.startsWith('image/') ? 'image' : mimetype.startsWith('video/') ? 'video' : mimetype.startsWith('audio/') ? 'audio' : 'document',
        timestamp: new Date().toISOString(),
      })
    } catch (e) {
      console.error('conversations insert error:', e.message)
    }

    res.json({ success: true, results })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Historique legacy
router.get('/history', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('message_history')
      .select('*')
      .order('sent_at', { ascending: false })
      .limit(50)
    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Liste des conversations (chats uniques)
router.get('/conversations', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .order('timestamp', { ascending: false })
    if (error) return res.status(500).json({ error: error.message })

    const { data: groups } = await supabase.from('groups').select('whatsapp_id, name')
    const groupMap = {}
    if (groups) groups.forEach(function(g) { groupMap[g.whatsapp_id] = g.name })

    const chatsMap = {}
    for (let i = 0; i < data.length; i++) {
      const msg = data[i]
      const resolvedName = groupMap[msg.chat_jid] || msg.chat_name || msg.chat_jid.split('@')[0]
      if (!chatsMap[msg.chat_jid]) {
        chatsMap[msg.chat_jid] = {
          chat_jid: msg.chat_jid,
          chat_name: resolvedName,
          last_message: msg.message,
          last_timestamp: msg.timestamp,
          unread: msg.direction === 'received' ? 1 : 0,
          total: 1,
        }
      } else {
        chatsMap[msg.chat_jid].chat_name = resolvedName
        chatsMap[msg.chat_jid].total++
        if (msg.direction === 'received') chatsMap[msg.chat_jid].unread++
      }
    }

    res.json(Object.values(chatsMap))
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Messages d'une conversation
router.get('/conversations/:chatJid', async (req, res) => {
  try {
    const chatJid = decodeURIComponent(req.params.chatJid)
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('chat_jid', chatJid)
      .order('timestamp', { ascending: true })
    if (error) return res.status(500).json({ error: error.message })
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Supprimer un message
router.delete('/conversations/message/:id', async (req, res) => {
  const { pin } = req.body
  if (pin !== DELETE_PIN) return res.status(403).json({ error: 'PIN incorrect' })
  try {
    const { error } = await supabase.from('conversations').delete().eq('id', req.params.id)
    if (error) return res.status(500).json({ error: error.message })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Supprimer une conversation
router.delete('/conversations/chat/:chatJid', async (req, res) => {
  const { pin } = req.body
  if (pin !== DELETE_PIN) return res.status(403).json({ error: 'PIN incorrect' })
  try {
    const chatJid = decodeURIComponent(req.params.chatJid)
    const { error } = await supabase.from('conversations').delete().eq('chat_jid', chatJid)
    if (error) return res.status(500).json({ error: error.message })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Tout supprimer
router.delete('/conversations', async (req, res) => {
  const { pin } = req.body
  if (pin !== DELETE_PIN) return res.status(403).json({ error: 'PIN incorrect' })
  try {
    const { error } = await supabase.from('conversations').delete().gte('id', '00000000-0000-0000-0000-000000000000')
    if (error) return res.status(500).json({ error: error.message })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
