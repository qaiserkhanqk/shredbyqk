-- 14 Dec 2026: the person's yes/no to AI replies in coach chat (Apple 5.1.2(i)); set by the app (js/chatui.js setAiChat).
-- With CHAT_AI_CONSENT=required the chat server only calls the AI model when this is true (tools/chat-assistant.mjs).
alter table public.profiles add column if not exists ai_chat_ok boolean not null default false;
