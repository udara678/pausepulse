import crypto from 'crypto';

/**
 * Generates a production Ed25519 keypair for PausePulse license entitlement signing.
 *
 * Usage:
 *   node server/scripts/generate-license-keys.mjs
 *
 * Put LICENSE_SIGNING_PRIVATE_KEY on your backend server (.env / secrets manager) ONLY.
 * Put PAUSEPULSE_LICENSE_PUBLIC_KEY in your desktop app build environment.
 */
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');

const privateDerBase64 = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
const publicDerBase64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');

console.log('# Backend server ONLY (keep secret — never ship in Electron/frontend):');
console.log(`LICENSE_SIGNING_PRIVATE_KEY=${privateDerBase64}`);
console.log('');
console.log('# Electron desktop app build env (safe to ship publicly):');
console.log(`PAUSEPULSE_LICENSE_PUBLIC_KEY=${publicDerBase64}`);
