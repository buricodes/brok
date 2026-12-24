function waitForReply() {
  clearTimeout(replyTimer);
  replyTimer = setTimeout(() => {
    if (awaitingReply) endConvo(false);
  }, 45000);
}
const REFUSES = /\b(no|nope|nah|not|don'?t|deny|denied|stop|cancel|never|reject|hold on)\b/i;
const AGREES =
  /\b(yes|yeah|yep|yup|go ahead|allow|approve|approved|do it|confirm|please do|sounds good|affirmative)\b/i;
const MAYBE_AGREES = /\b(sure|okay|ok|fine)\b/i;
function answerIn(said) {
  const words = wordsOf(said).length;
  const text = said.replace(/’/g, "'");
  if (words > 10) return 0;
  if (REFUSES.test(text)) return 2;
  return AGREES.test(text) || (words <= 3 && MAYBE_AGREES.test(text)) ? 1 : 0;
}
function routeText(said) {
  const wasDictation = dictateMode;
  const wasCommand = commandMode;
  commandMode = false;
  const answerFor = pendingAnswer;
  pendingAnswer = null;
  dictateMode = false;
  if (wasDictation) {
    finishing = true;
    return (wasCommand ? finishCommand(said) : finishDictation(said)).finally(() => {
      finishing = false;
      const next = queuedStart;
      queuedStart = null;
      if (next) startDictation({ ...next, lead: '' });
    });
  }
  followUp = false;
  if (discardNext || !said || (convo && EXIT_PHRASE.test(said))) {
    discardNext = false;
    endConvo(false);
    setState('idle');
    setStatus('Click to talk');
    return;
  }
  const answer = answerFor && answerIn(said);
  if (answer) return answerApproval(answerFor, answer, said);
  setStatus('“' + said + '”');
  post('BotService/SendUserMessage', {
    agentId: BROK,
    text: '[voice] ' + said,
    messageId: 'm_' + Date.now(),
    sentAtMs: Date.now(),
  }).catch(() => {});
  if (convo) {
    awaitingReply = true;
    gotReply = false;
    waitForReply();
  }
  setState('thinking');
  setStatus('Thinking…');
}
