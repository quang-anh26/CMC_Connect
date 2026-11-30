package com.example.messaging.dto.feed;

import lombok.Data;

@Data
public class CreateStoryCommentRequest {
    private String content;
    private Long parentCommentId;
}
