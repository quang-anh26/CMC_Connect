import React, { useEffect, useState } from "react"
import { conversationApi } from "../api/conversationApi"
import { feedApi } from "../api/feedApi"
import { friendApi } from "../api/friendApi"
import { messageApi } from "../api/messageApi"
import { useAuth } from "../context/AuthContext"
import { friendOf } from "../utils/format"
import { getApiErrorMessage } from "../utils/apiError"
import { Avatar, Button, Loading, Modal, useToast } from "./ui"

export default function SharePostModal({ postId, kind = "bài viết", onClose, onHomeShared }) {
  const { user } = useAuth()
  const toast = useToast()
  const [destination, setDestination] = useState("HOME")
  const [note, setNote] = useState("")
  const [query, setQuery] = useState("")
  const [selectedRecipient, setSelectedRecipient] = useState("")
  const [conversations, setConversations] = useState([])
  const [friends, setFriends] = useState([])
  const [loadingRecipients, setLoadingRecipients] = useState(false)
  const [recipientsLoaded, setRecipientsLoaded] = useState(false)
  const [recipientsFailed, setRecipientsFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    setLoadingRecipients(true)
    Promise.allSettled([conversationApi.list(), friendApi.accepted()]).then(([conversationsResult, friendsResult]) => {
      if (!active) return
      const conversationsOk = conversationsResult.status === "fulfilled"
      const friendsOk = friendsResult.status === "fulfilled"
      setConversations(conversationsOk ? conversationsResult.value.data || [] : [])
      setFriends(friendsOk ? (friendsResult.value.data || []).map((request) => friendOf(request, user?.userId)) : [])
      setRecipientsFailed(!conversationsOk && !friendsOk)
      setRecipientsLoaded(true)
      setLoadingRecipients(false)
    })
    return () => { active = false }
  }, [user?.userId])

  const existingPrivateIds = new Set(conversations.filter((conversation) => conversation.type === "PRIVATE").map((conversation) => String(conversation.otherUserId)))
  const recipients = [
    ...conversations
      .filter((conversation) => !conversation.messageRequestPending && !(conversation.type === "PRIVATE" && (conversation.blockedByCurrentUser || conversation.blockedByOther)))
      .map((conversation) => ({
        key: `conversation-${conversation.conversationId}`,
        conversationId: conversation.conversationId,
        name: conversation.type === "GROUP" ? conversation.name || "Nhóm trò chuyện" : conversation.name || conversation.otherUserDisplayName || "Người dùng",
        avatar: conversation.avatar,
        hint: conversation.type === "GROUP" ? "Nhóm" : "Messenger",
      })),
    ...friends
      .filter((friend) => !existingPrivateIds.has(String(friend.id)))
      .map((friend) => ({ key: `friend-${friend.id}`, friendId: friend.id, name: friend.name, avatar: friend.avatar, hint: "Bạn bè" })),
  ].sort((left, right) => left.name.localeCompare(right.name, "vi"))
  const visibleRecipients = recipients.filter((recipient) => recipient.name.toLowerCase().includes(query.trim().toLowerCase()))

  const close = () => {
    if (!busy) onClose()
  }

  const shareToHome = async () => {
    if (busy) return
    setBusy(true)
    try {
      const { data } = await feedApi.share(postId, note.trim())
      onHomeShared?.(data)
      toast(`Đã chia sẻ ${kind} lên trang chủ.`)
      onClose()
    } catch (error) {
      toast(getApiErrorMessage(error, `Không thể chia sẻ ${kind}.`), "error")
    } finally {
      setBusy(false)
    }
  }

  const sendToMessenger = async () => {
    const recipient = recipients.find((item) => item.key === selectedRecipient)
    if (!recipient || busy) return
    setBusy(true)
    try {
      let conversationId = recipient.conversationId
      if (!conversationId && recipient.friendId) {
        const { data } = await conversationApi.getOrCreatePrivate(recipient.friendId)
        conversationId = data.conversationId
      }
      const postUrl = new URL(`/feed?postId=${postId}`, window.location.origin).toString()
      const content = [note.trim(), `${kind.charAt(0).toUpperCase()}${kind.slice(1)} được chia sẻ:`, postUrl].filter(Boolean).join("\n")
      await messageApi.send({ conversationId, content, messageType: "TEXT" })
      window.dispatchEvent(new Event("cmctalk-conversations-updated"))
      toast(`Đã gửi ${kind} qua Messenger.`)
      onClose()
    } catch (error) {
      toast(getApiErrorMessage(error, "Không thể gửi qua Messenger."), "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Chia sẻ ${kind}`} close={close} portal preservePage backdropClassName="share-post-backdrop" className="share-post-modal">
      <div className="share-destination-tabs" role="tablist" aria-label="Nơi chia sẻ">
        <button type="button" role="tab" aria-selected={destination === "HOME"} className={destination === "HOME" ? "active" : ""} onClick={() => setDestination("HOME")}>Trang chủ</button>
        <button type="button" role="tab" aria-selected={destination === "MESSENGER"} className={destination === "MESSENGER" ? "active" : ""} onClick={() => setDestination("MESSENGER")}>Messenger</button>
      </div>
      <div className="form-grid share-post-form">
        {destination === "MESSENGER" && (
          <>
            <label className="full">
              Tìm bạn bè hoặc cuộc trò chuyện
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nhập tên người hoặc nhóm..." />
            </label>
            <div className="full share-recipient-list" role="radiogroup" aria-label="Người nhận bài viết">
              {loadingRecipients && <Loading label="Đang tải danh sách Messenger..." />}
              {!loadingRecipients && recipientsFailed && <p className="aside-empty">Không tải được danh sách Messenger. Vui lòng thử lại sau.</p>}
              {!loadingRecipients && !recipientsFailed && visibleRecipients.length === 0 && (
                <p className="aside-empty">{recipientsLoaded ? "Không tìm thấy bạn bè hoặc cuộc trò chuyện phù hợp." : "Chưa có người nhận."}</p>
              )}
              {!loadingRecipients && visibleRecipients.map((recipient) => (
                <label className={`share-recipient-row${selectedRecipient === recipient.key ? " selected" : ""}`} key={recipient.key}>
                  <input type="radio" name={`share-recipient-${postId}`} checked={selectedRecipient === recipient.key} onChange={() => setSelectedRecipient(recipient.key)} />
                  <Avatar name={recipient.name} src={recipient.avatar} size="sm" />
                  <span><strong>{recipient.name}</strong><small>{recipient.hint}</small></span>
                </label>
              ))}
            </div>
          </>
        )}
        <label className="full">
          {destination === "HOME" ? "Lời nhắn (không bắt buộc)" : "Lời nhắn kèm theo (không bắt buộc)"}
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={10000} placeholder={destination === "HOME" ? `Bạn nghĩ gì về ${kind} này?` : "Thêm lời nhắn..."} />
        </label>
      </div>
      <div className="modal-actions">
        <Button variant="secondary" disabled={busy} onClick={close}>Hủy</Button>
        {destination === "HOME" ? (
          <Button disabled={busy} onClick={shareToHome}>{busy ? "Đang chia sẻ..." : "Chia sẻ lên trang chủ"}</Button>
        ) : (
          <Button disabled={busy || loadingRecipients || !selectedRecipient} onClick={sendToMessenger}>{busy ? "Đang gửi..." : "Gửi qua Messenger"}</Button>
        )}
      </div>
    </Modal>
  )
}
