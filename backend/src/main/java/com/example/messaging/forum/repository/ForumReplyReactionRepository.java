package com.example.messaging.forum.repository;

import com.example.messaging.forum.entity.ForumReplyReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ForumReplyReactionRepository extends JpaRepository<ForumReplyReaction, Long> {
    Optional<ForumReplyReaction> findByReplyIdAndUserUserId(Long replyId, Long userId);

    long countByReplyId(Long replyId);

    boolean existsByReplyIdAndUserUserId(Long replyId, Long userId);

    @Modifying
    @Query("DELETE FROM ForumReplyReaction r WHERE r.reply.id = :replyId")
    void deleteAllByReplyId(@Param("replyId") Long replyId);
}
