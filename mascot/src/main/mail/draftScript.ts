export const DRAFT_SCRIPT = `on run argv
  set {fromAddr, toList, ccList, bccList, subj, bodyText, goes} to items 1 thru 7 of argv
  set fileList to {}
  if (count of argv) > 7 then set fileList to items 8 thru -1 of argv
  tell application "Mail"
    set m to make new outgoing message with properties {subject:subj, content:bodyText & linefeed, visible:(goes is not "send")}
    if goes is "send" then
      set known to false
      repeat with a in accounts
        if (email addresses of a) contains fromAddr then set known to true
      end repeat
      if not known then error "Mail has no account called " & fromAddr
    end if
    try
      set sender of m to fromAddr
    end try
    repeat with r in my split(toList)
      tell m to make new to recipient at end of to recipients with properties {address:r}
    end repeat
    repeat with r in my split(ccList)
      tell m to make new cc recipient at end of cc recipients with properties {address:r}
    end repeat
    repeat with r in my split(bccList)
      tell m to make new bcc recipient at end of bcc recipients with properties {address:r}
    end repeat
    repeat with f in fileList
      tell content of m to make new attachment with properties {file name:(POSIX file (contents of f))} at after the last paragraph
    end repeat
    if goes is "send" then
      if (count of fileList) > 0 then delay 2
      if not (send m) then error "Mail did not send it"
    else
      activate
    end if
  end tell
end run
on split(s)
  if s is "" then return {}
  set AppleScript's text item delimiters to ","
  set out to text items of s
  set AppleScript's text item delimiters to ""
  return out
end split`;
