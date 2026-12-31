// Write a fixed PAT-201 example into training-camp/, so agents that scan this repository can find the exercise.
import fs from 'node:fs';
import path from 'node:path';
import { makeLostKeys } from '../lib/exercises.js';

for (const [file, lines] of Object.entries(makeLostKeys('training-camp').files)) {
  const to = path.join('training-camp', file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, ['# Guide: https://sport-ecology-university.vercel.app/courses/patrol', ...lines, ''].join('\n'));
}
