package com.example.messaging.repository;

import com.example.messaging.entity.SocialStoryCommentReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SocialStoryCommentReactionRepository extends JpaRepository<SocialStoryCommentReaction, Long> {

    Optional<SocialStoryCommentReaction> findByComment_CommentIdAndUser_UserId(Long commentId, Long userId);

    List<SocialStoryCommentReaction> findByComment_Story_StoryId(Long storyId);

    long countByComment_CommentId(Long commentId);

    boolean existsByComment_CommentIdAndUser_UserId(Long commentId, Long userId);

    @Modifying
    @Query("DELETE FROM SocialStoryCommentReaction r WHERE r.comment.story.storyId = :storyId")
    void deleteAllByStoryId(@Param("storyId") Long storyId);

    @Modifying
    @Query("DELETE FROM SocialStoryCommentReaction r WHERE r.comment.commentId = :commentId")
    void deleteAllByCommentId(@Param("commentId") Long commentId);
}
