/**
 * ShubaCore - Live News & Announcements Feed Manager (Bloque ShubaCore Pro)
 * Developed by SHUBATECH
 *
 * Fetches real-time announcements, changelogs, and community alerts
 * directly from GitHub repositories (news.json or GitHub API).
 */

const fs = require('fs');
const path = require('path');
const { defaultLogger: logger } = require('../utils/logger');
const { getConfigManager } = require('../config/ConfigManager');

const NEWS_SOURCES = [
  'https://raw.githubusercontent.com/Landa6543/ShubaCore-Launcher/main/news.json',
  'https://raw.githubusercontent.com/Landa6543/ShubaCore-Mods/main/news.json'
];

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'shuba-126-release',
    tag: 'LANZAMIENTO',
    tag_en: 'RELEASE',
    badgeClass: 'badge-primary',
    title: '¡ShubaCore Pro v1.2.6 ya está disponible!',
    title_en: 'ShubaCore Pro v1.2.6 is now available!',
    date: '18 Dic 2026',
    date_en: 'Dec 18, 2026',
    author: 'SHUBATECH Core Team',
    summary: 'Actualización v1.2.6: Soporte nativo de Skins HD (128x128+) en Vanilla sin mods con modelo Alex/Steve, estabilidad en MC 26.3 / Java 25, mejoras en Perfil Social y botón Jugar fijo en modo ventana.',
    summary_en: 'Update v1.2.6: Native HD Skins (128x128+) in modless Vanilla with Alex/Steve model support, MC 26.3 / Java 25 stability, Social Profile fixes, and pinned Play button in windowed mode.',
    changelog: [
      'Nuevo apartado de Skins HD (128x128, 256x256, 512x512+) compatible con Vanilla sin mods, CustomSkinLoader y launchers HD',
      'Selección de modelo Delgado (Alex 3px) / Clásico (Steve 4px), botón eliminar y sobrescritura automática en Skins HD',
      'Compatibilidad y estabilidad completa para Minecraft 26.3 / Java 25',
      'Correcciones en foto personalizada de Mi Perfil Social, guardado de skins y botón JUGAR siempre visible en modo ventana'
    ],
    changelog_en: [
      'New HD Skins section (128x128, 256x256, 512x512+) compatible with modless Vanilla, CustomSkinLoader, and HD launchers',
      'Slim (Alex 3px) / Classic (Steve 4px) model support, delete button, and automatic overwrite for HD Skins',
      'Full compatibility and stability for Minecraft 26.3 / Java 25',
      'Fixes for custom Social Profile avatars, skin saving, and Play button always visible in windowed mode'
    ],
    link: 'https://github.com/Landa6543/ShubaCore-Launcher/releases/tag/v1.2.6'
  },
  {
    id: 'shuba-mods-catalog',
    tag: 'CATÁLOGO',
    tag_en: 'CATALOG',
    badgeClass: 'badge-success',
    title: 'Sincronizador y Mods Custom en GitHub Activos',
    title_en: 'GitHub Custom Mods & Sync Active',
    date: '18 Dic 2026',
    date_en: 'Dec 18, 2026',
    author: 'SHUBATECH',
    summary: 'Explora, instala y sube mods privados o modpacks directamente desde Modrinth, CurseForge y Landa6543/ShubaCore-Mods con copias de seguridad automáticas antes de actualizar.',
    summary_en: 'Browse, install, and upload private mods or modpacks directly from Modrinth, CurseForge, and Landa6543/ShubaCore-Mods with automatic backups before updating.',
    changelog: [
      'Catálogo unificado de Modrinth, CurseForge y repositorio privado ShubaCore-Mods',
      'Botones visibles de Backup (Snapshots) y auto-backup completo (mods, configs y mundos) antes de actualizar',
      'Tabla optimizada con recorte inteligente de autor y descripción'
    ],
    changelog_en: [
      'Unified catalog across Modrinth, CurseForge, and private ShubaCore-Mods repository',
      'Visible Backup (Snapshots) buttons and full auto-backup (mods, configs, and worlds) before updating',
      'Optimized mods table with clean author and description truncation'
    ],
    link: 'https://github.com/Landa6543/ShubaCore-Mods'
  }
];

class NewsManager {
  constructor() {
    this.configManager = getConfigManager();
    const rootPath = (typeof this.configManager?.getRootPath === 'function' ? this.configManager.getRootPath() : this.configManager?.configDir) || path.join(process.cwd(), '.shubacore-data');
    this.cacheDir = path.join(rootPath, 'cache');
    this.cacheFile = path.join(this.cacheDir, 'news-feed.json');
    this.cacheTtlMs = 10 * 60 * 1000; // 10 minutos
    this.cachedNews = null;
    this.lastFetched = 0;

    if (!fs.existsSync(this.cacheDir)) {
      try { fs.mkdirSync(this.cacheDir, { recursive: true }); } catch (_) {}
    }
  }

  /**
   * Obtiene la lista de noticias y anuncios en vivo
   */
  async fetchNews(force = false) {
    const now = Date.now();
    if (!force && this.cachedNews && (now - this.lastFetched < this.cacheTtlMs)) {
      return this.cachedNews;
    }

    // Intentar leer caché en disco
    if (!force && fs.existsSync(this.cacheFile)) {
      try {
        const diskCache = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
        if (diskCache.timestamp && (now - diskCache.timestamp < this.cacheTtlMs) && Array.isArray(diskCache.items)) {
          this.cachedNews = diskCache.items;
          this.lastFetched = diskCache.timestamp;
          return this.cachedNews;
        }
      } catch (_) {}
    }

    // Intentar consultar fuentes remotas
    for (const url of NEWS_SOURCES) {
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'SHUBATECH-ShubaCore-Launcher/1.1.0' },
          cache: 'no-cache'
        });

        if (res.ok) {
          const data = await res.json();
          const items = Array.isArray(data) ? data : (data.news || data.announcements || []);
          if (items.length > 0) {
            this.cachedNews = items;
            this.lastFetched = now;
            this._saveDiskCache(items);
            logger.info(`[NewsManager] ${items.length} anuncios cargados desde: ${url}`);
            return items;
          }
        }
      } catch (err) {
        logger.debug(`[NewsManager] No se pudo leer noticias desde ${url}: ${err.message}`);
      }
    }

    // Fallback: usar anuncios por defecto
    this.cachedNews = DEFAULT_ANNOUNCEMENTS;
    this.lastFetched = now;
    this._saveDiskCache(DEFAULT_ANNOUNCEMENTS);
    return DEFAULT_ANNOUNCEMENTS;
  }

  _saveDiskCache(items) {
    try {
      fs.writeFileSync(
        this.cacheFile,
        JSON.stringify({ timestamp: Date.now(), items }, null, 2),
        'utf8'
      );
    } catch (_) {}
  }
}

let newsManagerInstance = null;
function getNewsManager() {
  if (!newsManagerInstance) {
    newsManagerInstance = new NewsManager();
  }
  return newsManagerInstance;
}

module.exports = {
  NewsManager,
  getNewsManager,
  DEFAULT_ANNOUNCEMENTS
};
