import { updateEnvKeys } from './config.js';
import { NasuDatabase } from './db.js';

updateEnvKeys({
  OWNER_NAME: '',
  SELF_CHAT_ONLY: 'false',
});

const db = new NasuDatabase();
db.resetAllMemory();
db.close();

console.log('Blank slate ready (transport & NTFS-locked .env API keys preserved).');
