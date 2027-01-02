import * as Media from '../../media/index.ts';
import type { MediaRequest } from '../../media/types.ts';
import { sendFile } from '../sendFile.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const generateImage: BotTool = {
  name: 'generate_image',
  description:
    "Create an image from a text description and post it to the user in the chat. Use whenever they ask you to generate, create, draw, imagine, design or make a picture, image, logo, art or illustration. Write a rich, detailed prompt (subject, style, lighting, mood, any text to show). Pass reference with a file path to edit or restyle an existing image. Uses the user's own key (OpenAI, Google, fal or Replicate, set in Settings, Image and video) when there is one, otherwise a free service.",
  inputSchema: {
    type: 'object',
    required: ['prompt'],
    properties: {
      prompt: text('Detailed description of the image to create, or the change to make'),
      aspect: text('square (default), landscape or portrait'),
      reference: text('Optional path of an image to edit or use as the starting point'),
      provider: text("Optional: openai, google, fal, replicate or free. Leave out to use the user's choice"),
      width: { type: 'number' },
      height: { type: 'number' },
    },
  },
  run: async (agentId: string, wish: MediaRequest) => {
    const { file, provider } = await Media.image(wish);
    sendFile(agentId, { path: file, caption: '' });
    return `Made the image with ${provider} and sent it to the user (${file}).`;
  },
};

export const generateVideo: BotTool = {
  name: 'generate_video',
  description:
    "Create a short video clip from a text description (optionally starting from an image) and post it to the user in the chat. Use when they ask you to make, generate or animate a video or clip. It costs real money on the user's own key and takes one to several minutes, so only do it when they asked, tell them you are on it first, and make one clip unless they want more. Write a rich prompt: subject, action, camera movement, style, lighting, sound.",
  inputSchema: {
    type: 'object',
    required: ['prompt'],
    properties: {
      prompt: text('Detailed description of the clip'),
      aspect: text('landscape (default) or portrait'),
      seconds: { type: 'number', description: 'Length in seconds, usually 4 to 10' },
      image: text('Optional path of an image to animate as the first frame'),
      provider: text("Optional: openai, google, fal or replicate. Leave out to use the user's choice"),
    },
  },
  run: async (agentId: string, wish: MediaRequest) => {
    const { file, provider } = await Media.video(wish);
    sendFile(agentId, { path: file, caption: '' });
    return `Made the video with ${provider} and sent it to the user (${file}).`;
  },
};
