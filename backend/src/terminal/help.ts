export const HELP = `brok: talk to your Brok team from a terminal or a script

  brok bots                                   list the Bots
  brok ask <bot> <message>   [--no-wait] [--timeout s] [--from name]
                                              send a message and print the reply
  brok history <bot> [--limit n] [--q text]   recent chat, or search it
  brok stop <bot>                             interrupt what the Bot is doing
  brok team export [name] [--bots a,b]        write a shareable team folder
  brok team import <link|folder> [--yes]      preview, then add a team with --yes

  --json prints one JSON document. Exit codes: 0 ok, 1 error, 2 no key, 3 Brok not running, 4 Bot paused or over its limit.`;
