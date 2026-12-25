export function useFakeQuickModel() {
  const model = {
    asked: [],
    cards: [],
    answer: () => '',
    settings: {
      apiProvider: 'custom',
      apiModel: 'small-writer',
      apiBaseUrl: 'http://127.0.0.1:1/v1',
      apiKey: 'made-up',
    },
  };
  globalThis.fetch = async (address, { headers, body }) => {
    const question = JSON.parse(body);
    if (String(address).endsWith('/hands')) {
      model.cards.push(question);
      return Response.json({ ok: true });
    }
    model.asked.push({ address, headers, question });
    const content = model.answer(question);
    if (content === null) throw new Error('broken');
    const isAnthropic = String(address).endsWith('/messages');
    return Response.json(
      isAnthropic
        ? { content: [{ type: 'thinking' }, { type: 'text', text: content }] }
        : { choices: [{ message: { content } }] },
    );
  };
  return model;
}
