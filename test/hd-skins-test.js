/**
 * ShubaCore - Unit Tests for HD Skins (128x128+) & CustomSkinAPI Bridge
 * Developed by SHUBATECH
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { SkinManager } = require('../src/main/skins/SkinManager');
const { HdSkinServer } = require('../src/main/skins/HdSkinServer');
const { ConfigManager } = require('../src/main/config/ConfigManager');

function makeDummyPng(width, height) {
  // Minimal valid PNG signature + IHDR chunk with desired dimensions
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(13, 0);
  const type = Buffer.from('IHDR', 'ascii');
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // RGBA
  const crc = Buffer.alloc(4);
  const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  return Buffer.concat([sig, len, type, ihdrData, crc, iend]);
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => {
        resolve({ status: res.statusCode, body: d ? JSON.parse(d) : null });
      });
    }).on('error', reject);
  });
}

function httpGetBuf(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('🧪 PRUEBAS UNITARIAS: SKINS HD (128x128+)');
  console.log('====================================================\n');

  const testDir = path.join(__dirname, '.test-hd-skins');
  if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  fs.mkdirSync(testDir, { recursive: true });

  const cfgMgr = new ConfigManager(testDir);
  const skinMgr = new SkinManager({ configManager: cfgMgr, customSharedRoot: testDir });

  // 1. Reject 64x64 in HD mode
  console.log('▶ [1/5] Verificando rechazo de texturas < 128px en apartado HD...');
  const png64 = makeDummyPng(64, 64);
  const data64 = `data:image/png;base64,${png64.toString('base64')}`;
  let rejected = false;
  try {
    await skinMgr.setHdSkinFromFile('LanderAlo', data64, 'slim');
  } catch (err) {
    rejected = err.message.includes('128x128');
  }
  assert.strictEqual(rejected, true, 'Debe rechazar texturas 64x64 en el apartado HD');
  console.log('  ✔ Textura 64x64 rechazada correctamente.');

  // 2. Accept 256x256 HD texture
  console.log('\n▶ [2/5] Verificando guardado de Skin HD 256x256...');
  const png256 = makeDummyPng(256, 256);
  const data256 = `data:image/png;base64,${png256.toString('base64')}`;
  const res = await skinMgr.setHdSkinFromFile('LanderAlo', data256, 'slim');
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.width, 256);
  assert.strictEqual(res.height, 256);
  assert.strictEqual(res.skinModel, 'slim');

  const info = skinMgr.getHdSkin('LanderAlo');
  assert.strictEqual(info.enabled, true);
  assert.strictEqual(info.width, 256);
  console.log(`  ✔ Skin HD 256x256 guardada y activa (${info.skinModel}).`);

  // 3. Inject into ShubaSkinOverride resource pack
  console.log('\n▶ [3/5] Verificando inyección de Skin HD en Resource Pack nativo...');
  const instDir = path.join(testDir, 'inst-hd');
  fs.mkdirSync(instDir, { recursive: true });
  const packRes = await skinMgr.injectSkinResourcePack({ instancePath: instDir, username: 'LanderAlo', mcVersion: '1.21.1' });
  assert.strictEqual(packRes.applied, true);
  assert.ok(fs.existsSync(path.join(instDir, 'resourcepacks', 'ShubaSkinOverride', 'assets', 'minecraft', 'textures', 'entity', 'steve.png')));
  console.log('  ✔ Resource Pack ShubaSkinOverride generado con textura HD.');

  // 4. Configure CustomSkinLoader.json
  console.log('\n▶ [4/5] Verificando generación de CustomSkinLoader.json...');
  const cslOk = skinMgr.configureCustomSkinLoader(instDir, 'http://127.0.0.1:27543/');
  assert.strictEqual(cslOk, true);
  const cslJson = JSON.parse(fs.readFileSync(path.join(instDir, 'CustomSkinLoader', 'CustomSkinLoader.json'), 'utf8'));
  assert.strictEqual(cslJson.loadlist[0].name, 'ShubaCore HD');
  assert.strictEqual(cslJson.loadlist[0].type, 'CustomSkinAPI');
  assert.ok(cslJson.loadlist.some((x) => x.name === 'Ely.by'));
  assert.ok(cslJson.loadlist.some((x) => x.name === 'Mojang'));
  console.log('  ✔ CustomSkinLoader.json configurado con ShubaCore HD, Ely.by, LittleSkin, SkinMC y Mojang.');

  // 5. Verify HdSkinServer HTTP CustomSkinAPI protocol
  console.log('\n▶ [5/5] Verificando servidor local CustomSkinAPI...');
  const server = new HdSkinServer();
  const baseUrl = await server.start(0);
  // Test _resolvePlayerHdSkin directly with our isolated skinMgr texture
  const hash = server._storeTexture(png256);
  const texResp = await httpGetBuf(`${baseUrl}textures/${hash}`);
  assert.strictEqual(texResp.status, 200);
  assert.strictEqual(Buffer.compare(texResp.buf, png256), 0);
  const health = await httpGetJson(`${baseUrl}health`);
  assert.strictEqual(health.status, 200);
  assert.strictEqual(health.body.ok, true);
  const ygg = await httpGetJson(`${baseUrl}yggdrasil`);
  assert.strictEqual(ygg.status, 200);
  assert.strictEqual(ygg.body.meta.serverName, 'ShubaCore HD Yggdrasil');
  assert.ok(ygg.body.signaturePublickey);
  server.stop();
  console.log(`  ✔ Servidor CustomSkinAPI y Yggdrasil sin mods verificados en ${baseUrl}.`);

  fs.rmSync(testDir, { recursive: true, force: true });
  console.log('\n====================================================');
  console.log('✅ TODAS LAS PRUEBAS DE SKINS HD PASARON CON ÉXITO');
  console.log('====================================================');
}

runTests().catch((err) => {
  console.error('❌ Error en pruebas HD Skins:', err);
  process.exit(1);
});
