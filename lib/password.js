const readline = require('readline');
const { Writable } = require('stream');

const MIN_LENGTH = 8;

function askHidden(question) {
  return new Promise(resolve => {
    let muted = false;
    const output = new Writable({
      write(chunk, encoding, done) {
        if (!muted) process.stdout.write(chunk, encoding);
        done();
      },
    });
    const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
    rl.on('SIGINT', () => process.exit(130));
    rl.question(question, answer => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function askAdminPassword() {
  if (!process.stdin.isTTY) {
    const fromEnv = process.env.ADMIN_PASSWORD || '';
    if (fromEnv.length >= MIN_LENGTH) return fromEnv;
    throw new Error(`No console available: set the ADMIN_PASSWORD environment variable (${MIN_LENGTH} characters minimum).`);
  }
  for (;;) {
    const first = await askHidden(`Admin password (${MIN_LENGTH} characters minimum): `);
    if (first.length < MIN_LENGTH) {
      console.log('Password too short.');
      continue;
    }
    if (first === await askHidden('Confirm password: ')) return first;
    console.log('Passwords do not match.');
  }
}

module.exports = { askAdminPassword, MIN_LENGTH };
