import React, { useEffect, useMemo, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Icon } from "../components/Icon"
import { Avatar, Button, EmptyState, ErrorBlock, Loading, Modal, useAsync, useToast } from "../components/ui"
import {
  createForumTopic,
  createForumTopicWithAttachment,
  deleteForumTopic,
  deleteForumReply,
  downloadForumAttachment,
  getForumTaxonomy,
  getForumTopic,
  getForumTopics,
  replyForumTopic,
  toggleForumReplyLike,
  updateForumReply,
  updateForumTopic,
  uploadForumAttachment,
} from "../api/forumApi"
import { savedApi } from "../api/savedApi"
import { useAuth } from "../context/AuthContext"
import { getApiErrorMessage } from "../utils/apiError"
import { formatBytes, timeAgo } from "../utils/format"
import "../styles/extras.css"

// Định dạng tệp mà máy chủ cho phép (khớp ForumFileController) và giới hạn dung lượng 50 MB
const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "zip", "mp4"]
const FILE_ACCEPT = ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")
const MAX_FILE_BYTES = 50 * 1024 * 1024
const extensionOf = (name = "") => (name.includes(".") ? name.split(".").pop().toLowerCase() : "")

const TYPE_LABEL = {
  QUESTION: "Hỏi đáp & giải đáp",
  DISCUSSION: "Thảo luận",
  PROJECT: "Đồ án & tìm nhóm",
  EXPERIENCE: "Kinh nghiệm & chia sẻ",
  KNOWLEDGE: "Kiến thức",
  RESOURCE: "Chia sẻ tài liệu",
}
const RESOURCE_KIND = {
  CURRICULUM: "Chương trình học",
  STUDY_MATERIAL: "Tài liệu học tập",
  EXAM: "Đề thi",
  LECTURE: "Bài giảng",
  REFERENCE: "Tài liệu tham khảo",
}
const TABS = [
  ["newest", "Mới nhất"],
  ["unanswered", "Chưa trả lời"],
]

const buildReplyTree = (replies = []) => {
  const nodes = new Map(replies.map((reply) => [String(reply.id), { ...reply, children: [] }]))
  const roots = []
  replies.forEach((reply) => {
    const node = nodes.get(String(reply.id))
    const parent = reply.parentReplyId == null ? null : nodes.get(String(reply.parentReplyId))
    if (parent) parent.children.push(node)
    else roots.push(node)
  })
  return roots
}

const replyBranchIds = (replies = [], replyId) => {
  const ids = new Set([String(replyId)])
  let changed = true
  while (changed) {
    changed = false
    replies.forEach((reply) => {
      if (reply.parentReplyId != null && ids.has(String(reply.parentReplyId)) && !ids.has(String(reply.id))) {
        ids.add(String(reply.id))
        changed = true
      }
    })
  }
  return ids
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => ((Math.random() * 16) | 0).toString(16)))

export function TopicDetail({ topicId, meId, onClose, onChanged, savedContext = false }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const { data: topic, loading, error, setData } = useAsync(() => getForumTopic(topicId), [topicId])
  const [reply, setReply] = useState("")
  const [replyTo, setReplyTo] = useState(null)
  const [editingReplyId, setEditingReplyId] = useState(null)
  const [editReplyDraft, setEditReplyDraft] = useState("")
  const [replyMenuId, setReplyMenuId] = useState(null)
  const [replyToDelete, setReplyToDelete] = useState(null)
  const [deletingReplyId, setDeletingReplyId] = useState(null)
  const [likingReplyId, setLikingReplyId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)
  const [bookmarkBusy, setBookmarkBusy] = useState(true)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ title: "", content: "" })
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const replyTree = useMemo(() => buildReplyTree(topic?.replies || []), [topic?.replies])
  const closeTopic = () => {
    if (replyToDelete) {
      if (deletingReplyId == null) setReplyToDelete(null)
      return
    }
    if (confirmDelete) {
      if (!deleting) setConfirmDelete(false)
      return
    }
    onClose()
  }

  useEffect(() => {
    let active = true
    setBookmarkBusy(true)
    savedApi.status("FORUM_TOPIC", topicId)
      .then(({ data }) => { if (active) setBookmarked(Boolean(data?.saved)) })
      .catch((err) => { if (active) toast(getApiErrorMessage(err, "Không thể kiểm tra trạng thái lưu chủ đề."), "error") })
      .finally(() => { if (active) setBookmarkBusy(false) })
    return () => { active = false }
  }, [topicId, toast])

  useEffect(() => {
    const close = (event) => !event.target.closest?.(".forum-reply-menu-wrap") && setReplyMenuId(null)
    window.addEventListener("click", close)
    return () => window.removeEventListener("click", close)
  }, [])

  const startEdit = () => {
    setDraft({ title: topic.title, content: topic.content })
    setEditing(true)
  }
  const saveEdit = async () => {
    if (!draft.title.trim() || !draft.content.trim()) return
    setBusy(true)
    try {
      const updated = await updateForumTopic(topicId, {
        title: draft.title.trim(),
        content: draft.content.trim(),
        type: topic.type,
        resourceKind: topic.resourceKind || null,
        source: topic.source || null,
        categoryId: topic.categoryId || null,
        courseId: topic.courseId || null,
        facultyId: topic.facultyId || null,
        majorId: topic.majorId || null,
      })
      setData({ ...topic, ...updated, replies: topic.replies })
      setEditing(false)
      toast("Đã cập nhật chủ đề.")
      onChanged()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể cập nhật chủ đề."), "error")
    } finally {
      setBusy(false)
    }
  }

  const sendReply = async (event) => {
    event.preventDefault()
    const content = reply.trim()
    if (!content) return
    setBusy(true)
    try {
      const created = await replyForumTopic(topicId, content, replyTo?.id || null)
      setData((current) => current ? {
        ...current,
        replies: [...(current.replies || []), created],
        replyCount: (current.replyCount || 0) + 1,
      } : current)
      setReply("")
      setReplyTo(null)
      onChanged()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể gửi trả lời."), "error")
    } finally {
      setBusy(false)
    }
  }

  const beginReply = (target) => {
    setReply("")
    setReplyTo({ id: target.id, author: target.author })
    setEditingReplyId(null)
  }

  const saveReplyEdit = async (replyId, event) => {
    event.preventDefault()
    const content = editReplyDraft.trim()
    if (!content) return
    setBusy(true)
    try {
      const updated = await updateForumReply(replyId, content)
      setData((current) => current ? {
        ...current,
        replies: (current.replies || []).map((item) => String(item.id) === String(replyId) ? { ...item, ...updated } : item),
      } : current)
      setEditingReplyId(null)
      setEditReplyDraft("")
      toast("Đã sửa bình luận.")
      onChanged()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể sửa bình luận."), "error")
    } finally {
      setBusy(false)
    }
  }

  const toggleReplyLike = async (target) => {
    setLikingReplyId(target.id)
    try {
      const updated = await toggleForumReplyLike(target.id)
      setData((current) => current ? {
        ...current,
        replies: (current.replies || []).map((item) => String(item.id) === String(target.id) ? { ...item, ...updated } : item),
      } : current)
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể thích bình luận."), "error")
    } finally {
      setLikingReplyId(null)
    }
  }

  const removeReply = async () => {
    const target = replyToDelete
    if (!target || deletingReplyId != null) return
    setDeletingReplyId(target.id)
    try {
      await deleteForumReply(target.id)
      const removedIds = replyBranchIds(topic?.replies || [], target.id)
      setData((current) => current ? {
        ...current,
        replies: (current.replies || []).filter((item) => !removedIds.has(String(item.id))),
        replyCount: Math.max(0, (current.replyCount || 0) - removedIds.size),
      } : current)
      if (replyTo && removedIds.has(String(replyTo.id))) {
        setReplyTo(null)
        setReply("")
      }
      if (editingReplyId != null && removedIds.has(String(editingReplyId))) {
        setEditingReplyId(null)
        setEditReplyDraft("")
      }
      setReplyToDelete(null)
      toast("Đã xóa bình luận.")
      onChanged()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể xóa bình luận."), "error")
    } finally {
      setDeletingReplyId(null)
    }
  }

  const bookmark = async () => {
    setBookmarkBusy(true)
    try {
      const { data } = await savedApi.toggle("FORUM_TOPIC", Number(topicId))
      setBookmarked(Boolean(data?.saved))
      toast(data?.saved ? "Đã lưu chủ đề." : "Đã bỏ lưu chủ đề.")
      onChanged()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể lưu chủ đề."), "error")
    } finally {
      setBookmarkBusy(false)
    }
  }

  const remove = async () => {
    if (deleting) return
    setDeleting(true)
    try {
      await deleteForumTopic(topicId)
      toast("Đã xóa chủ đề.")
      setConfirmDelete(false)
      onChanged()
      onClose()
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể xóa chủ đề."), "error")
    } finally {
      setDeleting(false)
    }
  }

  const download = async (attachment) => {
    try {
      const blob = await downloadForumAttachment(attachment.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = attachment.name
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể tải tệp."), "error")
    }
  }

  const renderReply = (item, parent = null, depth = 0) => {
    const canEdit = String(item.authorId) === String(meId)
    const canDelete = canEdit || String(topic?.authorId) === String(meId)
    const editingHere = String(editingReplyId) === String(item.id)
    const replyingHere = String(replyTo?.id) === String(item.id)
    const menuOpen = String(replyMenuId) === String(item.id)
    return (
      <div className="post-comment-node forum-reply-node" key={item.id}>
        <div className="post-viewer-comment forum-reply-comment">
          <button type="button" className="post-viewer-comment-profile profile-avatar-link" aria-label={`Mở trang cá nhân của ${item.author}`} onClick={() => navigate(`/profile/${item.authorId}`)}><Avatar name={item.author} src={item.authorAvatar} size="sm" /></button>
          <div className="post-viewer-comment-body forum-reply-comment-body">
            <div className="post-viewer-comment-meta">
              <button type="button" className="profile-identity-link strong" onClick={() => navigate(`/profile/${item.authorId}`)}>{item.author}</button>
              <small>{timeAgo(item.createdAt)}</small>
            </div>
            {editingHere ? (
              <form className="comment-edit-form" onSubmit={(event) => saveReplyEdit(item.id, event)}>
                <textarea autoFocus value={editReplyDraft} onChange={(event) => setEditReplyDraft(event.target.value)} maxLength={10000} aria-label="Sửa bình luận" />
                <span>
                  <button type="button" onClick={() => { setEditingReplyId(null); setEditReplyDraft("") }}>Hủy</button>
                  <button type="submit" disabled={busy || !editReplyDraft.trim()}>{busy ? "Đang lưu..." : "Lưu"}</button>
                </span>
              </form>
            ) : (
              <p>{parent && <><button type="button" className="post-comment-reply-target" onClick={() => navigate(`/profile/${parent.authorId}`)}>{parent.author}</button>{" "}</>}{item.content}</p>
            )}
            {!editingHere && (
              <span className="post-comment-links">
                <button type="button" className={`comment-like${item.likedByViewer ? " liked" : ""}`} aria-label={item.likedByViewer ? "Bỏ thích bình luận" : "Thích bình luận"} aria-pressed={Boolean(item.likedByViewer)} disabled={String(likingReplyId) === String(item.id)} onClick={() => toggleReplyLike(item)}>
                  <Icon name="heart" size={15} />{item.reactionCount > 0 && <span>{item.reactionCount}</span>}
                </button>
                <button type="button" onClick={() => beginReply(item)}>Trả lời</button>
              </span>
            )}
          </div>
          <div className="post-comment-more-wrap forum-reply-menu-wrap">
            <button type="button" className="post-comment-more" aria-label="Tùy chọn bình luận" aria-expanded={menuOpen} onClick={() => setReplyMenuId(menuOpen ? null : item.id)}><Icon name="more" size={17} /></button>
            {menuOpen && (
              <div className="pop-menu post-comment-more-menu">
                <button type="button" disabled={!canEdit} onClick={() => { setEditingReplyId(item.id); setEditReplyDraft(item.content); setReplyMenuId(null); setReplyTo(null); setReply("") }}><Icon name="edit" size={15} />Sửa bình luận</button>
                <button type="button" className="danger" disabled={!canDelete || deletingReplyId != null} onClick={() => { setReplyMenuId(null); setReplyToDelete(item) }}><Icon name="trash" size={15} />Xóa bình luận</button>
              </div>
            )}
          </div>
        </div>
        {item.children?.length > 0 && (
          <div className={`post-comment-children${depth >= 2 ? " capped" : ""}`}>
            {item.children.map((child) => renderReply(child, item, depth + 1))}
          </div>
        )}
        {replyingHere && (
          <form className="post-inline-reply-form" onSubmit={sendReply}>
            <Avatar name={user?.displayName || user?.name || user?.username || "Bạn"} src={user?.avatar} size="sm" />
            <input autoFocus value={reply} onChange={(event) => setReply(event.target.value)} placeholder={`Trả lời ${item.author}...`} maxLength={10000} />
            <button type="button" className="post-inline-reply-cancel" onClick={() => { setReplyTo(null); setReply("") }}>Hủy</button>
            <button type="submit" disabled={busy || !reply.trim()}>{busy ? "Đang gửi..." : "Gửi"}</button>
          </form>
        )}
      </div>
    )
  }

  return (
    <>
      <Modal
        title={topic?.title || "Chủ đề"}
        close={closeTopic}
        wide
        className={savedContext ? "post-comments-modal saved-detail-modal saved-forum-topic-modal" : ""}
        backdropClassName={savedContext ? "post-comments-backdrop" : ""}
        portal={savedContext}
        preservePage={savedContext}
      >
        <div className={`topic-detail${savedContext ? " saved-topic-detail" : ""}`}>
          <div className={savedContext ? "saved-topic-detail-scroll" : undefined}>
            {loading && <Loading />}
            {error && <ErrorBlock message={error} />}
            {topic && (
          <>
            <div className="topic-detail-tags">
              <span>{topic.category || TYPE_LABEL[topic.type] || topic.type}</span>
              {topic.faculty && <span>{topic.faculty}</span>}
              {topic.course && <span>{topic.course}</span>}
              {topic.resourceKind && <span>{RESOURCE_KIND[topic.resourceKind]}</span>}
            </div>
            <div className="topic-detail-author">
              <button type="button" className="profile-avatar-link" aria-label={`Mở trang cá nhân của ${topic.authorName}`} onClick={() => navigate(`/profile/${topic.authorId}`)}><Avatar name={topic.authorName} src={topic.authorAvatar} size="sm" /></button>
              <span>
                <button type="button" className="profile-identity-link strong" onClick={() => navigate(`/profile/${topic.authorId}`)}>{topic.authorName}</button> · {timeAgo(topic.createdAt)} · {topic.viewCount} lượt xem
              </span>
            </div>
            {editing ? (
              <div className="form-grid" style={{ marginTop: 10 }}>
                <label className="full">Tiêu đề<input value={draft.title} maxLength={180} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
                <label className="full">Nội dung<textarea rows={6} value={draft.content} maxLength={30000} onChange={(e) => setDraft({ ...draft, content: e.target.value })} /></label>
                <div className="full" style={{ display: "flex", gap: 8 }}>
                  <Button disabled={busy} onClick={saveEdit}>Lưu chỉnh sửa</Button>
                  <Button variant="secondary" onClick={() => setEditing(false)}>Hủy</Button>
                </div>
              </div>
            ) : (
              <p className="topic-detail-body">{topic.content}</p>
            )}
            {topic.source && <p className="topic-detail-source">Nguồn: {topic.source}</p>}
            {(topic.attachments || []).map((a) => (
              <button type="button" key={a.id} className="attachment-row" onClick={() => download(a)}>
                <Icon name="file" />
                <span>
                  <strong>{a.name}</strong>
                  <small>{a.extension} · {formatBytes(a.size)}</small>
                </span>
                <Icon name="download" size={18} />
              </button>
            ))}
            <div className="topic-detail-actions">
              <Button variant="secondary" icon="bookmark" disabled={bookmarkBusy} onClick={bookmark}>{bookmarked ? "Đã lưu" : "Lưu chủ đề"}</Button>
              {String(topic.authorId) === String(meId) && !editing && <Button variant="secondary" icon="edit" onClick={startEdit}>Sửa</Button>}
              {String(topic.authorId) === String(meId) && <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>Xóa</Button>}
            </div>
            <h3 style={{ marginTop: 18 }}>{(topic.replies || []).length} trả lời</h3>
            <div className="reply-list forum-reply-list">
              {replyTree.map((item) => renderReply(item))}
            </div>
          </>
            )}
          </div>
          {topic && !replyTo && (
            <form className="comment-form post-viewer-comment-form forum-topic-reply-form" onSubmit={sendReply}>
              <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Viết câu trả lời của bạn..." maxLength={10000} />
              <button type="submit" disabled={busy || !reply.trim()}>{busy ? "Đang gửi..." : "Gửi"}</button>
            </form>
          )}
        </div>
      </Modal>
      {confirmDelete && (
        <Modal
          title="Xóa chủ đề"
          close={() => { if (!deleting) setConfirmDelete(false) }}
          backdropClassName="forum-delete-confirm-backdrop"
          className="collection-delete-modal"
          portal={savedContext}
          preservePage={savedContext}
        >
          <div className="collection-delete-content">
            <span className="collection-delete-icon"><Icon name="trash" size={20} /></span>
            <div>
              <strong>Bạn có chắc muốn xóa “{topic?.title || "chủ đề này"}”?</strong>
              <p>Chủ đề sẽ bị gỡ khỏi diễn đàn và không thể khôi phục.</p>
            </div>
          </div>
          <div className="modal-actions">
            <Button variant="secondary" disabled={deleting} onClick={() => setConfirmDelete(false)}>Hủy</Button>
            <Button variant="danger" disabled={deleting} onClick={remove}>{deleting ? "Đang xóa..." : "Xóa chủ đề"}</Button>
          </div>
        </Modal>
      )}
      {replyToDelete && (
        <Modal
          title="Xóa bình luận"
          close={() => { if (deletingReplyId == null) setReplyToDelete(null) }}
          backdropClassName="forum-delete-confirm-backdrop"
          className="collection-delete-modal"
          portal={savedContext}
          preservePage={savedContext}
        >
          <div className="collection-delete-content">
            <span className="collection-delete-icon"><Icon name="trash" size={20} /></span>
            <div>
              <strong>Bạn có chắc muốn xóa bình luận này?</strong>
              <p>{replyToDelete.children?.length ? "Bình luận này và các câu trả lời bên dưới sẽ bị xóa khỏi chủ đề." : "Bình luận sẽ bị xóa khỏi chủ đề."}</p>
            </div>
          </div>
          <div className="modal-actions">
            <Button variant="secondary" disabled={deletingReplyId != null} onClick={() => setReplyToDelete(null)}>Hủy</Button>
            <Button variant="danger" disabled={deletingReplyId != null} onClick={removeReply}>{deletingReplyId != null ? "Đang xóa..." : "Xóa bình luận"}</Button>
          </div>
        </Modal>
      )}
    </>
  )
}

function NewTopicModal({ taxonomy, onClose, onCreated }) {
  const toast = useToast()
  const [form, setForm] = useState({ title: "", content: "", facultyId: "", majorId: "", courseId: "", categoryId: "", resourceKind: "STUDY_MATERIAL", source: "" })
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [submissionKey] = useState(uuid)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value, ...(key === "facultyId" ? { majorId: "", courseId: "" } : {}) }))
  const majors = (taxonomy?.majors || []).filter((m) => String(m.facultyId) === String(form.facultyId))
  const availableCourses = (taxonomy?.courses || []).filter((course) => !form.facultyId || !course.facultyId || String(course.facultyId) === String(form.facultyId))
  const setCourse = (event) => {
    const courseId = event.target.value
    const selectedCourse = availableCourses.find((course) => String(course.id) === String(courseId))
    setForm((current) => ({
      ...current,
      courseId,
      ...(selectedCourse?.facultyId && !current.facultyId ? { facultyId: String(selectedCourse.facultyId) } : {}),
    }))
  }
  const selectedCategory = (taxonomy?.categories || []).find((category) => String(category.id) === String(form.categoryId))
  const postType = selectedCategory?.postType || ""
  const isResource = postType === "RESOURCE"

  const pickFile = (e) => {
    const picked = e.target.files?.[0] || null
    e.target.value = ""
    if (!picked) return
    if (!ALLOWED_EXTENSIONS.includes(extensionOf(picked.name))) {
      toast("Chỉ hỗ trợ PDF, Word, PowerPoint, Excel, ZIP hoặc MP4.", "error")
      return
    }
    if (picked.size > MAX_FILE_BYTES) {
      toast("Tệp quá lớn, tối đa 50 MB.", "error")
      return
    }
    setFile(picked)
  }

  const submit = async () => {
    if (!form.title.trim() || !form.content.trim()) return
    if (!selectedCategory || !postType) {
      toast("Hãy chọn loại chủ đề phù hợp.", "error")
      return
    }
    if (isResource && !file) {
      toast("Bài chia sẻ tài liệu cần kèm một tệp.", "error")
      return
    }
    setBusy(true)
    try {
      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        type: postType,
        facultyId: form.facultyId || null,
        majorId: form.majorId || null,
        courseId: form.courseId || null,
        categoryId: form.categoryId || null,
        resourceKind: isResource ? form.resourceKind : null,
        source: form.source.trim() || null,
      }
      const created = isResource ? await createForumTopicWithAttachment(payload, file, submissionKey) : await createForumTopic(payload)
      if (!isResource && file) {
        // Câu hỏi / thảo luận...: đăng bài trước rồi đính kèm tệp vào bài vừa tạo
        try {
          await uploadForumAttachment(created.id, file)
        } catch (uploadError) {
          toast(`Đã đăng chủ đề nhưng chưa đính kèm được tệp: ${getApiErrorMessage(uploadError, "lỗi không xác định")}`, "error")
          onCreated(created)
          return
        }
      }
      toast("Đã đăng chủ đề.")
      onCreated(created)
    } catch (err) {
      toast(getApiErrorMessage(err, "Không thể đăng chủ đề."), "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Đăng chủ đề mới" close={onClose} wide>
      <div className="form-grid">
        <label className="full">
          Tiêu đề
          <input value={form.title} onChange={set("title")} maxLength={180} placeholder="Viết tiêu đề rõ ràng, cụ thể" />
        </label>
        <label className="full">
          Loại chủ đề
          <select value={form.categoryId} onChange={set("categoryId")}>
            <option value="">Chọn loại chủ đề</option>
            {(taxonomy?.categories || []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {selectedCategory?.description && <small className="fo-category-hint">{selectedCategory.description}</small>}
        </label>
        <label>
          Khoa
          <select value={form.facultyId} onChange={set("facultyId")}>
            <option value="">Không chọn</option>
            {(taxonomy?.faculties || []).map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        <label>
          Chuyên ngành
          <select value={form.majorId} onChange={set("majorId")} disabled={!form.facultyId}>
            <option value="">Không chọn</option>
            {majors.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <label className="full">
          Môn học
          <select value={form.courseId} onChange={setCourse}>
            <option value="">Không chọn</option>
            {availableCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.code ? `${c.code} · ${c.name}` : c.name}</option>
            ))}
          </select>
        </label>
        {isResource && (
          <>
            <label>
              Loại tài liệu
              <select value={form.resourceKind} onChange={set("resourceKind")}>
                {Object.entries(RESOURCE_KIND).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Nguồn tài liệu
              <input value={form.source} onChange={set("source")} maxLength={500} placeholder="Giảng viên, giáo trình..." />
            </label>
          </>
        )}
        <div className="full fo-pick">
          <label>
            <span>Tệp đính kèm {isResource ? "(bắt buộc)" : "(không bắt buộc)"}</span>
            <span className="fo-hint">PDF, Word, PowerPoint, Excel, ZIP, MP4 · tối đa 50 MB</span>
            <span className="group-file-picker fo-file-picker">
              <span>{file?.name || "Chọn tệp"}</span>
              <input type="file" accept={FILE_ACCEPT} aria-label="Chọn tệp đính kèm" onChange={pickFile} />
            </span>
          </label>
          {file && (
            <div className="fo-file">
              <span className={`fo-file-ico ${extensionOf(file.name)}`}>{extensionOf(file.name).toUpperCase()}</span>
              <span className="fo-file-info"><strong>{file.name}</strong><small>{formatBytes(file.size)}</small></span>
              <button type="button" className="ghost" aria-label="Bỏ tệp" onClick={() => setFile(null)}>×</button>
            </div>
          )}
        </div>
        <label className="full">
          Nội dung
          <textarea rows={6} value={form.content} onChange={set("content")} maxLength={30000} placeholder="Mô tả chi tiết vấn đề hoặc nội dung chia sẻ..." />
        </label>
      </div>
      <div className="modal-actions">
        <Button variant="secondary" onClick={onClose}>Hủy</Button>
        <Button disabled={busy || !form.title.trim() || !form.content.trim()} onClick={submit}>{busy ? "Đang đăng..." : "Đăng chủ đề"}</Button>
      </div>
    </Modal>
  )
}

export default function ForumPage() {
  const splat = useParams()["*"] || ""
  const topicId = splat.match(/^topics\/(\d+)/)?.[1]
  const routeFilter = splat.match(/^(categories|faculties|majors)\/(\d+)/)
  const navigate = useNavigate()
  const { user } = useAuth()
  const [query, setQuery] = useState("")
  const [debounced, setDebounced] = useState("")
  const [tab, setTab] = useState("newest")
  const [faculty, setFaculty] = useState(routeFilter?.[1] === "faculties" ? routeFilter[2] : "")
  const [category, setCategory] = useState(routeFilter?.[1] === "categories" ? routeFilter[2] : "")
  const [major, setMajor] = useState(routeFilter?.[1] === "majors" ? routeFilter[2] : "")
  const [sort, setSort] = useState("newest")
  const [page, setPage] = useState(0)
  const [creating, setCreating] = useState(false)
  const { data: taxonomy } = useAsync(() => getForumTaxonomy(), [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  const params = useMemo(
    () => ({
      q: debounced,
      facultyId: faculty || undefined,
      categoryId: category || undefined,
      majorId: major || undefined,
      sort,
      page,
      size: 15,
    }),
    [debounced, faculty, category, major, sort, page],
  )
  const { data, loading, error, reload } = useAsync(() => getForumTopics(params), [JSON.stringify(params)])
  const items = (data?.items || []).filter((t) => tab !== "unanswered" || t.replyCount === 0)
  const facultyName = (taxonomy?.faculties || []).find((f) => String(f.id) === String(faculty))?.name

  return (
    <div className="forum-page">
      <header className="forum-header">
        <div>
          <span className="eyebrow">Không gian học tập</span>
          <h1>Hỏi đáp, tài liệu, đồ án và kinh nghiệm</h1>
          <p>Đặt câu hỏi, tìm tài liệu, kết nối làm đồ án và chia sẻ kinh nghiệm cùng sinh viên CMC.</p>
        </div>
        <Button icon="plus" onClick={() => setCreating(true)}>Đăng chủ đề</Button>
      </header>
      <div className="forum-toolbar panel">
        <label>
          <Icon name="search" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm câu hỏi, môn học hoặc tài liệu..." />
        </label>
        <select className="toolbar-select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(0) }}>
          <option value="">Mọi loại chủ đề</option>
          {(taxonomy?.categories || []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select className="toolbar-select" value={faculty} onChange={(e) => { setFaculty(e.target.value); setMajor(""); setPage(0) }}>
          <option value="">Tất cả khoa</option>
          {(taxonomy?.faculties || []).map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
        <select className="toolbar-select" value={major} disabled={!faculty} onChange={(e) => { setMajor(e.target.value); setPage(0) }}>
          <option value="">{faculty ? "Tất cả chuyên ngành" : "Chọn khoa trước"}</option>
          {(taxonomy?.majors || []).filter((m) => String(m.facultyId) === String(faculty)).map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <select className="toolbar-select" value={sort} onChange={(e) => { setSort(e.target.value); setPage(0) }}>
          <option value="newest">Mới nhất</option>
          <option value="popular">Xem nhiều</option>
        </select>
      </div>
      <div className="forum-layout">
        <main className="topic-section">
          <div className="topic-tabs">
            {TABS.map(([key, label]) => (
              <button key={key} className={tab === key ? "active" : ""} onClick={() => { setTab(key); setPage(0) }}>{label}</button>
            ))}
          </div>
          <div className="topic-list">
            {loading && <Loading label="Đang tải chủ đề..." />}
            {error && <ErrorBlock message={error} onRetry={reload} />}
            {!loading && !error && items.length === 0 && (
              <EmptyState title="Không tìm thấy chủ đề" copy="Thử dùng từ khóa khác hoặc bỏ bớt bộ lọc." />
            )}
            {!loading &&
              items.map((t) => (
                <article className="topic-row" key={t.id} style={{ cursor: "pointer" }} onClick={() => navigate(`/forum/topics/${t.id}`)}>
                  <div className={`topic-type ${t.type === "RESOURCE" ? "resource" : ""}`}>
                    <Icon name={t.type === "RESOURCE" ? "file" : "forum"} />
                  </div>
                  <div className="topic-main">
                    <div>
                      <span>{t.category || TYPE_LABEL[t.type] || t.type}</span>
                      {(t.faculty || t.major || t.course) && <span>{t.faculty || t.major || t.course}</span>}
                    </div>
                    <h3>{t.title}</h3>
                    <p><button type="button" className="profile-identity-link" onClick={(event) => { event.stopPropagation(); navigate(`/profile/${t.authorId}`) }}>{t.authorName}</button> · {timeAgo(t.createdAt)}</p>
                  </div>
                  <div className="topic-stats">
                    <strong>{t.type === "RESOURCE" ? "Tệp" : t.replyCount}</strong>
                    <span>{t.type === "RESOURCE" ? "Đính kèm" : "Trả lời"}</span>
                  </div>
                  <Icon name="chevron" />
                </article>
              ))}
          </div>
          {data && data.totalPages > 1 && (
            <div className="pager">
              <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
              <span>Trang {page + 1}/{data.totalPages}</span>
              <Button variant="secondary" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Trang sau</Button>
            </div>
          )}
        </main>
        <aside className="forum-aside">
          <section className="panel">
            <h3>Khám phá theo khoa</h3>
            {(taxonomy?.faculties || []).length === 0 && <p className="aside-empty">Chưa có khoa nào.</p>}
            {(taxonomy?.faculties || []).map((f, i) => (
              <button key={f.id} onClick={() => { setFaculty(String(f.id) === String(faculty) ? "" : String(f.id)); setPage(0) }}>
                <span className={`faculty f${i % 4}`}>{f.name[0]}</span>
                <span style={{ fontWeight: String(f.id) === String(faculty) ? 700 : 400 }}>{f.name}</span>
                <Icon name="chevron" />
              </button>
            ))}
            {facultyName && <p className="aside-empty" style={{ marginTop: 8 }}>Đang lọc theo: {facultyName}</p>}
          </section>
          <section className="rule-card">
            <Icon name="check" />
            <div>
              <h3>Quy định cộng đồng</h3>
              <p>Viết tiêu đề rõ ràng, ghi nguồn tài liệu và trao đổi tôn trọng.</p>
            </div>
          </section>
        </aside>
      </div>
      {topicId && <TopicDetail topicId={topicId} meId={user?.userId} onClose={() => navigate("/forum")} onChanged={reload} />}
      {creating && (
        <NewTopicModal
          taxonomy={taxonomy}
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false)
            reload()
            if (created?.id) navigate(`/forum/topics/${created.id}`)
          }}
        />
      )}
    </div>
  )
}
