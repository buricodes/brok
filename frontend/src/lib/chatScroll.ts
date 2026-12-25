const NEAR_THE_END = 140;

export function followGrowth(grownBy: number) {
  const chat = document.getElementById('chat');
  if (!chat) return;
  const wasAtEnd = chat.scrollHeight - grownBy - chat.scrollTop - chat.clientHeight < NEAR_THE_END;
  if (wasAtEnd) chat.scrollTop = chat.scrollHeight;
}
