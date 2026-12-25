import assert from 'node:assert/strict';
import fs from 'node:fs';

const lineOf = entry => entry.map(part => JSON.stringify(part)).join(': ');

export function useRecording(file, steady = value => value) {
  const isRecording = !!process.env.RECORD;
  const answers = isRecording ? {} : JSON.parse(fs.readFileSync(file, 'utf8'));
  const write = () => fs.writeFileSync(file, `{\n${Object.entries(answers).map(lineOf).join(',\n')}\n}\n`);
  if (isRecording) process.on('exit', write);
  return (name, value) => {
    const now = JSON.parse(steady(JSON.stringify(value ?? null)));
    if (isRecording) answers[name] = now;
    else assert.deepEqual(now, answers[name]);
  };
}
