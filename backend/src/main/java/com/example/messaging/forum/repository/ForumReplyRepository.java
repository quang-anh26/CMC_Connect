package com.example.messaging.forum.repository;
import com.example.messaging.forum.entity.ForumReply;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ForumReplyRepository extends JpaRepository<ForumReply, Long> {
    List<ForumReply> findByTopicIdOrderByCreatedAtAsc(Long topicId);

    List<ForumReply> findByParentReplyId(Long parentReplyId);

    long countByTopicId(Long topicId);
}
