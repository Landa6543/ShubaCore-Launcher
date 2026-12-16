/**
 * ShubaCore - Local CustomSkinAPI HTTP Bridge for HD Skins (128x128+)
 * Developed by SHUBATECH
 *
 * Exposes a lightweight localhost CustomSkinAPI server so CustomSkinLoader (and
 * compatible launchers/mods) can resolve HD skins (128x128, 256x256, 512x512+)
 * for both the local player and other ShubaCore Network players via Supabase.
 */

const http = require('http');
const crypto = require('crypto');
const { defaultLogger: logger } = require('../utils/logger');

class HdSkinServer {
  constructor() {
    this.server = null;
    this.port = null;
    this.textureCache = new Map(); // hash -> Buffer
    this.remoteLookupCache = new Map(); // lowercase username -> { expiresAt, result }
    this.cacheTtlMs = 60 * 1000;
    this.activePlayerUuid = null;
    this.activePlayerName = null;
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 1024,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });
    this.publicKeyPem = publicKey;
    this.privateKeyPem = privateKey;
  }

  setActivePlayer(username, uuid) {
    this.activePlayerName = username ? String(username).trim() : null;
    this.activePlayerUuid = uuid ? String(uuid).replace(/-/g, '').toLowerCase() : null;
  }

  getBaseUrl() {
    if (!this.port) return null;
    return `http://127.0.0.1:${this.port}/`;
  }

  _storeTexture(buf) {
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    this.textureCache.set(hash, buf);
    return hash;
  }

  async _resolvePlayerHdSkin(username) {
    const clean = String(username || '').trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();

    // 1. Check local active HD skin from SkinManager
    try {
      const { getSkinManager } = require('./SkinManager');
      const skinMgr = getSkinManager();
      const hd = skinMgr.getHdSkin(clean);
      if (hd && hd.enabled && hd.buffer && (!hd.username || hd.username.toLowerCase() === lower)) {
        const hash = this._storeTexture(hd.buffer);
        const modelKey = hd.skinModel === 'slim' ? 'slim' : 'default';
        return {
          username: clean,
          skins: { [modelKey]: hash }
        };
      }
    } catch (_) {}

    // 2. Check in-memory remote cache
    const cached = this.remoteLookupCache.get(lower);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    // 3. Query Supabase profiles for another ShubaCore player's skin_url
    let remoteResult = null;
    try {
      const { getSupabaseManager } = require('../supabase/SupabaseManager');
      const sb = getSupabaseManager();
      if (sb && sb.client) {
        const { data } = await sb.client
          .from('profiles')
          .select('username, ms_gamertag, skin_url')
          .or(`username.ilike.${clean},ms_gamertag.ilike.${clean}`)
          .limit(1);

        const profile = Array.isArray(data) && data[0] ? data[0] : null;
        if (profile && typeof profile.skin_url === 'string' && profile.skin_url.trim()) {
          const skinUrl = profile.skin_url.trim();
          let buf = null;
          if (skinUrl.startsWith('data:image/png;base64,')) {
            buf = Buffer.from(skinUrl.split(',')[1], 'base64');
          } else if (/^https?:\/\//i.test(skinUrl)) {
            const resp = await fetch(skinUrl);
            if (resp.ok) {
              buf = Buffer.from(await resp.arrayBuffer());
            }
          }
          if (buf && buf.length > 8) {
            const hash = this._storeTexture(buf);
            remoteResult = {
              username: clean,
              skins: { default: hash }
            };
          }
        }
      }
    } catch (_) {}

    this.remoteLookupCache.set(lower, {
      expiresAt: Date.now() + this.cacheTtlMs,
      result: remoteResult
    });
    return remoteResult;
  }

  async start(preferredPort = 27543) {
    if (this.server && this.port) {
      return this.getBaseUrl();
    }

    const requestHandler = async (req, res) => {
      try {
        const reqPath = (req.url || '/').split('?')[0];
        if (reqPath === '/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, port: this.port }));
          return;
        }

        // Yggdrasil metadata root for authlib-injector (Vanilla HD Skin without mods)
        if (reqPath === '/yggdrasil' || reqPath === '/yggdrasil/') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            meta: {
              serverName: 'ShubaCore HD Yggdrasil',
              implementationName: 'shubacore-hd-bridge',
              implementationVersion: '1.0.0',
              'feature.non_email_login': true
            },
            skinDomains: ['127.0.0.1', 'localhost', '.minecraft.net', '.mojang.com'],
            signaturePublickey: this.publicKeyPem
          }));
          return;
        }

        // Forward Mojang session join so online-mode servers keep working
        if (reqPath === '/yggdrasil/sessionserver/session/minecraft/join') {
          const chunks = [];
          req.on('data', (c) => chunks.push(c));
          req.on('end', async () => {
            try {
              const rawBody = Buffer.concat(chunks).toString('utf8');
              const upRes = await fetch('https://sessionserver.mojang.com/session/minecraft/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: rawBody
              });
              const txt = await upRes.text();
              res.writeHead(upRes.status, { 'Content-Type': upRes.headers.get('content-type') || 'application/json' });
              res.end(txt);
            } catch (_) {
              res.writeHead(204);
              res.end();
            }
          });
          return;
        }

        if (reqPath === '/yggdrasil/sessionserver/session/minecraft/hasJoined') {
          const qs = (req.url || '').includes('?') ? (req.url || '').slice((req.url || '').indexOf('?')) : '';
          const upRes = await fetch(`https://sessionserver.mojang.com/session/minecraft/hasJoined${qs}`);
          const txt = await upRes.text();
          res.writeHead(upRes.status, { 'Content-Type': upRes.headers.get('content-type') || 'application/json' });
          res.end(txt);
          return;
        }

        // Yggdrasil profile lookup: serve signed HD skin texture + exact slim/classic model for Vanilla
        if (reqPath.startsWith('/yggdrasil/sessionserver/session/minecraft/profile/')) {
          const rawUuid = reqPath.replace('/yggdrasil/sessionserver/session/minecraft/profile/', '').replace(/-/g, '').toLowerCase();
          if (this.activePlayerUuid && rawUuid === this.activePlayerUuid) {
            try {
              const { getSkinManager } = require('./SkinManager');
              const hd = getSkinManager().getHdSkin(this.activePlayerName);
              if (hd && hd.enabled && hd.buffer) {
                const hash = this._storeTexture(hd.buffer);
                const skinEntry = {
                  url: `${this.getBaseUrl()}textures/${hash}`
                };
                if (hd.skinModel === 'slim') {
                  skinEntry.metadata = { model: 'slim' };
                }
                const texturesObj = {
                  timestamp: Date.now(),
                  profileId: rawUuid,
                  profileName: this.activePlayerName || 'Player',
                  signatureRequired: true,
                  textures: {
                    SKIN: skinEntry
                  }
                };
                const valueB64 = Buffer.from(JSON.stringify(texturesObj), 'utf8').toString('base64');
                const signer = crypto.createSign('RSA-SHA1');
                signer.update(valueB64);
                const signature = signer.sign(this.privateKeyPem, 'base64');
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                  id: rawUuid,
                  name: this.activePlayerName || 'Player',
                  properties: [
                    { name: 'textures', value: valueB64, signature }
                  ]
                }));
                return;
              }
            } catch (_) {}
          }
          // Proxy all other players to Mojang sessionserver
          const qs = (req.url || '').includes('?') ? (req.url || '').slice((req.url || '').indexOf('?')) : '';
          const upRes = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${rawUuid}${qs}`);
          const txt = await upRes.text();
          res.writeHead(upRes.status, { 'Content-Type': upRes.headers.get('content-type') || 'application/json' });
          res.end(txt);
          return;
        }

        if (reqPath.startsWith('/textures/')) {
          const hash = reqPath.replace('/textures/', '').replace(/[^a-f0-9]/gi, '');
          const buf = this.textureCache.get(hash);
          if (!buf) {
            res.writeHead(404);
            res.end();
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': buf.length,
            'Cache-Control': 'public, max-age=300'
          });
          res.end(buf);
          return;
        }

        if (reqPath.endsWith('.json')) {
          const username = decodeURIComponent(reqPath.slice(1, -5));
          const profile = await this._resolvePlayerHdSkin(username);
          if (!profile) {
            res.writeHead(404);
            res.end();
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(profile));
          return;
        }

        res.writeHead(404);
        res.end();
      } catch (err) {
        res.writeHead(500);
        res.end();
      }
    };

    const tryListen = (port) =>
      new Promise((resolve, reject) => {
        const srv = http.createServer(requestHandler);
        srv.once('error', reject);
        srv.listen(port, '127.0.0.1', () => {
          srv.removeListener('error', reject);
          this.server = srv;
          this.port = srv.address().port;
          logger.info(`[HdSkinServer] Servidor CustomSkinAPI local activo en ${this.getBaseUrl()}`);
          resolve(this.getBaseUrl());
        });
      });

    try {
      return await tryListen(preferredPort);
    } catch (_) {
      return await tryListen(0);
    }
  }

  stop() {
    if (this.server) {
      try { this.server.close(); } catch (_) {}
      this.server = null;
      this.port = null;
    }
  }
}

let hdSkinServerInstance = null;
function getHdSkinServer() {
  if (!hdSkinServerInstance) {
    hdSkinServerInstance = new HdSkinServer();
  }
  return hdSkinServerInstance;
}

module.exports = {
  HdSkinServer,
  getHdSkinServer
};
