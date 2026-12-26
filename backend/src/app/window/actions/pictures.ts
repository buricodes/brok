import { askPhotoSchema, savePhotoSchema } from '../../../../../shared/photoAsk.ts';
import * as Pictures from '../../../modules/pictures/index.ts';
import { readInput } from '../input.ts';

export const PICTURES = {
  'ask-photo': (input: unknown) => Pictures.askPhoto(readInput(askPhotoSchema, input)),
  'save-photo': (input: unknown) => Pictures.savePhoto(readInput(savePhotoSchema, input)),
};
