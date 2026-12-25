#!/usr/bin/env node
import { runCommand } from './src/terminal/command.ts';

await runCommand(process.argv.slice(2));
