const NOT_ALLOWED = /not allowed|not authori[sz]ed|-1743/i;

export function draftProblem(reason: string, botName: string) {
  if (reason === 'chat-not-found')
    return `Brok does not know who this goes to. Tell ${botName} who it is for.`;
  if (NOT_ALLOWED.test(reason))
    return 'Brok may not use Messages yet. Allow it in System Settings, Privacy & Security, Automation.';
  return 'Messages did not send this. Check that Messages is open and signed in, then try again.';
}
