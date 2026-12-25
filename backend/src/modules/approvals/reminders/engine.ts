interface Engine {
  runningIds: () => string[];
  sendUserMessage: (agentId: string, text: string) => unknown;
  tellQuietly: (agentId: string, text: string) => unknown;
}

let engine: Engine | null = null;

export const use = (given: Engine) => {
  engine = given;
};
export const currentEngine = () => engine;
