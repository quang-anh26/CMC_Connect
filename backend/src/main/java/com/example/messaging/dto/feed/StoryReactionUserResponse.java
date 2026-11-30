package com.example.messaging.dto.feed;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class StoryReactionUserResponse {
    Long userId;
    String userName;
    String userAvatar;
    String reactionType;
}
