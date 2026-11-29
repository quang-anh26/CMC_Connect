import React from "react"

const REACTION_TYPES = new Set(["LIKE", "LOVE", "HAHA", "WOW", "SAD", "ANGRY"])

export default function PostReactionIcon({ type, size = 28, className = "" }) {
  const reaction = REACTION_TYPES.has(String(type).toUpperCase()) ? String(type).toUpperCase() : "LIKE"

  return (
    <svg
      className={`post-reaction-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {reaction === "LIKE" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#EAF3FF" />
          <circle cx="18" cy="18" r="13.5" fill="#FFFFFF" />
          <path d="M14.1 16.1 18 9.2c.8-1.4 2.9-.8 2.8.8l-.2 3.1h4.1a2 2 0 0 1 1.9 2.5l-1.6 6.9a2 2 0 0 1-1.9 1.5h-9V16.1Z" fill="#287BE6" stroke="#1760BD" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M9.1 15.8h3.8v9.1H9.1z" fill="#4D9BFF" stroke="#1760BD" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="m18.4 11-2.8 4.8" stroke="#A9D3FF" strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}

      {reaction === "LOVE" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#FFF0F3" />
          <circle cx="18" cy="18" r="13.5" fill="#FFFFFF" />
          <path d="M18 25.7 10.4 18.4c-3.7-3.6 1.4-9.5 5.5-5.2L18 15.4l2.1-2.2c4.1-4.3 9.2 1.6 5.5 5.2L18 25.7Z" fill="#F04465" stroke="#D92D50" strokeWidth="1.05" strokeLinejoin="round" />
          <path d="M13 15.1c.1-1.3 1.5-2 2.6-.9" stroke="#FFB4C1" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {reaction === "HAHA" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#FFF4D5" />
          <circle cx="18" cy="18" r="13.5" fill="#FFD166" stroke="#E39A26" strokeWidth="1.1" />
          <path d="M10.5 15.1c1.2-1.7 3.6-1.7 4.8 0M20.7 15.1c1.2-1.7 3.6-1.7 4.8 0" stroke="#754A20" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10.1 18.2c1.4 3.8 4.1 5.8 7.9 5.8s6.5-2 7.9-5.8c-2.2 1.1-4.8 1.6-7.9 1.6s-5.7-.5-7.9-1.6Z" fill="#6E3040" />
          <path d="M13 20.1c1.3.5 3 .7 5 .7s3.7-.2 5-.7l-.8 2H13.8l-.8-2Z" fill="#FFFFFF" />
          <path d="M10.3 11.6c1.2-1 2.4-1.4 3.7-1.4" stroke="#FFE7A4" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {reaction === "WOW" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#FFF5D8" />
          <circle cx="18" cy="18" r="13.5" fill="#FFD166" stroke="#E39A26" strokeWidth="1.1" />
          <ellipse cx="13.1" cy="15" rx="1.5" ry="2.3" fill="#68451F" />
          <ellipse cx="22.9" cy="15" rx="1.5" ry="2.3" fill="#68451F" />
          <circle cx="13.6" cy="14.3" r=".45" fill="#FFFFFF" />
          <circle cx="23.4" cy="14.3" r=".45" fill="#FFFFFF" />
          <ellipse cx="18" cy="21" rx="2.7" ry="3.6" fill="#693641" />
          <ellipse cx="18" cy="20.5" rx="1.2" ry="1.1" fill="#F98B83" />
          <path d="M10.3 11.6c1.2-1 2.4-1.4 3.7-1.4" stroke="#FFE7A4" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {reaction === "SAD" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#EAF4FF" />
          <circle cx="18" cy="18" r="13.5" fill="#8CC8F4" stroke="#4A9ED7" strokeWidth="1.1" />
          <path d="M11.5 15.1c1.2-1.4 3.2-1.4 4.4 0M20.1 15.1c1.2-1.4 3.2-1.4 4.4 0" stroke="#35536D" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12.3 23c1.3-2.3 3.2-3.4 5.7-3.4s4.4 1.1 5.7 3.4" stroke="#35536D" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M11.2 17.6c-.8 1.3-.9 2.7-.3 4.1.4 1 1.6 1 2 .1l.7-1.4c.5-1-.1-2.3-1.3-2.8l-1.1-.5Z" fill="#58A9EA" />
          <path d="M10.4 11.8c1.1-.9 2.3-1.4 3.6-1.5" stroke="#D8EEFF" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {reaction === "ANGRY" && (
        <>
          <circle cx="18" cy="18" r="17" fill="#FFF0E7" />
          <circle cx="18" cy="18" r="13.5" fill="#FF9B72" stroke="#D85D43" strokeWidth="1.1" />
          <path d="m10.5 13.5 4.5 1M25.5 13.5l-4.5 1" stroke="#663333" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="13.5" cy="16.7" rx="1.2" ry="1.7" fill="#63363A" />
          <ellipse cx="22.5" cy="16.7" rx="1.2" ry="1.7" fill="#63363A" />
          <path d="M13 23c1.2-2.7 3-4 5-4s3.8 1.3 5 4c-1.4-.7-3.1-1-5-1s-3.6.3-5 1Z" fill="#63363A" />
          <path d="M10.6 11.7c1.1-.9 2.2-1.3 3.4-1.4" stroke="#FFC5A8" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
