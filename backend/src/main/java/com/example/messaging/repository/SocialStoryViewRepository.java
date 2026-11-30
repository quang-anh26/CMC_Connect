package com.example.messaging.repository;

import com.example.messaging.entity.SocialStoryView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SocialStoryViewRepository extends JpaRepository<SocialStoryView, Long> {

    boolean existsByStory_StoryIdAndUser_UserId(Long storyId, Long userId);

    @Modifying
    @Query(value = "INSERT INTO social_story_views (story_id, user_id, viewed_at) " +
            "VALUES (:storyId, :userId, CURRENT_TIMESTAMP) " +
            "ON CONFLICT (story_id, user_id) DO NOTHING", nativeQuery = true)
    int recordViewIfAbsent(@Param("storyId") Long storyId, @Param("userId") Long userId);

    long countByStory_StoryId(Long storyId);

    void deleteByStory_StoryId(Long storyId);
}
