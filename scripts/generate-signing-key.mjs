import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
const publicPem = publicKey.export({ type: "spki", format: "pem" });

console.log("Guarde o primeiro valor somente no cofre de segredos da hospedagem. Não o grave no GitHub.\n");
console.log(`CLASSCLAVIS_SIGNING_KEY_B64=${Buffer.from(privatePem).toString("base64")}`);
console.log(`\nChave pública para conferência:\n${publicPem}`);
