// Shows the status line with sample data in your own terminal. Installs nothing.
import { demoRepo, render, sample } from './demo.mjs';

const repo = demoRepo();
const show = (title, args) => console.log(`${title}\n\n${render(sample(repo.cwd), { home: repo.home, args, columns: process.stdout.columns ?? 120 }).stdout}`);
try {
  show('With icons (needs a Nerd Font):', []);
  show('Plain symbols (--no-icons):', ['--no-icons']);
} finally {
  repo.remove();
}
