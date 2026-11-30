package com.example.messaging.service;

import com.example.messaging.dto.feed.StoryCommentResponse;
import com.example.messaging.dto.feed.StoryInteractionResponse;
import com.example.messaging.dto.feed.StoryReactionUserResponse;
import com.example.messaging.entity.SocialStory;
import com.example.messaging.entity.SocialStoryComment;
import com.example.messaging.entity.SocialStoryCommentReaction;
import com.example.messaging.entity.SocialStoryReaction;
import com.example.messaging.entity.User;
import com.example.messaging.exception.ApiException;
import com.example.messaging.repository.SocialStoryCommentRepository;
import com.example.messaging.repository.SocialStoryCommentReactionRepository;
import com.example.messaging.repository.SocialStoryReactionRepository;
import com.example.messaging.repository.SocialStoryRepository;
import com.example.messaging.repository.SocialStoryViewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Cảm xúc và bình luận cho tin của bạn bè. */
@Service
@RequiredArgsConstructor
public class StoryInteractionService {

    private static final Set<String> REACTION_TYPES = Set.of("LIKE", "LOVE", "HAHA", "WOW", "SAD", "ANGRY");
    private static final int MAX_COMMENT_LENGTH = 1000;

    private final SocialStoryRepository storyRepository;
    private final SocialStoryReactionRepository reactionRepository;
    private final SocialStoryCommentRepository commentRepository;
    private final SocialStoryCommentReactionRepository commentReactionRepository;
    private final SocialStoryViewRepository storyViewRepository;
    private final UserService userService;

    @Transactional
    public StoryInteractionResponse get(Long viewerId, Long storyId) {
        SocialStory story = requireActiveStory(storyId);
        if (!story.getAuthor().getUserId().equals(viewerId)) storyViewRepository.recordViewIfAbsent(storyId, viewerId);
        return build(story, viewerId);
    }

    /** Chọn cảm xúc; bấm lại đúng cảm xúc đang chọn thì bỏ cảm xúc. */
    @Transactional
    public StoryInteractionResponse react(Long viewerId, Long storyId, String reactionType) {
        String type = reactionType == null ? "" : reactionType.trim().toUpperCase();
        if (!REACTION_TYPES.contains(type)) {
            throw ApiException.badRequest("Loại cảm xúc không hợp lệ");
        }
        SocialStory story = requireActiveStory(storyId);
        var existing = reactionRepository.findByStory_StoryIdAndUser_UserId(storyId, viewerId);
        if (existing.isPresent()) {
            SocialStoryReaction reaction = existing.get();
            if (type.equals(reaction.getReactionType())) {
                reactionRepository.delete(reaction);
            } else {
                reaction.setReactionType(type);
                reactionRepository.save(reaction);
            }
        } else {
            reactionRepository.save(SocialStoryReaction.builder()
                    .story(story)
                    .user(userService.getByIdOrThrow(viewerId))
                    .reactionType(type)
                    .build());
        }
        reactionRepository.flush();
        return build(story, viewerId);
    }

    @Transactional
    public StoryInteractionResponse comment(Long viewerId, Long storyId, String content, Long parentCommentId) {
        String text = content == null ? "" : content.trim();
        if (text.isEmpty()) {
            throw ApiException.badRequest("Bình luận không được để trống");
        }
        if (text.length() > MAX_COMMENT_LENGTH) {
            throw ApiException.badRequest("Bình luận quá dài");
        }
        SocialStory story = requireActiveStory(storyId);
        SocialStoryComment parent = parentCommentId == null ? null : commentRepository
                .findByCommentIdAndStory_StoryId(parentCommentId, storyId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy bình luận cần trả lời"));
        commentRepository.save(SocialStoryComment.builder()
                .story(story)
                .author(userService.getByIdOrThrow(viewerId))
                .parentComment(parent)
                .content(text)
                .build());
        commentRepository.flush();
        return build(story, viewerId);
    }

    /** Bấm tim để thích/bỏ thích một bình luận tin. */
    @Transactional
    public StoryInteractionResponse reactToComment(Long viewerId, Long storyId, Long commentId) {
        SocialStory story = requireActiveStory(storyId);
        SocialStoryComment comment = commentRepository.findByCommentIdAndStory_StoryId(commentId, storyId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy bình luận"));
        var existing = commentReactionRepository.findByComment_CommentIdAndUser_UserId(commentId, viewerId);
        if (existing.isPresent()) {
            commentReactionRepository.delete(existing.get());
        } else {
            commentReactionRepository.save(SocialStoryCommentReaction.builder()
                    .comment(comment)
                    .user(userService.getByIdOrThrow(viewerId))
                    .build());
        }
        commentReactionRepository.flush();
        return build(story, viewerId);
    }

    /** Người viết bình luận hoặc chủ của tin được xóa bình luận. */
    @Transactional
    public StoryInteractionResponse deleteComment(Long viewerId, Long storyId, Long commentId) {
        SocialStory story = requireActiveStory(storyId);
        SocialStoryComment comment = commentRepository.findByCommentIdAndStory_StoryId(commentId, storyId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy bình luận"));
        boolean isCommenter = comment.getAuthor().getUserId().equals(viewerId);
        boolean isStoryOwner = story.getAuthor().getUserId().equals(viewerId);
        if (!isCommenter && !isStoryOwner) {
            throw ApiException.forbidden("Bạn không thể xóa bình luận này");
        }
        List<SocialStoryComment> allComments = commentRepository.findByStory_StoryIdOrderByCommentIdDesc(storyId);
        Set<Long> removedIds = new java.util.HashSet<>();
        removedIds.add(commentId);
        boolean changed;
        do {
            changed = false;
            for (SocialStoryComment candidate : allComments) {
                Long parentId = candidate.getParentComment() == null ? null : candidate.getParentComment().getCommentId();
                if (!removedIds.contains(candidate.getCommentId()) && parentId != null && removedIds.contains(parentId)) {
                    removedIds.add(candidate.getCommentId());
                    changed = true;
                }
            }
        } while (changed);
        for (Long removedId : removedIds.stream().sorted(java.util.Comparator.reverseOrder()).toList()) {
            commentReactionRepository.deleteAllByCommentId(removedId);
            commentRepository.deleteById(removedId);
        }
        commentRepository.flush();
        return build(story, viewerId);
    }

    private SocialStory requireActiveStory(Long storyId) {
        SocialStory story = storyRepository.findById(storyId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy tin"));
        if (story.getExpiresAt() != null && story.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.notFound("Tin đã hết hạn");
        }
        return story;
    }

    private StoryInteractionResponse build(SocialStory story, Long viewerId) {
        Long storyId = story.getStoryId();
        List<SocialStoryReaction> reactions = reactionRepository.findByStory_StoryIdOrderByReactionIdDesc(storyId);
        Map<String, Long> counts = new LinkedHashMap<>();
        String viewerReaction = null;
        List<StoryReactionUserResponse> reactionUsers = reactions.stream()
                .map(reaction -> {
                    User user = reaction.getUser();
                    String name = user.getDisplayName() == null || user.getDisplayName().isBlank()
                            ? user.getUsername() : user.getDisplayName();
                    return StoryReactionUserResponse.builder()
                            .userId(user.getUserId())
                            .userName(name)
                            .userAvatar(user.getAvatar())
                            .reactionType(reaction.getReactionType())
                            .build();
                })
                .toList();
        for (SocialStoryReaction reaction : reactions) {
            counts.merge(reaction.getReactionType(), 1L, Long::sum);
            if (reaction.getUser().getUserId().equals(viewerId)) {
                viewerReaction = reaction.getReactionType();
            }
        }
        List<SocialStoryComment> storyComments = commentRepository.findByStory_StoryIdOrderByCreatedAtAsc(storyId);
        Map<Long, Long> commentReactionCounts = new LinkedHashMap<>();
        Set<Long> likedCommentIds = new java.util.HashSet<>();
        for (SocialStoryCommentReaction commentReaction : commentReactionRepository.findByComment_Story_StoryId(storyId)) {
            Long commentId = commentReaction.getComment().getCommentId();
            commentReactionCounts.merge(commentId, 1L, Long::sum);
            if (commentReaction.getUser().getUserId().equals(viewerId)) likedCommentIds.add(commentId);
        }
        List<StoryCommentResponse> comments = storyComments.stream()
                .map(comment -> toCommentResponse(comment, commentReactionCounts, likedCommentIds))
                .toList();
        return StoryInteractionResponse.builder()
                .storyId(storyId)
                .reactionCount(reactions.size())
                .viewCount(storyViewRepository.countByStory_StoryId(storyId))
                .reactionCounts(counts)
                .viewerReaction(viewerReaction)
                .reactionUsers(reactionUsers)
                .comments(comments)
                .build();
    }

    private StoryCommentResponse toCommentResponse(SocialStoryComment comment,
                                                   Map<Long, Long> reactionCounts,
                                                   Set<Long> likedCommentIds) {
        User author = comment.getAuthor();
        String name = author.getDisplayName() == null || author.getDisplayName().isBlank()
                ? author.getUsername() : author.getDisplayName();
        SocialStoryComment parent = comment.getParentComment();
        User parentAuthor = parent == null ? null : parent.getAuthor();
        String parentName = parentAuthor == null ? null : (parentAuthor.getDisplayName() == null || parentAuthor.getDisplayName().isBlank()
                ? parentAuthor.getUsername() : parentAuthor.getDisplayName());
        return StoryCommentResponse.builder()
                .commentId(comment.getCommentId())
                .authorId(author.getUserId())
                .authorName(name)
                .authorAvatar(author.getAvatar())
                .content(comment.getContent())
                .createdAt(comment.getCreatedAt())
                .parentCommentId(parent == null ? null : parent.getCommentId())
                .parentAuthorId(parentAuthor == null ? null : parentAuthor.getUserId())
                .parentAuthorName(parentName)
                .reactionCount(reactionCounts.getOrDefault(comment.getCommentId(), 0L))
                .likedByViewer(likedCommentIds.contains(comment.getCommentId()))
                .build();
    }
}
