import axiosClient from './axiosClient'

const root = '/api/forum'

export const getForumTaxonomy = async () => (await axiosClient.get(`${root}/taxonomy`)).data
export const getForumTopics = async (params = {}) => (await axiosClient.get(`${root}/topics`, { params })).data
export const getForumTopic = async (id) => (await axiosClient.get(`${root}/topics/${id}`)).data
export const createForumTopic = async (payload) => (await axiosClient.post(`${root}/topics`, payload)).data
export const createForumTopicWithAttachment = async (payload, file, submissionKey) => {
  const body = new FormData()
  body.append('submissionKey', submissionKey)
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') body.append(key, value)
  })
  if (file) body.append('file', file)
  return (await axiosClient.post(`${root}/topics/with-attachment`, body, {
    headers: { 'Content-Type': null },
  })).data
}
export const updateForumTopic = async (id, payload) => (await axiosClient.put(`${root}/topics/${id}`, payload)).data
export const deleteForumTopic = async (id) => axiosClient.delete(`${root}/topics/${id}`)
export const replyForumTopic = async (id, content, parentReplyId = null) => (
  await axiosClient.post(`${root}/topics/${id}/replies`, { content, parentReplyId })
).data
export const updateForumReply = async (replyId, content) => (
  await axiosClient.put(`${root}/replies/${replyId}`, { content })
).data
export const deleteForumReply = async (replyId) => axiosClient.delete(`${root}/replies/${replyId}`)
export const toggleForumReplyLike = async (replyId) => (
  await axiosClient.post(`${root}/replies/${replyId}/like`)
).data
export const uploadForumAttachment = async (id, file) => {
  const body = new FormData()
  body.append('file', file)
  return (await axiosClient.post(`${root}/topics/${id}/attachments`, body, {
    headers: { 'Content-Type': null },
  })).data
}
export const downloadForumAttachment = async (id) => (
  await axiosClient.get(`${root}/attachments/${id}/download`, { responseType: 'blob' })
).data
