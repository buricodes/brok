const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function until(check, what, most = 120) {
  for (let tries = 0; tries < most; tries++) {
    const found = await check();
    if (found) return found;
    await pause(50);
  }
  throw new Error(`Never happened: ${what}`);
}

export function talkTo(brok) {
  let messages = 0;
  const rowsOf = async id =>
    (await (await brok.get(`/brok/app/rows?agent=${id}`)).json()).rows.map(row => row.b ?? row.body ?? row);
  const isWorking = async id =>
    (await (await brok.get('/brok/notch')).json()).working.some(bot => bot.id === id);
  return {
    rowsOf,
    isWorking,
    send: (agentId, text) => {
      messages += 1;
      return brok.post('/rpc/BotService/SendUserMessage', { agentId, text, messageId: `message${messages}` });
    },
    stop: agentId => brok.post('/rpc/BotService/InterruptAgentRun', { agentId }),
    newRows: async (id, action, isOver = async () => !(await isWorking(id))) => {
      const from = (await rowsOf(id)).length;
      await action();
      await pause(150);
      await until(isOver, `${id} is finished`);
      return (await rowsOf(id)).slice(from);
    },
  };
}

export const answers = rows => rows.filter(row => row.role === 'assistant').map(row => row.content);
export const notices = rows => rows.filter(row => row.kind === 'notice').map(row => row.text);
export const steps = rows => rows.filter(row => row.kind === 'tool-call');
