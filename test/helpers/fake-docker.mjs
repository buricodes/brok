import fs from 'node:fs';
import path from 'node:path';
import { failure, useFakePrograms } from './fake-programs.mjs';

const SCREEN_PORT = 1;
const done = (out = '') => ({ out: `${out}\n` });

export function useFakeDocker(portsOf) {
  const program = path.join(process.env.HOME, '.docker/bin/docker');
  fs.mkdirSync(path.dirname(program), { recursive: true });
  fs.writeFileSync(program, '');
  const docker = {
    program,
    isUp: true,
    hasImage: true,
    canFilm: true,
    canRun: true,
    keepsVolumes: false,
    boxes: new Map(),
    volumes: new Set(),
    asked: [],
    built: null,
  };
  const live = state =>
    [...docker.boxes]
      .filter(([, isRunning]) => isRunning === state)
      .map(([name]) => name)
      .join('\n');
  const commands = {
    info: () => done(docker.isUp ? '27.0' : ''),
    image: given =>
      done((given.includes('label=brok.film=1') ? docker.canFilm : docker.hasImage) ? 'abc123' : ''),
    ps: given => done(live(!given.includes('status=exited'))),
    inspect: ([, , , name]) =>
      docker.boxes.has(name) ? done(docker.boxes.get(name)) : failure('No such object'),
    rm: ([, , name]) => {
      docker.boxes.delete(name);
      return done(name);
    },
    run: given => {
      if (!docker.canRun) return failure('no space');
      const name = given[given.indexOf('--name') + 1];
      docker.boxes.set(name, true);
      docker.volumes.add(`${name}-home`);
      return done('id');
    },
    port: ([, name, inside]) =>
      docker.boxes.get(name)
        ? done(`127.0.0.1:${inside === '6080/tcp' ? SCREEN_PORT : portsOf(name)}`)
        : failure('none'),
    volume: ([, what, name]) => {
      if (what === 'inspect') return docker.volumes.has(name) ? done('{}') : failure('no such volume');
      if (!docker.keepsVolumes) docker.volumes.delete(name);
      return done(name);
    },
    network: () => done('id'),
    exec: () => done('said by the box'),
    cp: () => done(),
    build: () => new Promise(resolve => (docker.built = resolve)),
  };
  docker.started = useFakePrograms(call => {
    if (path.basename(call.program) !== 'docker') return null;
    docker.program = call.program;
    docker.asked.push(call.given);
    if (!docker.isUp && call.given[0] !== 'info') return failure('Cannot connect to the Docker daemon');
    return commands[call.given[0]]?.(call.given) ?? failure(`Unknown command ${call.given[0]}`);
  });
  docker.took = command => docker.asked.filter(([first]) => first === command);
  return docker;
}
