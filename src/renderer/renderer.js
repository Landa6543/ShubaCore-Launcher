/**
 * ShubaCore - Native Desktop Renderer Script
 * Developed by SHUBATECH
 * Inspired by Modrinth App & Prism Launcher
 */

document.addEventListener('DOMContentLoaded', async () => {
  const api = window.shubaCoreAPI;

  // Inicialización de Internacionalización (i18n)
  if (window.i18n && typeof window.i18n.initI18n === 'function') {
    try {
      await window.i18n.initI18n();
    } catch (e) {
      console.warn('[i18n] Error inicializando en renderer.js:', e);
    }
  }

  // Helper seguro para manejo de rutas en renderer sin Node.js path
  const safePath = {
    join: (...parts) => parts.map((p, i) => i === 0 ? String(p || '').replace(/[\\/]+$/, '') : String(p || '').replace(/^[\\/]+|[\\/]+$/g, '')).filter(Boolean).join('/'),
    basename: (p) => String(p || '').split(/[\\/]/).pop() || ''
  };

  // Helper para resolver el nombre de usuario activo de Minecraft
  async function getActivePlayerUsername() {
    try {
      const sess = await api.auth?.getSavedSession?.().catch(() => null);
      if (sess) {
        if (sess.activeMode === 'shubacore' && sess.shubacoreAccount) {
          return sess.shubacoreAccount.inGameName || sess.shubacoreAccount.username;
        }
        if (sess.activeMode === 'microsoft' && sess.microsoftAccount) {
          return sess.microsoftAccount.username;
        }
        if (sess.activeMode === 'offline' && sess.offlineAccount) {
          return sess.offlineAccount.username;
        }
        if (sess.account?.name || sess.account?.username) {
          return sess.account.name || sess.account.username;
        }
        if (sess.shubacoreAccount?.inGameName || sess.shubacoreAccount?.username) {
          return sess.shubacoreAccount.inGameName || sess.shubacoreAccount.username;
        }
        if (sess.microsoftAccount?.username) {
          return sess.microsoftAccount.username;
        }
        if (sess.offlineAccount?.username) {
          return sess.offlineAccount.username;
        }
      }
    } catch (_) {}
    const offlineInput = document.getElementById('offline-username');
    if (offlineInput && offlineInput.value && offlineInput.value.trim()) {
      return offlineInput.value.trim();
    }
    return 'Jugador';
  }

  // Íconos oficiales de loaders (Modrinth tag/loader). Se descargan una vez, se guardan en localStorage
  // y, mientras no estén disponibles, se usan los SVG de respaldo definidos abajo.
  const LOADER_ICON_COLORS = { fabric: '#dbb69b', forge: '#959eef', neoforge: '#f99e6b', quilt: '#c796f9' };
  let officialLoaderSvgs = {};
  try { officialLoaderSvgs = JSON.parse(localStorage.getItem('shuba_loader_svgs_v1') || '{}') || {}; } catch (_) { officialLoaderSvgs = {}; }

  function officialLoaderSvg(key, size) {
    const raw = officialLoaderSvgs[key];
    if (!raw || typeof raw !== 'string' || !raw.includes('<svg')) return null;
    const color = LOADER_ICON_COLORS[key] || 'currentColor';
    const sized = raw.replace(/<svg\b([^>]*)>/i, (m, attrs) => {
      const clean = attrs.replace(/\s(width|height)="[^"]*"/gi, '');
      return `<svg${clean} width="${size}" height="${size}" class="loader-svg loader-svg-${key}" style="color:${color}">`;
    });
    return sized;
  }

  async function refreshOfficialLoaderIcons() {
    try {
      const res = await api.app?.getLoaderIcons?.();
      if (res && res.success && res.icons) {
        officialLoaderSvgs = res.icons;
        try { localStorage.setItem('shuba_loader_svgs_v1', JSON.stringify(res.icons)); } catch (_) {}
        // Reemplazar los íconos ya dibujados en pantalla
        document.querySelectorAll('.badge-loader-official').forEach((badge) => {
          const m = badge.className.match(/badge-loader-(neoforge|forge|fabric|quilt)\b/);
          const svgEl = badge.querySelector('svg');
          if (!m || !svgEl) return;
          const size = svgEl.getAttribute('width') || 14;
          const html = officialLoaderSvg(m[1], size);
          if (html) svgEl.outerHTML = html;
        });
      }
    } catch (_) {}
  }

  function getLoaderIcon(loader, size = 16) {
    const norm = String(loader || 'vanilla').toLowerCase().trim();
    const officialKey = norm.includes('neoforge') ? 'neoforge' : norm.includes('forge') ? 'forge' : norm.includes('fabric') ? 'fabric' : norm.includes('quilt') ? 'quilt' : null;
    if (officialKey) {
      const official = officialLoaderSvg(officialKey, size);
      if (official) return official;
    }
    if (norm.includes('bedrock')) {
      return `<img src="assets/block_bedrock.webp" width="${size}" height="${size}" class="loader-svg loader-svg-bedrock" alt="Bedrock" style="vertical-align: middle; image-rendering: pixelated; object-fit: contain;">`;
    }
    if (norm.includes('neoforge')) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" class="loader-svg loader-svg-neoforge" xmlns="http://www.w3.org/2000/svg"><path d="M4 6L11 11L16 6L21 11L28 6L26 21L16 28L6 21L4 6Z" fill="#EA580C"/><path d="M11 11L16 17L21 11L25 19L16 26L7 19L11 11Z" fill="#F97316"/><path d="M13 14L16 18L19 14L22 20L16 25L10 20L13 14Z" fill="#FFFFFF"/><path d="M16 22L14 19H18L16 22Z" fill="#1E293B"/><circle cx="12.5" cy="16.5" r="1.5" fill="#1E293B"/><circle cx="19.5" cy="16.5" r="1.5" fill="#1E293B"/></svg>`;
    }
    if (norm.includes('forge')) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" class="loader-svg loader-svg-forge" xmlns="http://www.w3.org/2000/svg"><path d="M5 7C5 5.9 5.9 5 7 5H25C26.1 5 27 5.9 27 7V11C27 12.1 26.1 13 25 13H23L22 17H24C25.1 17 26 17.9 26 19V21H6V19C6 17.9 6.9 17 8 17H10L9 13H7C5.9 13 5 12.1 5 11V7Z" fill="#3B82F6"/><path d="M8 8H24V10H8V8Z" fill="#93C5FD"/><path d="M11 13H21L20 17H12L11 13Z" fill="#2563EB"/><path d="M4 22C4 21.4 4.4 21 5 21H27C27.6 21 28 21.4 28 22V26C28 26.6 27.6 27 27 27H5C4.4 27 4 26.6 4 26V22Z" fill="#1D4ED8"/><path d="M14 11L17 7L19 11H14Z" fill="#F59E0B"/></svg>`;
    }
    if (norm.includes('fabric')) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" class="loader-svg loader-svg-fabric" xmlns="http://www.w3.org/2000/svg"><path d="M8 6C8 4.34 9.34 3 11 3H22C23.66 3 25 4.34 25 6V22C25 24.21 23.21 26 21 26H11C9.34 26 8 27.34 8 29H6V6C6 4.34 7.34 3 9 3H10" stroke="#D4B996" stroke-width="2" stroke-linecap="round"/><path d="M9 5H22C22.55 5 23 5.45 23 6V21C23 21.55 22.55 22 22 22H11C9.34 22 8 23.34 8 25V6C8 5.45 8.45 5 9 5Z" fill="#F5EBE6" stroke="#C8AC89" stroke-width="1.5"/><line x1="11" y1="9" x2="20" y2="9" stroke="#A88B68" stroke-width="1.5" stroke-linecap="round"/><line x1="11" y1="13" x2="18" y2="13" stroke="#A88B68" stroke-width="1.5" stroke-linecap="round"/><line x1="11" y1="17" x2="16" y2="17" stroke="#A88B68" stroke-width="1.5" stroke-linecap="round"/><path d="M26 4C23 7 20 12 18 19L17 23L21 22C23 18 25 11 26 4Z" fill="#EAB308" stroke="#CA8A04" stroke-width="1"/></svg>`;
    }
    if (norm.includes('quilt')) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" class="loader-svg loader-svg-quilt" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="3" width="9" height="9" transform="rotate(45 16 3)" fill="#A855F7"/><rect x="7" y="12" width="9" height="9" transform="rotate(45 7 12)" fill="#EC4899"/><rect x="25" y="12" width="9" height="9" transform="rotate(45 25 12)" fill="#D946EF"/><rect x="16" y="21" width="9" height="9" transform="rotate(45 16 21)" fill="#8B5CF6"/><circle cx="16" cy="16" r="3.5" fill="#FFFFFF"/></svg>`;
    }
    return `<img src="assets/block_grass.webp" width="${size}" height="${size}" class="loader-svg loader-svg-vanilla" alt="Vanilla" style="vertical-align: middle; image-rendering: pixelated; object-fit: contain;">`;
  }

  function getLoaderBadge(loader, size = 14) {
    const norm = String(loader || 'vanilla').toLowerCase().trim();
    let key = 'vanilla';
    let label = 'Vanilla';
    if (norm.includes('bedrock')) { key = 'bedrock'; label = 'Bedrock'; }
    else if (norm.includes('neoforge')) { key = 'neoforge'; label = 'NeoForge'; }
    else if (norm.includes('forge')) { key = 'forge'; label = 'Forge'; }
    else if (norm.includes('fabric')) { key = 'fabric'; label = 'Fabric'; }
    else if (norm.includes('quilt')) { key = 'quilt'; label = 'Quilt'; }
    return `<span class="badge-loader-official badge-loader-${key}">${getLoaderIcon(key, size)}<span>${label}</span></span>`;
  }
  window.getLoaderIcon = getLoaderIcon;
  window.getLoaderBadge = getLoaderBadge;
  setTimeout(refreshOfficialLoaderIcons, 1500);

  // =========================================================================
  // FUNCIONES AUXILIARES: TIEMPO JUGADO, FECHA Y LOADER BADGES OFICIALES
  // =========================================================================
  function formatPlaytime(seconds) {
    if (!seconds || isNaN(seconds)) return '0 min';
    const sec = parseInt(seconds, 10);
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins} min`;
  }

  function formatDatePretty(dateVal) {
    if (!dateVal) return 'Nunca';
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      if (isToday) {
        return `Hoy ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    } catch (_) {
      return String(dateVal);
    }
  }

  function resolveModEnvironment(mod) {
    if (!mod) return 'both';

    // 1. Verificación explícita de campos de Modrinth o metadatos de JAR
    const envVal = Array.isArray(mod.environment)
      ? mod.environment.map(e => String(e).toLowerCase())
      : [String(mod.environment || '').toLowerCase()];

    if (envVal.some(e => e.includes('server_only') || e.includes('dedicated_server_only') || e === 'server')) {
      return 'server';
    }
    if (envVal.some(e => e.includes('client_only') || e === 'client')) {
      return 'client';
    }

    const cSide = String(mod.clientSide || mod.client_side || '').toLowerCase();
    const sSide = String(mod.serverSide || mod.server_side || '').toLowerCase();
    if (cSide === 'unsupported' && (sSide === 'required' || sSide === 'optional')) {
      return 'server';
    }
    if (sSide === 'unsupported' && (cSide === 'required' || cSide === 'optional')) {
      return 'client';
    }

    // 2. Heurística avanzada por nombre, archivo, slug, modId y descripción
    const text = (
      (mod.displayName || '') + ' ' +
      (mod.fileName || '') + ' ' +
      (mod.name || '') + ' ' +
      (mod.title || '') + ' ' +
      (mod.slug || '') + ' ' +
      (mod.projectId || '') + ' ' +
      (mod.summary || '') + ' ' +
      (mod.description || '') + ' ' +
      (Array.isArray(mod.categories) ? mod.categories.join(' ') : '')
    ).toLowerCase();

    // Detección de Solo Servidor
    const serverPatterns = [
      /yung/i,
      /better\s*(dungeon|nether|fortress|mineshaft|temple|ocean|monument|stronghold|witch|bridge|desert|jungle)/i,
      /servercore/i,
      /ai-improvements|aiimprovements/i,
      /alltheleaks/i,
      /chunky|pregen/i,
      /dynmap|bluemap|pl3xmap|squaremap/i,
      /luckperms|permissionsex|ftbranks/i,
      /ledger|coreprotect|griefdefender|worldguard|flan/i,
      /worldedit|fastasyncworldedit|\bfawe\b/i,
      /geyser|floodgate|viaversion|viabackwards|viarewind/i,
      /discordsrv|chatbridge/i,
      /easyauth|simpleauth|authme|banhammer/i,
      /themis|grimac|vulcan|matrix-anticheat|anticheat/i,
      /clearlag|mobcap|entitylimiter|viewdistance|\bvmp\b|\bc2me\b/i,
      /netherportalfix|letmedespawn|lithostitched|packetfixer/i,
      /fastworkbench|fastfurnace/i,
      /\bcarpet\b|fabric-carpet/i,
      /\bspark\b|playeranalytics|\bservux\b|\brcon\b/i,
      /server\s*(side|only|utility|tools|performance|optimization|manager)/i,
      /dedicated\s*server/i,
      /only\s*on\s*(the\s*)?server/i
    ];
    if (serverPatterns.some(p => p.test(text))) {
      return 'server';
    }

    // Detección de Solo Cliente
    const clientPatterns = [
      /sodium|iris|rubidium|oculus|embeddium|entityculling|ferritecore|immediatelyfast|modernfix|krypton/i,
      /optifine|zoom|replaymod|customskinloader|appleskin|mousewheelie|controlling|smoothboot|dynamiclights/i,
      /shulkerboxtooltip|notenoughanimations|waveycapes|skinview|cloth-config|soundphysics|presencefootsteps/i,
      /xaero|journeymap|voxelmap|resourceloader|custommainmenu|darkloading|fancymenu|borderless/i,
      /\bneat\b|wthit|jade|\btoast\b|invtweaks|itemphysic|physicsmod|customcrosshair|fallingleaves/i,
      /betterf3|visuality|drippy|torohealth|modmenu/i,
      /client\s*(side|only|cosmetic|visual|hud|gui)/i,
      /only\s*on\s*(the\s*)?client/i
    ];
    if (clientPatterns.some(p => p.test(text))) {
      return 'client';
    }

    return 'both';
  }

  if (!api) {
    console.error('ShubaCore Preload API no está disponible.');
    return;
  }

  // Sincronización dinámica de versión desde package.json vía IPC
  try {
    api.updater.getVersion().then((realVer) => {
      if (realVer) {
        document.title = `ShubaCore Launcher v${realVer} - SHUBATECH`;
        const appTitleEl = document.querySelector('.app-title');
        if (appTitleEl) appTitleEl.textContent = `ShubaCore v${realVer}`;
        const sidebarBadgeEl = document.querySelector('.sidebar-brand-title-row .brand-badge');
        if (sidebarBadgeEl) sidebarBadgeEl.textContent = `v${realVer}`;
        const launcherVerEl = document.getElementById('launcher-current-version');
        if (launcherVerEl) launcherVerEl.textContent = `v${realVer}`;
        const splashVerEl = document.querySelector('.splash-version');
        if (splashVerEl) splashVerEl.textContent = `v${realVer}`;
      }
    }).catch(() => {});
  } catch (_) {}

  // =======================================================
  // REFERENCIAS DOM: VENTANA Y NAVEGACIÓN
  // =======================================================
  const btnMinimize = document.getElementById('btn-minimize');
  const btnMaximize = document.getElementById('btn-maximize');
  const btnClose = document.getElementById('btn-close');

  // Vistas Principales (8 Vistas)
  const tabViewProfiles = document.getElementById('tab-view-profiles');
  const tabViewCatalog = document.getElementById('tab-view-catalog');
  const tabViewMods = document.getElementById('tab-view-mods');
  const tabViewServers = document.getElementById('tab-view-servers');
  const tabViewScreenshots = document.getElementById('tab-view-screenshots');
  const tabViewSkins = document.getElementById('tab-view-skins');
  const tabViewSettings = document.getElementById('tab-view-settings');
  const tabViewConsole = document.getElementById('tab-view-console');

  const viewProfiles = document.getElementById('view-profiles');
  const viewCatalog = document.getElementById('view-catalog');
  const viewMods = document.getElementById('view-mods');
  const viewServers = document.getElementById('view-servers');
  const viewScreenshots = document.getElementById('view-screenshots');
  const viewSkins = document.getElementById('view-skins');
  const viewSettings = document.getElementById('view-settings');
  const viewConsole = document.getElementById('view-console');

  // Cuenta y Avatar Canvas
  const accountStatus = document.getElementById('account-status');
  const sidebarAvatarCanvas = document.getElementById('sidebar-avatar-canvas');
  const playerName = document.getElementById('player-name');
  const playerType = document.getElementById('account-status-badge') || document.getElementById('sidebar-account-badge') || document.getElementById('player-type');
  const sidebarAccountBadge = playerType;
  const playerUuid = document.getElementById('player-uuid');
  const playerAvatar = document.getElementById('player-avatar');

  // Modal de Gestión de Cuenta
  const modalAccountManager = document.getElementById('modal-account-manager');
  const btnCloseAccountModal = document.getElementById('btn-close-account-modal');
  const tabShubacore = document.getElementById('tab-shubacore');
  const tabPremium = document.getElementById('tab-premium');
  const tabOffline = document.getElementById('tab-offline');
  const formShubacore = document.getElementById('form-shubacore');
  const formPremium = document.getElementById('form-premium');
  const formOffline = document.getElementById('form-offline');

  // Elementos de Cuenta ShubaCore Network
  const shubacoreLoggedView = document.getElementById('shubacore-logged-view');
  const shubacoreGuestView = document.getElementById('shubacore-guest-view');
  const shubacoreAvatar = document.getElementById('shubacore-avatar');
  const shubacoreDisplayUsername = document.getElementById('shubacore-display-username');
  const shubacoreAccountBadge = document.getElementById('shubacore-account-badge');
  const shubacoreUserId = document.getElementById('shubacore-user-id');
  const shubacoreMsUnlinked = document.getElementById('shubacore-ms-unlinked');
  const shubacoreMsLinked = document.getElementById('shubacore-ms-linked');
  const shubacoreLinkedGamertag = document.getElementById('shubacore-linked-gamertag');
  const shubacoreCurrentOfflineName = document.getElementById('shubacore-current-offline-name');
  const inputShubacoreOfflineName = document.getElementById('input-shubacore-offline-name');
  const btnShubacoreSaveOfflineName = document.getElementById('btn-shubacore-save-offline-name');
  const shubacoreLaunchModeSelector = document.getElementById('shubacore-launch-mode-selector');
  const radioModeOffline = document.getElementById('radio-mode-offline');
  const radioModePremium = document.getElementById('radio-mode-premium');
  const btnShubacoreLinkMs = document.getElementById('btn-shubacore-link-ms');
  const btnShubacoreUnlinkMs = document.getElementById('btn-shubacore-unlink-ms');
  const btnShubacoreUseAccount = document.getElementById('btn-shubacore-use-account');
  const btnShubacoreLogout = document.getElementById('btn-shubacore-logout');
  const btnSubmodeLogin = document.getElementById('btn-submode-login');
  const btnSubmodeRegister = document.getElementById('btn-submode-register');
  const shubacoreUsernameInput = document.getElementById('shubacore-username-input');
  const shubacorePasswordInput = document.getElementById('shubacore-password-input');
  const shubacoreAuthAlert = document.getElementById('shubacore-auth-alert');
  const btnShubacoreSubmit = document.getElementById('btn-shubacore-submit');

  const inputOfflineUser = document.getElementById('offline-username');
  const btnLoginOffline = document.getElementById('btn-login-offline');
  const previewOfflineUuid = document.getElementById('preview-offline-uuid');
  const btnLoginMicrosoft = document.getElementById('btn-login-microsoft');

  // Tarjeta de Cuenta Microsoft Activa
  const msActiveAccountCard = document.getElementById('ms-active-account-card');
  const msActiveAvatarCanvas = document.getElementById('ms-active-avatar');
  const msActiveGamertag = document.getElementById('ms-active-gamertag');
  const msActiveUuid = document.getElementById('ms-active-uuid');
  const btnMsUseAccount = document.getElementById('btn-ms-use-account');
  const btnMsSwitchAccount = document.getElementById('btn-ms-switch-account');
  const btnMsLogout = document.getElementById('btn-ms-logout');
  const msLoginPrompt = document.getElementById('ms-login-prompt');

  // Modal de Microsoft Device Code
  const modalMsDeviceCode = document.getElementById('modal-ms-device-code');
  const btnCloseDeviceModal = document.getElementById('btn-close-device-modal');
  const msUserCodeBox = document.getElementById('ms-user-code-box');
  const btnCopyAndOpenLink = document.getElementById('btn-copy-and-open-link');
  const btnCopyLinkText = document.getElementById('btn-copy-link-text');
  const msStatusLabel = document.getElementById('ms-status-label');
  const btnCancelMsAuth = document.getElementById('btn-cancel-ms-auth');

  // Perfil Activo en Dock
  const activeProfileName = document.getElementById('active-profile-name');
  const activeProfileBadge = document.getElementById('active-profile-badge');
  const activeProfileMc = document.getElementById('active-profile-mc');
  const activeProfileLoaderVer = document.getElementById('active-profile-loader-ver');
  const activeProfileFolder = document.getElementById('active-profile-folder');

  // Dock de Lanzamiento
  const btnLaunch = document.getElementById('btn-launch');
  const btnLaunchText = document.getElementById('btn-launch-text');
  const btnStopSessions = document.getElementById('btn-stop-sessions');
  const dockLaunchProgress = document.getElementById('dock-launch-progress');
  const progressBar = document.getElementById('launch-progress-bar');
  const progressTaskLabel = document.getElementById('progress-task-label');
  const progressPercentLabel = document.getElementById('progress-percent-label');
  const launchBadge = document.getElementById('launch-badge');

  // Instancias / Perfiles
  const btnOpenCreateModal = document.getElementById('btn-open-create-modal');
  const btnCreateProfileTop = document.getElementById('btn-create-profile-top');
  const btnImportShubapack = document.getElementById('btn-import-shubapack');
  const profilesGrid = document.getElementById('profiles-grid');

  // Modal de Creación de Instancia
  const modalCreateProfile = document.getElementById('modal-create-profile');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnCancelModal = document.getElementById('btn-cancel-modal');
  const btnConfirmCreateProfile = document.getElementById('btn-confirm-create-profile');
  const inputProfileName = document.getElementById('input-profile-name');
  const selectProfileMc = document.getElementById('select-profile-mc');
  const selectProfileLoader = document.getElementById('select-profile-loader');
  const selectProfileLoaderVersion = document.getElementById('select-profile-loader-version');
  const loaderFetchingIndicator = document.getElementById('loader-fetching-indicator');
  const inputProfileRamMin = document.getElementById('input-profile-ram-min');
  const inputProfileRamMax = document.getElementById('input-profile-ram-max');
  const createProfileIconPreview = document.getElementById('create-profile-icon-preview');
  const btnSelectCreateIcon = document.getElementById('btn-select-create-icon');
  const btnResetCreateIcon = document.getElementById('btn-reset-create-icon');
  const inputCreateProfileIcon = document.getElementById('input-create-profile-icon');

  // Modal de Edición de Instancia
  const modalEditProfile = document.getElementById('modal-edit-profile');
  const btnCloseEditModal = document.getElementById('btn-close-edit-modal');
  const btnCancelEditModal = document.getElementById('btn-cancel-edit-modal');
  const btnConfirmEditProfile = document.getElementById('btn-confirm-edit-profile');
  const inputEditProfileId = document.getElementById('input-edit-profile-id');
  const inputEditProfileName = document.getElementById('input-edit-profile-name');
  const editProfileIconPreview = document.getElementById('edit-profile-icon-preview');
  const btnSelectEditIcon = document.getElementById('btn-select-edit-icon');
  const btnResetEditIcon = document.getElementById('btn-reset-edit-icon');
  const inputEditProfileIcon = document.getElementById('input-edit-profile-icon');
  const selectEditProfileMc = document.getElementById('select-edit-profile-mc');
  const selectEditProfileLoader = document.getElementById('select-edit-profile-loader');
  const selectEditProfileLoaderVersion = document.getElementById('select-edit-profile-loader-version');
  const inputEditProfileLoaderVer = document.getElementById('input-edit-profile-loader-ver');
  const editLoaderFetchingIndicator = document.getElementById('edit-loader-fetching-indicator');
  const selectEditProfileJava = document.getElementById('select-edit-profile-java');
  const editProfileCustomJavaGroup = document.getElementById('edit-profile-custom-java-group');
  const inputEditProfileCustomJava = document.getElementById('input-edit-profile-custom-java');
  const btnBrowseEditProfileJava = document.getElementById('btn-browse-edit-profile-java');
  const inputEditProfileRamMin = document.getElementById('input-edit-profile-ram-min');
  const inputEditProfileRamMax = document.getElementById('input-edit-profile-ram-max');

  // Explorador de Catálogo
  const catPills = document.querySelectorAll('.cat-pill');
  const inputModSearch = document.getElementById('input-mod-search');
  const btnSearchMods = document.getElementById('btn-search-mods');
  const selectModSource = document.getElementById('select-mod-source');
  const selectModSort = document.getElementById('select-mod-sort');
  const selectModCategory = document.getElementById('select-mod-category');
  const modsSearchResults = document.getElementById('mods-search-results');
  const resultsHeadline = document.getElementById('results-headline');
  const resultsSubhint = document.getElementById('results-subhint');
  const btnPrevPage = document.getElementById('btn-prev-page');
  const btnNextPage = document.getElementById('btn-next-page');
  const spanPageIndicator = document.getElementById('span-page-indicator');
  const pillCatGithub = document.getElementById('pill-cat-github');
  const btnRefreshGithubMods = document.getElementById('btn-refresh-github-mods');
  const btnConfigGithubRepo = document.getElementById('btn-config-github-repo');
  const btnUploadGithubMod = document.getElementById('btn-upload-github-mod');

  // Rediseño Catálogo: Cabecera Contextual, Chips y Controles Inteligentes
  const catalogInstanceContextBar = document.getElementById('catalog-instance-context-bar');
  const catalogContextIcon = document.getElementById('catalog-context-icon');
  const catalogContextTitle = document.getElementById('catalog-context-title');
  const catalogContextBadge = document.getElementById('catalog-context-badge');
  const btnCloseCatalogContext = document.getElementById('btn-close-catalog-context');
  const catalogActiveFilterChips = document.getElementById('catalog-active-filter-chips');
  const selectCatalogContentType = document.getElementById('select-catalog-content-type');
  const selectCatalogPlatform = document.getElementById('select-catalog-platform');
  const catalogResultsCount = document.getElementById('catalog-results-count');
  const btnToggleAdvancedFilters = document.getElementById('btn-toggle-advanced-filters');
  const catalogAdvancedFiltersPanel = document.getElementById('catalog-advanced-filters-panel');
  const selectCatalogLoader = document.getElementById('select-catalog-loader');
  const selectCatalogMcVersion = document.getElementById('select-catalog-mcversion');
  const selectCatalogEnvironment = document.getElementById('select-catalog-environment');
  const btnCatalogViewList = document.getElementById('btn-catalog-view-list');
  const btnCatalogViewGrid = document.getElementById('btn-catalog-view-grid');
  let catalogContextProfile = null;
  let catalogViewMode = 'list';

  // Gestor de Mods de Instancia & Actualizaciones
  const installedModsTitle = document.getElementById('installed-mods-title');
  const installedModsCount = document.getElementById('installed-mods-count');
  const installedModsInstanceName = document.getElementById('installed-mods-instance-name');
  const instanceContextIcon = document.getElementById('instance-context-icon');
  const instanceContextBadge = document.getElementById('instance-context-badge');
  const btnAddMoreMods = document.getElementById('btn-add-more-mods');
  const btnOpenModsFolder = document.getElementById('btn-open-mods-folder');
  const inputSearchInstalledMods = document.getElementById('input-search-installed-mods');
  const selectInstalledModsSort = document.getElementById('select-installed-mods-sort');
  const btnViewModeList = document.getElementById('btn-view-mode-list');
  const btnViewModeGrid = document.getElementById('btn-view-mode-grid');
  const btnRefreshInstalledMods = document.getElementById('btn-refresh-installed-mods');
  const btnCheckModUpdates = document.getElementById('btn-check-mod-updates');
  const btnUpdateAllMods = document.getElementById('btn-update-all-mods');
  const updatesAvailableCount = document.getElementById('updates-available-count');
  const btnInstallPerformancePack = document.getElementById('btn-install-performance-pack');
  const btnInstallModpack = document.getElementById('btn-install-modpack');
  const btnSyncCloudInstances = document.getElementById('btn-sync-cloud-instances');
  const btnPublishProfileMods = document.getElementById('btn-publish-profile-mods');
  const btnSyncProfileMods = document.getElementById('btn-sync-profile-mods');
  const modsInstalledList = document.getElementById('mods-installed-list');
  const installedModsTbody = document.getElementById('installed-mods-tbody');
  const installedModsEmptyState = document.getElementById('installed-mods-empty-state');
  const selectInstalledModsEnv = document.getElementById('select-installed-mods-env');
  const selectInstalledModsPlatform = document.getElementById('select-installed-mods-platform');
  const btnInstanceHeaderLaunch = document.getElementById('btn-instance-header-launch');

  if (btnInstanceHeaderLaunch) {
    btnInstanceHeaderLaunch.addEventListener('click', () => {
      if (btnLaunch) btnLaunch.click();
    });
  }

  if (selectInstalledModsEnv) {
    selectInstalledModsEnv.addEventListener('change', () => {
      renderFilteredInstalledMods();
    });
  }

  if (selectInstalledModsPlatform) {
    selectInstalledModsPlatform.addEventListener('change', () => {
      renderFilteredInstalledMods();
    });
  }

  // Subtab Data Packs navigation
  const subtabInstanceDataPacks = document.getElementById('subtab-instance-datapacks');
  const subpanelInstanceDataPacks = document.getElementById('subpanel-instance-datapacks');
  const btnOpenDataPacksFolder = document.getElementById('btn-open-datapacks-folder');
  const btnRefreshDataPacks = document.getElementById('btn-refresh-datapacks');

  if (btnOpenDataPacksFolder) {
    btnOpenDataPacksFolder.addEventListener('click', async () => {
      if (currentActiveProfile?.instancePath) {
        const dpDir = safePath.join(currentActiveProfile.instancePath, 'datapacks');
        await api.system?.openPath(dpDir).catch(() => {});
      }
    });
  }

  if (btnRefreshDataPacks) {
    btnRefreshDataPacks.addEventListener('click', () => {
      if (typeof loadInstalledDataPacks === 'function') {
        loadInstalledDataPacks();
      }
    });
  }

  let activeAvailableUpdates = [];
  let currentInstalledModsList = [];
  let currentModsViewMode = 'list';

  // Modal Lightbox
  const imageLightbox = document.getElementById('image-lightbox');
  const lightboxImage = document.getElementById('lightbox-image');
  const btnCloseLightbox = document.getElementById('btn-close-lightbox');

  // Modal de Detalle de Proyecto y Selector de Versiones (5 Pestañas Estilo CurseForge)
  const modalModDetail = document.getElementById('modal-mod-detail');
  const detailModIcon = document.getElementById('detail-mod-icon');
  const detailModTitle = document.getElementById('detail-mod-title');
  const detailModBadge = document.getElementById('detail-mod-badge');
  const detailModAuthor = document.getElementById('detail-mod-author');
  const detailModDownloads = document.getElementById('detail-mod-downloads');
  const detailModSummary = document.getElementById('detail-mod-summary');
  const detailModBody = document.getElementById('detail-mod-body');
  const btnDetailInstallTop = document.getElementById('btn-detail-install-top');
  const detailInstallTopLabel = document.getElementById('detail-install-top-label');
  const tabDetailSummary = document.getElementById('tab-detail-summary');
  const tabDetailContent = document.getElementById('tab-detail-content');
  const tabDetailChangelog = document.getElementById('tab-detail-changelog');
  const tabDetailGallery = document.getElementById('tab-detail-gallery');
  const tabDetailVersions = document.getElementById('tab-detail-versions');
  const tabDetailDesc = document.getElementById('tab-detail-desc');
  const panelDetailSummary = document.getElementById('panel-detail-summary');
  const panelDetailContent = document.getElementById('panel-detail-content');
  const panelDetailChangelog = document.getElementById('panel-detail-changelog');
  const panelDetailGallery = document.getElementById('panel-detail-gallery');
  const panelDetailVersions = document.getElementById('panel-detail-versions');
  const panelDetailDesc = document.getElementById('panel-detail-desc');
  const detailGalleryContainer = document.getElementById('detail-gallery-container');
  const detailGalleryGrid = document.getElementById('detail-gallery-grid');
  const detailGalleryScroll = document.getElementById('detail-gallery-scroll');
  const detailGalleryCount = document.getElementById('detail-gallery-count');
  const detailDependenciesList = document.getElementById('detail-dependencies-list');
  const detailDependenciesCount = document.getElementById('detail-dependencies-count');
  const detailChangelogsList = document.getElementById('detail-changelogs-list');
  const detailVersionsList = document.getElementById('detail-versions-list');
  const detailVersionsCount = document.getElementById('detail-versions-count');
  const detailCompatBadge = document.getElementById('detail-compat-badge');
  const selectDetailChannel = document.getElementById('select-detail-channel');
  const btnCloseModDetail = document.getElementById('btn-close-mod-detail');
  const btnDismissModDetail = document.getElementById('btn-dismiss-mod-detail');
  const btnOpenModWeb = document.getElementById('btn-open-mod-web');
  let currentProjectDetail = null;

  // Modales de GitHub Mods y Sincronización en la Nube
  const modalGithubRepo = document.getElementById('modal-github-repo');
  const btnCloseGhRepoModal = document.getElementById('btn-close-gh-repo-modal');
  const btnCancelGhRepo = document.getElementById('btn-cancel-gh-repo');
  const btnSaveGhRepo = document.getElementById('btn-save-gh-repo');
  const inputGhRepoOwner = document.getElementById('input-gh-repo-owner');
  const inputGhRepoName = document.getElementById('input-gh-repo-name');
  const inputGhCustomToken = document.getElementById('input-gh-custom-token');

  const modalPublishProfile = document.getElementById('modal-publish-profile');
  const btnClosePublishModal = document.getElementById('btn-close-publish-modal');
  const btnCancelPublishProfile = document.getElementById('btn-cancel-publish-profile');
  const btnConfirmPublishProfile = document.getElementById('btn-confirm-publish-profile');
  const publishProfileTargetName = document.getElementById('publish-profile-target-name');
  const publishProfileModCount = document.getElementById('publish-profile-mod-count');
  const publishProfileTargetMeta = document.getElementById('publish-profile-target-meta');
  const checkPublishIncludeConfigs = document.getElementById('check-publish-include-configs');
  const publishSuccessBox = document.getElementById('publish-success-box');
  const inputPublishShareCode = document.getElementById('input-publish-share-code');
  const btnCopyShareCode = document.getElementById('btn-copy-share-code');
  const publishStatusText = document.getElementById('publish-status-text');
  let currentPublishTargetProfileId = null;

  const modalSyncProfile = document.getElementById('modal-sync-profile');
  const btnCloseSyncModal = document.getElementById('btn-close-sync-modal');
  const btnDismissSyncModal = document.getElementById('btn-dismiss-sync-modal');
  const syncTargetInstanceName = document.getElementById('sync-target-instance-name');
  const btnRefreshSharedList = document.getElementById('btn-refresh-shared-list');
  const sharedProfilesList = document.getElementById('shared-profiles-list');
  const syncProgressBox = document.getElementById('sync-progress-box');
  const syncProgressLabel = document.getElementById('sync-progress-label');
  const syncProgressPct = document.getElementById('sync-progress-pct');
  const syncProgressBar = document.getElementById('sync-progress-bar');
  let currentSyncTargetProfileId = null;

  // Vestidor de Skins 2D
  const vestidorFaceCanvas = document.getElementById('vestidor-face-canvas');
  const vestidorBodyCanvas = document.getElementById('vestidor-body-canvas');
  const skinPreviewLabel = document.getElementById('skin-preview-label');
  const skinModalUsername = document.getElementById('skin-modal-username');
  const skinAppliedStatus = document.getElementById('skin-applied-status');
  const inputMojangSkinClone = document.getElementById('input-mojang-skin-clone');
  const btnPreviewMojangSkin = document.getElementById('btn-preview-mojang-skin');
  const inputLocalSkinPath = document.getElementById('input-local-skin-path');
  const btnSelectLocalSkin = document.getElementById('btn-select-local-skin');
  const btnSaveSkin = document.getElementById('btn-save-skin');
  const btnRemoveSkin = document.getElementById('btn-remove-skin');

  // Java & Ajustes
  const btnScanJava = document.getElementById('btn-scan-java');
  const javaRuntimesList = document.getElementById('java-runtimes-list');
  const selectGlobalJava = document.getElementById('select-global-java');
  const btnInstallJava25 = document.getElementById('btn-install-java-25');
  const btnInstallJava21 = document.getElementById('btn-install-java-21');
  const btnInstallJava17 = document.getElementById('btn-install-java-17');
  const btnInstallJava8 = document.getElementById('btn-install-java-8');
  const javaInstallStatusBox = document.getElementById('java-install-status-box');
  const javaInstallProgressBar = document.getElementById('java-install-progress-bar');
  const javaInstallStatusText = document.getElementById('java-install-status-text');
  const inputMinRam = document.getElementById('input-min-ram');
  const inputMaxRam = document.getElementById('input-max-ram');
  const selectLaunchBehavior = document.getElementById('select-launch-behavior');
  const checkCloseOnLaunch = document.getElementById('check-close-on-launch');
  const checkDiscordRpc = document.getElementById('check-discord-rpc');
  const inputInstancePath = document.getElementById('input-instance-path');
  const btnBrowseInstance = document.getElementById('btn-browse-instance');
  const inputCustomJava = document.getElementById('input-custom-java');
  const btnBrowseJava = document.getElementById('btn-browse-java');

  // Auto-Actualizador del Launcher
  const launcherCurrentVersion = document.getElementById('launcher-current-version');
  const btnCheckLauncherUpdates = document.getElementById('btn-check-launcher-updates');
  const launcherUpdateStatus = document.getElementById('launcher-update-status');
  const launcherUpdateStatusText = document.getElementById('launcher-update-status-text');
  const launcherUpdateBanner = document.getElementById('launcher-update-banner');
  const updateBannerVersion = document.getElementById('update-banner-version');
  const updateBannerDesc = document.getElementById('update-banner-desc');
  const updateBannerProgressWrap = document.getElementById('update-banner-progress-wrap');
  const updateBannerProgressBar = document.getElementById('update-banner-progress-bar');
  const btnInstallLauncherUpdate = document.getElementById('btn-install-launcher-update');
  const btnDismissUpdateBanner = document.getElementById('btn-dismiss-update-banner');

  // Consola
  const btnDetectJava = document.getElementById('btn-detect-java');
  const btnClearConsole = document.getElementById('btn-clear-console');
  const inputFilterConsoleLogs = document.getElementById('input-filter-console-logs');
  const btnCopyConsoleLogs = document.getElementById('btn-copy-console-logs');
  const btnOpenLatestLog = document.getElementById('btn-open-latest-log');
  const btnOpenLogsFolder = document.getElementById('btn-open-logs-folder');
  const jvmVersionDisplay = document.getElementById('jvm-version-display');
  const jvmGcDisplay = document.getElementById('jvm-gc-display');
  const jvmArchDisplay = document.getElementById('jvm-arch-display');
  const jvmFlagsCode = document.getElementById('jvm-flags-code');
  const consoleStream = document.getElementById('console-stream');

  // Estado en Memoria
  let currentActiveProfile = null;
  let profilesCache = [];
  let currentJavaVersion = 21;
  let currentContentType = 'mods';
  let currentContentPage = 1;
  const contentPageSize = 36;
  let totalContentCount = 0;
  let totalContentPages = 1;
  let pendingSkinData = null;
  let allCachedMcVersions = [];

  // =======================================================
  // CONTROLES DE VENTANA
  // =======================================================
  btnMinimize.addEventListener('click', () => api.system.minimize());
  btnMaximize.addEventListener('click', () => api.system.maximize());
  btnClose.addEventListener('click', () => api.system.close());

  // Diálogo nativo universal de confirmación (utiliza Electron showMessageBox para evitar bloqueos)
  async function showConfirmDialog(message, title = 'Confirmar acción', confirmText = 'Eliminar', cancelText = 'Cancelar') {
    try {
      if (api.dialog && typeof api.dialog.confirm === 'function') {
        return await api.dialog.confirm({ message, title, confirmText, cancelText });
      }
    } catch (_) {}
    return window.confirm(message);
  }

  // =======================================================
  // RENDERIZADO DE SKIN EN CANVAS (CARA Y CUERPO 2D NATIVOS)
  // =======================================================
  const DEFAULT_STEVE_SKIN_URL = 'https://mc-heads.net/skin/Steve';

  function renderSkinFaceToCanvas(imageSource, targetCanvas, options = {}) {
    if (!targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    const src = (imageSource && typeof imageSource === 'string' && imageSource.trim())
      ? imageSource.trim().replace(/^http:\/\/textures\.minecraft\.net/, 'https://textures.minecraft.net')
      : DEFAULT_STEVE_SKIN_URL;

    const isCustomAvatar = Boolean(options?.isCustomAvatar) || /^data:image\/(jpeg|jpg|webp|gif)/i.test(src);

    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('file:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      const w = targetCanvas.width;
      const h = targetCanvas.height;
      // Si es una skin de Minecraft (64x64, 64x32 o HD 128x128+) y NO es foto personalizada, recortar la cara y overlay
      const isMinecraftSkin = !isCustomAvatar && img.width >= 64 && img.width % 64 === 0 && (img.height === img.width || img.height * 2 === img.width);
      if (isMinecraftSkin) {
        const k = img.width / 64;
        ctx.imageSmoothingEnabled = k > 1;
        // 1. Capa base cara (8*k, 8*k, 8*k, 8*k) -> todo el canvas
        ctx.drawImage(img, 8 * k, 8 * k, 8 * k, 8 * k, 0, 0, w, h);
        // 2. Capa superior pelo/overlay (40*k, 8*k, 8*k, 8*k) -> todo el canvas
        ctx.drawImage(img, 40 * k, 8 * k, 8 * k, 8 * k, 0, 0, w, h);
      } else {
        // Es un avatar / foto personalizada: renderizado completo y suave
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, w, h);
      }
    };
    img.onerror = () => {
      if (src !== DEFAULT_STEVE_SKIN_URL) {
        renderSkinFaceToCanvas(DEFAULT_STEVE_SKIN_URL, targetCanvas);
      }
    };
    img.src = src;
  }

  function renderSkinBodyToCanvas(imageSource, targetCanvas) {
    if (!targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    const src = (imageSource && typeof imageSource === 'string' && imageSource.trim())
      ? imageSource.trim().replace(/^http:\/\/textures\.minecraft\.net/, 'https://textures.minecraft.net')
      : DEFAULT_STEVE_SKIN_URL;

    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('file:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

      const is64x64 = img.height >= img.width;
      const k = img.width >= 64 ? (img.width / 64) : 1;
      const s = targetCanvas.width / 16; // Con width=160 -> s=10

      // 1. Cabeza Base y Overlay: (8,8,8,8) y (40,8,8,8) en (4*s, 0, 8*s, 8*s)
      ctx.drawImage(img, 8 * k, 8 * k, 8 * k, 8 * k, 4 * s, 0, 8 * s, 8 * s);
      ctx.drawImage(img, 40 * k, 8 * k, 8 * k, 8 * k, 4 * s, 0, 8 * s, 8 * s);

      // 2. Torso Base y Overlay: (20,20,8,12) y (20,36,8,12) en (4*s, 8*s, 8*s, 12*s)
      ctx.drawImage(img, 20 * k, 20 * k, 8 * k, 12 * k, 4 * s, 8 * s, 8 * s, 12 * s);
      if (is64x64) {
        ctx.drawImage(img, 20 * k, 36 * k, 8 * k, 12 * k, 4 * s, 8 * s, 8 * s, 12 * s);
      }

      // 3. Brazo Derecho (A la izquierda en vista frontal): (44,20,4,12) y (44,36,4,12) en (0, 8*s, 4*s, 12*s)
      ctx.drawImage(img, 44 * k, 20 * k, 4 * k, 12 * k, 0, 8 * s, 4 * s, 12 * s);
      if (is64x64) {
        ctx.drawImage(img, 44 * k, 36 * k, 4 * k, 12 * k, 0, 8 * s, 4 * s, 12 * s);
      }

      // 4. Brazo Izquierdo (A la derecha en vista frontal):
      if (is64x64) {
        // Base (36,52,4,12) y Overlay (52,52,4,12) en (12*s, 8*s, 4*s, 12*s)
        ctx.drawImage(img, 36 * k, 52 * k, 4 * k, 12 * k, 12 * s, 8 * s, 4 * s, 12 * s);
        ctx.drawImage(img, 52 * k, 52 * k, 4 * k, 12 * k, 12 * s, 8 * s, 4 * s, 12 * s);
      } else {
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(img, 44, 20, 4, 12, -(16 * s), 8 * s, 4 * s, 12 * s);
        ctx.restore();
      }

      // 5. Pierna Derecha (A la izquierda en vista frontal): (4,20,4,12) y (4,36,4,12) en (4*s, 20*s, 4*s, 12*s)
      ctx.drawImage(img, 4, 20, 4, 12, 4 * s, 20 * s, 4 * s, 12 * s);
      if (is64x64) {
        ctx.drawImage(img, 4, 36, 4, 12, 4 * s, 20 * s, 4 * s, 12 * s);
      }

      // 6. Pierna Izquierda (A la derecha en vista frontal):
      if (is64x64) {
        // Base (20,52,4,12) y Overlay (4,52,4,12) en (8*s, 20*s, 4*s, 12*s)
        ctx.drawImage(img, 20, 52, 4, 12, 8 * s, 20 * s, 4 * s, 12 * s);
        ctx.drawImage(img, 4, 52, 4, 12, 8 * s, 20 * s, 4 * s, 12 * s);
      } else {
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(img, 4, 20, 4, 12, -(12 * s), 20 * s, 4 * s, 12 * s);
        ctx.restore();
      }
    };
    img.onerror = () => {
      if (src !== DEFAULT_STEVE_SKIN_URL) {
        renderSkinBodyToCanvas(DEFAULT_STEVE_SKIN_URL, targetCanvas);
      }
    };
    img.src = src;
  }

  // =======================================================
  // NAVEGACIÓN DE VISTAS (8 VISTAS DE ESCRITORIO)
  // =======================================================
  const navItems = [
    { btn: tabViewProfiles, view: viewProfiles, name: 'profiles', id: 'view-profiles' },
    { btn: tabViewCatalog, view: viewCatalog, name: 'catalog', id: 'view-catalog' },
    { btn: tabViewMods, view: viewMods, name: 'mods', id: 'view-mods' },
    { btn: tabViewServers, view: viewServers, name: 'servers', id: 'view-servers' },
    { btn: document.getElementById('tab-view-friends'), view: document.getElementById('view-friends'), name: 'friends', id: 'view-friends' },
    { btn: document.getElementById('tab-view-badges'), view: document.getElementById('view-badges'), name: 'badges', id: 'view-badges' },
    { btn: tabViewScreenshots, view: viewScreenshots, name: 'screenshots', id: 'view-screenshots' },
    { btn: tabViewSkins, view: viewSkins, name: 'skins', id: 'view-skins' },
    { btn: document.getElementById('tab-view-controller'), view: document.getElementById('view-controller'), name: 'controller', id: 'view-controller' },
    { btn: tabViewSettings, view: viewSettings, name: 'settings', id: 'view-settings' },
    { btn: tabViewConsole, view: viewConsole, name: 'console', id: 'view-console' }
  ];

  /**
   * REESCRITURA A PRUEBA DE FALLOS DE NAVEGACIÓN (switchTab / navigateTo)
   * Flujo estricto:
   * 1. Ocultar TODAS las vistas primero (removiendo .active y forzando display: none).
   * 2. Identificar el contenedor destino (ej. #view-console). Si no existe, console.error y salir sin fallar.
   * 3. Añadir la clase .active y forzar display: flex / block al contenedor destino.
   * 4. Ejecutar la lógica de inicialización en bloques try...catch independientes.
   */
  function switchTab(rawTarget) {
    if (!rawTarget) rawTarget = 'view-profiles';
    let targetId = String(rawTarget).trim();
    if (targetId.startsWith('#')) targetId = targetId.slice(1);

    // Normalizar a formato id de vista: 'view-xxx'
    if (targetId.startsWith('tab-view-')) targetId = targetId.replace('tab-view-', 'view-');
    if (targetId.startsWith('tab-')) targetId = targetId.replace('tab-', 'view-');
    if (targetId === 'instances' || targetId === 'profiles') targetId = 'view-profiles';
    else if (targetId === 'instance-content' || targetId === 'mods') targetId = 'view-mods';
    else if (!targetId.startsWith('view-')) targetId = 'view-' + targetId;

    if (targetId === 'view-instances') targetId = 'view-profiles';
    if (targetId === 'view-instance-content') targetId = 'view-mods';

    let viewName = targetId.replace('view-', '');
    if (viewName === 'instances') viewName = 'profiles';
    if (viewName === 'instance-content') viewName = 'mods';

    // 1. Ocultar TODAS las vistas primero (removiendo .active y forzando display: none)
    const allViews = document.querySelectorAll('.view-panel, .view-container, [id^="view-"]');
    allViews.forEach((viewEl) => {
      viewEl.classList.remove('active');
      viewEl.classList.add('hidden');
      viewEl.style.setProperty('display', 'none', 'important');
    });

    // Deseleccionar botones del sidebar
    const allNavBtns = document.querySelectorAll('.sidebar-nav .nav-item');
    allNavBtns.forEach((btn) => btn.classList.remove('active'));

    // 2. Identificar el contenedor destino en el DOM. Si no existe, advertir y restaurar vista principal
    let destContainer = document.getElementById(targetId);
    if (!destContainer && targetId === 'view-badges') {
      const mainArea = document.querySelector('.main-content');
      if (mainArea) {
        const sec = document.createElement('section');
        sec.id = 'view-badges';
        sec.className = 'view-panel view-container hidden';
        sec.style.setProperty('display', 'none', 'important');
        sec.innerHTML = `
          <div class="view-toolbar">
            <div>
              <h2 class="view-title" style="display: flex; align-items: center; gap: 8px;">
                <span>🏆</span>
                <span>ShubaBadges · Logros y Medallas de Progreso</span>
              </h2>
              <p class="view-subtitle">Hitos reales por horas jugadas (5h, 50h, 500h), modpacks titánicos, cooperación comunitaria y antigüedad en ShubaCore Network.</p>
            </div>
            <div class="toolbar-actions" style="display: flex; align-items: center; gap: 8px;">
              <button id="btn-refresh-badges" class="btn btn-secondary btn-small" title="Actualizar progreso y medallas">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
                <span>Refrescar</span>
              </button>
            </div>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 20px;">
            <div style="background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 14px 18px; display: flex; align-items: center; gap: 14px;">
              <div style="font-size: 26px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: rgba(245, 158, 11, 0.12); border-radius: 10px; border: 1px solid rgba(245, 158, 11, 0.3);">🏆</div>
              <div>
                <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Logros Desbloqueados</div>
                <div id="badges-unlocked-count" style="font-size: 20px; font-weight: 800; color: #f59e0b;">0 / 0</div>
              </div>
            </div>
            <div style="background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 14px 18px; display: flex; align-items: center; gap: 14px;">
              <div style="font-size: 26px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: rgba(16, 185, 129, 0.12); border-radius: 10px; border: 1px solid rgba(16, 185, 129, 0.3);">⏱️</div>
              <div>
                <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Tiempo Total Jugado</div>
                <div id="badges-total-playtime" style="font-size: 20px; font-weight: 800; color: #10b981;">0 hrs</div>
              </div>
            </div>
            <div style="background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 14px 18px; display: flex; align-items: center; gap: 14px;">
              <div id="badges-seniority-icon" style="font-size: 26px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: rgba(139, 92, 246, 0.12); border-radius: 10px; border: 1px solid rgba(139, 92, 246, 0.3);">🌱</div>
              <div>
                <div style="font-size: 11px; color: var(--text-dim); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Antigüedad ShubaCore</div>
                <div id="badges-seniority-title" style="font-size: 13.5px; font-weight: 700; color: #a78bfa;">Brote Recién Nacido</div>
              </div>
            </div>
          </div>
          <div style="flex: 1; overflow-y: auto; padding-right: 4px;">
            <div id="shuba-badges-view-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 12px; padding-bottom: 24px;"></div>
          </div>
        `;
        mainArea.appendChild(sec);
        destContainer = sec;
      }
    }
    if (!destContainer) {
      console.warn(`[switchTab] El contenedor destino "#${targetId}" no existe en el DOM. Restaurando vista principal.`);
      const fallback = document.getElementById('view-profiles');
      if (fallback) {
        fallback.classList.remove('hidden');
        fallback.classList.add('active');
        fallback.style.setProperty('display', 'flex', 'important');
        const fallbackBtn = document.getElementById('tab-view-profiles');
        if (fallbackBtn) fallbackBtn.classList.add('active');
      }
      return;
    }

    // 3. Añadir la clase .active y forzar display: flex al contenedor destino
    destContainer.classList.remove('hidden');
    destContainer.classList.add('active');
    destContainer.style.setProperty('display', 'flex', 'important');

    // Iluminar botón correspondiente en el menú lateral
    const matchingBtn = document.getElementById(`tab-${targetId}`) ||
                        document.querySelector(`.sidebar-nav .nav-item[data-view="${viewName}"]`) ||
                        document.querySelector(`.sidebar-nav .nav-item[data-view="${targetId}"]`);
    if (matchingBtn) {
      matchingBtn.classList.add('active');
    }

    // 4. Ejecutar la lógica de inicialización en bloques try...catch completamente aislados
    try {
      if (viewName === 'profiles') {
        try { loadProfiles(); } catch (e) { console.warn('[switchTab] Error en loadProfiles:', e); }
      } else if (viewName === 'catalog') {
        try {
          if (modsSearchResults) {
            modsSearchResults.className = (catalogViewMode === 'grid') ? 'catalog-grid' : 'catalog-list-view';
          }
          const activeProf = catalogContextProfile || currentActiveProfile;
          if (typeof syncCatalogUIForProfile === 'function') syncCatalogUIForProfile(activeProf);
          if (typeof updateCatalogContextBar === 'function') updateCatalogContextBar();
          const hasProfileChanged = lastCatalogActiveProfileRef && activeProf && (lastCatalogActiveProfileRef.id !== activeProf.id);
          if (hasProfileChanged || (!inputModSearch.value.trim() && (!modsSearchResults || modsSearchResults.children.length <= 1))) {
            performModSearch();
          } else if (typeof syncCatalogInstalledStatus === 'function') {
            syncCatalogInstalledStatus();
          }
        } catch (e) { console.warn('[switchTab] Error en performModSearch/syncCatalogInstalledStatus:', e); }
      } else if (viewName === 'mods') {
        try {
          switchInstanceSubtab(currentInstanceSubtab || 'mods');
        } catch (e) {
          console.warn('[switchTab] Error en switchInstanceSubtab:', e);
          try { loadInstalledMods(); } catch (_) {}
        }
      } else if (viewName === 'servers') {
        try { loadDedicatedServers(); } catch (e) { console.warn('[switchTab] Error en loadDedicatedServers:', e); }
      } else if (viewName === 'friends') {
        try { loadFriendsView(); } catch (e) { console.warn('[switchTab] Error en loadFriendsView:', e); }
      } else if (viewName === 'badges') {
        try { loadBadgesView(); } catch (e) { console.warn('[switchTab] Error en loadBadgesView:', e); }
      } else if (viewName === 'screenshots') {
        try { loadScreenshotsInstancesFilter(); } catch (e) { console.warn('[switchTab] Error en filtro capturas:', e); }
        try { loadScreenshotsGallery(); } catch (e) { console.warn('[switchTab] Error en loadScreenshotsGallery:', e); }
      } else if (viewName === 'skins') {
        try { renderDefaultSkinsGrid(); renderUserSavedSkinsGrid(); } catch (_) {}
        requestAnimationFrame(() => {
          try {
            if (!skinViewer3D) {
              initSkinViewer3D();
            } else {
              skinViewer3D.setSize(300, 440);
            }
            if (!lastLoadedSkinUrl) {
              loadSkinIn3DViewer(DEFAULT_SKINS[0] ? DEFAULT_SKINS[0].dataUrl : 'https://mc-heads.net/skin/Steve');
            }
          } catch (e) {
            console.warn('[switchTab] Error en initSkinViewer3D:', e);
          }
        });
      } else if (viewName === 'controller') {
        try { if (typeof loadControllerView === 'function') loadControllerView(); } catch (e) { console.warn('[switchTab] Error en loadControllerView:', e); }
      } else if (viewName === 'settings') {
        try { renderJavaRuntimes(); } catch (e) { console.warn('[switchTab] Error en renderJavaRuntimes:', e); }
      } else if (viewName === 'console') {
        try { refreshJvmFlags(); } catch (e) { console.warn('[switchTab] Error en refreshJvmFlags:', e); }
        if (api.launcher && api.launcher.getRecentLogs) {
          api.launcher.getRecentLogs().then((logs) => {
            if (Array.isArray(logs) && logs.length > 0 && consoleLogBuffer.length === 0) {
              appendLogBatch(logs, 'game');
            }
          }).catch(() => {});
        }
      }
    } catch (tabInitErr) {
      console.error(`[switchTab] Excepción aislada en la inicialización de "${targetId}":`, tabInitErr);
    }

    // Informar visibilidad de la consola al backend
    if (api.launcher && api.launcher.setConsoleVisibility) {
      try { api.launcher.setConsoleVisibility(viewName === 'console'); } catch (_) {}
    }

    if (api.discord && api.discord.updateView) {
      try { api.discord.updateView(viewName); } catch (_) {}
    }
  }

  // Compatibilidad universal con navegación por nombre o alias
  const switchMainView = switchTab;
  window.switchTab = switchMainView;
  window.switchMainView = switchMainView;
  window.navigateTo = switchMainView;

  navItems.forEach(({ btn, name }) => {
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        switchTab(name);
      });
    }
  });

  // Delegación de clics en la barra lateral para capturar clics en iconos y texto sin fallar
  const sidebarNavContainer = document.querySelector('.sidebar-nav');
  if (sidebarNavContainer) {
    sidebarNavContainer.addEventListener('click', (e) => {
      const itemBtn = e.target.closest('.nav-item');
      if (itemBtn) {
        const targetView = itemBtn.getAttribute('data-view') || itemBtn.id;
        switchTab(targetView);
      }
    });
  }

  // Establecer vista inicial limpia en Mis Instancias (oculta rigurosamente todas las demás vistas)
  switchTab('profiles');

  // =======================================================
  // GESTOR DE CUENTAS (SHUBACORE, MICROSOFT Y OFFLINE)
  // =======================================================
  function switchAccountModalTab(tab) {
    if (tabShubacore) tabShubacore.classList.remove('active');
    if (tabPremium) tabPremium.classList.remove('active');
    if (tabOffline) tabOffline.classList.remove('active');
    if (formShubacore) formShubacore.classList.remove('active');
    if (formPremium) formPremium.classList.remove('active');
    if (formOffline) formOffline.classList.remove('active');

    if (tab === 'premium') {
      if (tabPremium) tabPremium.classList.add('active');
      if (formPremium) formPremium.classList.add('active');
      refreshMicrosoftAccountState();
    } else if (tab === 'offline') {
      if (tabOffline) tabOffline.classList.add('active');
      if (formOffline) formOffline.classList.add('active');
    } else {
      if (tabShubacore) tabShubacore.classList.add('active');
      if (formShubacore) formShubacore.classList.add('active');
      refreshShubaCoreAccountState();
    }
  }

  async function refreshShubaCoreAccountState() {
    try {
      const sess = await api.auth.getSavedSession().catch(() => null);
      const shubaAcc = sess?.shubacoreAccount || await api.auth.getShubaCoreAccount().catch(() => null);

      if (shubaAcc && (shubaAcc.username || shubaAcc.displayName)) {
        if (shubacoreLoggedView) shubacoreLoggedView.style.display = 'flex';
        if (shubacoreGuestView) shubacoreGuestView.style.display = 'none';

        const uName = shubaAcc.displayName || shubaAcc.username;
        if (shubacoreDisplayUsername) shubacoreDisplayUsername.textContent = `@${uName}`;
        if (shubacoreUserId) shubacoreUserId.textContent = `ID: ${shubaAcc.id || '-'}`;

        const isPrem = shubaAcc.accountType === 'premium' || Boolean(shubaAcc.msGamertag) || Boolean(sess?.microsoftAccount?.username);
        const gamertag = shubaAcc.msGamertag || sess?.microsoftAccount?.username;
        const offNick = shubaAcc.offlineUsername || shubaAcc.displayName || shubaAcc.username || 'Jugador';

        if (shubacoreCurrentOfflineName) shubacoreCurrentOfflineName.textContent = offNick;
        if (inputShubacoreOfflineName && (!inputShubacoreOfflineName.value || document.activeElement !== inputShubacoreOfflineName)) {
          inputShubacoreOfflineName.value = offNick;
        }

        if (shubacoreAccountBadge) {
          if (isPrem) {
            shubacoreAccountBadge.textContent = 'SHUBACORE ★ PREMIUM';
            shubacoreAccountBadge.className = 'badge badge-premium';
            shubacoreAccountBadge.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(139, 92, 246, 0.25))';
            shubacoreAccountBadge.style.color = '#a78bfa';
            shubacoreAccountBadge.style.border = '1px solid rgba(139, 92, 246, 0.4)';
          } else {
            shubacoreAccountBadge.textContent = 'SHUBACORE';
            shubacoreAccountBadge.className = 'badge badge-success';
            shubacoreAccountBadge.style.background = 'rgba(16, 185, 129, 0.15)';
            shubacoreAccountBadge.style.color = '#10b981';
            shubacoreAccountBadge.style.border = '1px solid rgba(16, 185, 129, 0.35)';
          }
        }

        if (isPrem && gamertag) {
          if (shubacoreMsLinked) shubacoreMsLinked.style.display = 'block';
          if (shubacoreMsUnlinked) shubacoreMsUnlinked.style.display = 'none';
          if (shubacoreLinkedGamertag) shubacoreLinkedGamertag.textContent = gamertag;

          if (shubacoreLaunchModeSelector) shubacoreLaunchModeSelector.style.display = 'block';
          const currentMode = shubaAcc.activeLaunchMode || 'offline';
          if (radioModePremium && radioModeOffline) {
            if (currentMode === 'premium') {
              radioModePremium.checked = true;
            } else {
              radioModeOffline.checked = true;
            }
          }
        } else {
          if (shubacoreMsLinked) shubacoreMsLinked.style.display = 'none';
          if (shubacoreMsUnlinked) shubacoreMsUnlinked.style.display = 'block';
          if (shubacoreLaunchModeSelector) shubacoreLaunchModeSelector.style.display = 'none';
        }

        const activeMode = shubaAcc.activeLaunchMode || (isPrem ? 'premium' : 'offline');
        const skinName = (activeMode === 'premium' && gamertag) ? gamertag : offNick;
        const skinUrl = shubaAcc.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(skinName)}`;
        if (shubacoreAvatar) renderSkinFaceToCanvas(skinUrl, shubacoreAvatar);

        const isCurrentActive = Boolean(sess && sess.activeMode === 'shubacore');
        if (btnShubacoreUseAccount) {
          if (isCurrentActive) {
            btnShubacoreUseAccount.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> <span>✔ Cuenta Activa</span>';
            btnShubacoreUseAccount.disabled = true;
            btnShubacoreUseAccount.style.opacity = '0.65';
          } else {
            btnShubacoreUseAccount.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> <span>Usar esta cuenta para jugar</span>';
            btnShubacoreUseAccount.disabled = false;
            btnShubacoreUseAccount.style.opacity = '1';
          }
        }
      } else {
        if (shubacoreLoggedView) shubacoreLoggedView.style.display = 'none';
        if (shubacoreGuestView) shubacoreGuestView.style.display = 'block';
      }
    } catch (err) {
      console.warn('Error al verificar estado de ShubaCore:', err);
    }
  }

  // Submodos Formulario ShubaCore (Login / Registro)
  let shubacoreSubmode = 'login';
  function setShubacoreSubmode(mode) {
    shubacoreSubmode = mode;
    if (mode === 'register') {
      if (btnSubmodeRegister) btnSubmodeRegister.classList.add('active');
      if (btnSubmodeLogin) btnSubmodeLogin.classList.remove('active');
      if (btnShubacoreSubmit) btnShubacoreSubmit.querySelector('span').textContent = 'Crear Cuenta en 1 Clic';
    } else {
      if (btnSubmodeLogin) btnSubmodeLogin.classList.add('active');
      if (btnSubmodeRegister) btnSubmodeRegister.classList.remove('active');
      if (btnShubacoreSubmit) btnShubacoreSubmit.querySelector('span').textContent = 'Iniciar Sesión';
    }
    if (shubacoreAuthAlert) shubacoreAuthAlert.style.display = 'none';
  }

  if (btnSubmodeLogin) btnSubmodeLogin.addEventListener('click', () => setShubacoreSubmode('login'));
  if (btnSubmodeRegister) btnSubmodeRegister.addEventListener('click', () => setShubacoreSubmode('register'));

  function showShubacoreAlert(msg, type = 'error') {
    if (!shubacoreAuthAlert) return;
    shubacoreAuthAlert.className = `auth-alert ${type}`;
    shubacoreAuthAlert.textContent = msg;
    shubacoreAuthAlert.style.display = 'block';
  }

  if (btnShubacoreSubmit) {
    btnShubacoreSubmit.addEventListener('click', async () => {
      const username = (shubacoreUsernameInput?.value || '').trim();
      const password = (shubacorePasswordInput?.value || '').trim();

      if (!username || username.length < 3) {
        showShubacoreAlert('El nombre de usuario debe tener al menos 3 caracteres.', 'error');
        return;
      }
      if (!password || password.length < 6) {
        showShubacoreAlert('La contraseña debe tener al menos 6 caracteres.', 'error');
        return;
      }

      btnShubacoreSubmit.disabled = true;
      const spanEl = btnShubacoreSubmit.querySelector('span');
      const originalText = spanEl ? spanEl.textContent : '';
      if (spanEl) spanEl.textContent = shubacoreSubmode === 'register' ? 'Creando cuenta...' : 'Conectando...';

      try {
        let res;
        if (shubacoreSubmode === 'register') {
          res = await api.auth.registerShubaCore(username, password);
        } else {
          res = await api.auth.loginShubaCore(username, password);
        }

        if (res && res.success) {
          showShubacoreAlert(
            shubacoreSubmode === 'register' ? '¡Cuenta creada con éxito! Bienvenido a ShubaCore Network.' : '¡Bienvenido de vuelta!',
            'success'
          );
          if (shubacorePasswordInput) shubacorePasswordInput.value = '';
          const sess = await api.auth.getSavedSession();
          await updatePlayerBadge(sess.account, sess);
          await refreshShubaCoreAccountState();
          await loadFriendsView();
          appendLog(`[ShubaCore Auth] Sesión iniciada como: @${res.user.displayName || res.user.username}`, 'success');
        } else {
          showShubacoreAlert(res?.error || 'No se pudo completar la operación.', 'error');
        }
      } catch (err) {
        showShubacoreAlert(err.message || 'Error inesperado al conectar.', 'error');
      } finally {
        btnShubacoreSubmit.disabled = false;
        if (spanEl) spanEl.textContent = originalText;
      }
    });
  }

  if (btnShubacoreUseAccount) {
    btnShubacoreUseAccount.addEventListener('click', async () => {
      btnShubacoreUseAccount.disabled = true;
      try {
        await api.auth.setActiveMode('shubacore');
        const sess = await api.auth.getSavedSession();
        await updatePlayerBadge(sess.account, sess);
        await refreshShubaCoreAccountState();
        await loadFriendsView();
        appendLog(`[Auth] Jugando ahora con perfil ShubaCore: @${sess.shubacoreAccount?.displayName || sess.shubacoreAccount?.username}`, 'info');
        if (modalAccountManager) modalAccountManager.classList.remove('active');
      } catch (err) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
      } finally {
        btnShubacoreUseAccount.disabled = false;
      }
    });
  }

  if (btnShubacoreLogout) {
    btnShubacoreLogout.addEventListener('click', async () => {
      if (!confirm('¿Deseas cerrar sesión de tu cuenta ShubaCore?')) return;
      btnShubacoreLogout.disabled = true;
      try {
        await api.auth.logoutShubaCore();
        const sess = await api.auth.getSavedSession();
        await updatePlayerBadge(sess.account, sess);
        await refreshShubaCoreAccountState();
        await loadFriendsView();
        appendLog('[Auth] Sesión de ShubaCore cerrada.', 'info');
      } catch (err) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
      } finally {
        btnShubacoreLogout.disabled = false;
      }
    });
  }

  if (btnShubacoreLinkMs) {
    btnShubacoreLinkMs.addEventListener('click', async () => {
      btnShubacoreLinkMs.disabled = true;
      try {
        const sess = await api.auth.getSavedSession();
        if (sess && sess.microsoftAccount && sess.microsoftAccount.uuid) {
          const linkRes = await api.auth.linkShubaCoreMs();
          if (linkRes && linkRes.success) {
            const updated = await api.auth.getSavedSession();
            await updatePlayerBadge(updated.account, updated);
            await refreshShubaCoreAccountState();
            appendLog(`[Auth] ¡Cuenta de Microsoft (${sess.microsoftAccount.username}) vinculada a ShubaCore!`, 'success');
            return;
          }
        }
        btnLoginMicrosoft.click();
      } catch (err) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
      } finally {
        btnShubacoreLinkMs.disabled = false;
      }
    });
  }

  if (btnShubacoreUnlinkMs) {
    btnShubacoreUnlinkMs.addEventListener('click', async () => {
      btnShubacoreUnlinkMs.disabled = true;
      try {
        const res = await api.auth.unlinkShubaCoreMs();
        if (res && res.success) {
          const sess = await api.auth.getSavedSession();
          await updatePlayerBadge(sess.account, sess);
          await refreshShubaCoreAccountState();
          appendLog('[Auth] Microsoft desvinculado de ShubaCore. Ahora tu perfil funciona en Modo Libre.', 'info');
        } else {
          alert('No se pudo desvincular: ' + (res?.error || 'Desconocido'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      } finally {
        btnShubacoreUnlinkMs.disabled = false;
      }
    });
  }

  if (btnShubacoreSaveOfflineName) {
    btnShubacoreSaveOfflineName.addEventListener('click', async () => {
      const nick = (inputShubacoreOfflineName?.value || '').trim();
      if (!nick || nick.length < 3) {
        alert('El nickname en el juego debe tener al menos 3 caracteres.');
        return;
      }
      btnShubacoreSaveOfflineName.disabled = true;
      try {
        const res = await api.auth.linkShubaCoreOffline(nick);
        if (res && res.success) {
          const sess = await api.auth.getSavedSession();
          await updatePlayerBadge(sess.account, sess);
          await refreshShubaCoreAccountState();
          appendLog(`[Auth] Nickname en el juego actualizado a: ${nick}`, 'success');
        } else {
          alert('Error: ' + (res?.error || 'No se pudo guardar el nickname.'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      } finally {
        btnShubacoreSaveOfflineName.disabled = false;
      }
    });
  }

  const radioLaunchModes = document.querySelectorAll('input[name="shubacore-launch-mode"]');
  radioLaunchModes.forEach((radio) => {
    radio.addEventListener('change', async () => {
      if (!radio.checked) return;
      try {
        await api.auth.setShubaCoreLaunchMode(radio.value);
        const sess = await api.auth.getSavedSession();
        await updatePlayerBadge(sess.account, sess);
        await refreshShubaCoreAccountState();
        appendLog(`[Auth] Modo de entrada configurado como: ${radio.value === 'premium' ? 'Microsoft (Premium)' : 'No-Premium'}`, 'info');
      } catch (err) {
        console.warn('Error al cambiar modo de lanzamiento:', err);
      }
    });
  });

  if (tabShubacore) {
    tabShubacore.addEventListener('click', (e) => {
      e.preventDefault();
      switchAccountModalTab('shubacore');
    });
  }

  async function refreshMicrosoftAccountState() {
    try {
      const sess = await api.auth.getSavedSession().catch(() => null);
      const msAccount = sess?.microsoftAccount || await api.auth.getMsAccount();

      if (msAccount && (msAccount.name || msAccount.username) && msAccount.mcAccessToken) {
        const msName = msAccount.name || msAccount.username;
        const msUuid = msAccount.uuid || '-';
        if (msActiveAccountCard) msActiveAccountCard.style.display = 'flex';
        if (msLoginPrompt) msLoginPrompt.style.display = 'none';
        if (msActiveGamertag) msActiveGamertag.textContent = msName;
        if (msActiveUuid) msActiveUuid.textContent = msUuid;

        const skinUrl = msAccount.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(msName)}`;
        if (msActiveAvatarCanvas) renderSkinFaceToCanvas(skinUrl, msActiveAvatarCanvas);

        const isCurrentActive = Boolean(sess && sess.activeMode === 'microsoft');
        if (btnMsUseAccount) {
          btnMsUseAccount.style.display = 'inline-flex';
          if (isCurrentActive) {
            btnMsUseAccount.textContent = '✔ Cuenta Activa';
            btnMsUseAccount.disabled = true;
            btnMsUseAccount.style.opacity = '0.65';
          } else {
            btnMsUseAccount.textContent = 'Usar esta cuenta Microsoft';
            btnMsUseAccount.disabled = false;
            btnMsUseAccount.style.opacity = '1';
          }
        }
      } else {
        if (msActiveAccountCard) msActiveAccountCard.style.display = 'none';
        if (msLoginPrompt) msLoginPrompt.style.display = 'block';
      }

      if (sess && sess.offlineAccount) {
        if (inputOfflineUser) inputOfflineUser.value = sess.offlineAccount.username || 'Jugador';
        if (previewOfflineUuid) previewOfflineUuid.textContent = sess.offlineAccount.uuid || '-';
      }
    } catch (err) {
      console.warn('Error al verificar estado de Microsoft:', err);
    }
  }

  if (accountStatus) {
    accountStatus.addEventListener('click', async () => {
      if (modalAccountManager) modalAccountManager.classList.add('active');
      try {
        const saved = await api.auth.getSavedSession();
        if (saved && saved.shubacoreAccount) {
          switchAccountModalTab('shubacore');
        } else if (saved && saved.activeMode === 'microsoft') {
          switchAccountModalTab('premium');
        } else {
          switchAccountModalTab('shubacore');
        }
      } catch (_) {
        switchAccountModalTab('shubacore');
      }
      refreshShubaCoreAccountState();
      refreshMicrosoftAccountState();
    });
  }

  if (btnCloseAccountModal) {
    btnCloseAccountModal.addEventListener('click', () => {
      if (modalAccountManager) modalAccountManager.classList.remove('active');
    });
  }

  if (tabOffline) {
    tabOffline.addEventListener('click', (e) => {
      e.preventDefault();
      switchAccountModalTab('offline');
    });
  }

  if (tabPremium) {
    tabPremium.addEventListener('click', (e) => {
      e.preventDefault();
      switchAccountModalTab('premium');
    });
  }

  if (btnMsUseAccount) {
    btnMsUseAccount.addEventListener('click', async () => {
      const msAccount = await api.auth.getMsAccount();
      if (!msAccount) return;
      btnMsUseAccount.disabled = true;
      btnMsUseAccount.textContent = 'Activando...';

      try {
        const res = await api.auth.setActiveMode('microsoft');
        if (res && res.success) {
          const sess = await api.auth.getSavedSession();
          await updatePlayerBadge(sess.account, sess);
          await refreshMicrosoftAccountState();
          appendLog(`[Auth] Sesión cambiada a cuenta Microsoft: "${msAccount.username || msAccount.name}" (Premium)`, 'success');
          if (modalAccountManager) modalAccountManager.classList.remove('active');
        }
      } catch (err) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
      } finally {
        btnMsUseAccount.disabled = false;
        btnMsUseAccount.textContent = 'Usar esta cuenta Microsoft';
      }
    });
  }

  if (btnMsSwitchAccount) {
    btnMsSwitchAccount.addEventListener('click', () => {
      btnLoginMicrosoft.click();
    });
  }

  if (btnMsLogout) {
    btnMsLogout.addEventListener('click', async () => {
      if (!confirm('¿Estás seguro de que deseas cerrar sesión de tu cuenta de Microsoft?')) return;
      btnMsLogout.disabled = true;
      try {
        await api.auth.logoutMs();
        appendLog('[Auth] Sesión de Microsoft cerrada. Modo cambiado a Offline.', 'info');
        const sess = await api.auth.getSavedSession();
        await updatePlayerBadge(sess.account, sess);
        await refreshMicrosoftAccountState();
      } catch (err) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
      } finally {
        btnMsLogout.disabled = false;
      }
    });
  }

  async function handleOfflineLogin(username) {
    const raw = (username || 'Jugador').trim();
    if (!raw || raw.length < 3) {
      alert('Ingresa un nombre de usuario válido de al menos 3 caracteres.');
      return;
    }
    const result = await api.auth.loginOffline(raw);
    if (result && result.success) {
      const sess = await api.auth.getSavedSession();
      await updatePlayerBadge(result.account, sess);
      await refreshMicrosoftAccountState();
      appendLog(`[Auth] Sesión offline establecida para: "${result.account.name}" (UUID: ${result.account.uuid})`, 'info');
      if (modalAccountManager) modalAccountManager.classList.remove('active');
    } else {
      appendLog(`[Auth Error] ${result?.error || 'Fallo desconocido'}`, 'error');
      alert(`Error al activar cuenta offline: ${result?.error || 'Fallo desconocido'}`);
    }
  }

  btnLoginOffline.addEventListener('click', () => {
    handleOfflineLogin(inputOfflineUser.value.trim());
  });

  let currentMsUserCode = '';
  let currentMsVerificationUri = 'https://www.microsoft.com/link';

  function closeMsDeviceModal() {
    api.auth.cancelDeviceCode();
    if (modalMsDeviceCode) modalMsDeviceCode.classList.remove('active');
  }

  if (btnCloseDeviceModal) btnCloseDeviceModal.addEventListener('click', closeMsDeviceModal);
  if (btnCancelMsAuth) btnCancelMsAuth.addEventListener('click', closeMsDeviceModal);

  if (btnCopyAndOpenLink) {
    btnCopyAndOpenLink.addEventListener('click', async () => {
      if (currentMsUserCode) {
        try {
          await navigator.clipboard.writeText(currentMsUserCode);
          if (btnCopyLinkText) btnCopyLinkText.textContent = '¡Código Copiado! Abriendo navegador...';
          setTimeout(() => {
            if (btnCopyLinkText) btnCopyLinkText.textContent = 'Copiar Código y Abrir microsoft.com/link';
          }, 3500);
        } catch (_) {}
      }
      await api.system.openExternal(currentMsVerificationUri);
    });
  }

  btnLoginMicrosoft.addEventListener('click', async () => {
    btnLoginMicrosoft.disabled = true;
    appendLog('[Auth] Solicitando código de dispositivo a Microsoft...', 'info');

    try {
      const codeRes = await api.auth.requestDeviceCode();
      if (!codeRes.success) {
        throw new Error(codeRes.error || 'No se pudo obtener el código de Microsoft.');
      }

      currentMsUserCode = codeRes.userCode;
      currentMsVerificationUri = codeRes.verificationUri || 'https://www.microsoft.com/link';

      if (msUserCodeBox) msUserCodeBox.textContent = codeRes.userCode;
      if (msStatusLabel) msStatusLabel.textContent = 'Esperando confirmación en tu navegador...';
      if (btnCopyLinkText) btnCopyLinkText.textContent = 'Copiar Código y Abrir microsoft.com/link';

      if (modalAccountManager) modalAccountManager.classList.remove('active');
      if (modalMsDeviceCode) modalMsDeviceCode.classList.add('active');

      appendLog(`[Auth] Código generado: ${codeRes.userCode}. Abre ${currentMsVerificationUri} para autorizar.`, 'info');

      // Polling a Microsoft OAuth2
      const loginRes = await api.auth.pollDeviceCode(codeRes.deviceCode, codeRes.interval || 5);
      if (loginRes.success && loginRes.account) {
        if (modalMsDeviceCode) modalMsDeviceCode.classList.remove('active');
        const sess = await api.auth.getSavedSession().catch(() => null);
        if (sess && sess.shubacoreAccount) {
          await api.auth.setActiveMode('shubacore');
        } else {
          await api.auth.setActiveMode('microsoft');
        }
        await updatePlayerBadge(loginRes.account);
        await refreshMicrosoftAccountState();
        await refreshShubaCoreAccountState();
        appendLog(`[Auth] ¡Sesión oficial de Microsoft iniciada para "${loginRes.account.name}"!`, 'success');
      } else if (loginRes.error && !loginRes.error.includes('cancelada')) {
        appendLog(`[Auth Microsoft Error] ${loginRes.error}`, 'error');
        alert(`Error al iniciar sesión: ${loginRes.error}`);
        if (modalMsDeviceCode) modalMsDeviceCode.classList.remove('active');
      }
    } catch (err) {
      if (!err.message?.includes('cancelada')) {
        appendLog(`[Auth Error] ${err.message}`, 'error');
        alert(`Error al conectar con Microsoft: ${err.message}`);
      }
      if (modalMsDeviceCode) modalMsDeviceCode.classList.remove('active');
    } finally {
      btnLoginMicrosoft.disabled = false;
    }
  });

  async function updatePlayerBadge(account, explicitSession) {
    if (!account) return;
    const session = explicitSession || await api.auth.getSavedSession().catch(() => null);

    const isShubaCore = Boolean(session && session.activeMode === 'shubacore' && session.shubacoreAccount);
    const hasMsAccount = Boolean(session?.microsoftAccount?.uuid || session?.microsoftAccount?.username);
    const isShubaMsLinked = Boolean(isShubaCore && (session.shubacoreAccount.accountType === 'premium' || session.shubacoreAccount.msGamertag || hasMsAccount));
    const shubaLaunchMode = session.shubacoreAccount?.activeLaunchMode || (isShubaMsLinked ? 'premium' : 'offline');

    // Auto-vincular en nube si hay cuenta Microsoft conectada y ShubaCore no está registrado como premium aún
    if (isShubaCore && hasMsAccount && session.shubacoreAccount.accountType !== 'premium') {
      api.auth.linkShubaCoreMs().catch(() => {});
    }

    const isPremium = Boolean(
      (session &&
        session.activeMode === 'microsoft' &&
        session.microsoftAccount &&
        session.microsoftAccount.mcAccessToken &&
        !String(session.microsoftAccount.mcAccessToken).startsWith('offline_') &&
        session.microsoftAccount.uuid) ||
      (isShubaCore && isShubaMsLinked)
    );

    let accName = 'Jugador';
    let accUuid = '-';

    if (isShubaCore) {
      if (shubaLaunchMode === 'premium' && (session.microsoftAccount?.username || session.shubacoreAccount.msGamertag)) {
        accName = session.microsoftAccount?.username || session.shubacoreAccount.msGamertag;
        accUuid = session.microsoftAccount?.uuid || session.shubacoreAccount.msUuid || '-';
      } else {
        accName = session.shubacoreAccount.offlineUsername || session.shubacoreAccount.displayName || session.shubacoreAccount.username || 'Jugador';
        accUuid = session.shubacoreAccount.offlineUuid || session.shubacoreAccount.id || '-';
      }
    } else if (isPremium) {
      accName = session.microsoftAccount?.username || session.microsoftAccount?.name || account.name || account.username || 'Jugador';
      accUuid = session.microsoftAccount?.uuid || account.uuid || '-';
    } else {
      accName = session?.offlineAccount?.username || account.name || account.username || 'Jugador';
      accUuid = session?.offlineAccount?.uuid || account.uuid || '-';
    }

    if (playerName) {
      playerName.textContent = accName;
      playerName.title = accName;
    }
    if (playerUuid) playerUuid.textContent = `UUID: ${accUuid}`;
    if (skinModalUsername) skinModalUsername.textContent = accName;

    // Purgar estado social al cambiar o sincronizar cuenta
    cachedFriendsList = [];
    if (friendSearchResults) {
      friendSearchResults.innerHTML = '';
      friendSearchResults.style.display = 'none';
    }
    if (inputSearchAddFriend) {
      inputSearchAddFriend.value = '';
    }
    try {
      if (typeof loadFriendsView === 'function') {
        loadFriendsView();
      }
    } catch (_) {}

    // Asegurar que exista un ÚNICO badge en .player-name-row y eliminar hermanos duplicados
    const nameRow = document.querySelector('.player-info .player-name-row') || document.querySelector('.player-name-row');
    if (nameRow) {
      const existingBadges = nameRow.querySelectorAll('.badge, [id*="badge"]');
      if (existingBadges.length > 1) {
        for (let i = 1; i < existingBadges.length; i++) {
          existingBadges[i].remove();
        }
      }
    }

    const badge = document.getElementById('account-status-badge') ||
                  (nameRow ? nameRow.querySelector('.badge') : null);

    if (badge) {
      badge.id = 'account-status-badge';
      if (isShubaCore) {
        if (isPremium || isShubaMsLinked) {
          badge.textContent = 'SHUBACORE ★ PREMIUM';
          badge.className = 'badge badge-premium';
          badge.style.setProperty('background', 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(139, 92, 246, 0.25))', 'important');
          badge.style.setProperty('color', '#a78bfa', 'important');
          badge.style.setProperty('border', '1px solid rgba(139, 92, 246, 0.45)', 'important');
        } else {
          badge.textContent = 'SHUBACORE';
          badge.className = 'badge badge-success';
          badge.style.setProperty('background', 'rgba(16, 185, 129, 0.15)', 'important');
          badge.style.setProperty('color', '#10b981', 'important');
          badge.style.setProperty('border', '1px solid rgba(16, 185, 129, 0.35)', 'important');
        }
        badge.style.display = 'inline-block';
      } else if (isPremium) {
        badge.textContent = session?.shubacoreAccount ? 'SHUBACORE ★ PREMIUM' : 'PREMIUM';
        badge.className = 'badge badge-premium badge-microsoft';
        badge.style.setProperty('background', 'rgba(16, 185, 129, 0.15)', 'important');
        badge.style.setProperty('color', '#10b981', 'important');
        badge.style.setProperty('border', '1px solid rgba(16, 185, 129, 0.35)', 'important');
        badge.style.display = 'inline-block';
      } else {
        badge.textContent = 'OFFLINE';
        badge.className = 'badge badge-offline';
        badge.style.removeProperty('background');
        badge.style.removeProperty('background-color');
        badge.style.removeProperty('color');
        badge.style.removeProperty('border');
        badge.style.display = 'inline-block';
      }
    }

    if (isShubaCore) {
      switchAccountModalTab('shubacore');
    } else if (isPremium) {
      switchAccountModalTab('premium');
    } else {
      if (inputOfflineUser) inputOfflineUser.value = accName;
      if (previewOfflineUuid) previewOfflineUuid.textContent = accUuid;
      switchAccountModalTab('offline');
    }

    // Cargar Skin activa (Mojang oficial para Premium, skin local o mc-heads para Offline)
    let skinToRender = null;
    try {
      const localSkin = await api.skins.get(accName);
      if (localSkin && localSkin.exists && localSkin.dataUrl) {
        skinToRender = localSkin.dataUrl;
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin personalizada activa';
        if (skinPreviewLabel) skinPreviewLabel.textContent = 'Personalizada';
        const savedModel = localSkin.skinModel || localSkin.config?.skinModel;
        if (savedModel === 'slim') {
          setSkinModelType('slim', false);
        } else {
          setSkinModelType('default', false);
        }
      } else if (isPremium) {
        skinToRender = session.microsoftAccount.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(accName)}`;
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin oficial sincronizada con Mojang';
        if (skinPreviewLabel) skinPreviewLabel.textContent = 'Oficial';
      } else {
        skinToRender = `https://mc-heads.net/skin/${encodeURIComponent(accName)}`;
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin vinculada por nombre de usuario';
        if (skinPreviewLabel) skinPreviewLabel.textContent = accName;
      }
    } catch (_) {
      skinToRender = `https://mc-heads.net/skin/${encodeURIComponent(accName)}`;
    }

    renderSkinFaceToCanvas(skinToRender, sidebarAvatarCanvas);
    renderSkinFaceToCanvas(skinToRender, vestidorFaceCanvas);
    renderSkinBodyToCanvas(skinToRender, vestidorBodyCanvas);
    loadSkinIn3DViewer(skinToRender);
    refreshAccountProfile(accName, isPremium ? session.microsoftAccount.mcAccessToken : null, isPremium);
  }

  // =======================================================
  // VISOR 3D INTERACTIVO DE SKINS (skinview3d)
  // =======================================================
  let skinViewer3D = null;
  let currentModelType = 'default'; // 'default' (Steve 4px) | 'slim' (Alex 3px)
  let activeAnimationMode = 'walk'; // 'idle' | 'walk' | 'run'
  let isSkinAutoRotating = false;
  let lastLoadedSkinUrl = null;

  function initSkinViewer3D() {
    const canvas = document.getElementById('skinview-3d-canvas');
    if (!canvas) return;
    if (typeof skinview3d === 'undefined') {
      console.warn('[SkinViewer 3D] Librería skinview3d aún no está disponible.');
      return;
    }

    if (skinViewer3D) {
      try {
        skinViewer3D.dispose();
      } catch (_) {}
      skinViewer3D = null;
    }

    try {
      skinViewer3D = new skinview3d.SkinViewer({
        canvas: canvas,
        width: 300,
        height: 440
      });
      skinViewer3D.setSize(300, 440);

      skinViewer3D.controls.enableRotate = true;
      skinViewer3D.controls.enableZoom = true;
      skinViewer3D.controls.enablePan = false;
      skinViewer3D.camera.position.set(0, 0, 70);

      // Iniciar en modo caminar
      setSkinAnimation(activeAnimationMode || 'walk');

      if (lastLoadedSkinUrl) {
        skinViewer3D.loadSkin(lastLoadedSkinUrl, { model: currentModelType });
      }

      // Pre-cargar textura vanilla oficial de élitros
      if (!vanillaElytraDataUrl && api.skins?.getVanillaElytra) {
        api.skins.getVanillaElytra().then((el) => {
          if (el && el.success && el.dataUrl) vanillaElytraDataUrl = el.dataUrl;
        }).catch(() => {});
      }
    } catch (err) {
      console.error('[SkinViewer 3D] Error al instanciar visor:', err);
    }
  }

  function loadSkinIn3DViewer(skinUrl) {
    if (!skinUrl) return;
    lastLoadedSkinUrl = skinUrl;
    if (!skinViewer3D) {
      initSkinViewer3D();
    }
    if (skinViewer3D) {
      try {
        skinViewer3D.loadSkin(skinUrl, { model: currentModelType });
      } catch (err) {
        console.warn('[SkinViewer 3D] Error al cargar textura:', err);
      }
    }
  }

  function setSkinModelType(model, persist = true) {
    currentModelType = model; // 'default' o 'slim'
    const btnClassic = document.getElementById('btn-model-classic');
    const btnSlim = document.getElementById('btn-model-slim');
    if (btnClassic) btnClassic.classList.toggle('active', model === 'default');
    if (btnSlim) btnSlim.classList.toggle('active', model === 'slim');

    const label = document.getElementById('skin-preview-label');
    if (label) {
      label.textContent = model === 'slim' ? 'Alex (Delgado 3px)' : 'Steve (Clásico 4px)';
    }

    if (skinViewer3D) {
      if (skinViewer3D.playerObject && skinViewer3D.playerObject.skin) {
        skinViewer3D.playerObject.skin.modelType = model;
      }
      if (lastLoadedSkinUrl) {
        skinViewer3D.loadSkin(lastLoadedSkinUrl, { model });
      }
    }

    if (persist && api?.skins?.setModel) {
      api.skins.setModel(model === 'slim' ? 'slim' : 'classic').catch(console.warn);
    }
  }

  function setSkinAnimation(animType) {
    if (!skinViewer3D || typeof skinview3d === 'undefined') return;
    activeAnimationMode = animType;

    const btnIdle = document.getElementById('btn-anim-idle');
    const btnWalk = document.getElementById('btn-anim-walk');
    const btnRun = document.getElementById('btn-anim-run');

    if (btnIdle) btnIdle.classList.toggle('active', animType === 'idle');
    if (btnWalk) btnWalk.classList.toggle('active', animType === 'walk');
    if (btnRun) btnRun.classList.toggle('active', animType === 'run');

    if (animType === 'idle') {
      skinViewer3D.animation = null;
      if (skinViewer3D.playerObject && skinViewer3D.playerObject.skin) {
        skinViewer3D.playerObject.skin.leftArm.rotation.set(0, 0, 0);
        skinViewer3D.playerObject.skin.rightArm.rotation.set(0, 0, 0);
        skinViewer3D.playerObject.skin.leftLeg.rotation.set(0, 0, 0);
        skinViewer3D.playerObject.skin.rightLeg.rotation.set(0, 0, 0);
      }
    } else if (animType === 'walk') {
      skinViewer3D.animation = new skinview3d.WalkingAnimation();
      skinViewer3D.animation.speed = 0.8;
    } else if (animType === 'run') {
      skinViewer3D.animation = new skinview3d.RunningAnimation();
      skinViewer3D.animation.speed = 1.0;
    }

    if (skinViewer3D.animation && isAnimationPaused) {
      skinViewer3D.animation.paused = true;
    }
  }

  function toggleSkinAutoRotate() {
    if (!skinViewer3D) return;
    isSkinAutoRotating = !isSkinAutoRotating;
    skinViewer3D.autoRotate = isSkinAutoRotating;
    skinViewer3D.autoRotateSpeed = 1.2;
    const btnRotate = document.getElementById('btn-anim-rotate');
    if (btnRotate) btnRotate.classList.toggle('active', isSkinAutoRotating);
  }

  // Conectar botones del visor 3D
  const btnModelClassic = document.getElementById('btn-model-classic');
  const btnModelSlim = document.getElementById('btn-model-slim');
  const btnAnimIdle = document.getElementById('btn-anim-idle');
  const btnAnimWalk = document.getElementById('btn-anim-walk');
  const btnAnimRun = document.getElementById('btn-anim-run');
  const btnAnimRotate = document.getElementById('btn-anim-rotate');

  if (btnModelClassic) btnModelClassic.addEventListener('click', () => {
    setSkinModelType('default');
    if (pendingSkinData) pendingSkinData.model = 'default';
  });
  if (btnModelSlim) btnModelSlim.addEventListener('click', () => {
    setSkinModelType('slim');
    if (pendingSkinData) pendingSkinData.model = 'slim';
  });
  if (btnAnimIdle) btnAnimIdle.addEventListener('click', () => setSkinAnimation('idle'));
  if (btnAnimWalk) btnAnimWalk.addEventListener('click', () => setSkinAnimation('walk'));
  if (btnAnimRun) btnAnimRun.addEventListener('click', () => setSkinAnimation('run'));
  if (btnAnimRotate) btnAnimRotate.addEventListener('click', () => toggleSkinAutoRotate());

  
  // =========================================================================
  // VESTIDOR 3D: CONTROLES FLOTANTES, CAPAS, ÉLITROS, PAUSA Y SEGUIR CURSOR
  // =========================================================================
  function createProceduralCape(theme) {
    // Desactivado: nunca inventar capas. Solo se usan capas reales de la cuenta.
    return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      let baseColor = '#80131b';
      let trimColor = '#d4af37';
      let patternColor = '#4a080d';

      if (theme === 'migrator') {
        baseColor = '#1f2429';
        trimColor = '#b81414';
        patternColor = '#0f1214';
      } else if (theme === '15th') {
        baseColor = '#2e8b2b';
        trimColor = '#5cd658';
        patternColor = '#1a5418';
      } else if (theme === 'pancape') {
        baseColor = '#d99e52';
        trimColor = '#fcd068';
        patternColor = '#8f5c22';
      } else if (theme === 'cherry') {
        baseColor = '#f59ebb';
        trimColor = '#ffffff';
        patternColor = '#c76286';
      } else if (theme === 'tiktok') {
        baseColor = '#111111';
        trimColor = '#00f2fe';
        patternColor = '#fe0979';
      } else if (theme === 'twitch') {
        baseColor = '#6441a5';
        trimColor = '#9146ff';
        patternColor = '#321f57';
      }

      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 64, 32);

      ctx.fillStyle = trimColor;
      ctx.fillRect(0, 0, 64, 1);
      ctx.fillRect(0, 31, 64, 1);
      ctx.fillRect(0, 0, 1, 32);
      ctx.fillRect(63, 0, 1, 32);

      ctx.fillStyle = patternColor;
      ctx.fillRect(2, 2, 8, 14);
      ctx.fillRect(13, 2, 8, 14);

      ctx.fillStyle = trimColor;
      ctx.fillRect(15, 6, 4, 6);

      return canvas.toDataURL('image/png');
    } catch (_) {
      return null;
    }
  }

  const OFFICIAL_CAPES = {
    vanilla: createProceduralCape('vanilla') || 'https://textures.minecraft.net/texture/41434c4f69f2e7c3e1e93ae1fa46b3fcf5eeae16c148ec78917e76cb4be704e6',
    migrator: createProceduralCape('migrator') || 'https://textures.minecraft.net/texture/2340c0e03dd6644d682c91c62923537d6f84f791232b761f249d65a88c',
    '15th': createProceduralCape('15th') || 'https://textures.minecraft.net/texture/593d6d5c6be3662d989f6aa6a3c9a59b20d757d53b26fae3d1dd3924f728c009',
    pancape: createProceduralCape('pancape') || 'https://textures.minecraft.net/texture/6e19194ec710321a6f672322a36a9daea4f02a014902a77f9872584e27f050ff',
    cherry: createProceduralCape('cherry') || 'https://textures.minecraft.net/texture/277c0f16f3d4cb99f196cc7024f0c4ee828ad6bfb1ef407a5180cefb6cc1a93e',
    tiktok: createProceduralCape('tiktok') || 'https://textures.minecraft.net/texture/55b3eb3dbe3b4e6378e930f7e1b6f6580f4f7d4323cb1fe3fa47cb4e5a9539d',
    twitch: createProceduralCape('twitch') || 'https://textures.minecraft.net/texture/2a6d71b8ee83fcf634ad2a8e8e7cff62f9eb66bb4f17cffec77e85df6ecbb7',
    none: null
  };


  // Icono de instancia: normaliza el MIME de data URLs (JPEG/WEBP guardados como image/png) y rutas locales
  function resolveInstanceIcon(icon, iconUrl, profile = null) {
    const isBedrock = profile && (profile.edition === 'bedrock' || String(profile.loader).toLowerCase() === 'bedrock');
    const isVanilla = profile && String(profile.loader).toLowerCase() === 'vanilla';
    const defaultIcon = isBedrock ? 'assets/block_bedrock.webp' : (isVanilla ? 'assets/block_grass.webp' : 'assets/logo.png');

    const raw = String(icon || iconUrl || '').trim();
    if (!raw || raw === 'assets/logo.png') return defaultIcon;
    if (raw.startsWith('data:image')) {
      const b64 = raw.slice(raw.indexOf(',') + 1);
      let mime = null;
      if (b64.startsWith('/9j/')) mime = 'image/jpeg';
      else if (b64.startsWith('UklGR')) mime = 'image/webp';
      else if (b64.startsWith('iVBOR')) mime = 'image/png';
      else if (b64.startsWith('R0lGOD')) mime = 'image/gif';
      return mime ? `data:${mime};base64,${b64}` : raw;
    }
    if (/^https?:\/\//i.test(raw) || raw.startsWith('assets/')) return raw;
    if (/^[a-zA-Z]:[\\/]/.test(raw)) return `file:///${raw.replace(/\\/g, '/')}`;
    return defaultIcon;
  }

  // Skins por defecto: se cargan desde el client.jar vía el proceso principal (texturas oficiales).
  let DEFAULT_SKINS = [];
  let accountSkin = null; // { dataUrl, model, name } skin real de la cuenta premium

  async function loadDefaultSkins() {
    try {
      const res = await api.skins.getDefaultSkins();
      DEFAULT_SKINS = (res && res.success && Array.isArray(res.skins)) ? res.skins : [];
    } catch (_) {
      DEFAULT_SKINS = [];
    }
    renderDefaultSkinsGrid();
  }

  let currentActiveCapeUrl = null;
  let isElytraMode = false;
  let isAnimationPaused = false;
  let isFollowCursorActive = false;

  // Capas REALES de la cuenta (data URL) y textura vanilla de élitros. Todo viene del proceso principal.
  let ownedCapes = [];
  let vanillaElytraDataUrl = null;
  let capeHidden = false;

  function renderOwnedCapesDropdown() {
    const list = document.getElementById('account-capes-list');
    if (!list) return;
    list.innerHTML = '';
    if (ownedCapes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'capes-dropdown-title';
      empty.textContent = 'Esta cuenta no tiene capas';
      list.appendChild(empty);
      return;
    }
    ownedCapes.forEach((cape) => {
      const btn = document.createElement('button');
      btn.className = 'cape-dropdown-item';
      btn.innerHTML = `<span class="cape-item-icon">🧥</span><span class="cape-item-label">${escapeHtml(cape.alias)}${cape.active ? ' ✓' : ''}</span>`;
      btn.addEventListener('click', async () => {
        capeHidden = false;
        currentActiveCapeUrl = cape.dataUrl;
        applyCapeOrElytra();
        skinCapesDropdown?.classList.add('hidden');
        if (cape.id) {
          await api.skins?.setActiveCape?.(cape.id).catch(() => {});
        }
      });
      list.appendChild(btn);
    });
  }

  async function refreshAccountProfile(accName, mcAccessToken, isPremium) {
    ownedCapes = [];
    accountSkin = null;
    try {
      const res = await api.skins.getAccountProfile(accName, isPremium ? mcAccessToken : null);
      if (res && res.success) {
        ownedCapes = res.capes || [];
        if (res.skin && res.skin.dataUrl) {
          accountSkin = { dataUrl: res.skin.dataUrl, model: res.skin.model, name: accName };
        }
      }
    } catch (_) {}
    const active = ownedCapes.find((c) => c.active) || null;
    currentActiveCapeUrl = active ? active.dataUrl : null;
    capeHidden = !active;
    renderOwnedCapesDropdown();
    applyCapeOrElytra();
    // La skin real de la cuenta premium debe ser la que se ve por defecto
    if (isPremium && accountSkin) {
      setSkinModelType(accountSkin.model === 'slim' ? 'slim' : 'default', false);
      loadSkinIn3DViewer(accountSkin.dataUrl);
      renderSkinFaceToCanvas(accountSkin.dataUrl, vestidorFaceCanvas);
      renderSkinBodyToCanvas(accountSkin.dataUrl, vestidorBodyCanvas);
      if (skinPreviewLabel) skinPreviewLabel.textContent = `${accName} (cuenta)`;
      if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin oficial de tu cuenta premium';
    }
    renderUserSavedSkinsGrid();
  }

  async function applyCapeOrElytra() {
    if (!skinViewer3D) {
      initSkinViewer3D();
    }
    if (!skinViewer3D) return;
    try {
      let texture = null;
      if (isElytraMode) {
        if (!capeHidden && currentActiveCapeUrl) {
          texture = currentActiveCapeUrl;
        } else {
          if (!vanillaElytraDataUrl) {
            try {
              const el = await api.skins.getVanillaElytra();
              if (el && el.success && el.dataUrl) vanillaElytraDataUrl = el.dataUrl;
            } catch (_) {}
          }
          texture = vanillaElytraDataUrl;
        }
      } else if (!capeHidden && currentActiveCapeUrl) {
        texture = currentActiveCapeUrl;
      }

      if (!texture) {
        skinViewer3D.resetCape();
        return;
      }
      skinViewer3D.loadCape(texture, { backEquipment: isElytraMode ? 'elytra' : 'cape' });
    } catch (err) {
      console.warn('[SkinViewer 3D] Error al cargar capa/élitros:', err);
    }
  }

  // Compatibilidad con llamadas antiguas: null = sin capa, string = capa personalizada
  function loadCapeIn3DViewer(capeUrl, asElytra = isElytraMode) {
    isElytraMode = asElytra;
    currentActiveCapeUrl = capeUrl || null;
    capeHidden = !capeUrl;
    applyCapeOrElytra();
  }

  // 1. Selector de Capas Flotante
  const btnSkinCapesToggle = document.getElementById('btn-skin-capes-toggle');
  const skinCapesDropdown = document.getElementById('skin-capes-dropdown');
  const btnUploadCustomCape = document.getElementById('btn-upload-custom-cape');

  if (btnSkinCapesToggle && skinCapesDropdown) {
    btnSkinCapesToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      skinCapesDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.skin-pill-dropdown-container')) {
        skinCapesDropdown.classList.add('hidden');
      }
    });

    skinCapesDropdown.querySelectorAll('.cape-dropdown-item[data-cape="none"]').forEach((item) => {
      item.addEventListener('click', async () => {
        capeHidden = true;
        currentActiveCapeUrl = null;
        applyCapeOrElytra();
        skinCapesDropdown.classList.add('hidden');
        await api.skins?.setActiveCape?.('none').catch(() => {});
      });
    });
  }

  if (btnUploadCustomCape) {
    btnUploadCustomCape.addEventListener('click', async () => {
      skinCapesDropdown?.classList.add('hidden');
      const res = await api.skins?.selectFile?.().catch(() => null);
      if (res && !res.canceled && res.path) {
        const fileUrl = `file:///${res.path.replace(/\\/g, '/')}`;
        loadCapeIn3DViewer(fileUrl);
      }
    });
  }

  // 2. Toggle Élitros 3D
  const btnSkinElytraToggle = document.getElementById('btn-skin-elytra-toggle');
  if (btnSkinElytraToggle) {
    btnSkinElytraToggle.addEventListener('click', async () => {
      isElytraMode = !isElytraMode;
      btnSkinElytraToggle.classList.toggle('active', isElytraMode);
      await applyCapeOrElytra();
      if (isElytraMode && skinViewer3D) {
        if (Math.abs(skinViewer3D.playerWrapper.rotation.y) < 0.25) {
          skinViewer3D.playerWrapper.rotation.y = Math.PI;
        }
      }
    });
  }

  // 3. Toggle Pausa de Animación
  const btnSkinPauseToggle = document.getElementById('btn-skin-pause-toggle');
  if (btnSkinPauseToggle) {
    btnSkinPauseToggle.addEventListener('click', () => {
      if (!skinViewer3D) return;
      isAnimationPaused = !isAnimationPaused;
      if (skinViewer3D.animation) {
        skinViewer3D.animation.paused = isAnimationPaused;
      }
      btnSkinPauseToggle.classList.toggle('active', isAnimationPaused);
      const span = btnSkinPauseToggle.querySelector('span');
      if (span) span.textContent = isAnimationPaused ? '▶ Reanudar' : '⏸ Pausa';
    });
  }

  // 4. Toggle Seguir Cursor
  const btnSkinFollowCursorToggle = document.getElementById('btn-skin-follow-cursor-toggle');
  if (btnSkinFollowCursorToggle) {
    btnSkinFollowCursorToggle.addEventListener('click', () => {
      isFollowCursorActive = !isFollowCursorActive;
      btnSkinFollowCursorToggle.classList.toggle('active', isFollowCursorActive);
      if (!isFollowCursorActive && skinViewer3D?.playerObject?.skin?.head) {
        skinViewer3D.playerObject.skin.head.rotation.y = 0;
        skinViewer3D.playerObject.skin.head.rotation.x = 0;
      }
    });

    const canvasWrapper = document.querySelector('.skin-canvas-3d-wrapper');
    if (canvasWrapper) {
      canvasWrapper.addEventListener('mousemove', (e) => {
        if (!isFollowCursorActive || !skinViewer3D?.playerObject?.skin?.head) return;
        const rect = canvasWrapper.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width / 2)));
        const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height / 2)));
        skinViewer3D.playerObject.skin.head.rotation.y = dx * 0.55;
        skinViewer3D.playerObject.skin.head.rotation.x = dy * 0.35;
      });

      canvasWrapper.addEventListener('mouseleave', () => {
        if (!isFollowCursorActive || !skinViewer3D?.playerObject?.skin?.head) return;
        skinViewer3D.playerObject.skin.head.rotation.y = 0;
        skinViewer3D.playerObject.skin.head.rotation.x = 0;
      });
    }
  }

  // 5. Botón Reset Cámara
  const btnSkinResetCamera = document.getElementById('btn-skin-reset-camera');
  if (btnSkinResetCamera) {
    btnSkinResetCamera.addEventListener('click', () => {
      if (skinViewer3D) {
        skinViewer3D.camera.position.set(0, 0, 70);
        skinViewer3D.controls.reset();
      }
    });
  }

  // 6. Renderizar Skins por Defecto
  function renderDefaultSkinsGrid() {
    const grid = document.getElementById('default-skins-grid');
    if (!grid) return;
    grid.innerHTML = '';

    DEFAULT_SKINS.forEach((skin) => {
      const card = document.createElement('div');
      card.className = 'skin-grid-card';
      card.title = `Usar skin ${skin.name} (${skin.model === 'slim' ? 'Alex 3px' : 'Steve 4px'})`;
      card.innerHTML = `
        <img src="${skin.dataUrl}" class="skin-card-thumb-canvas" alt="${skin.name}">
        <span class="skin-card-name">${skin.name}</span>
        <span class="skin-card-badge">${skin.model === 'slim' ? 'Delgado' : 'Clásico'}</span>
      `;
      // Miniatura: recortar solo la cara de la textura real
      skinFaceDataUrl(skin.dataUrl).then((face) => {
        const img = card.querySelector('img');
        if (face && img) img.src = face;
      });

      card.addEventListener('click', () => {
        document.querySelectorAll('.skin-grid-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        setSkinModelType(skin.model === 'slim' ? 'slim' : 'default');
        loadSkinIn3DViewer(skin.dataUrl);
        renderSkinFaceToCanvas(skin.dataUrl, vestidorFaceCanvas);
        renderSkinBodyToCanvas(skin.dataUrl, vestidorBodyCanvas);
        if (skinPreviewLabel) skinPreviewLabel.textContent = skin.name;
        if (skinAppliedStatus) skinAppliedStatus.textContent = `Skin por defecto (${skin.name}) seleccionada`;
        // Se aplica como archivo PNG local (antes se intentaba clonar a un jugador llamado "Steve", "Ari"...)
        pendingSkinData = { type: 'file', value: skin.filePath };
      });

      grid.appendChild(card);
    });
  }

  // Recorta la cara (8x8 + capa exterior) de una textura de skin y la devuelve ampliada sin suavizado
  function skinFaceDataUrl(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = 48; c.height = 48;
          const ctx = c.getContext('2d');
          const k = img.width >= 64 ? (img.width / 64) : 1;
          ctx.imageSmoothingEnabled = k > 1;
          ctx.drawImage(img, 8 * k, 8 * k, 8 * k, 8 * k, 0, 0, 48, 48);
          ctx.drawImage(img, 40 * k, 8 * k, 8 * k, 8 * k, 0, 0, 48, 48);
          resolve(c.toDataURL('image/png'));
        } catch (_) { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  // 7. Renderizar Mis Skins Guardadas (con persistencia en localStorage)
  function renderUserSavedSkinsGrid() {
    const grid = document.getElementById('user-saved-skins-grid');
    if (!grid) return;

    // Preservar la tarjeta de subir skin intacta y solo remover las tarjetas de skins previas
    grid.querySelectorAll('.skin-grid-card:not(#card-upload-new-skin)').forEach((el) => el.remove());

    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('shuba_user_saved_skins') || '[]');
    } catch (_) { saved = []; }

    // La skin real de la cuenta premium siempre va primero
    if (accountSkin && accountSkin.dataUrl) {
      saved = [{ name: `${accountSkin.name} (cuenta)`, dataUrl: accountSkin.dataUrl, url: accountSkin.dataUrl, model: accountSkin.model === 'slim' ? 'slim' : 'default', mojangUser: accountSkin.name, isAccountSkin: true }]
        .concat(saved.filter((s) => !s.isAccountSkin));
    }

    const countBadge = document.getElementById('user-saved-skins-count');
    if (countBadge) countBadge.textContent = `${saved.length} skin${saved.length === 1 ? '' : 's'}`;

    saved.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'skin-grid-card';
      card.title = `Skin guardada ${item.name || 'Custom'}`;
      card.innerHTML = `
        ${!item.isAccountSkin ? '<button type="button" class="skin-card-delete-btn" title="Eliminar esta skin">✕</button>' : ''}
        <img src="${item.dataUrl || item.url || 'https://mc-heads.net/avatar/Steve/48'}" class="skin-card-thumb-canvas" alt="Skin" onerror="this.onerror=null; this.src='https://mc-heads.net/avatar/Steve/48';">
        <span class="skin-card-name">${escapeHtml(item.name || 'Skin ' + (index + 1))}</span>
        <span class="skin-card-badge">${item.model === 'slim' ? 'Delgado' : 'Clásico'}</span>
      `;

      const delBtn = card.querySelector('.skin-card-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            const current = JSON.parse(localStorage.getItem('shuba_user_saved_skins') || '[]');
            const storageIdx = current.findIndex(s =>
              (item.filePath && s.filePath === item.filePath) ||
              (s.name === item.name && (s.dataUrl || s.url) === (item.dataUrl || item.url))
            );
            if (storageIdx >= 0) {
              current.splice(storageIdx, 1);
              localStorage.setItem('shuba_user_saved_skins', JSON.stringify(current));
            }
          } catch (_) {}
          if (pendingSkinData && pendingSkinData.name === item.name) {
            pendingSkinData = null;
          }
          renderUserSavedSkinsGrid();
          appendLog(`[Skins] Skin "${item.name || 'Custom'}" eliminada de Mis Skins.`, 'info');
        });
      }

      // Miniatura recortada de la cara para que no se vea la textura plana desplegada
      if (item.dataUrl || item.url) {
        skinFaceDataUrl(item.dataUrl || item.url).then((face) => {
          const img = card.querySelector('img');
          if (face && img) img.src = face;
        }).catch(() => {});
      }

      card.addEventListener('click', () => {
        document.querySelectorAll('.skin-grid-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        if (item.model) setSkinModelType(item.model === 'slim' ? 'slim' : 'default');
        const srcUrl = item.dataUrl || item.url || (item.filePath ? `file:///${item.filePath.replace(/\\/g, '/')}` : null);
        if (srcUrl) {
          loadSkinIn3DViewer(srcUrl);
          renderSkinFaceToCanvas(srcUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(srcUrl, vestidorBodyCanvas);
        }
        if (skinPreviewLabel) skinPreviewLabel.textContent = item.name || 'Guardada';
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin guardada seleccionada (lista para aplicar)';
        const hasDataUrl = Boolean(item.dataUrl || srcUrl);
        pendingSkinData = {
          type: item.filePath ? 'file' : (hasDataUrl ? 'dataUrl' : (item.mojangUser ? 'mojang' : 'dataUrl')),
          value: item.filePath || item.dataUrl || srcUrl || item.mojangUser,
          dataUrl: item.dataUrl || srcUrl,
          name: item.name
        };
      });

      grid.appendChild(card);
    });
  }

  // Subir skin desde archivo local en la tarjeta
  const cardUploadNewSkin = document.getElementById('card-upload-new-skin');
  if (cardUploadNewSkin) {
    cardUploadNewSkin.addEventListener('click', async () => {
      const res = await api.skins?.selectFile?.().catch(() => null);
      if (res && !res.canceled && (res.path || res.dataUrl)) {
        if (inputLocalSkinPath && res.path) inputLocalSkinPath.value = res.path;
        const fileUrl = res.path ? `file:///${res.path.replace(/\\/g, '/')}` : null;
        const skinDataUrl = res.dataUrl || fileUrl;
        const skinName = (res.name || safePath.basename(res.path) || 'Custom').replace(/\.png$/i, '');

        if (skinDataUrl) {
          renderSkinFaceToCanvas(skinDataUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(skinDataUrl, vestidorBodyCanvas);
          loadSkinIn3DViewer(skinDataUrl);
        }
        if (skinPreviewLabel) skinPreviewLabel.textContent = skinName;
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Archivo PNG seleccionado (listo para aplicar)';
        pendingSkinData = { type: 'file', value: res.path || skinDataUrl, dataUrl: skinDataUrl, name: skinName };

        // Guardar en lista de Mis Skins con persistencia segura en localStorage
        try {
          const list = JSON.parse(localStorage.getItem('shuba_user_saved_skins') || '[]');
          const newEntry = {
            name: skinName,
            filePath: res.path || null,
            url: skinDataUrl,
            dataUrl: skinDataUrl,
            model: currentModelType === 'slim' ? 'slim' : 'default'
          };
          const existingIdx = list.findIndex(s => (res.path && s.filePath === res.path) || s.name === skinName);
          if (existingIdx >= 0) {
            list[existingIdx] = newEntry;
          } else {
            list.unshift(newEntry);
          }
          if (list.length > 20) list.pop();
          localStorage.setItem('shuba_user_saved_skins', JSON.stringify(list));
          renderUserSavedSkinsGrid();
        } catch (saveErr) {
          console.warn('[Skins] Error guardando en Mis Skins:', saveErr);
        }
      }
    });
  }

  // Inicializar grids al cargar pestaña skins
  loadDefaultSkins();
  renderUserSavedSkinsGrid();


  // =======================================================
  // VESTIDOR DE SKINS (CLONAR MOJANG Y SUBIR PNG LOCAL)
  // =======================================================
  if (btnPreviewMojangSkin) {
    btnPreviewMojangSkin.addEventListener('click', async () => {
      const targetUser = inputMojangSkinClone.value.trim();
      if (!targetUser) {
        alert('Ingresa el nombre de una cuenta Premium de Minecraft.');
        return;
      }
      btnPreviewMojangSkin.disabled = true;
      btnPreviewMojangSkin.textContent = 'Buscando...';
      try {
        const data = await api.skins.fetchMojangPreview(targetUser);
        if (data.success && data.skinUrl) {
          renderSkinFaceToCanvas(data.skinUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(data.skinUrl, vestidorBodyCanvas);
          loadSkinIn3DViewer(data.skinUrl);
          if (skinPreviewLabel) skinPreviewLabel.textContent = `${data.officialName} (Mojang)`;
          const currentUsername = await getActivePlayerUsername();
          if (skinAppliedStatus) skinAppliedStatus.textContent = `Skin clonada lista para aplicar a ${currentUsername}`;
          pendingSkinData = { type: 'mojang', value: targetUser, dataUrl: data.skinUrl };
        } else {
          throw new Error('No se encontraron texturas para ese jugador.');
        }
      } catch (err) {
        alert(`Error: ${err.message}`);
      } finally {
        btnPreviewMojangSkin.disabled = false;
        btnPreviewMojangSkin.textContent = 'Obtener';
      }
    });
  }

  if (btnSelectLocalSkin) {
    btnSelectLocalSkin.addEventListener('click', async () => {
      const res = await api.skins.selectFile().catch(() => null);
      if (res && !res.canceled && (res.path || res.dataUrl)) {
        if (inputLocalSkinPath && res.path) inputLocalSkinPath.value = res.path;
        const fileUrl = res.path ? `file:///${res.path.replace(/\\/g, '/')}` : null;
        const skinDataUrl = res.dataUrl || fileUrl;
        const skinName = (res.name || safePath.basename(res.path) || 'Custom').replace(/\.png$/i, '');

        if (skinDataUrl) {
          renderSkinFaceToCanvas(skinDataUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(skinDataUrl, vestidorBodyCanvas);
          loadSkinIn3DViewer(skinDataUrl);
        }
        if (skinPreviewLabel) skinPreviewLabel.textContent = skinName;
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Archivo PNG seleccionado (listo para aplicar)';
        pendingSkinData = { type: 'file', value: res.path || skinDataUrl, dataUrl: skinDataUrl, name: skinName };

        // Añadir a Mis Skins
        try {
          const list = JSON.parse(localStorage.getItem('shuba_user_saved_skins') || '[]');
          const newEntry = {
            name: skinName,
            filePath: res.path || null,
            url: skinDataUrl,
            dataUrl: skinDataUrl,
            model: currentModelType === 'slim' ? 'slim' : 'default'
          };
          if (!list.some(s => (res.path && s.filePath === res.path) || s.name === skinName)) {
            list.unshift(newEntry);
            if (list.length > 20) list.pop();
            localStorage.setItem('shuba_user_saved_skins', JSON.stringify(list));
            renderUserSavedSkinsGrid();
          }
        } catch (_) {}
      }
    });
  }

  if (btnSaveSkin) {
    btnSaveSkin.addEventListener('click', async () => {
      const activeUser = await getActivePlayerUsername();
      if (!pendingSkinData && inputMojangSkinClone && inputMojangSkinClone.value.trim()) {
        pendingSkinData = { type: 'mojang', value: inputMojangSkinClone.value.trim() };
      }
      if (!pendingSkinData && inputLocalSkinPath && inputLocalSkinPath.value.trim()) {
        pendingSkinData = { type: 'file', value: inputLocalSkinPath.value.trim() };
      }
      if (!pendingSkinData && lastLoadedSkinUrl) {
        pendingSkinData = { type: 'dataUrl', value: lastLoadedSkinUrl, dataUrl: lastLoadedSkinUrl };
      }
      if (!pendingSkinData) {
        alert('Ingresa el nombre de una cuenta Premium o selecciona una skin de la lista.');
        return;
      }

      btnSaveSkin.disabled = true;
      const originalBtnHtml = btnSaveSkin.innerHTML;
      btnSaveSkin.innerHTML = '<span>Guardando...</span>';

      try {
        let result = null;
        const chosenModel = currentModelType === 'slim' ? 'slim' : 'classic';
        if (pendingSkinData.type === 'mojang') {
          appendLog(`[Skins] Conectando a Mojang y clonando skin de "${pendingSkinData.value}" para "${activeUser}" (${chosenModel})...`, 'info');
          result = await api.skins.setFromUsername(activeUser, pendingSkinData.value, chosenModel);
        } else {
          appendLog(`[Skins] Guardando skin para "${activeUser}" (${chosenModel})...`, 'info');
          result = await api.skins.setFromFile(activeUser, pendingSkinData.value, chosenModel);
        }

        if (result && result.success) {
          appendLog(`[Skins] ¡Skin de ${activeUser} guardada y aplicada con éxito!`, 'success');
          const savedPending = pendingSkinData;
          const finalSkin = result.skin?.dataUrl || result.dataUrl || savedPending?.dataUrl;
          pendingSkinData = null;
          if (finalSkin) {
            renderSkinFaceToCanvas(finalSkin, sidebarAvatarCanvas);
            renderSkinFaceToCanvas(finalSkin, vestidorFaceCanvas);
            renderSkinBodyToCanvas(finalSkin, vestidorBodyCanvas);
            loadSkinIn3DViewer(finalSkin);
          }
          if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin activa en el juego';
          await refreshHdSkinStatus();

          // Persistir en "Mis Skins" localmente para que aparezca en el grid inmediatamente
          try {
            const list = JSON.parse(localStorage.getItem('shuba_user_saved_skins') || '[]');
            const skinName = savedPending?.name || (savedPending?.type === 'mojang' ? savedPending.value : 'Custom');
            const newEntry = {
              name: skinName,
              filePath: savedPending?.type === 'file' && typeof savedPending.value === 'string' && !savedPending.value.startsWith('data:') && !savedPending.value.startsWith('http') ? savedPending.value : null,
              url: finalSkin,
              dataUrl: finalSkin,
              mojangUser: savedPending?.type === 'mojang' ? savedPending.value : null,
              model: (result.skinModel || currentModelType) === 'slim' ? 'slim' : 'default'
            };
            const existingIdx = list.findIndex(s => s.name === skinName || (newEntry.filePath && s.filePath === newEntry.filePath));
            if (existingIdx >= 0) {
              list[existingIdx] = newEntry;
            } else {
              list.unshift(newEntry);
            }
            if (list.length > 20) list.pop();
            localStorage.setItem('shuba_user_saved_skins', JSON.stringify(list));
            renderUserSavedSkinsGrid();
          } catch (listErr) {
            console.warn('[Skins] Error al registrar skin en Mis Skins:', listErr);
          }

          // Sincronizar avatar/skin con perfil de ShubaCore solo si no tiene foto personalizada activa
          try {
            const hasCustomAvatar = localStorage.getItem('shuba_has_custom_avatar') === '1' || Boolean(myCustomAvatarDataUrl);
            if (!hasCustomAvatar && api.social?.updateProfile && finalSkin) {
              api.social.updateProfile({ skinUrl: finalSkin }).catch(() => {});
            }
          } catch (_) {}

          // Si la cuenta activa es Premium, sincronizar con la API oficial de Mojang
          const sess = await api.auth.getSavedSession().catch(() => null);
          if (sess && sess.isPremium && sess.microsoftAccount?.mcAccessToken && finalSkin) {
            appendLog('[Skins] Cuenta Premium detectada: enviando skin a los servidores oficiales de Mojang...', 'info');
            try {
              const uploadRes = await api.skins.uploadToMojang(
                sess.microsoftAccount.mcAccessToken,
                finalSkin,
                result.skinModel || (currentModelType === 'slim' ? 'slim' : 'classic')
              );
              if (uploadRes && uploadRes.success) {
                appendLog('¡Skin sincronizada exitosamente con Mojang y visible en servidores oficiales!', 'success');
              } else {
                appendLog(`[Skins Aviso] Guardada localmente (Aviso Mojang: ${uploadRes?.error || 'servidor ocupado'})`, 'warn');
              }
            } catch (mojangUploadErr) {
              appendLog(`[Skins Aviso] Guardada localmente (Error Mojang: ${mojangUploadErr.message})`, 'warn');
            }
          }
        } else {
          throw new Error(result?.error || 'No se pudo guardar la skin.');
        }
      } catch (err) {
        appendLog(`[Skins Error] ${err.message}`, 'error');
        alert(`Error al guardar la skin: ${err.message}`);
      } finally {
        btnSaveSkin.disabled = false;
        btnSaveSkin.innerHTML = originalBtnHtml;
      }
    });
  }

  if (btnRemoveSkin) {
    btnRemoveSkin.addEventListener('click', async () => {
      const activeUser = await getActivePlayerUsername();
      if (confirm(`¿Restaurar la skin por defecto (Steve/Alex) para "${activeUser}"?`)) {
        await api.skins.remove(activeUser);
        const defaultSteveUrl = `https://mc-heads.net/skin/${activeUser}`;
        renderSkinFaceToCanvas(defaultSteveUrl, sidebarAvatarCanvas);
        renderSkinFaceToCanvas(defaultSteveUrl, vestidorFaceCanvas);
        renderSkinBodyToCanvas(defaultSteveUrl, vestidorBodyCanvas);
        loadSkinIn3DViewer(defaultSteveUrl);
        if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin predeterminada activa';
        if (skinPreviewLabel) skinPreviewLabel.textContent = 'Steve';
        appendLog(`[Skins] Skin de ${activeUser} restaurada a los valores predeterminados.`, 'info');
      }
    });
  }

  // =======================================================
  // SKINS HD (128x128+) - SIN MOJANG, COMPATIBLE SHUBACORE & CUSTOMSKINLOADER
  // =======================================================
  const hdSavedSkinsGrid = document.getElementById('hd-saved-skins-grid');
  const cardUploadHdSkin = document.getElementById('card-upload-hd-skin');
  const btnApplyHdSkin = document.getElementById('btn-apply-hd-skin');
  const btnDisableHdSkin = document.getElementById('btn-disable-hd-skin');
  const btnInstallCslMod = document.getElementById('btn-install-csl-mod');
  const hdSkinStatusBadge = document.getElementById('hd-skin-status-badge');
  let pendingHdSkinData = null;

  function getImageDimensionsFromUrl(srcUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
      img.onerror = () => resolve(null);
      img.src = srcUrl;
    });
  }

  function renderHdSavedSkinsGrid() {
    if (!hdSavedSkinsGrid) return;
    hdSavedSkinsGrid.querySelectorAll('.skin-grid-card:not(#card-upload-hd-skin)').forEach((el) => el.remove());

    let savedHd = [];
    try {
      savedHd = JSON.parse(localStorage.getItem('shuba_hd_saved_skins') || '[]');
    } catch (_) { savedHd = []; }

    savedHd.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'skin-grid-card skin-hd-card';
      const resLabel = item.width && item.height ? `${item.width}×${item.height}` : 'HD';
      card.title = `${item.name || 'Skin HD'} (${resLabel})`;
      card.innerHTML = `
        <button type="button" class="skin-card-delete-btn" title="Eliminar esta Skin HD">✕</button>
        <img src="${item.dataUrl || 'https://mc-heads.net/avatar/Steve/48'}" class="skin-card-thumb-canvas" alt="HD Skin">
        <span class="skin-card-name">${escapeHtml(item.name || 'Skin HD ' + (index + 1))}</span>
        <span class="skin-card-badge" style="background: rgba(168, 85, 247, 0.22); color: #d8b4fe;">${escapeHtml(resLabel)}</span>
      `;

      const delBtn = card.querySelector('.skin-card-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            const current = JSON.parse(localStorage.getItem('shuba_hd_saved_skins') || '[]');
            const filtered = current.filter((_, idx) => idx !== index);
            localStorage.setItem('shuba_hd_saved_skins', JSON.stringify(filtered));
          } catch (_) {}
          if (pendingHdSkinData && pendingHdSkinData.name === item.name) {
            pendingHdSkinData = null;
            if (btnApplyHdSkin) btnApplyHdSkin.disabled = true;
          }
          renderHdSavedSkinsGrid();
          appendLog(`[Skins HD] Skin "${item.name || 'Skin HD'}" eliminada de la lista.`, 'info');
        });
      }

      if (item.dataUrl) {
        skinFaceDataUrl(item.dataUrl).then((face) => {
          const img = card.querySelector('img');
          if (face && img) img.src = face;
        }).catch(() => {});
      }

      card.addEventListener('click', () => {
        document.querySelectorAll('.skin-grid-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        if (item.model) setSkinModelType(item.model === 'slim' ? 'slim' : 'default');
        const srcUrl = item.dataUrl || (item.filePath ? `file:///${item.filePath.replace(/\\/g, '/')}?t=${item.updatedAt || Date.now()}` : null);
        if (srcUrl) {
          loadSkinIn3DViewer(srcUrl);
          renderSkinFaceToCanvas(srcUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(srcUrl, vestidorBodyCanvas);
        }
        pendingHdSkinData = {
          name: item.name || 'Skin HD',
          value: item.filePath || item.dataUrl || srcUrl,
          dataUrl: item.dataUrl || srcUrl,
          width: item.width,
          height: item.height
        };
        if (btnApplyHdSkin) btnApplyHdSkin.disabled = false;
        if (skinAppliedStatus) skinAppliedStatus.textContent = `Skin HD (${resLabel}) lista para aplicar (no afecta Mojang)`;
      });

      hdSavedSkinsGrid.appendChild(card);
    });
  }

  async function refreshHdSkinStatus() {
    if (!api.skins?.getHd) return;
    try {
      const activeUser = await getActivePlayerUsername();
      const info = await api.skins.getHd(activeUser);
      if (hdSkinStatusBadge) {
        if (info && info.enabled && info.width) {
          hdSkinStatusBadge.textContent = `Activa (${info.width}×${info.height})`;
          hdSkinStatusBadge.className = 'badge badge-success';
        } else {
          hdSkinStatusBadge.textContent = 'Inactiva';
          hdSkinStatusBadge.className = 'badge badge-idle';
        }
      }
      if (btnDisableHdSkin) {
        btnDisableHdSkin.style.display = (info && info.enabled) ? 'inline-flex' : 'none';
      }
      if (info && info.enabled && info.skinModel) {
        setSkinModelType(info.skinModel === 'slim' ? 'slim' : 'default');
      }
    } catch (_) {}
  }

  if (cardUploadHdSkin) {
    cardUploadHdSkin.addEventListener('click', async () => {
      const res = await api.skins?.selectFile?.().catch(() => null);
      if (!res || res.canceled || (!res.path && !res.dataUrl)) return;
      const fileUrl = res.path ? `file:///${res.path.replace(/\\/g, '/')}?t=${Date.now()}` : null;
      const srcUrl = res.dataUrl || fileUrl;
      const dims = await getImageDimensionsFromUrl(srcUrl);
      if (!dims || dims.width < 128 || dims.height < 64) {
        alert(`La imagen seleccionada mide ${dims ? `${dims.width}×${dims.height}` : 'desconocido'}. Para Skins HD debes subir una textura de al menos 128×128 píxeles.`);
        return;
      }

      const skinName = (res.name || safePath.basename(res.path) || 'Skin HD').replace(/\.png$/i, '');
      const chosenModel = currentModelType === 'slim' ? 'slim' : 'default';

      loadSkinIn3DViewer(srcUrl);
      renderSkinFaceToCanvas(srcUrl, vestidorFaceCanvas);
      renderSkinBodyToCanvas(srcUrl, vestidorBodyCanvas);

      pendingHdSkinData = {
        name: skinName,
        filePath: res.path || null,
        value: res.path || srcUrl,
        dataUrl: srcUrl,
        width: dims.width,
        height: dims.height
      };

      let overwritten = false;
      try {
        const list = JSON.parse(localStorage.getItem('shuba_hd_saved_skins') || '[]');
        const entry = {
          name: skinName,
          filePath: res.path || null,
          dataUrl: srcUrl,
          width: dims.width,
          height: dims.height,
          model: chosenModel,
          updatedAt: Date.now()
        };
        const lowerName = skinName.toLowerCase();
        const existingIdx = list.findIndex(s =>
          (s.name && s.name.toLowerCase() === lowerName) ||
          (entry.filePath && s.filePath === entry.filePath)
        );
        if (existingIdx >= 0) {
          list.splice(existingIdx, 1);
          overwritten = true;
        }
        list.unshift(entry);
        if (list.length > 15) list.pop();
        localStorage.setItem('shuba_hd_saved_skins', JSON.stringify(list));
        renderHdSavedSkinsGrid();
        const firstCard = hdSavedSkinsGrid?.querySelector('.skin-hd-card');
        if (firstCard) {
          document.querySelectorAll('.skin-grid-card').forEach(c => c.classList.remove('active'));
          firstCard.classList.add('active');
        }
      } catch (_) {}

      if (btnApplyHdSkin) btnApplyHdSkin.disabled = false;
      if (skinAppliedStatus) {
        skinAppliedStatus.textContent = overwritten
          ? `Skin HD "${skinName}" sobrescrita (${dims.width}×${dims.height}) — pulsa "Aplicar Skin HD"`
          : `Skin HD (${dims.width}×${dims.height}) cargada — pulsa "Aplicar Skin HD"`;
      }
      if (overwritten && typeof showToast === 'function') {
        showToast(`Skin HD "${skinName}" sobrescrita y actualizada`, 'info');
      }
      appendLog(`[Skins HD] Textura HD "${skinName}" (${dims.width}×${dims.height})${overwritten ? ' sobrescrita' : ''} lista para aplicar.`, 'info');
    });
  }

  if (btnApplyHdSkin) {
    btnApplyHdSkin.addEventListener('click', async () => {
      if (!pendingHdSkinData || !api.skins?.setHdFromFile) return;
      const activeUser = await getActivePlayerUsername();
      btnApplyHdSkin.disabled = true;
      const origHtml = btnApplyHdSkin.innerHTML;
      btnApplyHdSkin.innerHTML = '<span>Aplicando HD...</span>';
      try {
        const chosenModel = currentModelType === 'slim' ? 'slim' : 'classic';
        const res = await api.skins.setHdFromFile(activeUser, pendingHdSkinData.value || pendingHdSkinData.dataUrl, chosenModel);
        if (!res || !res.success) {
          throw new Error(res?.error || 'No se pudo aplicar la Skin HD.');
        }

        // Sincronizar con perfil social solo si el usuario no tiene foto personalizada activa
        try {
          const hasCustomAvatar = localStorage.getItem('shuba_has_custom_avatar') === '1' || Boolean(myCustomAvatarDataUrl);
          if (!hasCustomAvatar && api.social?.updateProfile && res.dataUrl) {
            api.social.updateProfile({ skinUrl: res.dataUrl }).catch(() => {});
          }
        } catch (_) {}

        if (res.dataUrl) {
          renderSkinFaceToCanvas(res.dataUrl, sidebarAvatarCanvas);
          renderSkinFaceToCanvas(res.dataUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(res.dataUrl, vestidorBodyCanvas);
          loadSkinIn3DViewer(res.dataUrl);
        }
        if (skinAppliedStatus) skinAppliedStatus.textContent = `Skin HD (${res.width}×${res.height}) activa (sin modificar Mojang)`;
        appendLog(`[Skins HD] ¡Skin HD (${res.width}×${res.height}) aplicada para "${activeUser}"! Visible en ShubaCore y CustomSkinLoader sin tocar tu cuenta Mojang.`, 'success');
        if (typeof showToast === 'function') {
          showToast(`Skin HD (${res.width}×${res.height}) activada correctamente`, 'success');
        }
        await refreshHdSkinStatus();
      } catch (err) {
        appendLog(`[Skins HD Error] ${err.message}`, 'error');
        alert(`Error al aplicar Skin HD: ${err.message}`);
      } finally {
        btnApplyHdSkin.disabled = false;
        btnApplyHdSkin.innerHTML = origHtml;
      }
    });
  }

  if (btnDisableHdSkin) {
    btnDisableHdSkin.addEventListener('click', async () => {
      const activeUser = await getActivePlayerUsername();
      await api.skins?.toggleHd?.(false, activeUser);
      await refreshHdSkinStatus();
      // Restaurar vista previa de la skin normal (local o de Mojang)
      try {
        const normalSkin = await api.skins?.get?.(activeUser).catch(() => null);
        const sess = await api.auth.getSavedSession().catch(() => null);
        const fallbackUrl = normalSkin?.dataUrl ||
          (sess?.isPremium && sess?.microsoftAccount?.username ? `https://mc-heads.net/skin/${encodeURIComponent(sess.microsoftAccount.username)}` : null);
        if (fallbackUrl) {
          renderSkinFaceToCanvas(fallbackUrl, sidebarAvatarCanvas);
          renderSkinFaceToCanvas(fallbackUrl, vestidorFaceCanvas);
          renderSkinBodyToCanvas(fallbackUrl, vestidorBodyCanvas);
          loadSkinIn3DViewer(fallbackUrl);
        }
        if (normalSkin?.skinModel) {
          setSkinModelType(normalSkin.skinModel === 'slim' ? 'slim' : 'default', false);
        }
      } catch (_) {}
      if (skinAppliedStatus) skinAppliedStatus.textContent = 'Skin HD desactivada (usando skin normal)';
      appendLog(`[Skins HD] Skin HD desactivada para "${activeUser}". Volviendo a la skin normal.`, 'info');
    });
  }

  if (btnInstallCslMod) {
    btnInstallCslMod.addEventListener('click', async () => {
      btnInstallCslMod.disabled = true;
      const origHtml = btnInstallCslMod.innerHTML;
      btnInstallCslMod.innerHTML = '<span>Instalando CustomSkinLoader...</span>';
      try {
        const res = await api.skins?.installCslMod?.({
          instancePath: currentActiveProfile?.instancePath,
          mcVersion: currentActiveProfile?.mcVersion,
          loader: currentActiveProfile?.loader
        });
        if (!res || !res.success) {
          throw new Error(res?.error || 'No se pudo instalar CustomSkinLoader.');
        }
        appendLog(`[Skins HD] CustomSkinLoader (${res.version}) instalado para ${res.loader} ${res.mcVersion} y enlazado a ShubaCore HD.`, 'success');
        if (typeof showToast === 'function') {
          showToast(`Soporte HD (CustomSkinLoader ${res.version}) instalado en la instancia`, 'success');
        }
      } catch (err) {
        appendLog(`[Skins HD Error] ${err.message}`, 'warn');
        alert(err.message);
      } finally {
        btnInstallCslMod.disabled = false;
        btnInstallCslMod.innerHTML = origHtml;
      }
    });
  }

  renderHdSavedSkinsGrid();
  refreshHdSkinStatus();

  // =======================================================
  // LOGS Y TERMINAL CON BUFFER ROTATIVO (2.000 LÍNEAS) Y BÚSQUEDA
  // =======================================================
  const MAX_CONSOLE_LOG_LINES = 2000;
  const consoleLogBuffer = [];
  let consoleLogFilterText = '';

  function appendLog(message, type = 'info') {
    if (!message && message !== 0) return;
    const text = typeof message === 'string' ? message : String(message);
    const item = { text, type, time: new Date().toLocaleTimeString() };

    consoleLogBuffer.push(item);
    if (consoleLogBuffer.length > MAX_CONSOLE_LOG_LINES) {
      consoleLogBuffer.shift();
    }

    if (consoleStream && (!consoleLogFilterText || text.toLowerCase().includes(consoleLogFilterText))) {
      const line = document.createElement('div');
      line.className = `log-line log-${type}`;
      line.textContent = text;
      consoleStream.appendChild(line);

      while (consoleStream.childElementCount > MAX_CONSOLE_LOG_LINES) {
        consoleStream.removeChild(consoleStream.firstChild);
      }

      consoleStream.scrollTop = consoleStream.scrollHeight;
    }
  }

  function appendLogBatch(messages, type = 'game') {
    if (!messages || !Array.isArray(messages) || messages.length === 0) return;
    const time = new Date().toLocaleTimeString();
    const fragment = document.createDocumentFragment();
    let hasVisibleLines = false;

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      if (!msg && msg !== 0) continue;
      const text = typeof msg === 'string' ? msg : String(msg);
      const item = { text, type, time };

      consoleLogBuffer.push(item);
      if (consoleLogBuffer.length > MAX_CONSOLE_LOG_LINES) {
        consoleLogBuffer.shift();
      }

      if (consoleStream && (!consoleLogFilterText || text.toLowerCase().includes(consoleLogFilterText))) {
        const line = document.createElement('div');
        line.className = `log-line log-${type}`;
        line.textContent = text;
        fragment.appendChild(line);
        hasVisibleLines = true;
      }
    }

    if (hasVisibleLines && consoleStream) {
      consoleStream.appendChild(fragment);
      while (consoleStream.childElementCount > MAX_CONSOLE_LOG_LINES) {
        consoleStream.removeChild(consoleStream.firstChild);
      }
      consoleStream.scrollTop = consoleStream.scrollHeight;
    }
  }

  function renderFilteredConsoleLogs() {
    if (!consoleStream) return;
    consoleStream.innerHTML = '';
    const filtered = consoleLogFilterText
      ? consoleLogBuffer.filter((it) => it.text.toLowerCase().includes(consoleLogFilterText))
      : consoleLogBuffer;

    const fragment = document.createDocumentFragment();
    for (const it of filtered) {
      const line = document.createElement('div');
      line.className = `log-line log-${it.type}`;
      line.textContent = it.text;
      fragment.appendChild(line);
    }
    consoleStream.appendChild(fragment);
    consoleStream.scrollTop = consoleStream.scrollHeight;
  }

  if (inputFilterConsoleLogs) {
    inputFilterConsoleLogs.addEventListener('input', (e) => {
      consoleLogFilterText = e.target.value.toLowerCase().trim();
      renderFilteredConsoleLogs();
    });
  }

  btnClearConsole.addEventListener('click', () => {
    consoleLogBuffer.length = 0;
    consoleStream.innerHTML = '';
  });

  if (btnCopyConsoleLogs) {
    btnCopyConsoleLogs.addEventListener('click', async () => {
      if (consoleLogBuffer.length === 0) {
        alert('No hay registros en la consola para copiar.');
        return;
      }
      try {
        const fullLogs = consoleLogBuffer.map((it) => it.text).join('\n');
        await navigator.clipboard.writeText(fullLogs);
        const origHtml = btnCopyConsoleLogs.innerHTML;
        btnCopyConsoleLogs.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
          <span>¡Copiado!</span>
        `;
        setTimeout(() => {
          btnCopyConsoleLogs.innerHTML = origHtml;
        }, 2200);
      } catch (err) {
        alert('No se pudo copiar al portapapeles: ' + err.message);
      }
    });
  }

  if (btnOpenLatestLog) {
    btnOpenLatestLog.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      try {
        const res = await api.launcher.openLatestLog(targetInstance);
        if (res && res.path) {
          appendLog(`[Logs] Archivo de log abierto: ${res.path}`, 'info');
        }
      } catch (err) {
        alert('Error al abrir latest.log: ' + err.message);
      }
    });
  }

  if (btnOpenLogsFolder) {
    btnOpenLogsFolder.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      try {
        await api.launcher.openLogsFolder(targetInstance);
      } catch (err) {
        alert('Error al abrir carpeta de logs: ' + err.message);
      }
    });
  }

  function formatDownloads(count) {
    if (!count) return '0';
    if (count >= 1000000) return (count / 1000000).toFixed(1) + 'M';
    if (count >= 1000) return (count / 1000).toFixed(1) + 'K';
    return String(count);
  }

  // =======================================================
  // GESTIÓN DE PERFILES / INSTANCIAS AISLADAS
  // =======================================================
  async function loadProfiles() {
    try {
      const res = await api.profiles.getAll();
      const profiles = res.profiles || [];
      const activeId = res.activeProfileId;
      profilesCache = profiles;

      currentActiveProfile = profiles.find((p) => p.id === activeId) || profiles[0] || null;

      if (currentActiveProfile) {
        activeProfileName.textContent = currentActiveProfile.name;
        const activeDockIcon = document.getElementById('active-profile-dock-icon');
        if (activeDockIcon) {
          activeDockIcon.src = resolveInstanceIcon(currentActiveProfile.icon, currentActiveProfile.iconUrl, currentActiveProfile);
        }
        const loaderUpper = (currentActiveProfile.loader || 'NeoForge').toUpperCase();
        activeProfileBadge.textContent = loaderUpper;
        activeProfileBadge.innerHTML = getLoaderBadge(currentActiveProfile.loader, 14);
        activeProfileBadge.className = 'active-profile-badge-wrap';
        activeProfileMc.textContent = currentActiveProfile.mcVersion;
        activeProfileLoaderVer.textContent = (currentActiveProfile.loaderVersion || '').split(' ')[0].trim();
        activeProfileFolder.textContent = `instances/${currentActiveProfile.id}`;
        if (installedModsInstanceName) {
          installedModsInstanceName.textContent = currentActiveProfile.name;
        }

        inputMinRam.value = currentActiveProfile.ramMin || currentActiveProfile.memoryMin || '2G';
        inputMaxRam.value = currentActiveProfile.ramMax || currentActiveProfile.memoryMax || '8G';
      }

      profilesGrid.innerHTML = '';

      if (profiles.length === 0) {
        profilesGrid.innerHTML = `
          <div class="empty-state" style="padding: 40px 20px; text-align: center;">
            <p style="font-size: 15px; margin-bottom: 12px; color: var(--text-primary);">No hay perfiles de Minecraft creados aún.</p>
            <button id="btn-create-instance-empty" class="btn btn-primary" style="margin: 0 auto;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>+ Crear Nueva Instancia</span>
            </button>
          </div>
        `;
        const btnEmptyCreate = document.getElementById('btn-create-instance-empty');
        if (btnEmptyCreate) btnEmptyCreate.addEventListener('click', openCreateProfileModal);
        return;
      }

      profiles.forEach((p) => {
        const isActive = p.id === activeId;
        const pLoaderUpper = (p.loader || 'NeoForge').toUpperCase();
        const pLoaderLower = (p.loader || 'neoforge').toLowerCase();
        const pCleanVer = (p.loaderVersion || '').split(' ')[0].trim();
        const pRamMin = p.ramMin || p.memoryMin || '2G';
        const pRamMax = p.ramMax || p.memoryMax || '8G';
        const pIcon = resolveInstanceIcon(p.icon, p.iconUrl, p);
        const isBedrock = p.edition === 'bedrock' || pLoaderLower === 'bedrock';
        const metaHtml = isBedrock
          ? `<span>Bedrock Edition</span><span>·</span><span>Windows Store</span><span>·</span><span>${p.modsCount || 0} Add-on(s)</span>`
          : `<span>MC ${escapeHtml(p.mcVersion || '1.21.1')}</span><span>·</span><span>${escapeHtml(p.loader || 'NeoForge')} ${escapeHtml(pCleanVer)}</span><span>·</span><span>${escapeHtml(pRamMin)}-${escapeHtml(pRamMax)}</span>`;
        const modsBtnLabel = isBedrock
          ? (window.i18n?.t ? window.i18n.t('card.addons', 'Add-ons') : 'Add-ons')
          : (window.i18n?.t ? window.i18n.t('card.mods', 'Mods') : 'Mods');

        const card = document.createElement('div');
        card.className = `instance-card ${isActive ? 'active' : ''} ${p.banner ? 'has-card-banner' : ''}`;
        card.setAttribute('data-id', p.id);
        if (p.accentColor) {
          card.style.setProperty('--instance-accent', p.accentColor);
          if (isActive) {
            card.style.setProperty('border-color', p.accentColor, 'important');
            card.style.setProperty('box-shadow', `0 0 0 1px ${p.accentColor}, 0 4px 16px ${p.accentColor}33`, 'important');
          }
        }
        const bannerStripHtml = p.banner
          ? `<div class="instance-card-banner-strip" style="background-image: url('${p.banner}');"></div>`
          : '';

        card.innerHTML = `
          ${bannerStripHtml}
          <div class="instance-card-header">
            <div class="instance-card-header-left">
              <img src="${pIcon}" class="instance-card-avatar" alt="Icono" onerror="this.onerror=null; this.src='assets/logo.png';">
              <div class="instance-card-info">
                <h3 class="instance-card-title" title="${escapeHtml(p.name || 'Sin Nombre')}">${escapeHtml(p.name || 'Sin Nombre')}</h3>
                <div class="instance-card-meta" title="${isBedrock ? 'Minecraft Bedrock Edition' : `MC ${escapeHtml(p.mcVersion || '1.21.1')} · ${escapeHtml(p.loader || 'NeoForge')} ${escapeHtml(pCleanVer)}`}">
                  ${metaHtml}
                </div>
              </div>
            </div>
            ${getLoaderBadge(p.loader, 14)}
          </div>

          <div class="instance-card-actions">
            <div class="instance-card-actions-left">
              <button class="btn btn-small btn-primary btn-select-profile" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.play', 'Jugar') : 'Jugar'}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                <span>${window.i18n?.t ? window.i18n.t('card.play', 'Jugar') : 'Jugar'}</span>
              </button>
              <button class="btn btn-small btn-secondary btn-manage-mods" data-id="${p.id}" title="${modsBtnLabel}">
                <span>${modsBtnLabel}</span>
              </button>
            </div>
            <div class="instance-card-actions-right">
              <button class="btn btn-small btn-secondary btn-icon-square btn-edit-profile" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.edit', 'Editar instancia') : 'Editar instancia'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="btn btn-small btn-secondary btn-icon-square btn-open-logs" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.logs', 'Ver logs y reportes') : 'Ver logs y reportes'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </button>
              <button class="btn btn-small btn-secondary btn-icon-square btn-open-folder" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.openFolder', 'Abrir carpeta') : 'Abrir carpeta'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>
              </button>
              <button class="btn btn-small btn-secondary btn-icon-square btn-export-pack" data-id="${p.id}" data-name="${escapeHtml(p.name || 'perfil')}" title="${window.i18n?.t ? window.i18n.t('card.export', 'Exportar como .shubapack') : 'Exportar como .shubapack'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
              </button>
              <button class="btn btn-small btn-secondary btn-icon-square btn-share-instance-code" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.share', 'Compartir con amigos por código corto') : 'Compartir con amigos por código corto'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>
              </button>
              ${profiles.length > 1 ? `
                <button class="btn btn-small btn-danger btn-icon-square btn-delete-profile" data-id="${p.id}" title="${window.i18n?.t ? window.i18n.t('card.delete', 'Eliminar instancia') : 'Eliminar instancia'}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              ` : ''}
            </div>
          </div>
        `;

        // 1-Clic optimista en la tarjeta: cambio instantáneo sin reconstruir el DOM
        card.addEventListener('click', () => {
          if (currentActiveProfile?.id === p.id) return;
          currentActiveProfile = p;

          // Actualizar clases y estilos activos de inmediato
          profilesGrid.querySelectorAll('.instance-card').forEach((c) => {
            const isTarget = c.getAttribute('data-id') === p.id;
            c.classList.toggle('active', isTarget);
            if (!isTarget) {
              c.style.removeProperty('border-color');
              c.style.removeProperty('box-shadow');
            } else if (p.accentColor) {
              c.style.setProperty('border-color', p.accentColor, 'important');
              c.style.setProperty('box-shadow', `0 0 0 1px ${p.accentColor}, 0 4px 16px ${p.accentColor}33`, 'important');
            }
          });

          // Actualizar dock lateral al instante
          if (activeProfileName) activeProfileName.textContent = p.name;
          const activeDockIcon = document.getElementById('active-profile-dock-icon');
          if (activeDockIcon) {
            activeDockIcon.src = resolveInstanceIcon(p.icon, p.iconUrl, p);
          }
          if (activeProfileBadge) {
            activeProfileBadge.innerHTML = getLoaderBadge(p.loader, 14);
            activeProfileBadge.className = 'active-profile-badge-wrap';
          }
          if (activeProfileMc) activeProfileMc.textContent = p.mcVersion;
          if (activeProfileLoaderVer) activeProfileLoaderVer.textContent = (p.loaderVersion || '').split(' ')[0].trim();
          if (activeProfileFolder) activeProfileFolder.textContent = `instances/${p.id}`;
          if (installedModsInstanceName) installedModsInstanceName.textContent = p.name;
          if (inputMinRam) inputMinRam.value = p.ramMin || p.memoryMin || '2G';
          if (inputMaxRam) inputMaxRam.value = p.ramMax || p.memoryMax || '8G';

          // Persistir en disco en segundo plano sin bloquear la UI
          api.profiles.setActive(p.id).catch(() => {});
        });

        profilesGrid.appendChild(card);
      });

      // Listeners de botones con stopPropagation()
      document.querySelectorAll('.btn-select-profile').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          await api.profiles.setActive(id);
          await loadProfiles();
          // Jugar siempre lanza directamente la instancia elegida
          if (btnLaunch && !btnLaunch.disabled) btnLaunch.click();
        });
      });

      document.querySelectorAll('.btn-manage-mods').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          await api.profiles.setActive(id);
          await loadProfiles();
          const activeProf = profiles.find((p) => p.id === id);
          if (activeProf && (activeProf.edition === 'bedrock' || (activeProf.loader || '').toLowerCase() === 'bedrock')) {
            openCatalogForInstance(activeProf);
          } else {
            switchMainView('mods');
          }
        });
      });

      document.querySelectorAll('.btn-edit-profile').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          const target = profiles.find((p) => p.id === id);
          if (target) openEditProfileModal(target);
        });
      });

      document.querySelectorAll('.btn-open-folder').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          await api.profiles.openFolder(id);
        });
      });

      document.querySelectorAll('.btn-open-logs').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          const target = profiles.find((p) => p.id === id);
          const instPath = target ? (target.instancePath || null) : null;
          await api.launcher.openLatestLog(instPath);
        });
      });

      document.querySelectorAll('.btn-delete-profile').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          const target = profiles.find((p) => p.id === id);
          const pName = target ? target.name : id;
          const confirmed = await showConfirmDialog(`¿Estás seguro de que deseas eliminar la instancia "${pName}"? Esta acción es irreversible.`, 'Eliminar Instancia');
          if (confirmed) {
            btn.disabled = true;
            try {
              const delRes = await api.profiles.delete(id);
              if (delRes && delRes.success === false) {
                alert(`Error al eliminar la instancia: ${delRes.error || 'Fallo desconocido'}`);
                btn.disabled = false;
                return;
              }
              await loadProfiles();
              appendLog(`[Instancias] Instancia "${pName}" eliminada permanentemente.`, 'warn');
            } catch (delErr) {
              alert(`Error al eliminar la instancia: ${delErr.message}`);
              btn.disabled = false;
            }
          }
        });
      });

      document.querySelectorAll('.btn-export-pack').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          const name = e.currentTarget.getAttribute('data-name');
          const saveRes = await api.packs.selectExportPath(name);
          if (!saveRes.canceled && saveRes.path) {
            appendLog(`[PackPorter] Exportando instancia "${name}" a "${saveRes.path}"...`, 'info');
            btn.disabled = true;
            try {
              const res = await api.packs.export({ profileId: id, outputPath: saveRes.path });
              if (res.success) {
                appendLog(`[PackPorter] Instancia exportada con éxito en: ${saveRes.path} (${res.pack?.stats?.totalFiles || 0} archivos).`, 'success');
              } else {
                throw new Error(res.error || 'Fallo desconocido al exportar.');
              }
            } catch (err) {
              appendLog(`[PackPorter Error] ${err.message}`, 'error');
              alert(`Error al exportar .shubapack: ${err.message}`);
            } finally {
              btn.disabled = false;
            }
          }
        });
      });

      document.querySelectorAll('.btn-share-instance-code').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = e.currentTarget.getAttribute('data-id');
          openExportCodeModal(id);
        });
      });
    } catch (err) {
      appendLog(`Error cargando instancias: ${err.message}`, 'error');
    }
  }

  // Activa un perfil y refresca el dock y listado de instancias de forma segura
  async function switchActiveProfile(id) {
    if (!id) return;
    try {
      await api.profiles.setActive(id);
      await loadProfiles();
    } catch (err) {
      console.warn('Error al activar perfil:', err);
    }
  }

  // Importar archivo .shubapack
  if (btnImportShubapack) {
    btnImportShubapack.addEventListener('click', async () => {
      try {
        const selectRes = await api.packs.selectImportFile();
        if (!selectRes.canceled && selectRes.path) {
          appendLog(`[PackPorter] Importando paquete "${selectRes.path}"...`, 'info');
          btnImportShubapack.disabled = true;
          const res = await api.packs.import({ packFilePath: selectRes.path });
          if (res.success) {
            appendLog(`[PackPorter] Instancia "${res.profile?.name}" importada exitosamente. Se instalaron ${res.modsCount || 0} mods.`, 'success');
            await loadProfiles();
            switchMainView('profiles');
          } else {
            throw new Error(res.error || 'Error al importar el archivo .shubapack.');
          }
        }
      } catch (err) {
        appendLog(`[PackPorter Error] ${err.message}`, 'error');
        alert(`Error al importar .shubapack: ${err.message}`);
      } finally {
        btnImportShubapack.disabled = false;
      }
    });
  }

  // Importar Modpack de CurseForge (.zip) o Modrinth (.mrpack) desde Instancias
  const btnImportModpackInstances = document.getElementById('btn-import-modpack-instances');
  if (btnImportModpackInstances) {
    btnImportModpackInstances.addEventListener('click', async () => {
      try {
        const selectRes = await api.mods.selectModpackFile();
        if (!selectRes.canceled && selectRes.path) {
          appendLog(`[Modpacks] Importando paquete "${selectRes.path}" como nueva instancia...`, 'info');
          btnImportModpackInstances.disabled = true;

          const installRes = await api.mods.installModpackFile({
            packPath: selectRes.path,
            createProfile: true,
            instancePath: null
          });

          if (installRes.success) {
            appendLog(`[Modpacks] ¡Modpack "${installRes.name}" importado con éxito! Se instalaron ${installRes.filesCount || 0} archivos.`, 'success');
            try {
              const newProfileId = installRes.profile?.id;
              if (newProfileId) {
                await api.profiles.setActive(newProfileId);
              }
              await loadProfiles();
              switchMainView('profiles');
            } catch (uiErr) {
              console.warn('[Modpack UI] Advertencia al refrescar vista de instancias:', uiErr);
              appendLog(`[Modpack UI] Advertencia al refrescar vista de instancias: ${uiErr.message}`, 'warn');
            }
          } else {
            throw new Error(installRes.error || 'Error al procesar el modpack.');
          }
        }
      } catch (err) {
        appendLog(`[Modpack Error] ${err.message}`, 'error');
        alert(`Error al importar modpack: ${err.message}`);
      } finally {
        if (btnImportModpackInstances) btnImportModpackInstances.disabled = false;
      }
    });
  }

  // =======================================================
  // CREACIÓN DE INSTANCIAS & MODLOADER RADIO PILLS
  // =======================================================
  function setupLoaderRadioPills(containerId, selectId, onChangeCallback) {
    const container = document.getElementById(containerId);
    const select = document.getElementById(selectId);
    if (!container || !select) return;

    container.addEventListener('click', (e) => {
      const pill = e.target.closest('.loader-radio-pill');
      if (!pill) return;
      const loader = (pill.getAttribute('data-loader') || '').toLowerCase().trim();
      if (!loader) return;

      container.querySelectorAll('.loader-radio-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');

      if (select.value !== loader) {
        select.value = loader;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (typeof onChangeCallback === 'function') {
        onChangeCallback(loader);
      }
    });
  }

  function syncLoaderRadioPills(containerId, loaderValue) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const target = (loaderValue || 'vanilla').toLowerCase().trim();
    container.querySelectorAll('.loader-radio-pill').forEach((pill) => {
      const pLoader = (pill.getAttribute('data-loader') || '').toLowerCase().trim();
      if (pLoader === target) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });
  }

  // Inicializar radio pills interactivos para Creación y Edición
  setupLoaderRadioPills('create-loader-radio-pills', 'select-profile-loader', () => updateLoaderVersionsInModal());
  setupLoaderRadioPills('edit-loader-radio-pills', 'select-edit-profile-loader', () => updateEditLoaderVersions());

  // Selector de Edición (Java vs Bedrock)
  const createEditionPills = document.querySelectorAll('#create-edition-radio-pills .loader-radio-pill');
  createEditionPills.forEach((pill) => {
    pill.addEventListener('click', async () => {
      const edition = pill.getAttribute('data-edition') || 'java';
      createEditionPills.forEach((p) => p.classList.toggle('active', p === pill));
      const inputEdition = document.getElementById('input-create-profile-edition');
      if (inputEdition) inputEdition.value = edition;

      const javaFields = document.getElementById('create-profile-java-fields');
      const bedrockFields = document.getElementById('create-profile-bedrock-fields');

      if (edition === 'bedrock') {
        if (javaFields) javaFields.style.display = 'none';
        if (bedrockFields) bedrockFields.style.display = 'block';
        if (!inputCreateProfileIcon?.value && createProfileIconPreview) {
          createProfileIconPreview.src = 'assets/block_bedrock.webp';
        }

        const statusDot = document.getElementById('bedrock-status-dot');
        const statusText = document.getElementById('bedrock-status-text');
        const btnStore = document.getElementById('btn-bedrock-open-store-modal');

        if (statusText) statusText.textContent = window.i18n?.t ? window.i18n.t('bedrock.detecting') : 'Comprobando instalación de Windows...';

        try {
          const info = await api.bedrock.getInfo();
          if (info && info.installed) {
            if (statusDot) statusDot.style.background = '#10b981';
            if (statusText) statusText.textContent = window.i18n?.t ? window.i18n.t('bedrock.installed') : '✔ Instalación oficial de Bedrock detectada en Windows.';
            if (btnStore) btnStore.style.display = 'none';
          } else {
            if (statusDot) statusDot.style.background = '#f59e0b';
            if (statusText) statusText.textContent = window.i18n?.t ? window.i18n.t('bedrock.notInstalled') : '⚠ No detectado en este equipo. Requiere instalación desde Microsoft Store.';
            if (btnStore) btnStore.style.display = 'inline-block';
          }
        } catch (_) {}
      } else {
        if (javaFields) javaFields.style.display = 'block';
        if (bedrockFields) bedrockFields.style.display = 'none';
        if (!inputCreateProfileIcon?.value && createProfileIconPreview) {
          const ldr = selectProfileLoader?.value || 'vanilla';
          createProfileIconPreview.src = (ldr === 'vanilla') ? 'assets/block_grass.webp' : 'assets/logo.png';
        }
      }
    });
  });

  const btnBedrockStoreModal = document.getElementById('btn-bedrock-open-store-modal');
  if (btnBedrockStoreModal) {
    btnBedrockStoreModal.addEventListener('click', () => {
      api.bedrock.openStore().catch(() => {});
    });
  }

  function openCreateProfileModal() {
    if (!modalCreateProfile) return;
    modalCreateProfile.classList.add('active');
    modalCreateProfile.style.setProperty('display', 'flex', 'important');
    if (inputProfileName) inputProfileName.value = '';
    if (inputCreateProfileIcon) inputCreateProfileIcon.value = '';
    if (createProfileIconPreview) createProfileIconPreview.src = 'assets/block_grass.webp';
    
    // Vanilla por defecto al crear nuevas instancias según preferencia del usuario
    if (selectProfileLoader) selectProfileLoader.value = 'vanilla';
    syncLoaderRadioPills('create-loader-radio-pills', 'vanilla');
    if (typeof updateLoaderVersionsInModal === 'function') updateLoaderVersionsInModal();

    // Restablecer selección de edición a Java por defecto
    const editionPills = document.querySelectorAll('#create-edition-radio-pills .loader-radio-pill');
    const javaFields = document.getElementById('create-profile-java-fields');
    const bedrockFields = document.getElementById('create-profile-bedrock-fields');
    const inputEdition = document.getElementById('input-create-profile-edition');

    if (inputEdition) inputEdition.value = 'java';
    editionPills.forEach((p) => {
      if (p.getAttribute('data-edition') === 'java') p.classList.add('active');
      else p.classList.remove('active');
    });
    if (javaFields) javaFields.style.display = 'block';
    if (bedrockFields) bedrockFields.style.display = 'none';

    if (selectProfileMc) {
      if (!selectProfileMc.options || selectProfileMc.options.length === 0) {
        if (typeof loadVersionsList === 'function') {
          loadVersionsList().then(() => {
            if (allCachedMcVersions && allCachedMcVersions.length > 0) {
              const bestVer = allCachedMcVersions.includes('1.21.1') ? '1.21.1' : allCachedMcVersions[0];
              selectProfileMc.value = bestVer;
            }
            updateLoaderVersionsInModal().catch(() => {});
          }).catch(() => {});
        }
      } else if (allCachedMcVersions && allCachedMcVersions.length > 0) {
        if (!selectProfileMc.value) {
          const bestVer = allCachedMcVersions.includes('1.21.1') ? '1.21.1' : allCachedMcVersions[0];
          selectProfileMc.value = bestVer;
        }
      }
    }
    updateLoaderVersionsInModal().catch(() => {});
  }

  function closeCreateProfileModal() {
    if (!modalCreateProfile) return;
    modalCreateProfile.classList.remove('active');
    modalCreateProfile.style.setProperty('display', 'none', 'important');
  }

  if (modalCreateProfile) {
    modalCreateProfile.addEventListener('click', (e) => {
      if (e.target === modalCreateProfile) {
        closeCreateProfileModal();
      }
    });
  }

  if (btnOpenCreateModal) btnOpenCreateModal.addEventListener('click', openCreateProfileModal);
  if (btnCreateProfileTop) btnCreateProfileTop.addEventListener('click', openCreateProfileModal);
  if (btnCloseModal) btnCloseModal.addEventListener('click', closeCreateProfileModal);
  if (btnCancelModal) btnCancelModal.addEventListener('click', closeCreateProfileModal);

  if (btnSelectCreateIcon) {
    btnSelectCreateIcon.addEventListener('click', async () => {
      const res = await api.profiles.selectIconDialog();
      if (!res.canceled && res.dataUrl) {
        if (inputCreateProfileIcon) inputCreateProfileIcon.value = res.dataUrl;
        if (createProfileIconPreview) createProfileIconPreview.src = res.dataUrl;
      }
    });
  }

  if (btnResetCreateIcon) {
    btnResetCreateIcon.addEventListener('click', () => {
      if (inputCreateProfileIcon) inputCreateProfileIcon.value = '';
      const inputEdition = document.getElementById('input-create-profile-edition');
      const isBedrock = inputEdition && inputEdition.value === 'bedrock';
      const ldr = selectProfileLoader?.value || 'vanilla';
      const defaultIcon = isBedrock ? 'assets/block_bedrock.webp' : ((ldr === 'vanilla') ? 'assets/block_grass.webp' : 'assets/logo.png');
      if (createProfileIconPreview) createProfileIconPreview.src = defaultIcon;
    });
  }

  async function updateLoaderVersionsInModal() {
    const mc = selectProfileMc ? selectProfileMc.value : '1.21.1';
    const loader = selectProfileLoader ? (selectProfileLoader.value || 'vanilla').toLowerCase().trim() : 'vanilla';
    syncLoaderRadioPills('create-loader-radio-pills', loader);

    if (loader === 'vanilla') {
      if (loaderFetchingIndicator) loaderFetchingIndicator.style.display = 'none';
      if (selectProfileLoaderVersion) {
        selectProfileLoaderVersion.innerHTML = '<option value="">Vanilla (Sin loader)</option>';
        selectProfileLoaderVersion.disabled = false;
      }
      return;
    }

    if (loaderFetchingIndicator) loaderFetchingIndicator.style.display = 'inline';
    if (selectProfileLoaderVersion) {
      selectProfileLoaderVersion.disabled = true;
      selectProfileLoaderVersion.innerHTML = '<option value="">Consultando versiones...</option>';
    }

    try {
      const versions = await api.loaders.getVersions(loader, mc);
      if (selectProfileLoaderVersion) {
        selectProfileLoaderVersion.innerHTML = '';
        if (!versions || versions.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.textContent = `No hay versiones de ${loader} para MC ${mc}`;
          selectProfileLoaderVersion.appendChild(opt);
        } else {
          versions.forEach((v, index) => {
            const opt = document.createElement('option');
            const cleanVersion = String(typeof v === 'object' ? (v.version || v.id) : v).split(' ')[0].trim();
            opt.value = cleanVersion;
            opt.textContent = `${cleanVersion} ${index === 0 ? '(Recomendada)' : ''}`;
            selectProfileLoaderVersion.appendChild(opt);
          });
        }
      }
    } catch (e) {
      if (selectProfileLoaderVersion) {
        selectProfileLoaderVersion.innerHTML = `<option value="">Error al consultar versiones de ${loader}</option>`;
      }
    } finally {
      if (loaderFetchingIndicator) loaderFetchingIndicator.style.display = 'none';
      if (selectProfileLoaderVersion) selectProfileLoaderVersion.disabled = false;
    }
  }

  selectProfileMc.addEventListener('change', updateLoaderVersionsInModal);
  selectProfileLoader.addEventListener('change', updateLoaderVersionsInModal);

  btnConfirmCreateProfile.addEventListener('click', async () => {
    const name = inputProfileName.value.trim();
    if (!name) {
      alert('Por favor ingresa un nombre para la instancia.');
      return;
    }

    btnConfirmCreateProfile.disabled = true;
    btnConfirmCreateProfile.textContent = 'Creando Instancia...';

    try {
      const edition = document.getElementById('input-create-profile-edition')?.value || 'java';
      let profilePayload;

      if (edition === 'bedrock') {
        profilePayload = {
          name,
          edition: 'bedrock',
          loader: 'Bedrock',
          loaderVersion: 'Official',
          mcVersion: 'Bedrock Latest',
          icon: (inputCreateProfileIcon ? inputCreateProfileIcon.value.trim() : '') || 'assets/block_bedrock.webp',
          ramMin: '0',
          ramMax: '0'
        };
      } else {
        const cleanLoaderVer = (selectProfileLoaderVersion.value || '').split(' ')[0].trim();
        const ramMin = (inputProfileRamMin.value || '2G').trim();
        const ramMax = (inputProfileRamMax.value || '8G').trim();
        const ldr = selectProfileLoader.value || 'vanilla';
        const defaultIcon = (ldr === 'vanilla') ? 'assets/block_grass.webp' : 'assets/logo.png';

        profilePayload = {
          name,
          edition: 'java',
          mcVersion: selectProfileMc.value || '26.3',
          loader: ldr,
          loaderVersion: cleanLoaderVer,
          icon: (inputCreateProfileIcon ? inputCreateProfileIcon.value.trim() : '') || defaultIcon,
          ramMin,
          ramMax,
          memoryMin: ramMin,
          memoryMax: ramMax
        };
      }

      const res = await api.profiles.create(profilePayload);
      if (res && res.success === false) {
        throw new Error(res.error || 'Fallo al crear instancia.');
      }

      appendLog(`[Instancias] Instancia "${name}" creada exitosamente.`, 'success');
      closeCreateProfileModal();
      await loadProfiles();
      switchMainView('profiles');
    } catch (err) {
      alert(`Error al crear instancia: ${err.message}`);
    } finally {
      btnConfirmCreateProfile.disabled = false;
      btnConfirmCreateProfile.textContent = 'Crear Instancia';
    }
  });

  // =======================================================
  // EDICIÓN LIBRE DE INSTANCIAS (100% DESBLOQUEADO)
  // =======================================================
  async function openEditProfileModal(profile) {
    if (!profile) return;
    inputEditProfileId.value = profile.id;
    inputEditProfileName.value = profile.name || '';

    const currentIcon = profile.icon || '';
    if (inputEditProfileIcon) inputEditProfileIcon.value = currentIcon;
    if (editProfileIconPreview) {
      editProfileIconPreview.src = resolveInstanceIcon(currentIcon);
    }

    const inputEditBanner = document.getElementById('input-edit-profile-banner');
    const editBannerPreview = document.getElementById('edit-profile-banner-preview');
    const editBannerHint = document.getElementById('edit-profile-banner-hint');
    const btnClearInstanceBanner = document.getElementById('btn-clear-instance-banner');
    const inputEditAccent = document.getElementById('input-edit-profile-accent');
    const currentBanner = profile.banner || '';
    const currentAccent = profile.accentColor || '';
    if (inputEditBanner) inputEditBanner.value = currentBanner;
    if (editBannerPreview) {
      editBannerPreview.style.backgroundImage = currentBanner ? `url("${currentBanner}")` : '';
    }
    if (editBannerHint) editBannerHint.style.display = currentBanner ? 'none' : 'inline';
    if (btnClearInstanceBanner) btnClearInstanceBanner.style.display = currentBanner ? 'inline-flex' : 'none';
    if (inputEditAccent) inputEditAccent.value = currentAccent;
    document.querySelectorAll('#edit-profile-accent-swatches .accent-swatch').forEach((sw) => {
      sw.classList.toggle('active', (sw.getAttribute('data-color') || '') === currentAccent);
    });

    if (selectEditProfileMc) {
      if (allCachedMcVersions && allCachedMcVersions.length > 0) {
        selectEditProfileMc.innerHTML = '';
        if (!allCachedMcVersions.includes(profile.mcVersion) && profile.mcVersion) {
          const customOpt = document.createElement('option');
          customOpt.value = profile.mcVersion;
          customOpt.textContent = `${profile.mcVersion} (Actual)`;
          selectEditProfileMc.appendChild(customOpt);
        }
        allCachedMcVersions.forEach((ver) => {
          const opt = document.createElement('option');
          opt.value = ver;
          opt.textContent = ver;
          selectEditProfileMc.appendChild(opt);
        });
      }
      selectEditProfileMc.value = profile.mcVersion || '1.21.1';
    }

    if (selectEditProfileLoader) {
      const currentLoader = (profile.loader || 'neoforge').toLowerCase();
      let matched = 'neoforge';
      if (currentLoader.includes('forge') && !currentLoader.includes('neo')) matched = 'forge';
      else if (currentLoader.includes('fabric')) matched = 'fabric';
      else if (currentLoader.includes('quilt')) matched = 'quilt';
      else if (currentLoader.includes('vanilla')) matched = 'vanilla';
      else matched = 'neoforge';
      selectEditProfileLoader.value = matched;
      syncLoaderRadioPills('edit-loader-radio-pills', matched);
    }

    const currentLoaderVer = (profile.loaderVersion || '21.1.265').split(' ')[0].trim();
    if (inputEditProfileLoaderVer) {
      inputEditProfileLoaderVer.value = currentLoaderVer;
    }

    if (selectEditProfileJava) {
      const jSel = profile.javaSelection || 'auto';
      selectEditProfileJava.value = jSel;
      if (editProfileCustomJavaGroup) {
        editProfileCustomJavaGroup.style.display = (jSel === 'custom') ? 'block' : 'none';
      }
    }
    if (inputEditProfileCustomJava) {
      inputEditProfileCustomJava.value = profile.javaPath || '';
    }

    inputEditProfileRamMin.value = profile.ramMin || profile.memoryMin || '2G';
    inputEditProfileRamMax.value = profile.ramMax || profile.memoryMax || '8G';

    modalEditProfile.classList.add('active');
    await updateEditLoaderVersions(currentLoaderVer);
  }

  async function updateEditLoaderVersions(preselectVer = null) {
    if (!selectEditProfileMc || !selectEditProfileLoader || !selectEditProfileLoaderVersion) return;
    const mc = selectEditProfileMc.value;
    const loader = (selectEditProfileLoader.value || 'neoforge').toLowerCase().trim();
    syncLoaderRadioPills('edit-loader-radio-pills', loader);

    if (editLoaderFetchingIndicator) editLoaderFetchingIndicator.style.display = 'inline';
    selectEditProfileLoaderVersion.disabled = true;
    selectEditProfileLoaderVersion.innerHTML = '<option value="">Consultando versiones...</option>';

    try {
      const versions = await api.loaders.getVersions(loader, mc);
      selectEditProfileLoaderVersion.innerHTML = '';

      if (versions.length === 0 || loader.toLowerCase() === 'vanilla') {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Vanilla (Sin loader)';
        selectEditProfileLoaderVersion.appendChild(opt);
        if (inputEditProfileLoaderVer) inputEditProfileLoaderVer.value = '';
      } else {
        let hasMatched = false;
        versions.forEach((v, index) => {
          const opt = document.createElement('option');
          const cleanVersion = String(v).split(' ')[0].trim();
          opt.value = cleanVersion;
          opt.textContent = `${cleanVersion} ${index === 0 ? '(Recomendada)' : ''}`;
          if (preselectVer && cleanVersion === preselectVer) {
            opt.selected = true;
            hasMatched = true;
          }
          selectEditProfileLoaderVersion.appendChild(opt);
        });

        if (preselectVer && !hasMatched && preselectVer !== 'latest' && preselectVer !== '') {
          const customOpt = document.createElement('option');
          customOpt.value = preselectVer;
          customOpt.textContent = `${preselectVer} (Actual)`;
          customOpt.selected = true;
          selectEditProfileLoaderVersion.insertBefore(customOpt, selectEditProfileLoaderVersion.firstChild);
        }

        if (inputEditProfileLoaderVer && (!inputEditProfileLoaderVer.value || preselectVer)) {
          inputEditProfileLoaderVer.value = selectEditProfileLoaderVersion.value || '';
        }
      }
    } catch (e) {
      selectEditProfileLoaderVersion.innerHTML = `<option value="${preselectVer || '21.1.265'}">${preselectVer || '21.1.265'}</option>`;
    } finally {
      if (editLoaderFetchingIndicator) editLoaderFetchingIndicator.style.display = 'none';
      selectEditProfileLoaderVersion.disabled = false;
    }
  }

  function closeEditProfileModal() {
    modalEditProfile.classList.remove('active');
  }

  btnCloseEditModal.addEventListener('click', closeEditProfileModal);
  btnCancelEditModal.addEventListener('click', closeEditProfileModal);

  if (btnSelectEditIcon) {
    btnSelectEditIcon.addEventListener('click', async () => {
      const res = await api.profiles.selectIconDialog();
      if (!res.canceled && res.dataUrl) {
        if (inputEditProfileIcon) inputEditProfileIcon.value = res.dataUrl;
        if (editProfileIconPreview) editProfileIconPreview.src = res.dataUrl;
      }
    });
  }

  if (btnResetEditIcon) {
    btnResetEditIcon.addEventListener('click', () => {
      if (inputEditProfileIcon) inputEditProfileIcon.value = '';
      if (editProfileIconPreview) editProfileIconPreview.src = 'assets/logo.png';
    });
  }

  // =======================================================
  // MODAL ELEGIR IMAGEN DE PERFIL (HISTORIAL Y MIS IMÁGENES)
  // =======================================================
  const modalChooseProfileIcon = document.getElementById('modal-choose-profile-icon');
  const btnCloseChooseIconModal = document.getElementById('btn-close-choose-icon-modal');
  const btnCancelChooseIcon = document.getElementById('btn-cancel-choose-icon');
  const btnConfirmChooseIcon = document.getElementById('btn-confirm-choose-icon');
  const btnUploadCustomIcon = document.getElementById('btn-upload-custom-icon');
  const gridUserCustomIcons = document.getElementById('grid-user-custom-icons');
  const gridOfficialCovers = document.getElementById('grid-official-covers');
  const btnOpenChooseIconCreate = document.getElementById('btn-open-choose-icon-create');
  const btnOpenChooseIconEdit = document.getElementById('btn-open-choose-icon-edit');
  const chooseIconTabs = document.querySelectorAll('.choose-icon-tab');
  const chooseIconPanels = document.querySelectorAll('.choose-icon-tab-panel');

  let currentIconTarget = 'create';
  let selectedIconDataUrl = null;

  async function openChooseIconModal(target = 'create') {
    if (!modalChooseProfileIcon) return;
    currentIconTarget = target;
    selectedIconDataUrl = null;
    if (btnConfirmChooseIcon) btnConfirmChooseIcon.disabled = true;

    modalChooseProfileIcon.classList.add('active');
    modalChooseProfileIcon.style.setProperty('display', 'flex', 'important');

    switchChooseIconTab('user');
    await loadUserIconHistory();
    loadOfficialIcons();
  }

  function closeChooseIconModal() {
    if (!modalChooseProfileIcon) return;
    modalChooseProfileIcon.classList.remove('active');
    modalChooseProfileIcon.style.setProperty('display', 'none', 'important');
  }

  function switchChooseIconTab(tabName) {
    chooseIconTabs.forEach((t) => {
      if (t.dataset.tab === tabName) t.classList.add('active');
      else t.classList.remove('active');
    });
    chooseIconPanels.forEach((p) => {
      if ((tabName === 'user' && p.id === 'tab-content-user-icons') || (tabName === 'official' && p.id === 'tab-content-official-icons')) {
        p.classList.add('active');
        p.style.setProperty('display', 'block', 'important');
      } else {
        p.classList.remove('active');
        p.style.setProperty('display', 'none', 'important');
      }
    });
  }

  chooseIconTabs.forEach((t) => {
    t.addEventListener('click', () => switchChooseIconTab(t.dataset.tab));
  });

  async function loadUserIconHistory() {
    if (!gridUserCustomIcons) return;
    const existingCards = gridUserCustomIcons.querySelectorAll('.choose-icon-item-card');
    existingCards.forEach((c) => c.remove());

    try {
      const history = await api.profiles.getIconHistory();
      if (Array.isArray(history) && history.length > 0) {
        history.forEach((item) => {
          if (!item || !item.dataUrl) return;
          const card = document.createElement('div');
          card.className = 'choose-icon-item-card';
          card.dataset.url = item.dataUrl;
          card.title = item.fileName || (window.i18n?.t ? window.i18n.t('chooseIcon.prevIcon', 'Icono previo') : 'Icono previo');
          card.innerHTML = `<img src="${item.dataUrl}" alt="Icono" />`;
          card.addEventListener('click', () => {
            gridUserCustomIcons.querySelectorAll('.choose-icon-item-card').forEach((c) => c.classList.remove('selected'));
            if (gridOfficialCovers) gridOfficialCovers.querySelectorAll('.choose-icon-item-card').forEach((c) => c.classList.remove('selected'));
            card.classList.add('selected');
            selectedIconDataUrl = item.dataUrl;
            if (btnConfirmChooseIcon) btnConfirmChooseIcon.disabled = false;
          });
          gridUserCustomIcons.appendChild(card);
        });
      }
    } catch (err) {
      console.warn('Error cargando historial de iconos:', err);
    }
  }

  function loadOfficialIcons() {
    if (!gridOfficialCovers) return;
    gridOfficialCovers.innerHTML = '';
    const officialCovers = [
      { name: window.i18n?.t ? window.i18n.t('chooseIcon.officialShubaCore', 'ShubaCore Oficial') : 'ShubaCore Oficial', url: 'assets/logo.png' },
      { name: window.i18n?.t ? window.i18n.t('chooseIcon.officialShubaClient', 'ShubaClient Mod') : 'ShubaClient Mod', url: 'assets/shubaclient_mod_logo.png' }
    ];
    officialCovers.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'choose-icon-item-card';
      card.dataset.url = item.url;
      card.title = item.name;
      card.innerHTML = `<img src="${item.url}" alt="${item.name}" />`;
      card.addEventListener('click', () => {
        gridOfficialCovers.querySelectorAll('.choose-icon-item-card').forEach((c) => c.classList.remove('selected'));
        if (gridUserCustomIcons) gridUserCustomIcons.querySelectorAll('.choose-icon-item-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedIconDataUrl = item.url;
        if (btnConfirmChooseIcon) btnConfirmChooseIcon.disabled = false;
      });
      gridOfficialCovers.appendChild(card);
    });
  }

  if (btnUploadCustomIcon) {
    btnUploadCustomIcon.addEventListener('click', async () => {
      const res = await api.profiles.selectIconDialog();
      if (!res.canceled && res.dataUrl) {
        selectedIconDataUrl = res.dataUrl;
        if (btnConfirmChooseIcon) btnConfirmChooseIcon.disabled = false;
        await loadUserIconHistory();
        const firstCard = gridUserCustomIcons.querySelector('.choose-icon-item-card');
        if (firstCard) firstCard.classList.add('selected');
      }
    });
  }

  if (btnConfirmChooseIcon) {
    btnConfirmChooseIcon.addEventListener('click', () => {
      if (!selectedIconDataUrl) return;
      if (currentIconTarget === 'create') {
        if (inputCreateProfileIcon) inputCreateProfileIcon.value = selectedIconDataUrl;
        if (createProfileIconPreview) createProfileIconPreview.src = selectedIconDataUrl;
      } else {
        if (inputEditProfileIcon) inputEditProfileIcon.value = selectedIconDataUrl;
        if (editProfileIconPreview) editProfileIconPreview.src = selectedIconDataUrl;
      }
      closeChooseIconModal();
    });
  }

  if (btnCloseChooseIconModal) btnCloseChooseIconModal.addEventListener('click', closeChooseIconModal);
  if (btnCancelChooseIcon) btnCancelChooseIcon.addEventListener('click', closeChooseIconModal);

  if (btnOpenChooseIconCreate) {
    btnOpenChooseIconCreate.addEventListener('click', (e) => {
      e.stopPropagation();
      openChooseIconModal('create');
    });
  }
  if (createProfileIconPreview) {
    createProfileIconPreview.addEventListener('click', () => openChooseIconModal('create'));
  }

  if (btnOpenChooseIconEdit) {
    btnOpenChooseIconEdit.addEventListener('click', (e) => {
      e.stopPropagation();
      openChooseIconModal('edit');
    });
  }
  if (editProfileIconPreview) {
    editProfileIconPreview.addEventListener('click', () => openChooseIconModal('edit'));
  }

  selectEditProfileMc.addEventListener('change', () => updateEditLoaderVersions());
  selectEditProfileLoader.addEventListener('change', () => updateEditLoaderVersions());
  selectEditProfileLoaderVersion.addEventListener('change', () => {
    if (inputEditProfileLoaderVer) {
      inputEditProfileLoaderVer.value = selectEditProfileLoaderVersion.value;
    }
  });

  selectEditProfileJava.addEventListener('change', () => {
    if (editProfileCustomJavaGroup) {
      editProfileCustomJavaGroup.style.display = (selectEditProfileJava.value === 'custom') ? 'block' : 'none';
    }
  });

  if (btnBrowseEditProfileJava) {
    btnBrowseEditProfileJava.addEventListener('click', async () => {
      const res = await api.config.selectJava();
      if (!res.canceled && res.path && inputEditProfileCustomJava) {
        inputEditProfileCustomJava.value = res.path;
      }
    });
  }

  btnConfirmEditProfile.addEventListener('click', async () => {
    const id = inputEditProfileId.value;
    const name = inputEditProfileName.value.trim();
    if (!id || !name) {
      alert('Por favor ingresa un nombre válido para la instancia.');
      return;
    }

    const mcVersion = selectEditProfileMc ? selectEditProfileMc.value : '1.21.1';
    const loader = selectEditProfileLoader ? selectEditProfileLoader.value : 'neoforge';
    const rawLoaderVer = (inputEditProfileLoaderVer.value || selectEditProfileLoaderVersion?.value || '').trim();
    const cleanLoaderVer = loader.toLowerCase() === 'vanilla' ? '' : (rawLoaderVer.split(' ')[0].trim() || 'latest');
    const javaSelection = selectEditProfileJava ? selectEditProfileJava.value : 'auto';
    const javaPath = inputEditProfileCustomJava ? inputEditProfileCustomJava.value.trim() : '';
    const ramMin = (inputEditProfileRamMin.value || '2G').trim();
    const ramMax = (inputEditProfileRamMax.value || '8G').trim();

    btnConfirmEditProfile.disabled = true;
    btnConfirmEditProfile.textContent = 'Guardando...';

    try {
      const bannerVal = document.getElementById('input-edit-profile-banner')?.value?.trim() || null;
      const accentVal = document.getElementById('input-edit-profile-accent')?.value?.trim() || null;
      const res = await api.profiles.update(id, {
        name,
        mcVersion,
        loader,
        loaderVersion: cleanLoaderVer,
        icon: (inputEditProfileIcon ? inputEditProfileIcon.value.trim() : '') || 'assets/logo.png',
        banner: bannerVal,
        accentColor: accentVal,
        javaSelection,
        javaPath,
        ramMin,
        ramMax,
        memoryMin: ramMin,
        memoryMax: ramMax
      });

      if (res && res.success === false) {
        throw new Error(res.error || 'Error al actualizar instancia');
      }

      appendLog(`[Instancias] Instancia "${name}" actualizada con éxito.`, 'success');
      closeEditProfileModal();
      await loadProfiles();
    } catch (err) {
      alert(`Error al actualizar instancia: ${err.message}`);
    } finally {
      btnConfirmEditProfile.disabled = false;
      btnConfirmEditProfile.textContent = 'Guardar Cambios';
    }
  });

  // Listeners de Banner y Color de Acento para Instancias
  (function initInstanceBannerEditor() {
    const btnUploadBanner = document.getElementById('btn-upload-instance-banner');
    const btnClearBanner = document.getElementById('btn-clear-instance-banner');
    const inputBannerFile = document.getElementById('input-edit-profile-banner-file');
    const inputBannerVal = document.getElementById('input-edit-profile-banner');
    const bannerPreview = document.getElementById('edit-profile-banner-preview');
    const bannerHint = document.getElementById('edit-profile-banner-hint');
    const inputAccentVal = document.getElementById('input-edit-profile-accent');

    if (btnUploadBanner && inputBannerFile) {
      btnUploadBanner.addEventListener('click', () => inputBannerFile.click());
      inputBannerFile.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxW = 640;
            const maxH = 200;
            const scale = Math.min(maxW / img.width, maxH / img.height, 1);
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            if (inputBannerVal) inputBannerVal.value = dataUrl;
            if (bannerPreview) bannerPreview.style.backgroundImage = `url("${dataUrl}")`;
            if (bannerHint) bannerHint.style.display = 'none';
            if (btnClearBanner) btnClearBanner.style.display = 'inline-flex';
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        inputBannerFile.value = '';
      });
    }

    if (btnClearBanner) {
      btnClearBanner.addEventListener('click', () => {
        if (inputBannerVal) inputBannerVal.value = '';
        if (bannerPreview) bannerPreview.style.backgroundImage = '';
        if (bannerHint) bannerHint.style.display = 'inline';
        btnClearBanner.style.display = 'none';
      });
    }

    document.querySelectorAll('#edit-profile-accent-swatches .accent-swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('#edit-profile-accent-swatches .accent-swatch').forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        if (inputAccentVal) inputAccentVal.value = sw.getAttribute('data-color') || '';
      });
    });
  })();

  // =======================================================
  // CARGA DE VERSIONES OFICIALES DE MOJANG (26.X HASTA 1.0 + SNAPSHOTS)
  // =======================================================
  const checkIncludeSnapshotsProfile = document.getElementById('check-include-snapshots-profile');
  const checkIncludeSnapshotsServer = document.getElementById('check-include-snapshots-server');

  async function loadVersionsList(includeSnapshots = false) {
    try {
      const snapActive = includeSnapshots || (checkIncludeSnapshotsProfile ? checkIncludeSnapshotsProfile.checked : false);
      const versions = await api.system.getVersions({ includeSnapshots: snapActive, detailed: true });
      if (Array.isArray(versions) && versions.length > 0) {
        allCachedMcVersions = versions.map((v) => (typeof v === 'object' ? v.id : v));
        const prevVal = selectProfileMc ? selectProfileMc.value : '';
        if (selectProfileMc) selectProfileMc.innerHTML = '';

        // Versión recomendada por defecto
        const defaultVer = allCachedMcVersions.includes('26.3')
          ? '26.3'
          : (allCachedMcVersions.includes('1.21.4') ? '1.21.4' : (allCachedMcVersions.includes('1.21.1') ? '1.21.1' : allCachedMcVersions[0]));
        const targetVal = prevVal && allCachedMcVersions.includes(prevVal) ? prevVal : defaultVer;

        versions.forEach((verObj) => {
          const id = typeof verObj === 'object' ? verObj.id : verObj;
          const isSnapshot = typeof verObj === 'object' ? verObj.type === 'snapshot' : id.includes('snapshot');
          const opt = document.createElement('option');
          opt.value = id;
          opt.textContent = isSnapshot ? `${id} (Snapshot)` : id;
          if (id === targetVal) opt.selected = true;
          if (selectProfileMc) selectProfileMc.appendChild(opt);
        });
        if (selectProfileMc && !selectProfileMc.value) selectProfileMc.value = targetVal;
      }
    } catch (e) {
      console.warn('Error al cargar versiones de Mojang:', e);
    }
  }

  if (checkIncludeSnapshotsProfile) {
    checkIncludeSnapshotsProfile.addEventListener('change', () => {
      loadVersionsList(checkIncludeSnapshotsProfile.checked);
    });
  }

  // =======================================================
  // CARGA INICIAL DE CONFIGURACIÓN
  // =======================================================
  async function loadConfig() {
    try {
      await loadVersionsList();
      await loadProfiles();

      const config = await api.config.get();

      const selectLauncherLanguage = document.getElementById('select-launcher-language');
      if (selectLauncherLanguage && window.i18n) {
        selectLauncherLanguage.value = window.i18n.getLanguage();
      }

      if (selectLaunchBehavior) {
        const behavior = config.performance?.launchBehavior || (config.performance?.closeOnLaunch ? 'close' : 'hide') || 'hide';
        selectLaunchBehavior.value = behavior;
      }
      if (checkCloseOnLaunch) {
        checkCloseOnLaunch.checked = config.performance?.closeOnLaunch !== false;
      }
      if (checkDiscordRpc && api.discord) {
        const dStatus = await api.discord.getStatus();
        checkDiscordRpc.checked = dStatus ? dStatus.enabled : true;
      }
      const checkGlobalController = document.getElementById('check-global-controller');
      if (checkGlobalController && api.config) {
        const ctrlEnabled = await api.config.getKey('performance.controllerSupport', true);
        checkGlobalController.checked = ctrlEnabled !== false;
        checkGlobalController.addEventListener('change', async () => {
          await api.config.setKey('performance.controllerSupport', checkGlobalController.checked);
          const switchMaster = document.getElementById('switch-controller-master');
          if (switchMaster) switchMaster.checked = checkGlobalController.checked;
        });
      }

      inputInstancePath.value = config.instance?.path || '';
      if (inputCustomJava) inputCustomJava.value = config.performance?.javaPath || '';
      if (selectGlobalJava) selectGlobalJava.value = config.performance?.javaSelection || 'auto';

      // Restauración de sesión persistente desde auth-session.json (<userData>)
      try {
        const savedSession = await api.auth.getSavedSession();
        if (savedSession && savedSession.success) {
          await updatePlayerBadge(savedSession.account, savedSession);
          await refreshMicrosoftAccountState();
          if (savedSession.isPremium) {
            const premName = savedSession.microsoftAccount?.username || savedSession.account?.name || savedSession.shubacoreAccount?.username || 'Premium';
            appendLog(`[Auth] Sesión Microsoft restaurada: "${premName}" (Premium)`, 'info');
          } else {
            const offName = savedSession.shubacoreAccount?.username || savedSession.offlineAccount?.username || savedSession.account?.name || 'Jugador';
            appendLog(`[Auth] Sesión Offline restaurada: "${offName}"`, 'info');
          }
        } else {
          appendLog('[Auth] No se encontró una sesión guardada previa.', 'info');
        }
      } catch (authInitErr) {
        console.warn('Error al cargar sesión persistente (sin sobrescribir auth-session.json):', authInitErr);
      }

      await renderJavaRuntimes();
      await refreshJvmFlags();
    } catch (err) {
      appendLog(`Error al inicializar configuración: ${err.message}`, 'error');
    }
  }

  // Configuración de RAM rápida
  inputMinRam.addEventListener('change', () => {
    if (currentActiveProfile) {
      const val = inputMinRam.value.trim() || '2G';
      api.profiles.update(currentActiveProfile.id, { ramMin: val, memoryMin: val });
    }
    refreshJvmFlags();
  });

  inputMaxRam.addEventListener('change', () => {
    if (currentActiveProfile) {
      const val = inputMaxRam.value.trim() || '8G';
      api.profiles.update(currentActiveProfile.id, { ramMax: val, memoryMax: val });
    }
    refreshJvmFlags();
  });

  const selectLauncherLanguage = document.getElementById('select-launcher-language');
  if (selectLauncherLanguage) {
    selectLauncherLanguage.addEventListener('change', async (e) => {
      if (window.i18n && typeof window.i18n.setLanguage === 'function') {
        await window.i18n.setLanguage(e.target.value, true);
      }
    });
  }

  if (selectLaunchBehavior) {
    selectLaunchBehavior.addEventListener('change', async () => {
      const val = selectLaunchBehavior.value;
      await api.config.set('performance.launchBehavior', val);
      await api.config.set('launchBehavior', val);
      const labels = {
        hide: 'Ocultar en segundo plano y reaparecer al salir',
        keep: 'Mantener ventana abierta',
        close: 'Cerrar launcher completamente'
      };
      appendLog(`[Config] Comportamiento al iniciar el juego: ${labels[val] || val}`, 'info');
    });
  }

  if (checkCloseOnLaunch) {
    checkCloseOnLaunch.addEventListener('change', () => {
      api.config.set('performance.closeOnLaunch', checkCloseOnLaunch.checked);
      appendLog(`[Config] 'Cerrar ShubaCore al jugar': ${checkCloseOnLaunch.checked ? 'ACTIVADO' : 'DESACTIVADO'}`, 'info');
    });
  }

  if (checkDiscordRpc && api.discord) {
    checkDiscordRpc.addEventListener('change', async () => {
      await api.discord.setEnabled(checkDiscordRpc.checked);
      appendLog(`[Discord RPC] Actividad en Discord: ${checkDiscordRpc.checked ? 'ACTIVADA' : 'DESACTIVADA'}`, 'info');
    });
  }

  const checkGlobalController = document.getElementById('check-global-controller');
  if (checkGlobalController && api.config) {
    checkGlobalController.addEventListener('change', async () => {
      await api.config.set('performance.controllerSupport', checkGlobalController.checked);
      if (checkGlobalController.checked && api.controller) {
        await api.controller.ensure();
      }
      appendLog(`[Mando] Soporte nativo para mando: ${checkGlobalController.checked ? 'ACTIVADO' : 'DESACTIVADO'} (Java Agent GLFW sin mods).`, 'info');
    });
  }

  btnBrowseInstance.addEventListener('click', async () => {
    const res = await api.config.selectDirectory(inputInstancePath.value);
    if (!res.canceled && res.path) {
      inputInstancePath.value = res.path;
      appendLog(`[Config] Carpeta compartida cambiada a: ${res.path}`, 'info');
    }
  });

  if (btnBrowseJava) {
    btnBrowseJava.addEventListener('click', async () => {
      const res = await api.config.selectJava();
      if (!res.canceled && res.path) {
        inputCustomJava.value = res.path;
        await api.config.set('performance.javaPath', res.path);
        if (selectGlobalJava) {
          selectGlobalJava.value = 'custom';
          await api.config.set('performance.javaSelection', 'custom');
        }
        appendLog(`[Java] Ruta personalizada establecida: ${res.path}`, 'info');
        await detectJava();
      }
    });
  }

  // =======================================================
  // GESTOR DE VERSIONES DE JAVA (RUNTIMES)
  // =======================================================
  async function renderJavaRuntimes() {
    if (!javaRuntimesList) return;
    javaRuntimesList.innerHTML = '<div class="empty-state">Escaneando versiones de Java...</div>';

    try {
      const runtimes = await api.jvm.scanInstalled();
      if (!Array.isArray(runtimes) || runtimes.length === 0) {
        javaRuntimesList.innerHTML = '<div class="empty-state">No se encontraron runtimes instalados. Instala uno oficial abajo con 1-clic.</div>';
        return;
      }

      javaRuntimesList.innerHTML = '';
      runtimes.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'java-item-row';

        row.innerHTML = `
          <div class="java-item-left">
            <span class="badge ${r.isPortable ? 'badge-premium' : 'badge-neoforge'}">Java ${r.majorVersion}</span>
            <strong>${r.vendor || 'OpenJDK'} (${r.is64Bit ? '64-Bit' : '32-Bit'})</strong>
            <span class="badge ${r.isPortable ? 'badge-offline' : 'badge-idle'}">${r.isPortable ? 'Portable' : 'Sistema'}</span>
          </div>
          <div class="java-item-path" title="${r.path}">${r.path}</div>
        `;
        javaRuntimesList.appendChild(row);
      });
    } catch (err) {
      javaRuntimesList.innerHTML = `<div class="empty-state" style="color: var(--accent-danger);">Error al escanear: ${err.message}</div>`;
    }
  }

  async function installAdoptiumJava(majorVersion, btn) {
    if (btn) btn.disabled = true;
    if (javaInstallStatusBox) {
      javaInstallStatusBox.style.display = 'flex';
      javaInstallProgressBar.style.width = '5%';
      javaInstallStatusText.textContent = `Descargando e instalando Eclipse Temurin Java ${majorVersion} oficial...`;
    }

    appendLog(`[JavaManager] Descargando e instalando Eclipse Temurin Java ${majorVersion}...`, 'info');

    try {
      const result = await api.jvm.install(majorVersion);
      if (result && result.success) {
        if (javaInstallProgressBar) javaInstallProgressBar.style.width = '100%';
        if (javaInstallStatusText) javaInstallStatusText.textContent = `¡Java ${majorVersion} instalado exitosamente!`;
        appendLog(`[JavaManager] ¡Java ${majorVersion} portable instalado y verificado! Ruta: "${result.path}" (${result.vendor})`, 'success');
        await renderJavaRuntimes();
        await detectJava();
        setTimeout(() => {
          if (javaInstallStatusBox) javaInstallStatusBox.style.display = 'none';
        }, 3000);
      } else {
        throw new Error(result?.error || 'Error desconocido al instalar Java.');
      }
    } catch (err) {
      if (javaInstallStatusText) javaInstallStatusText.textContent = `Error: ${err.message}`;
      appendLog(`[JavaManager Error] ${err.message}`, 'error');
      alert(`Error al instalar Java ${majorVersion}: ${err.message}`);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  if (btnScanJava) btnScanJava.addEventListener('click', renderJavaRuntimes);

  [
    { btn: btnInstallJava25, ver: 25 },
    { btn: btnInstallJava21, ver: 21 },
    { btn: btnInstallJava17, ver: 17 },
    { btn: btnInstallJava8, ver: 8 }
  ].forEach(({ btn, ver }) => {
    if (btn) {
      btn.addEventListener('click', () => installAdoptiumJava(ver, btn));
    }
  });

  if (selectGlobalJava) {
    selectGlobalJava.addEventListener('change', async () => {
      const val = selectGlobalJava.value;
      await api.config.set('performance.javaSelection', val);
      appendLog(`[Config] Selector Global de Java establecido en: "${val}"`, 'info');
      await detectJava();
    });
  }

  async function detectJava() {
    const isBedrock = currentActiveProfile && (currentActiveProfile.edition === 'bedrock' || String(currentActiveProfile.loader).toLowerCase() === 'bedrock');
    if (isBedrock) {
      if (jvmVersionDisplay) jvmVersionDisplay.textContent = 'Nativo (C++/UWP)';
      if (jvmGcDisplay) jvmGcDisplay.textContent = 'Sin JVM';
      if (jvmArchDisplay) jvmArchDisplay.textContent = 'x64 Nativo';
      return;
    }

    jvmVersionDisplay.textContent = 'Detectando...';
    jvmGcDisplay.textContent = 'Analizando...';

    const targetMc = currentActiveProfile?.mcVersion || '1.21.1';
    const customPath = (inputCustomJava ? inputCustomJava.value.trim() : null) || null;
    const info = await api.jvm.detect(customPath, targetMc);

    if (info.success) {
      currentJavaVersion = info.majorVersion;
      jvmVersionDisplay.textContent = `Java ${info.majorVersion} (${info.vendor})`;
      jvmGcDisplay.textContent = info.recommendedGC;
      jvmArchDisplay.textContent = info.arch;
      appendLog(`[JVM] Java ${info.majorVersion} activo (${info.path}). GC: ${info.recommendedGC}`, 'success');
    } else {
      jvmVersionDisplay.textContent = 'No detectado';
      jvmGcDisplay.textContent = 'Fallback G1GC';
      appendLog(`[JVM Alerta] ${info.error}`, 'warn');
    }

    await refreshJvmFlags();
  }

  async function refreshJvmFlags() {
    const flags = await api.jvm.getRecommendedArgs({
      majorVersion: currentJavaVersion,
      memoryMin: inputMinRam.value.trim() || '2G',
      memoryMax: inputMaxRam.value.trim() || '8G'
    });
    jvmFlagsCode.textContent = flags.join(' ');
  }

  btnDetectJava.addEventListener('click', detectJava);

  // Helpers de Limpieza y Escape
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanModJarName(fileName) {
    if (!fileName || typeof fileName !== 'string' || fileName.toLowerCase() === 'undefined') return 'Mod Desconocido';
    let base = fileName.replace(/\.disabled$/i, '').replace(/\.jar$/i, '');
    const parts = base.split(/[-_+](?:neoforge|forge|fabric|quilt|mc\d|\d+\.\d+)/i);
    if (parts[0] && parts[0].trim().length > 1) {
      base = parts[0].trim();
    }
    base = base.replace(/_/g, ' ').trim();
    if (!base || base.toLowerCase() === 'undefined') {
      const fallback = fileName.replace(/\.disabled$/i, '').replace(/\.jar$/i, '').trim();
      return fallback && fallback.toLowerCase() !== 'undefined' ? fallback : 'Mod';
    }
    return base.charAt(0).toUpperCase() + base.slice(1);
  }

  function resolveModTitle(mod, rawFileName) {
    const cleanJar = cleanModJarName(rawFileName);
    let candidate = (mod && mod.displayName && String(mod.displayName).toLowerCase() !== 'undefined' && String(mod.displayName).trim())
      ? String(mod.displayName).trim()
      : ((mod && mod.name && String(mod.name).toLowerCase() !== 'undefined' && String(mod.name).trim()) ? String(mod.name).trim() : cleanJar);

    // Si el texto resultante es solo un loader o versión suelta, preferimos el nombre limpio del archivo JAR
    if (/^(?:neoforge|forge|fabric|quilt|\d+\.)/i.test(candidate)) {
      return cleanJar;
    }
    if (!candidate || candidate.toLowerCase() === 'undefined') {
      return cleanJar || 'Mod Desconocido';
    }
    return candidate;
  }

  // =======================================================
  // GESTOR DE MODS DE LA INSTANCIA (LISTADO, VISTAS Y CONTROL)
  // =======================================================
  function parseModSizeToBytes(str) {
    if (!str || typeof str !== 'string') return 0;
    const clean = str.trim().toUpperCase();
    const match = clean.match(/^([\d.]+)\s*(MB|KB|GB|B)?$/);
    if (!match) return 0;
    const val = parseFloat(match[1]);
    const unit = match[2] || 'B';
    if (unit === 'GB') return val * 1024 * 1024 * 1024;
    if (unit === 'MB') return val * 1024 * 1024;
    if (unit === 'KB') return val * 1024;
    return val;
  }

  let currentInstalledRenderSessionId = 0;

  function renderFilteredInstalledMods() {
    if (!modsInstalledList && !installedModsTbody) return;

    const targetInstance = currentActiveProfile?.instancePath || null;
    const searchTerm = (inputSearchInstalledMods ? inputSearchInstalledMods.value.trim().toLowerCase() : '');
    const sortBy = (selectInstalledModsSort ? selectInstalledModsSort.value : 'name');
    const envFilter = (selectInstalledModsEnv ? selectInstalledModsEnv.value : 'all');
    const platformFilter = (selectInstalledModsPlatform ? selectInstalledModsPlatform.value : 'all');

    // 1. Filtrado local en tiempo real (por búsqueda, entorno y plataforma)
    let filtered = currentInstalledModsList.filter((mod) => {
      const fn = (mod.fileName || '').toLowerCase();
      const dn = (mod.displayName || '').toLowerCase();
      const n = (mod.name || '').toLowerCase();
      const auth = (mod.author || '').toLowerCase();
      const matchesSearch = !searchTerm || fn.includes(searchTerm) || dn.includes(searchTerm) || n.includes(searchTerm) || auth.includes(searchTerm);
      if (!matchesSearch) return false;

      if (envFilter !== 'all') {
        const modEnv = resolveModEnvironment(mod);
        if (envFilter === 'client' && modEnv !== 'client') return false;
        if (envFilter === 'server' && modEnv !== 'server') return false;
        if (envFilter === 'both' && modEnv !== 'both') return false;
      }

      if (platformFilter !== 'all') {
        const src = (mod.source || 'custom').toLowerCase();
        if (platformFilter === 'modrinth' && !src.includes('modrinth')) return false;
        if (platformFilter === 'curseforge' && !src.includes('curseforge')) return false;
        if (platformFilter === 'custom' && (src.includes('modrinth') || src.includes('curseforge'))) return false;
      }
      return true;
    });

    // 2. Ordenamiento configurable
    filtered.sort((a, b) => {
      const titleA = resolveModTitle(a, a.fileName || '').toLowerCase();
      const titleB = resolveModTitle(b, b.fileName || '').toLowerCase();

      if (sortBy === 'name') {
        return titleA.localeCompare(titleB);
      } else if (sortBy === 'status') {
        const enA = a.enabled !== false ? 1 : 0;
        const enB = b.enabled !== false ? 1 : 0;
        if (enA !== enB) return enB - enA;
        return titleA.localeCompare(titleB);
      } else if (sortBy === 'size') {
        const sizeA = parseModSizeToBytes(a.sizeFormatted);
        const sizeB = parseModSizeToBytes(b.sizeFormatted);
        if (sizeA !== sizeB) return sizeB - sizeA;
        return titleA.localeCompare(titleB);
      } else if (sortBy === 'platform') {
        const pA = (a.source || 'custom').toLowerCase();
        const pB = (b.source || 'custom').toLowerCase();
        if (pA !== pB) return pA.localeCompare(pB);
        return titleA.localeCompare(titleB);
      }
      return 0;
    });

    if (installedModsCount) installedModsCount.textContent = filtered.length;
    const badgeSubtabMods = document.getElementById('badge-subtab-mods');
    if (badgeSubtabMods) badgeSubtabMods.textContent = currentInstalledModsList.length;

    // Si hay actualizaciones disponibles, ordenar los mods afectados arriba del todo
    if (activeAvailableUpdates.length > 0) {
      filtered.sort((a, b) => {
        const aHasUp = activeAvailableUpdates.some((u) => u.currentFileName === a.fileName || (u.projectId && String(u.projectId) === String(a.projectId)));
        const bHasUp = activeAvailableUpdates.some((u) => u.currentFileName === b.fileName || (u.projectId && String(u.projectId) === String(b.projectId)));
        if (aHasUp && !bHasUp) return -1;
        if (!aHasUp && bHasUp) return 1;
        return 0;
      });
    }

    // RENDERIZADO EN TABLA DE 5 COLUMNAS AL 100% DE ANCHO
    currentInstalledRenderSessionId++;
    const sessionId = currentInstalledRenderSessionId;

    if (installedModsTbody) {
      installedModsTbody.innerHTML = '';
      if (filtered.length === 0) {
        if (installedModsEmptyState) {
          installedModsEmptyState.classList.remove('hidden');
          installedModsEmptyState.textContent = searchTerm ? 'No se encontraron mods que coincidan con la búsqueda.' : 'No hay mods instalados en esta instancia todavía.';
        }
      } else {
        if (installedModsEmptyState) installedModsEmptyState.classList.add('hidden');

        // Renderizado progresivo por lotes (Chunking) para fluidez absoluta a 60 FPS sin congelamientos
        const CHUNK_SIZE = 40;
        let currentIndex = 0;

        function renderNextChunk() {
          if (sessionId !== currentInstalledRenderSessionId) return;

          const end = Math.min(currentIndex + CHUNK_SIZE, filtered.length);
          const frag = document.createDocumentFragment();

          for (let i = currentIndex; i < end; i++) {
            const mod = filtered[i];
            const rawFileName = mod.fileName ?? 'mod.jar';
            const modTitle = resolveModTitle(mod, rawFileName);
            const rawAuthor = (mod.author || '—').trim();
            let authorText = rawAuthor;
            if (authorText && authorText !== '—') {
              authorText = authorText.replace(/^Created by\s+/i, '').trim();
              if (authorText.length > 28) {
                authorText = authorText.substring(0, 26).trim() + '...';
              }
            }
            const isChecked = mod.enabled !== false;
            const modEnv = resolveModEnvironment(mod);
            const modUpdate = activeAvailableUpdates.find((u) => u.currentFileName === rawFileName || (u.projectId && String(u.projectId) === String(mod.projectId)));

            let envBadgeHtml = '';
            if (modEnv === 'client') {
              envBadgeHtml = `<span class="env-badge-tag env-client" title="Solo Cliente">🖥️ Cliente</span>`;
            } else if (modEnv === 'server') {
              envBadgeHtml = `<span class="env-badge-tag env-server" title="Solo Servidor">🗄️ Servidor</span>`;
            } else {
              envBadgeHtml = `<span class="env-badge-tag env-both" title="Cliente y Servidor">🔄 Ambos</span>`;
            }

            let actionHtml = '';
            if (modUpdate) {
              const rawNew = (modUpdate.latestFile.versionNumber || modUpdate.latestFile.displayName || '').trim();
              const cleanNewV = rawNew.replace(/^v+/i, '').trim();
              actionHtml = `<button class="btn btn-small btn-primary btn-update-mod" data-filename="${escapeHtml(rawFileName)}" title="Actualizar a la versión más reciente">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>
                <span>Actualizar${cleanNewV ? ' v' + escapeHtml(cleanNewV) : ''}</span>
              </button>`;
            } else {
              actionHtml = `<span class="badge-uptodate">✓ Al día</span>`;
            }

            const iconHtml = mod.iconUrl
              ? `<img src="${escapeHtml(mod.iconUrl)}" alt="${escapeHtml(modTitle)}" class="mod-table-avatar" onerror="this.onerror=null; this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='block';" /><svg class="mod-table-avatar-fallback" style="display:none;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`
              : `<svg class="mod-table-avatar-fallback" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`;

            const tr = document.createElement('tr');
            tr.setAttribute('data-filename', rawFileName);
            if (!isChecked) tr.classList.add('mod-disabled');
            tr.innerHTML = `
              <td class="col-mod-name">
                <div class="mod-cell-primary">
                  ${iconHtml}
                  <div class="mod-cell-info">
                    <span class="mod-cell-title" title="${escapeHtml(modTitle)}">${escapeHtml(modTitle)}</span>
                    <span class="mod-cell-file" title="${escapeHtml(rawFileName)}">${escapeHtml(rawFileName)}${mod.sizeFormatted ? ' · ' + escapeHtml(mod.sizeFormatted) : ''}</span>
                  </div>
                </div>
              </td>
              <td class="col-mod-action">${actionHtml}</td>
              <td class="col-mod-author"><span class="mod-cell-author-text" title="${escapeHtml(rawAuthor)}">${escapeHtml(authorText)}</span></td>
              <td class="col-mod-env">${envBadgeHtml}</td>
              <td class="col-mod-toggle">
                <div class="mod-cell-controls">
                  <label class="switch-toggle-orange" title="Habilitar / Deshabilitar mod">
                    <input type="checkbox" class="mod-toggle-check" data-filename="${escapeHtml(rawFileName)}" ${isChecked ? 'checked' : ''}>
                    <span class="switch-slider-orange"></span>
                  </label>
                  <button class="btn btn-small btn-danger btn-delete-mod" data-filename="${escapeHtml(rawFileName)}" title="Eliminar mod">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </td>
            `;

            frag.appendChild(tr);
          }

          installedModsTbody.appendChild(frag);
          currentIndex = end;

          if (currentIndex < filtered.length) {
            requestAnimationFrame(renderNextChunk);
          }
        }

        // Renderizar el primer lote inmediatamente en el frame actual (0ms delay)
        renderNextChunk();
      }
    }

    if (modsInstalledList) {
      modsInstalledList.innerHTML = '';
      if (filtered.length === 0) {
        const msg = searchTerm ? 'No se encontraron mods que coincidan con la búsqueda.' : 'No hay mods instalados en esta instancia todavía.';
        modsInstalledList.innerHTML = `<div class="empty-state">${escapeHtml(msg)}</div>`;
      }
    }

    // Delegación unificada permanente de eventos en installedModsTbody (O(1) listeners para toda la tabla)
    if (installedModsTbody && !installedModsTbody._delegatedEventsAttached) {
      installedModsTbody._delegatedEventsAttached = true;

      // 1. Clics en la tabla (Eliminar, Actualizar, o Detalle del mod)
      installedModsTbody.addEventListener('click', async (e) => {
        // A) Botón Eliminar
        const delBtn = e.target.closest('.btn-delete-mod');
        if (delBtn) {
          e.preventDefault();
          e.stopPropagation();
          const fn = delBtn.getAttribute('data-filename');
          if (!fn) return;
          const confirmed = await showConfirmDialog(`¿Eliminar el mod "${fn}" de la instancia?`, 'Eliminar Mod');
          if (confirmed) {
            try {
              const currentInst = currentActiveProfile?.instancePath || null;
              const res = await api.mods.delete(fn, currentInst);
              if (res && res.success === false) {
                alert(`No se pudo eliminar el mod: ${res.error || 'Error desconocido'}`);
                return;
              }
              appendLog(`[Mods] Mod "${fn}" eliminado con éxito.`, 'info');
              await loadInstalledMods();
              await syncCatalogInstalledStatus();
            } catch (err) {
              console.error('Error al eliminar mod:', err);
              alert(`Error al eliminar mod: ${err.message}`);
            }
          }
          return;
        }

        // B) Botón Actualizar
        const updateBtn = e.target.closest('.btn-update-mod');
        if (updateBtn) {
          e.preventDefault();
          e.stopPropagation();
          const fn = updateBtn.getAttribute('data-filename');
          const modUp = activeAvailableUpdates.find((u) => u.currentFileName === fn);
          if (!modUp) return;

          updateBtn.disabled = true;
          updateBtn.innerHTML = '<span>Actualizando...</span>';
          appendLog(`[Mods] Actualizando "${modUp.name}" a ${modUp.latestFile.versionNumber || modUp.latestFile.displayName}...`, 'info');

          try {
            const currentInst = currentActiveProfile?.instancePath || null;
            await api.mods.installVersion({
              projectId: modUp.projectId,
              source: modUp.source,
              fileId: modUp.latestFile.fileId,
              downloadUrl: modUp.latestFile.downloadUrl,
              fileName: modUp.latestFile.fileName,
              displayName: modUp.latestFile.displayName,
              versionNumber: modUp.latestFile.versionNumber,
              instancePath: currentInst,
              mcVersion: currentActiveProfile?.mcVersion,
              loader: currentActiveProfile?.loader,
              oldFileName: modUp.currentFileName || fn
            });

            appendLog(`[Mods] ¡"${modUp.name}" actualizado con éxito!`, 'success');
            activeAvailableUpdates = activeAvailableUpdates.filter((u) => u.currentFileName !== fn && u.currentFileName !== modUp.currentFileName);
            if (updatesAvailableCount) updatesAvailableCount.textContent = activeAvailableUpdates.length;
            if (btnUpdateAllMods) {
              if (activeAvailableUpdates.length > 0) {
                btnUpdateAllMods.classList.add('has-updates');
              } else {
                btnUpdateAllMods.classList.remove('has-updates');
              }
            }
            await loadInstalledMods();
          } catch (err) {
            appendLog(`[Mods Error] No se pudo actualizar ${modUp.name}: ${err.message}`, 'error');
            alert(`Error al actualizar mod: ${err.message}`);
          }
          return;
        }

        // C) Ignorar clics dentro del switch de alternado
        if (e.target.closest('.switch-toggle-orange')) {
          return;
        }

        // D) Clic en la fila: Abrir modal de detalles
        const tr = e.target.closest('tr');
        if (tr) {
          const fn = tr.getAttribute('data-filename');
          const mod = currentInstalledModsList.find((m) => m.fileName === fn);
          if (mod) {
            const rawFileName = mod.fileName ?? 'mod.jar';
            const modTitle = resolveModTitle(mod, rawFileName);
            openModDetailModal({
              id: mod.projectId,
              source: mod.source || 'custom',
              title: modTitle,
              iconUrl: mod.iconUrl,
              author: mod.author,
              summary: mod.summary || mod.description || '',
              fileName: rawFileName,
              sizeFormatted: mod.sizeFormatted
            });
          }
        }
      });

      // 2. Evento change para alternar Habilitar / Deshabilitar mod
      installedModsTbody.addEventListener('change', async (e) => {
        const chk = e.target.closest('.mod-toggle-check');
        if (!chk) return;
        const fn = chk.getAttribute('data-filename');
        const enabled = chk.checked;
        const currentInst = currentActiveProfile?.instancePath || null;
        try {
          await api.mods.toggle(fn, enabled, currentInst);
          const item = currentInstalledModsList.find((m) => m.fileName === fn);
          if (item) item.enabled = enabled;
          const row = chk.closest('tr');
          if (row) {
            if (enabled) row.classList.remove('mod-disabled');
            else row.classList.add('mod-disabled');
          }
          appendLog(`[Mods] Mod "${fn}": ${enabled ? 'Habilitado' : 'Deshabilitado'}`, 'info');
        } catch (err) {
          console.error('Error al alternar mod:', err);
          chk.checked = !enabled;
        }
      });
    }
    }

  async function loadInstalledMods() {
    try {
      // 0. Limpieza preventiva de estados corruptos en la instancia activa (HUD antiguo)
      if (currentActiveProfile) {
        if (currentActiveProfile.hudMods) delete currentActiveProfile.hudMods;
        if (currentActiveProfile.hudModsState) delete currentActiveProfile.hudModsState;
        if (currentActiveProfile.hudOptions && typeof currentActiveProfile.hudOptions === 'object') {
          const validKeys = ['fullbright', 'autoSprint', 'noClouds', 'entityShadows', 'noEntityShadows', 'noVsync', 'enableVsync'];
          const cleanedOpts = {};
          for (const k of validKeys) {
            if (k in currentActiveProfile.hudOptions) {
              cleanedOpts[k] = currentActiveProfile.hudOptions[k];
            }
          }
          currentActiveProfile.hudOptions = cleanedOpts;
        }
      }

      // 1. Actualizar barra de contexto
      if (currentActiveProfile) {
        if (installedModsInstanceName) installedModsInstanceName.textContent = currentActiveProfile.name || 'Instancia Activa';
        const ctxBadge = document.getElementById('instance-context-badge');
        if (ctxBadge) {
          ctxBadge.innerHTML = getLoaderBadge(currentActiveProfile.loader, 14);
        }
        const ctxMc = document.getElementById('instance-context-meta-mc');
        if (ctxMc) ctxMc.textContent = `MC ${currentActiveProfile.mcVersion || '1.21.1'}`;

        const ctxLast = document.getElementById('instance-context-meta-lastplayed');
        if (ctxLast) {
          ctxLast.textContent = currentActiveProfile.lastPlayed ? `Última: ${formatDatePretty(currentActiveProfile.lastPlayed)}` : 'Última: Nunca';
        }
        const ctxPlaytime = document.getElementById('instance-context-meta-playtime');
        if (ctxPlaytime) {
          ctxPlaytime.textContent = currentActiveProfile.totalPlayTime ? `${formatPlaytime(currentActiveProfile.totalPlayTime)} jugados` : '0 min jugados';
        }

        const pIcon = resolveInstanceIcon(currentActiveProfile.icon, currentActiveProfile.iconUrl, currentActiveProfile);
        if (instanceContextIcon) {
          instanceContextIcon.onerror = () => {
            instanceContextIcon.onerror = null;
            instanceContextIcon.src = 'assets/logo.png';
          };
          instanceContextIcon.src = pIcon;
        }

        const bannerBackdrop = document.getElementById('instance-banner-backdrop');
        if (bannerBackdrop) {
          if (currentActiveProfile.banner) {
            bannerBackdrop.style.backgroundImage = `url("${currentActiveProfile.banner}")`;
            bannerBackdrop.style.filter = 'blur(2px)';
            bannerBackdrop.style.opacity = '0.38';
          } else {
            bannerBackdrop.style.backgroundImage = `url("${pIcon}")`;
            bannerBackdrop.style.filter = 'blur(28px)';
            bannerBackdrop.style.opacity = '0.18';
          }
        }
      }

      if (!currentInstalledModsList || currentInstalledModsList.length === 0) {
        if (installedModsTbody) installedModsTbody.innerHTML = '';
        if (installedModsEmptyState) {
          installedModsEmptyState.classList.remove('hidden');
          installedModsEmptyState.textContent = 'Cargando mods de la instancia...';
        }
      }

      const targetInstance = currentActiveProfile?.instancePath || null;
      const mods = await api.mods.listInstalled(targetInstance);
      currentInstalledModsList = Array.isArray(mods) ? mods : [];
      renderFilteredInstalledMods();

      // Detección proactiva: Si la instancia es Vanilla pero tiene mods instalados
      const vanillaBanner = document.getElementById('vanilla-mods-warning-banner');
      if (vanillaBanner) {
        const isVanilla = (currentActiveProfile?.loader || 'neoforge').toLowerCase() === 'vanilla';
        if (isVanilla && currentInstalledModsList.length > 0) {
          const isSnapshotOr26 = String(currentActiveProfile?.mcVersion || '').includes('26.') || String(currentActiveProfile?.mcVersion || '').includes('snapshot');
          const recommendedLoader = isSnapshotOr26 ? 'Fabric' : 'NeoForge';

          vanillaBanner.style.display = 'block';
          vanillaBanner.innerHTML = `
            <div style="background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 8px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.25);">
              <div style="display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 22px;">⚠️</span>
                <div>
                  <div style="font-weight: 700; color: #fbbf24; font-size: 13.5px;">Motor configurado como Vanilla (${currentInstalledModsList.length} mods instalados)</div>
                  <div style="font-size: 11.5px; color: var(--text-dim); margin-top: 2px;">Minecraft Vanilla no soporta mods. Dentro del juego aparecerá que no tienes ningún mod hasta que actives ${recommendedLoader}.</div>
                </div>
              </div>
              <button id="btn-fix-vanilla-loader" class="btn btn-primary btn-small" style="white-space: nowrap; font-weight: 700;">
                ⚡ Cambiar a ${recommendedLoader}
              </button>
            </div>
          `;

          const btnFix = document.getElementById('btn-fix-vanilla-loader');
          if (btnFix) {
            btnFix.onclick = async () => {
              btnFix.disabled = true;
              btnFix.textContent = 'Aplicando...';
              try {
                await api.profiles.update(currentActiveProfile.id, {
                  loader: recommendedLoader,
                  loaderVersion: isSnapshotOr26 ? '0.20.1' : 'latest'
                });
                currentActiveProfile.loader = recommendedLoader;
                vanillaBanner.style.display = 'none';
                if (typeof renderProfileCards === 'function') renderProfileCards();
                loadInstalledMods();
                appendLog(`[Motor] Instancia "${currentActiveProfile.name}" actualizada con éxito a ${recommendedLoader}. Los mods ahora se cargarán in-game.`, 'success');
              } catch (err) {
                alert(`Error al actualizar cargador: ${err.message}`);
                btnFix.disabled = false;
              }
            };
          }
        } else {
          vanillaBanner.style.display = 'none';
          vanillaBanner.innerHTML = '';
        }
      }

      // Actualizar contadores de sub-pestañas en segundo plano
      if (targetInstance && window.api?.system?.readDir) {
        const dpDir = safePath.join(targetInstance, 'datapacks');
        window.api.system.readDir(dpDir).then((items) => {
          const badge = document.getElementById('badge-subtab-datapacks');
          if (badge) {
            const count = (items || []).filter(item => {
              const name = typeof item === 'string' ? item : (item.name || '');
              return name.endsWith('.zip') || (item.isDirectory && !name.startsWith('.'));
            }).length;
            badge.textContent = count;
          }
        }).catch(() => {});
      }
      if (api.instancePacks) {
        api.instancePacks.list({ instancePath: targetInstance, type: 'shaders' }).then((sh) => {
          const badge = document.getElementById('badge-subtab-shaders');
          if (badge) badge.textContent = Array.isArray(sh) ? sh.length : 0;
        }).catch(() => {});
        api.instancePacks.list({ instancePath: targetInstance, type: 'resourcepacks' }).then((rp) => {
          const badge = document.getElementById('badge-subtab-resourcepacks');
          if (badge) badge.textContent = Array.isArray(rp) ? rp.length : 0;
        }).catch(() => {});
      }
      if (api.worlds) {
        api.worlds.list(targetInstance).then((w) => {
          const badge = document.getElementById('badge-subtab-worlds');
          if (badge) badge.textContent = Array.isArray(w) ? w.length : 0;
        }).catch(() => {});
      }

      // La comprobación de actualizaciones e iconos se realiza bajo demanda
      // mediante el botón "Buscar actualizaciones" (#btn-check-mod-updates) o "Refrescar"
      // para evitar bloqueos del hilo principal de Electron y mantener la navegación instantánea.
    } catch (err) {
      appendLog(`Error al cargar mods instalados: ${err.message}`, 'error');
    }
  }

  // Controles de Vista y Barra de Contexto de Catálogo
  function updateCatalogContextBar() {
    if (!catalogInstanceContextBar) return;
    const modpackOpt = selectCatalogContentType?.querySelector('option[value="modpacks"]');
    // Si estamos en modpacks, nunca mostramos "Añadiendo contenido a la instancia" porque los modpacks son instancias independientes
    if (catalogContextProfile && currentContentType !== 'modpacks') {
      catalogInstanceContextBar.style.display = 'flex';
      if (modpackOpt) {
        modpackOpt.style.display = 'none';
        modpackOpt.disabled = true;
      }
      catPills.forEach((b) => {
        if (b.getAttribute('data-cat') === 'modpacks') b.style.display = 'none';
      });
      if (catalogContextIcon) {
        catalogContextIcon.src = resolveInstanceIcon(catalogContextProfile.icon, catalogContextProfile.iconUrl, catalogContextProfile);
      }
      if (catalogContextTitle) {
        catalogContextTitle.textContent = catalogContextProfile.name || 'Mi Instancia';
      }
      if (catalogContextBadge) {
        const isBedrock = catalogContextProfile.edition === 'bedrock' || String(catalogContextProfile.loader).toLowerCase() === 'bedrock';
        if (isBedrock) {
          catalogContextBadge.textContent = 'Minecraft Bedrock Edition';
        } else {
          const mc = catalogContextProfile.mcVersion || '1.21.1';
          const ldr = catalogContextProfile.loader || 'Vanilla';
          catalogContextBadge.textContent = `Minecraft ${mc} · ${ldr.toUpperCase()}`;
        }
      }
    } else {
      catalogInstanceContextBar.style.display = 'none';
      if (modpackOpt) {
        modpackOpt.style.display = '';
        modpackOpt.disabled = false;
      }
      catPills.forEach((b) => {
        if (b.getAttribute('data-cat') === 'modpacks') b.style.display = '';
      });
    }
  }

  function syncCatalogUIForProfile(profile) {
    const prof = profile || catalogContextProfile || currentActiveProfile;
    const isBedrock = prof && (prof.edition === 'bedrock' || String(prof.loader).toLowerCase() === 'bedrock');

    if (selectCatalogContentType) {
      if (isBedrock) {
        selectCatalogContentType.innerHTML = `
          <option value="addons" ${currentContentType === 'addons' ? 'selected' : ''}>🧱 Add-ons (Comportamiento) ▾</option>
          <option value="bedrock-resourcepacks" ${currentContentType === 'bedrock-resourcepacks' ? 'selected' : ''}>🎨 Texturas / Resource Packs (Bedrock) ▾</option>
          <option value="bedrock-worlds" ${currentContentType === 'bedrock-worlds' ? 'selected' : ''}>🌍 Mundos / Mapas (Bedrock) ▾</option>
        `;
        if (currentContentType !== 'addons' && currentContentType !== 'bedrock-resourcepacks' && currentContentType !== 'bedrock-worlds') {
          currentContentType = 'addons';
          selectCatalogContentType.value = 'addons';
        }
      } else {
        selectCatalogContentType.innerHTML = `
          <option value="mods" ${currentContentType === 'mods' ? 'selected' : ''}>Mods ▾</option>
          <option value="resourcepacks" ${currentContentType === 'resourcepacks' ? 'selected' : ''}>Resource Packs ▾</option>
          <option value="shaders" ${currentContentType === 'shaders' ? 'selected' : ''}>Shaders ▾</option>
          <option value="modpacks" ${currentContentType === 'modpacks' ? 'selected' : ''}>Modpacks ▾</option>
          <option value="github" ${currentContentType === 'github' ? 'selected' : ''}>🔥 Mods Custom (GitHub) ▾</option>
        `;
        if (currentContentType === 'addons' || currentContentType === 'bedrock-resourcepacks' || currentContentType === 'bedrock-worlds') {
          currentContentType = 'mods';
          selectCatalogContentType.value = 'mods';
        }
      }
    }

    if (selectCatalogPlatform) {
      if (isBedrock) {
        selectCatalogPlatform.innerHTML = `
          <option value="curseforge" selected>🔥 Solo CurseForge (Add-ons)</option>
        `;
        selectCatalogPlatform.value = 'curseforge';
        selectCatalogPlatform.disabled = true;
      } else {
        selectCatalogPlatform.disabled = false;
        selectCatalogPlatform.innerHTML = `
          <option value="both" selected data-i18n="catalog.platformAll">🌐 Plataforma: Todas</option>
          <option value="modrinth" data-i18n="catalog.platformModrinth">🟢 Solo Modrinth</option>
          <option value="curseforge" data-i18n="catalog.platformCurseforge">🔥 Solo CurseForge</option>
        `;
      }
    }

    if (selectModSource) {
      if (isBedrock) {
        selectModSource.value = 'curseforge';
        selectModSource.disabled = true;
      } else {
        selectModSource.disabled = false;
      }
    }

    if (selectCatalogLoader) {
      if (isBedrock) {
        selectCatalogLoader.disabled = true;
        selectCatalogLoader.innerHTML = `<option value="bedrock" selected>Bedrock Edition</option>`;
      } else {
        selectCatalogLoader.disabled = false;
      }
    }
  }

  function openCatalogForInstance(profile) {
    catalogContextProfile = profile || currentActiveProfile;
    const isBedrock = catalogContextProfile && (catalogContextProfile.edition === 'bedrock' || String(catalogContextProfile.loader).toLowerCase() === 'bedrock');
    if (isBedrock) {
      currentContentType = 'addons';
    } else if (currentContentType === 'modpacks' || currentContentType === 'addons' || currentContentType === 'bedrock-resourcepacks' || currentContentType === 'bedrock-worlds') {
      currentContentType = 'mods';
    }
    syncCatalogUIForProfile(catalogContextProfile);
    updateCatalogContextBar();
    switchMainView('catalog');
    if (typeof performModSearch === 'function') {
      performModSearch();
    }
  }

  if (btnCloseCatalogContext) {
    btnCloseCatalogContext.addEventListener('click', () => {
      catalogContextProfile = null;
      updateCatalogContextBar();
      switchMainView('mods');
    });
  }

  if (btnAddMoreMods) {
    btnAddMoreMods.addEventListener('click', () => {
      openCatalogForInstance(currentActiveProfile);
    });
  }

  const btnAddMoreModsHeader = document.getElementById('btn-add-more-mods-header');
  if (btnAddMoreModsHeader) {
    btnAddMoreModsHeader.addEventListener('click', () => {
      openCatalogForInstance(currentActiveProfile);
    });
  }

  if (btnOpenModsFolder) {
    btnOpenModsFolder.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      await api.mods.openFolder(targetInstance);
    });
  }

  // Menú Desplegable [⋮ Opciones] del Banner de Instancia
  const btnInstanceOptionsDropdown = document.getElementById('btn-instance-options-dropdown');
  const instanceOptionsMenu = document.getElementById('instance-options-menu');

  if (btnInstanceOptionsDropdown && instanceOptionsMenu) {
    btnInstanceOptionsDropdown.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = instanceOptionsMenu.classList.contains('active');
      if (isOpen) {
        instanceOptionsMenu.classList.remove('active');
        instanceOptionsMenu.style.display = 'none';
      } else {
        instanceOptionsMenu.classList.add('active');
        instanceOptionsMenu.style.display = 'flex';
      }
    });

    document.addEventListener('click', (e) => {
      if (!instanceOptionsMenu.contains(e.target) && e.target !== btnInstanceOptionsDropdown) {
        instanceOptionsMenu.classList.remove('active');
        instanceOptionsMenu.style.display = 'none';
      }
    });

    instanceOptionsMenu.querySelectorAll('.dropdown-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        instanceOptionsMenu.classList.remove('active');
        instanceOptionsMenu.style.display = 'none';
      });
    });

    const btnDeleteCurrentInstance = document.getElementById('btn-delete-current-instance');
    if (btnDeleteCurrentInstance) {
      btnDeleteCurrentInstance.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!currentActiveProfile) return;
        const allRes = await api.profiles.getAll();
        const profiles = allRes.profiles || [];
        if (profiles.length <= 1) {
          alert(window.i18n?.t ? window.i18n.t('card.cannotDeleteOnlyProfile', 'No puedes eliminar la única instancia disponible.') : 'No puedes eliminar la única instancia disponible.');
          return;
        }
        const pName = currentActiveProfile.name || currentActiveProfile.id;
        const confirmed = await showConfirmDialog(
          `¿Estás seguro de que deseas eliminar permanentemente la instancia "${pName}"? Esta acción es irreversible y eliminará todos sus mods y archivos.`,
          'Eliminar Instancia'
        );
        if (confirmed) {
          btnDeleteCurrentInstance.disabled = true;
          try {
            const delRes = await api.profiles.delete(currentActiveProfile.id);
            btnDeleteCurrentInstance.disabled = false;
            if (delRes && delRes.success === false) {
              alert(`Error al eliminar la instancia: ${delRes.error || 'Fallo desconocido'}`);
              return;
            }
            await loadProfiles();
            switchView('profiles');
            appendLog(`[Instancias] Instancia "${pName}" eliminada permanentemente.`, 'warn');
          } catch (delErr) {
            btnDeleteCurrentInstance.disabled = false;
            alert(`Error al eliminar la instancia: ${delErr.message}`);
          }
        }
      });
    }
  }

  // =======================================================
  // SUB-PESTAÑAS DE INSTANCIA (MODS | DATAPACKS | SHADERS | TEXTURAS | MUNDOS)
  // =======================================================
  let currentInstanceSubtab = 'mods';
  let currentManagingWorldFolderName = null;
  let currentManagingWorldName = null;

  function switchInstanceSubtab(tabName) {
    currentInstanceSubtab = tabName;
    document.querySelectorAll('.instance-subtab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-subtab') === tabName);
    });

    const subpanels = {
      mods: document.getElementById('subpanel-instance-mods'),
      datapacks: document.getElementById('subpanel-instance-datapacks'),
      shaders: document.getElementById('subpanel-instance-shaders'),
      resourcepacks: document.getElementById('subpanel-instance-resourcepacks'),
      worlds: document.getElementById('subpanel-instance-worlds'),
      hud: document.getElementById('subpanel-instance-hud')
    };

    Object.keys(subpanels).forEach((k) => {
      if (subpanels[k]) {
        const isActive = (k === tabName);
        subpanels[k].style.setProperty('display', isActive ? 'flex' : 'none', 'important');
        subpanels[k].classList.toggle('active', isActive);
      }
    });

    if (tabName === 'mods') {
      loadInstalledMods();
    } else if (tabName === 'datapacks') {
      loadInstalledDataPacks();
    } else if (tabName === 'shaders') {
      loadInstalledShaders();
    } else if (tabName === 'resourcepacks') {
      loadInstalledResourcePacks();
    } else if (tabName === 'worlds') {
      loadInstalledWorlds();
    } else if (tabName === 'hud') {
      loadHudState();
    }

    if (api.discord && api.discord.updateView) {
      try { api.discord.updateView(tabName); } catch (_) {}
    }
  }

  document.querySelectorAll('.instance-subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-subtab');
      if (target) switchInstanceSubtab(target);
    });
  });

  // --- GESTOR DE DATAPACKS INSTALADOS ---
  async function loadInstalledDataPacks() {
    const targetInstance = currentActiveProfile?.instancePath || null;
    const container = document.getElementById('datapacks-installed-list');
    const badgeCount = document.getElementById('badge-subtab-datapacks');
    const headerBadge = document.getElementById('installed-datapacks-count-badge');
    if (!container) return;

    container.innerHTML = '<div class="empty-state">Buscando data packs instalados en datapacks/...</div>';

    try {
      let list = [];
      if (targetInstance && window.api?.system?.readDir) {
        const dpDir = safePath.join(targetInstance, 'datapacks');
        const items = await window.api.system.readDir(dpDir).catch(() => []);
        list = (items || []).filter((item) => {
          const name = typeof item === 'string' ? item : (item.name || '');
          return name.endsWith('.zip') || (item.isDirectory && !name.startsWith('.'));
        });
      }

      if (badgeCount) badgeCount.textContent = list.length;
      if (headerBadge) headerBadge.textContent = `${list.length} datapack${list.length === 1 ? '' : 's'}`;

      if (list.length === 0) {
        container.innerHTML = `<div class="empty-state" data-i18n="manager.noDatapacks">${escapeHtml(window.i18n?.t ? window.i18n.t('manager.noDatapacks', 'No hay datapacks instalados en esta instancia todavía.') : 'No hay datapacks instalados en esta instancia todavía.')}</div>`;
        return;
      }

      container.innerHTML = list.map((item) => {
        const name = typeof item === 'string' ? item : item.name;
        return `
          <div class="installed-mod-item" style="display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-md);">
            <div style="display: flex; align-items: center; gap: 12px;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
              <div>
                <strong style="color: var(--text-primary); font-size: 13.5px;">${escapeHtml(name)}</strong>
                <div style="font-size: 11.5px; color: var(--text-dim);">Data Pack local</div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    } catch (_) {
      container.innerHTML = `<div class="empty-state" data-i18n="manager.noDatapacks">${escapeHtml(window.i18n?.t ? window.i18n.t('manager.noDatapacks', 'No hay datapacks instalados en esta instancia todavía.') : 'No hay datapacks instalados en esta instancia todavía.')}</div>`;
    }
  }

  // --- GESTOR DE SHADERS INSTALADOS ---
  async function loadInstalledShaders() {
    const targetInstance = currentActiveProfile?.instancePath || null;
    const container = document.getElementById('shaders-installed-list');
    const badgeCount = document.getElementById('badge-subtab-shaders');
    const headerBadge = document.getElementById('installed-shaders-count-badge');
    if (!container) return;

    container.innerHTML = '<div class="empty-state">Buscando shaders instalados en shaderpacks/...</div>';

    try {
      const shaders = await api.instancePacks.list({ instancePath: targetInstance, type: 'shaders' });
      const list = Array.isArray(shaders) ? shaders : [];
      if (badgeCount) badgeCount.textContent = list.length;
      if (headerBadge) headerBadge.textContent = `${list.length} shader${list.length === 1 ? '' : 's'}`;

      if (list.length === 0) {
        container.innerHTML = `
          <div class="empty-state" style="padding: 30px 20px;">
            <p style="font-size: 14px; margin-bottom: 6px;" data-i18n="manager.noShaders">${escapeHtml(window.i18n?.t ? window.i18n.t('manager.noShaders', 'No hay shaders instalados en esta instancia todavía.') : 'No hay shaders instalados en esta instancia todavía.')}</p>
            <small style="color: var(--text-dim);">Haz clic en "➕ Buscar Shaders en Catálogo" para explorar e instalar shaders compatibles.</small>
          </div>
        `;
        return;
      }

      container.innerHTML = '';
      list.forEach((pack) => {
        const card = document.createElement('div');
        card.className = 'pack-card';

        const iconSrc = pack.icon || 'assets/logo.png';
        const formattedDate = new Date(pack.modifiedAt).toLocaleDateString();

        card.innerHTML = `
          <div class="pack-card-left">
            <img src="${escapeHtml(iconSrc)}" class="pack-card-icon" alt="Pack Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
            <div class="pack-card-info">
              <div class="pack-card-title-row">
                <span class="pack-card-title" title="${escapeHtml(pack.fileName)}">${escapeHtml(pack.name)}</span>
                <span class="badge badge-secondary" style="font-size: 10px;">${pack.isZip ? 'ZIP' : 'CARPETA'}</span>
              </div>
              <div class="pack-card-desc" title="${escapeHtml(pack.description)}">${escapeHtml(pack.description)}</div>
              <div class="pack-card-meta">
                <span>📁 ${escapeHtml(pack.fileName)}</span>
                <span>·</span>
                <span>📦 ${escapeHtml(pack.formattedSize)}</span>
                <span>·</span>
                <span>📅 ${formattedDate}</span>
              </div>
            </div>
          </div>
          <div class="pack-card-actions">
            <button class="btn btn-small btn-danger btn-icon-square btn-delete-pack" data-filename="${escapeHtml(pack.fileName)}" data-type="shaders" title="Eliminar shader">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        container.appendChild(card);
      });

      container.querySelectorAll('.btn-delete-pack').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const fn = e.currentTarget.getAttribute('data-filename');
          const confirmed = await showConfirmDialog(`¿Deseas eliminar el shader "${fn}" de esta instancia?`, 'Eliminar Shader');
          if (confirmed) {
            await api.instancePacks.delete({ instancePath: targetInstance, type: 'shaders', fileName: fn });
            appendLog(`[Shaders] Shader "${fn}" eliminado.`, 'info');
            await loadInstalledShaders();
          }
        });
      });

    } catch (err) {
      container.innerHTML = `<div class="empty-state">Error al cargar shaders: ${escapeHtml(err.message)}</div>`;
      appendLog(`[Shaders Error] ${err.message}`, 'error');
    }
  }

  // --- GESTOR DE RESOURCE PACKS INSTALADOS ---
  async function loadInstalledResourcePacks() {
    const targetInstance = currentActiveProfile?.instancePath || null;
    const container = document.getElementById('resourcepacks-installed-list');
    const badgeCount = document.getElementById('badge-subtab-resourcepacks');
    const headerBadge = document.getElementById('installed-resourcepacks-count-badge');
    if (!container) return;

    container.innerHTML = '<div class="empty-state">Buscando texturas instaladas en resourcepacks/...</div>';

    try {
      const packs = await api.instancePacks.list({ instancePath: targetInstance, type: 'resourcepacks' });
      const list = Array.isArray(packs) ? packs : [];
      if (badgeCount) badgeCount.textContent = list.length;
      if (headerBadge) headerBadge.textContent = `${list.length} textura${list.length === 1 ? '' : 's'}`;

      if (list.length === 0) {
        container.innerHTML = `
          <div class="empty-state" style="padding: 30px 20px;">
            <p style="font-size: 14px; margin-bottom: 6px;" data-i18n="manager.noResourcepacks">${escapeHtml(window.i18n?.t ? window.i18n.t('manager.noResourcepacks', 'No hay resource packs instalados en esta instancia todavía.') : 'No hay resource packs instalados en esta instancia todavía.')}</p>
            <small style="color: var(--text-dim);">Haz clic en "➕ Buscar Texturas en Catálogo" para explorar e instalar paquetes de texturas.</small>
          </div>
        `;
        return;
      }

      container.innerHTML = '';
      list.forEach((pack) => {
        const card = document.createElement('div');
        card.className = 'pack-card';

        const iconSrc = pack.icon || 'assets/logo.png';
        const formattedDate = new Date(pack.modifiedAt).toLocaleDateString();

        card.innerHTML = `
          <div class="pack-card-left">
            <img src="${escapeHtml(iconSrc)}" class="pack-card-icon" alt="Pack Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
            <div class="pack-card-info">
              <div class="pack-card-title-row">
                <span class="pack-card-title" title="${escapeHtml(pack.fileName)}">${escapeHtml(pack.name)}</span>
                ${pack.packFormat ? `<span class="badge badge-secondary" style="font-size: 10px;">Format ${pack.packFormat}</span>` : ''}
              </div>
              <div class="pack-card-desc" title="${escapeHtml(pack.description)}">${escapeHtml(pack.description)}</div>
              <div class="pack-card-meta">
                <span>📁 ${escapeHtml(pack.fileName)}</span>
                <span>·</span>
                <span>📦 ${escapeHtml(pack.formattedSize)}</span>
                <span>·</span>
                <span>📅 ${formattedDate}</span>
              </div>
            </div>
          </div>
          <div class="pack-card-actions">
            <button class="btn btn-small btn-danger btn-icon-square btn-delete-pack" data-filename="${escapeHtml(pack.fileName)}" data-type="resourcepacks" title="Eliminar paquete de texturas">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        container.appendChild(card);
      });

      container.querySelectorAll('.btn-delete-pack').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const fn = e.currentTarget.getAttribute('data-filename');
          const confirmed = await showConfirmDialog(`¿Deseas eliminar el resource pack "${fn}" de esta instancia?`, 'Eliminar Resource Pack');
          if (confirmed) {
            await api.instancePacks.delete({ instancePath: targetInstance, type: 'resourcepacks', fileName: fn });
            appendLog(`[ResourcePacks] Textura "${fn}" eliminada.`, 'info');
            await loadInstalledResourcePacks();
          }
        });
      });

    } catch (err) {
      container.innerHTML = `<div class="empty-state">Error al cargar texturas: ${escapeHtml(err.message)}</div>`;
      appendLog(`[ResourcePacks Error] ${err.message}`, 'error');
    }
  }

  // --- GESTOR DE MUNDOS Y BACKUPS (SAVES) ---
  async function loadInstalledWorlds() {
    const targetInstance = currentActiveProfile?.instancePath || null;
    const container = document.getElementById('worlds-installed-list');
    const badgeCount = document.getElementById('badge-subtab-worlds');
    const headerBadge = document.getElementById('installed-worlds-count-badge');
    if (!container) return;

    container.innerHTML = '<div class="empty-state">Buscando mundos guardados en saves/...</div>';

    try {
      const worlds = await api.worlds.list(targetInstance);
      const list = Array.isArray(worlds) ? worlds : [];
      if (badgeCount) badgeCount.textContent = list.length;
      if (headerBadge) headerBadge.textContent = `${list.length} mundo${list.length === 1 ? '' : 's'}`;

      if (list.length === 0) {
        container.innerHTML = `
          <div class="empty-state" style="padding: 30px 20px;">
            <p style="font-size: 14px; margin-bottom: 6px;" data-i18n="manager.noWorlds">${escapeHtml(window.i18n?.t ? window.i18n.t('manager.noWorlds', 'No se encontraron mundos en esta instancia todavía.') : 'No se encontraron mundos en esta instancia todavía.')}</p>
            <small style="color: var(--text-dim);">Crea un nuevo mundo en el juego o copia una carpeta de mundo en <code>saves/</code>.</small>
          </div>
        `;
        return;
      }

      container.innerHTML = '';
      list.forEach((world) => {
        const card = document.createElement('div');
        card.className = 'world-card';

        const iconSrc = world.icon || 'assets/logo.png';

        card.innerHTML = `
          <div class="world-card-left">
            <img src="${escapeHtml(iconSrc)}" class="world-card-icon" alt="World Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
            <div class="world-card-info">
              <div class="world-card-title-row">
                <span class="world-card-title" title="${escapeHtml(world.worldName)}">${escapeHtml(world.worldName)}</span>
                <span class="badge badge-secondary" style="font-size: 10.5px;">📁 ${escapeHtml(world.folderName)}</span>
                ${world.backupsCount > 0 ? `<span class="badge badge-success" style="font-size: 10px;">💾 ${world.backupsCount} backup${world.backupsCount === 1 ? '' : 's'}</span>` : ''}
              </div>
              <div class="world-card-meta">
                <span>⏱ Última partida: <strong>${escapeHtml(world.lastPlayedFormatted)}</strong></span>
                <span>·</span>
                <span>📦 Tamaño: <strong>${escapeHtml(world.formattedSize)}</strong></span>
              </div>
            </div>
          </div>
          <div class="world-card-actions">
            <button class="btn btn-small btn-primary btn-quickplay-world" data-folder="${escapeHtml(world.folderName)}" data-name="${escapeHtml(world.worldName)}" title="Cargar y entrar directamente a este mundo sin pasar por el menú">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              <span>▶ Entrar Directo</span>
            </button>
            <button class="btn btn-small btn-secondary btn-backup-world" data-folder="${escapeHtml(world.folderName)}" data-name="${escapeHtml(world.worldName)}" title="Crear backup .zip inmediato de este mundo">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
              <span>💾 Backup</span>
            </button>
            <button class="btn btn-small btn-secondary btn-restore-world-backups" data-folder="${escapeHtml(world.folderName)}" data-name="${escapeHtml(world.worldName)}" title="Ver y restaurar backups de este mundo">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
              <span>♻ Backups (${world.backupsCount})</span>
            </button>
            <button class="btn btn-small btn-secondary btn-icon-square btn-open-world-folder" data-folder="${escapeHtml(world.folderName)}" title="Abrir carpeta del mundo en Windows">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            </button>
          </div>
        `;

        container.appendChild(card);
      });

      // Listeners de mundos
      container.querySelectorAll('.btn-quickplay-world').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const folder = e.currentTarget.getAttribute('data-folder');
          const name = e.currentTarget.getAttribute('data-name');
          if (!folder) return;

          appendLog(`[QuickPlay] Iniciando entrada directa al mundo "${name}" (${folder})...`, 'info');
          try {
            await api.launcher.launch({
              profileId: currentActiveProfile?.id,
              quickPlaySingleplayer: folder
            });
          } catch (err) {
            appendLog(`[QuickPlay Error] ${err.message}`, 'error');
            alert(`Error al iniciar con QuickPlay: ${err.message}`);
          }
        });
      });

      container.querySelectorAll('.btn-backup-world').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const folder = e.currentTarget.getAttribute('data-folder');
          const name = e.currentTarget.getAttribute('data-name');
          if (!folder) return;

          btn.disabled = true;
          btn.innerHTML = '<span>Comprimiendo...</span>';
          appendLog(`[Backups] Creando backup para "${name}"...`, 'info');

          try {
            const res = await api.worlds.backup({ instancePath: targetInstance, folderName: folder });
            if (res.success) {
              appendLog(`[Backups] ¡Backup creado con éxito! Archivo: ${res.backupFileName} (${res.formattedSize})`, 'success');
              await loadInstalledWorlds();
            } else {
              throw new Error(res.error || 'Error al crear backup.');
            }
          } catch (err) {
            appendLog(`[Backups Error] ${err.message}`, 'error');
            alert(`Error al crear backup: ${err.message}`);
          } finally {
            btn.disabled = false;
          }
        });
      });

      container.querySelectorAll('.btn-restore-world-backups').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const folder = e.currentTarget.getAttribute('data-folder');
          const name = e.currentTarget.getAttribute('data-name');
          openWorldBackupsModal(folder, name);
        });
      });

      container.querySelectorAll('.btn-open-world-folder').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const folder = e.currentTarget.getAttribute('data-folder');
          await api.worlds.openFolder({ instancePath: targetInstance, folderName: folder });
        });
      });

    } catch (err) {
      container.innerHTML = `<div class="empty-state">Error al cargar mundos: ${escapeHtml(err.message)}</div>`;
      appendLog(`[Worlds Error] ${err.message}`, 'error');
    }
  }

  // --- BOTONES DE TOOLBAR DE SHADERS, RESOURCE PACKS Y MUNDOS ---
  const btnAddShadersCatalog = document.getElementById('btn-add-shaders-catalog');
  const btnOpenShadersFolder = document.getElementById('btn-open-shaders-folder');
  const btnRefreshShaders = document.getElementById('btn-refresh-shaders');

  if (btnAddShadersCatalog) {
    btnAddShadersCatalog.addEventListener('click', () => {
      switchMainView('catalog');
      catPills.forEach((p) => p.classList.remove('active'));
      const shaderPill = document.querySelector('.cat-pill[data-cat="shaders"]');
      if (shaderPill) shaderPill.classList.add('active');
      currentContentType = 'shaders';
      if (selectModSource && selectModSource.value === 'github') selectModSource.value = 'both';
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (btnOpenShadersFolder) {
    btnOpenShadersFolder.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      await api.instancePacks.openFolder({ instancePath: targetInstance, type: 'shaders' });
    });
  }

  if (btnRefreshShaders) {
    btnRefreshShaders.addEventListener('click', () => loadInstalledShaders());
  }

  const btnAddResourcepacksCatalog = document.getElementById('btn-add-resourcepacks-catalog');
  const btnOpenResourcepacksFolder = document.getElementById('btn-open-resourcepacks-folder');
  const btnRefreshResourcepacks = document.getElementById('btn-refresh-resourcepacks');

  if (btnAddResourcepacksCatalog) {
    btnAddResourcepacksCatalog.addEventListener('click', () => {
      switchMainView('catalog');
      catPills.forEach((p) => p.classList.remove('active'));
      const rpPill = document.querySelector('.cat-pill[data-cat="resourcepacks"]');
      if (rpPill) rpPill.classList.add('active');
      currentContentType = 'resourcepacks';
      if (selectModSource && selectModSource.value === 'github') selectModSource.value = 'both';
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (btnOpenResourcepacksFolder) {
    btnOpenResourcepacksFolder.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      await api.instancePacks.openFolder({ instancePath: targetInstance, type: 'resourcepacks' });
    });
  }

  if (btnRefreshResourcepacks) {
    btnRefreshResourcepacks.addEventListener('click', () => loadInstalledResourcePacks());
  }

  const btnBackupAllWorldsTop = document.getElementById('btn-backup-all-worlds-top');
  const btnOpenWorldsFolder = document.getElementById('btn-open-worlds-folder');
  const btnRefreshWorlds = document.getElementById('btn-refresh-worlds');

  if (btnBackupAllWorldsTop) {
    btnBackupAllWorldsTop.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      btnBackupAllWorldsTop.disabled = true;
      btnBackupAllWorldsTop.innerHTML = '<span>Comprimiendo mundos...</span>';
      try {
        const res = await api.worlds.backupAll(targetInstance);
        if (res.success) {
          appendLog(`[Backups] ¡${res.backedUpCount} mundo(s) respaldados correctamente en backups/!`, 'success');
          alert(`¡${res.backedUpCount} mundo(s) respaldados exitosamente en la carpeta backups/!`);
          await loadInstalledWorlds();
        }
      } catch (err) {
        alert(`Error al realizar backup: ${err.message}`);
      } finally {
        btnBackupAllWorldsTop.disabled = false;
        btnBackupAllWorldsTop.innerHTML = `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span>💾 Backup de Todos los Mundos</span>
        `;
      }
    });
  }

  if (btnOpenWorldsFolder) {
    btnOpenWorldsFolder.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      await api.worlds.openFolder({ instancePath: targetInstance });
    });
  }

  if (btnRefreshWorlds) {
    btnRefreshWorlds.addEventListener('click', () => loadInstalledWorlds());
  }

  // --- MODAL DE BACKUPS DE UN MUNDO ---
  const modalWorldBackups = document.getElementById('modal-world-backups');
  const btnCloseWorldBackupsModal = document.getElementById('btn-close-world-backups-modal');
  const btnDismissWorldBackupsModal = document.getElementById('btn-dismiss-world-backups-modal');
  const modalBackupWorldName = document.getElementById('modal-backup-world-name');
  const modalBackupWorldMeta = document.getElementById('modal-backup-world-meta');
  const btnCreateSingleBackup = document.getElementById('btn-create-single-backup');
  const worldBackupsList = document.getElementById('world-backups-list');

  async function openWorldBackupsModal(folderName, worldName) {
    if (!modalWorldBackups) return;
    currentManagingWorldFolderName = folderName;
    currentManagingWorldName = worldName || folderName;

    if (modalBackupWorldName) modalBackupWorldName.textContent = currentManagingWorldName;
    if (modalBackupWorldMeta) modalBackupWorldMeta.textContent = `Carpeta interna: ${folderName}`;

    modalWorldBackups.style.display = 'flex';
    await loadModalBackupsList();
  }

  function closeWorldBackupsModal() {
    if (modalWorldBackups) modalWorldBackups.style.display = 'none';
    currentManagingWorldFolderName = null;
    currentManagingWorldName = null;
  }

  if (btnCloseWorldBackupsModal) btnCloseWorldBackupsModal.addEventListener('click', closeWorldBackupsModal);
  if (btnDismissWorldBackupsModal) btnDismissWorldBackupsModal.addEventListener('click', closeWorldBackupsModal);

  async function loadModalBackupsList() {
    if (!worldBackupsList || !currentManagingWorldFolderName) return;
    const targetInstance = currentActiveProfile?.instancePath || null;
    worldBackupsList.innerHTML = '<div class="empty-state">Consultando backups disponibles...</div>';

    try {
      const backups = await api.worlds.listBackups({ instancePath: targetInstance, folderName: currentManagingWorldFolderName });
      const list = Array.isArray(backups) ? backups : [];

      if (list.length === 0) {
        worldBackupsList.innerHTML = `
          <div class="empty-state" style="padding: 24px;">
            <p style="font-size: 13.5px; margin-bottom: 4px;">No hay backups guardados para este mundo.</p>
            <small style="color: var(--text-dim);">Haz clic en "Crear Backup Ahora" arriba para generar una copia de seguridad .zip.</small>
          </div>
        `;
        return;
      }

      worldBackupsList.innerHTML = '';
      list.forEach((b) => {
        const card = document.createElement('div');
        card.className = 'backup-item-card';

        card.innerHTML = `
          <div style="min-width: 0; flex: 1;">
            <div style="font-weight: 600; color: var(--text-primary); font-size: 13px; font-family: var(--font-mono);">${escapeHtml(b.fileName)}</div>
            <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 2px;">
              <span>📅 ${escapeHtml(b.createdAtFormatted)}</span> · <span>📦 ${escapeHtml(b.formattedSize)}</span>
            </div>
          </div>
          <div style="display: flex; gap: 6px; flex-shrink: 0;">
            <button class="btn btn-small btn-primary btn-restore-single-backup" data-filename="${escapeHtml(b.fileName)}" title="Restaurar este backup sobre la partida actual">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
              <span>Restaurar</span>
            </button>
            <button class="btn btn-small btn-danger btn-icon-square btn-delete-single-backup" data-filename="${escapeHtml(b.fileName)}" title="Eliminar este archivo de backup">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        worldBackupsList.appendChild(card);
      });

      worldBackupsList.querySelectorAll('.btn-restore-single-backup').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const fn = e.currentTarget.getAttribute('data-filename');
          if (confirm(`¿Estás seguro de restaurar el backup "${fn}"?\nSe sobreescribirá la partida actual del mundo "${currentManagingWorldName}".`)) {
            try {
              const res = await api.worlds.restoreBackup({
                instancePath: targetInstance,
                backupFileName: fn,
                targetFolderName: currentManagingWorldFolderName
              });
              if (res.success) {
                appendLog(`[Backups] ¡Mundo "${currentManagingWorldName}" restaurado exitosamente desde "${fn}"!`, 'success');
                alert(`¡Mundo restaurado con éxito desde el backup!`);
                await loadInstalledWorlds();
                await loadModalBackupsList();
              }
            } catch (err) {
              alert(`Error al restaurar backup: ${err.message}`);
            }
          }
        });
      });

      worldBackupsList.querySelectorAll('.btn-delete-single-backup').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const fn = e.currentTarget.getAttribute('data-filename');
          const confirmed = await showConfirmDialog(`¿Eliminar permanentemente el archivo de backup "${fn}"?`, 'Eliminar Backup');
          if (confirmed) {
            await api.worlds.deleteBackup({ instancePath: targetInstance, backupFileName: fn });
            appendLog(`[Backups] Archivo de backup "${fn}" eliminado.`, 'info');
            await loadModalBackupsList();
            await loadInstalledWorlds();
          }
        });
      });

    } catch (err) {
      worldBackupsList.innerHTML = `<div class="empty-state">Error al cargar backups: ${escapeHtml(err.message)}</div>`;
    }
  }

  if (btnCreateSingleBackup) {
    btnCreateSingleBackup.addEventListener('click', async () => {
      if (!currentManagingWorldFolderName) return;
      const targetInstance = currentActiveProfile?.instancePath || null;
      btnCreateSingleBackup.disabled = true;
      btnCreateSingleBackup.textContent = 'Creando...';
      try {
        const res = await api.worlds.backup({ instancePath: targetInstance, folderName: currentManagingWorldFolderName });
        if (res.success) {
          appendLog(`[Backups] Backup creado: ${res.backupFileName} (${res.formattedSize})`, 'success');
          await loadModalBackupsList();
          await loadInstalledWorlds();
        }
      } catch (err) {
        alert(`Error al crear backup: ${err.message}`);
      } finally {
        btnCreateSingleBackup.disabled = false;
        btnCreateSingleBackup.innerHTML = `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>Crear Backup Ahora</span>
        `;
      }
    });
  }

  if (btnViewModeList) {
    btnViewModeList.addEventListener('click', () => {
      currentModsViewMode = 'list';
      btnViewModeList.classList.add('active');
      document.querySelector('.installed-mods-table-wrapper')?.classList.remove('mods-grid-mode');
      if (btnViewModeGrid) btnViewModeGrid.classList.remove('active');
      if (modsInstalledList) {
        modsInstalledList.classList.add('view-list');
        modsInstalledList.classList.remove('view-grid');
      }
      renderFilteredInstalledMods();
    });
  }

  if (btnViewModeGrid) {
    btnViewModeGrid.addEventListener('click', () => {
      currentModsViewMode = 'grid';
      btnViewModeGrid.classList.add('active');
      document.querySelector('.installed-mods-table-wrapper')?.classList.add('mods-grid-mode');
      if (btnViewModeList) btnViewModeList.classList.remove('active');
      if (modsInstalledList) {
        modsInstalledList.classList.add('view-grid');
        modsInstalledList.classList.remove('view-list');
      }
      renderFilteredInstalledMods();
    });
  }

  let searchInstalledModsDebounceTimer = null;
  if (inputSearchInstalledMods) {
    inputSearchInstalledMods.addEventListener('input', () => {
      clearTimeout(searchInstalledModsDebounceTimer);
      searchInstalledModsDebounceTimer = setTimeout(() => {
        renderFilteredInstalledMods();
      }, 120);
    });
  }

  if (selectInstalledModsSort) {
    selectInstalledModsSort.addEventListener('change', () => {
      renderFilteredInstalledMods();
    });
  }

  const btnPurgeDuplicates = document.getElementById('btn-purge-duplicates');
  if (btnPurgeDuplicates) {
    btnPurgeDuplicates.addEventListener('click', async () => {
      btnPurgeDuplicates.disabled = true;
      const originalHtml = btnPurgeDuplicates.innerHTML;
      btnPurgeDuplicates.innerHTML = '<span>Purgando...</span>';
      appendLog('[Mods] Analizando mods en busca de versiones duplicadas antiguas...', 'info');

      try {
        const targetInstance = currentActiveProfile?.instancePath || null;
        const res = await api.mods.purgeDuplicates(targetInstance);
        if (res && res.purgedCount > 0) {
          appendLog(`[Mods] ¡Se purgaron ${res.purgedCount} versiones duplicadas antiguas con éxito! Archivos eliminados: ${res.removedFiles.join(', ')}`, 'success');
          alert(`¡Purga completada! Se eliminaron ${res.purgedCount} mod(s) duplicados antiguos:\n- ${res.removedFiles.join('\n- ')}`);
        } else {
          appendLog('[Mods] No se encontraron mods duplicados. La carpeta de mods está limpia y optimizada.', 'info');
          alert('No se encontraron mods duplicados en esta instancia.');
        }
        await loadInstalledMods();
      } catch (err) {
        appendLog(`[Mods Error] Error al purgar mods duplicados: ${err.message}`, 'error');
        alert(`Error al purgar duplicados: ${err.message}`);
      } finally {
        btnPurgeDuplicates.disabled = false;
        btnPurgeDuplicates.innerHTML = originalHtml;
      }
    });
  }

  btnRefreshInstalledMods.addEventListener('click', async () => {
    btnRefreshInstalledMods.disabled = true;
    try {
      const targetInstance = currentActiveProfile?.instancePath || null;
      const purgeRes = await api.mods.purgeDuplicates(targetInstance);
      if (purgeRes && purgeRes.purgedCount > 0) {
        appendLog(`[Mods] Sincronización: Se purgaron ${purgeRes.purgedCount} versiones duplicadas antiguas (${purgeRes.removedFiles.join(', ')}).`, 'info');
      }
      if (targetInstance) {
        await api.mods.resolveIcons(targetInstance);
      }
    } catch (_) {}
    await loadInstalledMods();
    btnRefreshInstalledMods.disabled = false;
  });

  if (btnCheckModUpdates) {
    btnCheckModUpdates.addEventListener('click', async () => {
      btnCheckModUpdates.disabled = true;
      const originalHtml = btnCheckModUpdates.innerHTML;
      btnCheckModUpdates.innerHTML = '<span>Buscando...</span>';
      const channel = 'release';
      appendLog(`[Mods] Comprobando versiones compatibles más recientes en CurseForge y Modrinth (Solo Estables)...`, 'info');

      try {
        const targetInstance = currentActiveProfile?.instancePath || null;
        const res = await api.mods.checkUpdates({
          instancePath: targetInstance,
          mcVersion: currentActiveProfile?.mcVersion,
          loader: currentActiveProfile?.loader,
          channel: 'release'
        });

        activeAvailableUpdates = res.updates || [];
        const countSpan = document.getElementById('updates-available-count');
        if (countSpan) countSpan.textContent = activeAvailableUpdates.length;

        if (activeAvailableUpdates.length > 0) {
          appendLog(`[Mods] ¡Se encontraron ${activeAvailableUpdates.length} actualizaciones disponibles!`, 'success');
          if (btnUpdateAllMods) {
            btnUpdateAllMods.classList.add('has-updates');
            btnUpdateAllMods.innerHTML = `
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              <span>Actualizar Todos (<span id="updates-available-count">${activeAvailableUpdates.length}</span>)</span>
            `;
          }
        } else {
          appendLog('[Mods] Todos los mods instalados están al día con la última versión compatible.', 'info');
          if (btnUpdateAllMods) {
            btnUpdateAllMods.classList.remove('has-updates');
            btnUpdateAllMods.innerHTML = `
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              <span>Actualizar Todos (<span id="updates-available-count">0</span>)</span>
            `;
          }
        }

        await loadInstalledMods();
      } catch (err) {
        appendLog(`[Mods Error] Error al buscar actualizaciones: ${err.message}`, 'error');
      } finally {
        btnCheckModUpdates.disabled = false;
        btnCheckModUpdates.innerHTML = originalHtml;
      }
    });
  }

  if (btnUpdateAllMods) {
    btnUpdateAllMods.addEventListener('click', async () => {
      const targetInstance = currentActiveProfile?.instancePath || null;
      const mcVer = currentActiveProfile?.mcVersion || '1.21.1';
      const loader = currentActiveProfile?.loader || 'neoforge';
      const channel = 'release';

      // 1. Si el usuario hace clic sin haber escaneado previamente, ejecutar escaneo primero
      if (!activeAvailableUpdates || activeAvailableUpdates.length === 0) {
        btnUpdateAllMods.disabled = true;
        const originalBtnHtml = btnUpdateAllMods.innerHTML;
        btnUpdateAllMods.innerHTML = '<span>Buscando...</span>';
        appendLog(`[Mods] Comprobando versiones compatibles más recientes en CurseForge y Modrinth (Solo Estables)...`, 'info');

        try {
          const res = await api.mods.checkUpdates({
            instancePath: targetInstance,
            mcVersion: mcVer,
            loader: loader,
            channel: 'release'
          });

          activeAvailableUpdates = res.updates || [];
          const countSpan = document.getElementById('updates-available-count');
          if (countSpan) countSpan.textContent = activeAvailableUpdates.length;

          if (activeAvailableUpdates.length === 0) {
            appendLog('[Mods] Todos los mods instalados están al día con la última versión compatible.', 'info');
            btnUpdateAllMods.classList.remove('has-updates');
            btnUpdateAllMods.innerHTML = originalBtnHtml;
            btnUpdateAllMods.disabled = false;
            await loadInstalledMods();
            return;
          }

          appendLog(`[Mods] ¡Se encontraron ${activeAvailableUpdates.length} actualizaciones disponibles! Iniciando actualización...`, 'success');
          btnUpdateAllMods.classList.add('has-updates');
          btnUpdateAllMods.innerHTML = `
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span>Actualizar Todos (<span id="updates-available-count">${activeAvailableUpdates.length}</span>)</span>
          `;
          await loadInstalledMods();
        } catch (err) {
          appendLog(`[Mods Error] Error al comprobar actualizaciones: ${err.message}`, 'error');
          btnUpdateAllMods.innerHTML = originalBtnHtml;
          btnUpdateAllMods.disabled = false;
          return;
        }
      }

      // 2. Proceder a actualizar todos los mods encontrados
      btnUpdateAllMods.disabled = true;
      btnUpdateAllMods.innerHTML = '<span>Actualizando todos...</span>';
      appendLog(`[Mods] Iniciando actualización en lote de ${activeAvailableUpdates.length} mods...`, 'info');

      // Checkbox preventivo: Crear backup completo de mods, configs y mundos antes de actualizar
      const checkBackup = document.getElementById('check-backup-before-update');
      if (checkBackup && checkBackup.checked) {
        appendLog(`[Backups] Creando punto de restauración preventivo (mods, configs y mundos) antes de actualizar...`, 'info');
        try {
          if (api.snapshots && typeof api.snapshots.create === 'function') {
            const snapRes = await api.snapshots.create({
              label: `Auto-Backup antes de actualizar (${activeAvailableUpdates.length} mods)`,
              includeWorlds: true,
              isAuto: true
            }, targetInstance);
            if (snapRes && snapRes.success) {
              appendLog(`[Backups] ¡Punto de restauración de seguridad creado con éxito! (${snapRes.snapshot?.sizeFormatted || 'completo'})`, 'success');
            } else if (api.worlds) {
              const bRes = await api.worlds.backupAll(targetInstance);
              if (bRes.success && bRes.backedUpCount > 0) {
                appendLog(`[Backups] ¡${bRes.backedUpCount} mundo(s) respaldados en backups/!`, 'success');
              }
            }
          } else if (api.worlds) {
            const bRes = await api.worlds.backupAll(targetInstance);
            if (bRes.success && bRes.backedUpCount > 0) {
              appendLog(`[Backups] ¡${bRes.backedUpCount} mundo(s) respaldados en backups/!`, 'success');
            }
          }
        } catch (bErr) {
          appendLog(`[Backups Aviso] No se pudo completar el backup preventivo: ${bErr.message}`, 'warn');
        }
      }

      // Barra de progreso visual
      const progressContainer = document.getElementById('mods-update-progress-container');
      const progressTitle = document.getElementById('update-progress-title');
      const progressPercent = document.getElementById('update-progress-percent');
      const progressFill = document.getElementById('update-progress-fill');

      if (progressContainer) {
        progressContainer.classList.remove('hidden');
        if (progressFill) progressFill.style.width = '0%';
        if (progressPercent) progressPercent.textContent = '0%';
        if (progressTitle) progressTitle.textContent = `Actualizando 0/${activeAvailableUpdates.length}...`;
      }

      const removeListener = (api.mods && typeof api.mods.onUpdateProgress === 'function')
        ? api.mods.onUpdateProgress((prog) => {
            if (progressFill) progressFill.style.width = `${prog.percent || 0}%`;
            if (progressPercent) progressPercent.textContent = `${prog.percent || 0}%`;
            if (progressTitle) progressTitle.textContent = `Actualizando (${prog.current}/${prog.total}): ${prog.name}...`;
            appendLog(`[Mods Update] (${prog.current}/${prog.total}) ${prog.name} (${prog.percent}%)`, 'info');
          })
        : null;

      try {
        const res = await api.mods.updateAll({
          updates: activeAvailableUpdates,
          instancePath: targetInstance,
          mcVersion: mcVer,
          loader: loader,
          channel
        });

        appendLog(`[Mods] ¡Actualización en lote completada! ${res.updatedCount} mods actualizados con éxito.`, 'success');
        activeAvailableUpdates = [];
        const countSpan = document.getElementById('updates-available-count');
        if (countSpan) countSpan.textContent = '0';
        btnUpdateAllMods.classList.remove('has-updates');
        await loadInstalledMods();
      } catch (err) {
        appendLog(`[Mods Error] Error al actualizar todos los mods: ${err.message}`, 'error');
        alert(`Error al actualizar mods: ${err.message}`);
      } finally {
        if (typeof removeListener === 'function') {
          removeListener();
        }

        setTimeout(() => {
          if (progressContainer) progressContainer.classList.add('hidden');
        }, 1500);

        btnUpdateAllMods.disabled = false;
        btnUpdateAllMods.innerHTML = `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <span>Actualizar Todos (<span id="updates-available-count">0</span>)</span>
        `;
      }
    });
  }

  btnInstallPerformancePack.addEventListener('click', async () => {
    btnInstallPerformancePack.disabled = true;
    appendLog(`[Optimización] Instalando optimizadores de rendimiento en "${currentActiveProfile.name}"...`, 'info');

    try {
      const res = await api.mods.installPerformancePack({
        mcVersion: currentActiveProfile.mcVersion,
        loader: currentActiveProfile.loader,
        instancePath: currentActiveProfile.instancePath || null
      });

      if (res.success) {
        appendLog(`[Optimización] ¡Completado! ${res.installedCount} optimizadores instalados.`, 'success');
        await loadInstalledMods();
      } else {
        throw new Error('No se pudo completar la instalación del pack base.');
      }
    } catch (err) {
      appendLog(`[Optimización Error] ${err.message}`, 'error');
    } finally {
      btnInstallPerformancePack.disabled = false;
    }
  });

  if (btnInstallModpack) {
    btnInstallModpack.addEventListener('click', async () => {
      try {
        const selectRes = await api.mods.selectModpackFile();
        if (!selectRes.canceled && selectRes.path) {
          appendLog(`[Modpacks] Instalando modpack "${selectRes.path}" en instancia activa...`, 'info');
          btnInstallModpack.disabled = true;

          const installRes = await api.mods.installModpackFile({
            packPath: selectRes.path,
            instancePath: currentActiveProfile?.instancePath || null,
            createProfile: false
          });
          if (installRes.success) {
            appendLog(`[Modpacks] ¡Modpack "${installRes.name}" instalado con éxito! (${installRes.filesCount || 0} archivos)`, 'success');
            await loadInstalledMods();
          } else {
            throw new Error(installRes.error || 'Error al procesar el archivo del modpack.');
          }
        }
      } catch (err) {
        appendLog(`[Modpack Error] ${err.message}`, 'error');
        alert(`Error al instalar modpack: ${err.message}`);
      } finally {
        btnInstallModpack.disabled = false;
      }
    });
  }

  // =======================================================
  // EXPLORADOR TOTAL DE CATÁLOGO (MODS, MODPACKS, TEXTURAS, SHADERS)
  // REDISEÑO A PANTALLA COMPLETA ESTILO CURSEFORGE (PARTE 2/3)
  // =======================================================

  function getLoaderSvgIcon(loaderName) {
    return getLoaderIcon(loaderName, 14);
  }

  function formatRelativeDate(dateStr) {
    const isEn = window.i18n?.getLanguage() === 'en';
    if (!dateStr) return isEn ? 'Recent' : 'Reciente';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return isEn ? 'Recent' : 'Reciente';
      const diffMs = Date.now() - d.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return isEn ? 'a few hours ago' : 'hace unas horas';
      if (diffDays === 1) return isEn ? '1 day ago' : 'hace 1 día';
      if (diffDays < 30) return isEn ? `${diffDays} days ago` : `hace ${diffDays} días`;
      if (diffDays < 365) { const m = Math.floor(diffDays / 30); return isEn ? (m === 1 ? '1 month ago' : `${m} months ago`) : (m === 1 ? 'hace 1 mes' : `hace ${m} meses`); }
      return d.toLocaleDateString(isEn ? 'en-US' : 'es-ES');
    } catch (_) {
      return isEn ? 'Recent' : 'Reciente';
    }
  }

  function formatFileSize(bytes) {
    if (!bytes || bytes <= 0) return '';
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  }

  function renderActiveFilterChips(effectiveLoader, effectiveMcVersion, query, category, source) {
    if (!catalogActiveFilterChips) return;
    catalogActiveFilterChips.innerHTML = '';

    const isModpack = (currentContentType === 'modpacks');
    const isModContent = (currentContentType === 'mods' || currentContentType === 'github');

    // Para modpacks, solo mostrar chips si el usuario los seleccionó explícitamente en los desplegables avanzados
    const explicitLoader = (selectCatalogLoader && selectCatalogLoader.value !== 'active' && selectCatalogLoader.value !== 'all')
      ? selectCatalogLoader.value
      : null;
    const explicitMcVersion = (selectCatalogMcVersion && selectCatalogMcVersion.value !== 'active' && selectCatalogMcVersion.value !== 'all')
      ? selectCatalogMcVersion.value
      : null;

    const displayLoader = isModpack ? explicitLoader : effectiveLoader;
    const displayMcVersion = isModpack ? explicitMcVersion : effectiveMcVersion;

    if (displayLoader && displayLoader !== 'all') {
      const isVanilla = String(displayLoader).toLowerCase() === 'vanilla';
      if (!(isModContent && isVanilla)) {
        const chip = document.createElement('div');
        chip.className = 'catalog-filter-chip';
        chip.innerHTML = `<span>⚙ ${escapeHtml(displayLoader.toUpperCase())}</span><button type="button" class="chip-remove-btn" title="Quitar filtro de Modloader">✕</button>`;
        chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
          if (selectCatalogLoader) selectCatalogLoader.value = isModpack ? 'active' : 'all';
          performModSearch();
        });
        catalogActiveFilterChips.appendChild(chip);
      }
    }

    if (displayMcVersion && displayMcVersion !== 'all') {
      const chip = document.createElement('div');
      chip.className = 'catalog-filter-chip';
      chip.innerHTML = `<span>🎮 ${escapeHtml(displayMcVersion)}</span><button type="button" class="chip-remove-btn" title="Quitar filtro de versión">✕</button>`;
      chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
        if (selectCatalogMcVersion) selectCatalogMcVersion.value = isModpack ? 'active' : 'all';
        performModSearch();
      });
      catalogActiveFilterChips.appendChild(chip);
    }

    if (source === 'modrinth') {
      const chip = document.createElement('div');
      chip.className = 'catalog-filter-chip';
      chip.innerHTML = `<span>🟢 Modrinth</span><button type="button" class="chip-remove-btn" title="Quitar filtro de plataforma">✕</button>`;
      chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
        if (selectModSource) selectModSource.value = 'both';
        if (selectCatalogPlatform) selectCatalogPlatform.value = 'both';
        performModSearch();
      });
      catalogActiveFilterChips.appendChild(chip);
    } else if (source === 'curseforge') {
      const chip = document.createElement('div');
      chip.className = 'catalog-filter-chip';
      chip.innerHTML = `<span>🔥 CurseForge</span><button type="button" class="chip-remove-btn" title="Quitar filtro de plataforma">✕</button>`;
      chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
        if (selectModSource) selectModSource.value = 'both';
        if (selectCatalogPlatform) selectCatalogPlatform.value = 'both';
        performModSearch();
      });
      catalogActiveFilterChips.appendChild(chip);
    }

    if (category && category !== 'all') {
      const chip = document.createElement('div');
      chip.className = 'catalog-filter-chip';
      chip.innerHTML = `<span>🏷 ${escapeHtml(category)}</span><button type="button" class="chip-remove-btn" title="Quitar filtro de categoría">✕</button>`;
      chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
        if (selectModCategory) selectModCategory.value = 'all';
        performModSearch();
      });
      catalogActiveFilterChips.appendChild(chip);
    }

    if (query) {
      const chip = document.createElement('div');
      chip.className = 'catalog-filter-chip';
      chip.innerHTML = `<span>🔍 "${escapeHtml(query)}"</span><button type="button" class="chip-remove-btn" title="Limpiar búsqueda">✕</button>`;
      chip.querySelector('.chip-remove-btn').addEventListener('click', () => {
        inputModSearch.value = '';
        performModSearch();
      });
      catalogActiveFilterChips.appendChild(chip);
    }
  }

  function renderMarkdownHtml(raw) {
    if (!raw) return '';
    if (raw.trim().startsWith('<') && (raw.includes('<div') || raw.includes('<p>') || raw.includes('<table') || raw.includes('<img'))) {
      return raw;
    }
    let html = raw
      .replace(/```([a-z0-9_-]*)\n([\s\S]*?)```/g, '<pre><code class="lang-$1">$2</code></pre>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="mod-detail-embed-img" style="max-width:100%;border-radius:6px;margin:8px 0;" />')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="#" class="detail-ext-link" data-url="$2" style="color:#38bdf8;text-decoration:underline;">$1</a>')
      .replace(/^#### (.*$)/gim, '<h4 style="font-size:14px;color:#f8fafc;margin:12px 0 6px;">$1</h4>')
      .replace(/^### (.*$)/gim, '<h3 style="font-size:16px;color:#f8fafc;margin:14px 0 6px;">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 style="font-size:18px;color:#f8fafc;margin:16px 0 8px;">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 style="font-size:20px;color:#f8fafc;margin:18px 0 10px;">$1</h1>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/^\s*[-*]\s+(.*$)/gim, '<li style="margin-left:18px;margin-bottom:3px;">$1</li>')
      .replace(/^\>\s+(.*$)/gim, '<blockquote style="border-left:3px solid #f97316;padding-left:10px;margin:8px 0;color:#94a3b8;">$1</blockquote>')
      .replace(/\n\n+/g, '</p><p style="margin-bottom:8px;line-height:1.5;">')
      .replace(/\n/g, '<br/>');

    return `<p style="margin-bottom:8px;line-height:1.5;">${html}</p>`
      .replace(/<p style="margin-bottom:8px;line-height:1.5;"><\/p>/g, '');
  }

  // Controles de barra inteligente de catálogo
  if (selectCatalogContentType) {
    selectCatalogContentType.addEventListener('change', () => {
      currentContentType = selectCatalogContentType.value;
      catPills.forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-cat') === currentContentType);
      });
      if (currentContentType === 'modpacks') {
        catalogContextProfile = null;
      }
      updateCatalogContextBar();
      if (currentContentType === 'github') {
        if (selectModSource) selectModSource.value = 'github';
        if (selectCatalogPlatform) selectCatalogPlatform.disabled = true;
      } else {
        if (selectCatalogPlatform) selectCatalogPlatform.disabled = false;
        if (selectModSource && selectModSource.value === 'github') {
          selectModSource.value = (selectCatalogPlatform ? selectCatalogPlatform.value : 'both');
        }
      }
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (selectCatalogPlatform) {
    selectCatalogPlatform.addEventListener('change', () => {
      if (selectModSource) selectModSource.value = selectCatalogPlatform.value;
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (btnToggleAdvancedFilters && catalogAdvancedFiltersPanel) {
    btnToggleAdvancedFilters.addEventListener('click', () => {
      const isHidden = catalogAdvancedFiltersPanel.style.display === 'none';
      catalogAdvancedFiltersPanel.style.display = isHidden ? 'flex' : 'none';
    });
  }

  let lastCatalogResults = [];
  let lastCatalogInstalledMap = new Map();
  let lastCatalogActiveProfileRef = null;
  let lastCatalogMcVersion = '';
  let lastCatalogLoader = '';
  let lastCatalogCatLabel = 'Proyectos';

  function renderCatalogItems(results, container, installedMap, activeProfileRef, mcVersion, loader, catLabel) {
    if (!container) return;
    container.className = (catalogViewMode === 'grid') ? 'catalog-grid' : 'catalog-list-view';
    container.innerHTML = '';

    const isVanillaInstance = (activeProfileRef?.loader || '').toLowerCase() === 'vanilla';
    if (isVanillaInstance && (currentContentType === 'mods' || currentContentType === 'github')) {
      const vTitle = window.i18n?.t ? window.i18n.t('catalog.vanillaWarningTitle', 'Instancia Vanilla Seleccionada') : 'Instancia Vanilla Seleccionada';
      const vDesc = window.i18n?.t ? window.i18n.t('catalog.vanillaWarningDesc', 'Minecraft Vanilla no admite mods...') : 'Minecraft Vanilla no cuenta con un cargador de mods y no admite la instalación de mods. Para usar mods, cambia el cargador a Fabric, NeoForge o Forge en Editar Instancia, o explora Texturas y Shaders.';
      const vTex = window.i18n?.t ? window.i18n.t('catalog.viewTextures', 'Ver Texturas (Resource Packs)') : 'Ver Texturas (Resource Packs)';
      const vSha = window.i18n?.t ? window.i18n.t('catalog.viewShaders', 'Ver Shaders') : 'Ver Shaders';
      const vFab = window.i18n?.t ? window.i18n.t('catalog.changeToFabric', 'Cambiar Cargador a Fabric') : 'Cambiar Cargador a Fabric';

      const bannerDiv = document.createElement('div');
      bannerDiv.className = 'vanilla-notice-banner';
      bannerDiv.style.cssText = 'margin-bottom: 14px; padding: 12px 16px; background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius-md); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; width: 100%; box-sizing: border-box;';
      bannerDiv.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 20px;">⚠️</span>
          <div>
            <strong style="color: #fbbf24; font-size: 13px;">${escapeHtml(vTitle)} (${escapeHtml(activeProfileRef?.name || 'Vanilla')})</strong>
            <p style="margin: 2px 0 0; font-size: 12px; color: var(--text-secondary);">${escapeHtml(vDesc)}</p>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="btn btn-secondary btn-small btn-switch-cat-textures">${escapeHtml(vTex)}</button>
          <button type="button" class="btn btn-secondary btn-small btn-switch-cat-shaders">${escapeHtml(vSha)}</button>
          <button type="button" class="btn btn-primary btn-small btn-quick-edit-loader">${escapeHtml(vFab)}</button>
        </div>
      `;
      const btnTex = bannerDiv.querySelector('.btn-switch-cat-textures');
      if (btnTex) btnTex.addEventListener('click', () => {
        const pill = document.querySelector('.cat-pill[data-cat="resourcepacks"]');
        if (pill) pill.click();
      });
      const btnSha = bannerDiv.querySelector('.btn-switch-cat-shaders');
      if (btnSha) btnSha.addEventListener('click', () => {
        const pill = document.querySelector('.cat-pill[data-cat="shaders"]');
        if (pill) pill.click();
      });
      const btnFab = bannerDiv.querySelector('.btn-quick-edit-loader');
      if (btnFab) btnFab.addEventListener('click', () => {
        if (activeProfileRef) openEditProfileModal(activeProfileRef);
      });
      container.appendChild(bannerDiv);
    }

    if (!results || results.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty-state';
      emptyDiv.textContent = `No se encontraron ${(catLabel || 'proyectos').toLowerCase()} disponibles.`;
      container.appendChild(emptyDiv);
      return;
    }

    results.forEach((item) => {
      const card = document.createElement('div');
      card.className = (catalogViewMode === 'grid') ? 'mod-card' : 'catalog-mod-row';

      const isCustom = item.source === 'custom' || item.source === 'shubacore';
      const sourceClass = item.source === 'curseforge' ? 'badge-curseforge' : (item.source === 'github' || isCustom ? 'badge-github' : 'badge-modrinth');
      const sourceName = item.source === 'curseforge' ? 'CurseForge' : (item.source === 'github' ? 'GitHub' : (isCustom ? 'Custom' : 'Modrinth'));
      const iconSrc = item.iconUrl || item.iconDataUrl || 'assets/logo.png';
      const formattedDownloads = formatDownloads(item.downloads);
      const relativeDate = formatRelativeDate(item.dateModified);
      const formattedSize = item.fileSize ? formatFileSize(item.fileSize) : (item.size ? formatFileSize(item.size) : '');

      const isInstalled = (installedMap instanceof Map) && (
        installedMap.has(String(item.id).toLowerCase()) ||
        installedMap.has((item.slug || '').toLowerCase()) ||
        installedMap.has((item.title || item.name || '').toLowerCase()) ||
        installedMap.has((item.fileName || '').toLowerCase())
      );
      const installedMod = isInstalled ? (
        installedMap.get(String(item.id).toLowerCase()) ||
        installedMap.get((item.slug || '').toLowerCase()) ||
        installedMap.get((item.title || item.name || '').toLowerCase()) ||
        installedMap.get((item.fileName || '').toLowerCase())
      ) : null;
      const isOutdated = isInstalled && installedMod && (
        (installedMod.fileId && item.latestFileId && String(installedMod.fileId) !== String(item.latestFileId)) ||
        (installedMod.version && item.latestVersion && installedMod.version !== item.latestVersion)
      );

      let actionButtonText = window.i18n?.t ? window.i18n.t('catalog.installBtn', 'Instalar') : 'Instalar';
      if (currentContentType === 'resourcepacks') actionButtonText = window.i18n?.t ? window.i18n.t('catalog.downloadBtn', 'Descargar') : 'Descargar';
      else if (currentContentType === 'shaders') actionButtonText = window.i18n?.t ? window.i18n.t('catalog.downloadBtn', 'Descargar') : 'Descargar';
      else if (currentContentType === 'modpacks') actionButtonText = window.i18n?.t ? window.i18n.t('catalog.installPackBtn', 'Instalar Pack') : 'Instalar Pack';

      let installedActionHtml = '';
      if (!isInstalled) {
        installedActionHtml = `
          <button type="button" class="btn btn-small btn-install-catalog btn-download-content" data-id="${escapeHtml(item.id || item.fileName)}" data-source="${escapeHtml(item.source)}" data-title="${escapeHtml(item.title || item.name)}" data-filename="${escapeHtml(item.fileName || '')}" data-icon="${escapeHtml(iconSrc)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
            <span>${actionButtonText}</span>
          </button>
        `;
      } else if (isOutdated) {
        installedActionHtml = `
          <button type="button" class="btn btn-small btn-catalog-update btn-download-content" data-id="${escapeHtml(item.id || item.fileName)}" data-source="${escapeHtml(item.source)}" data-title="${escapeHtml(item.title || item.name)}" data-filename="${escapeHtml(item.fileName || '')}" data-icon="${escapeHtml(iconSrc)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 11 12 6 7 11"/><line x1="12" y1="6" x2="12" y2="18"/></svg>
            <span>${window.i18n?.t ? window.i18n.t('catalog.updateBtn', 'Actualizar') : 'Actualizar'}</span>
          </button>
        `;
      } else {
        installedActionHtml = `
          <div class="badge-catalog-updated" data-id="${escapeHtml(item.id || item.fileName)}" data-source="${escapeHtml(item.source)}" data-title="${escapeHtml(item.title || item.name)}" data-filename="${escapeHtml(item.fileName || '')}" data-icon="${escapeHtml(iconSrc)}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            <span>${window.i18n?.t ? window.i18n.t('catalog.updatedBadge', 'Actualizado') : 'Actualizado'}</span>
          </div>
        `;
      }

      const categoriesList = Array.isArray(item.categories) ? item.categories.slice(0, 4) : [];
      const categoryPillsHtml = categoriesList.length > 0
        ? categoriesList.map((c) => `<span class="category-pill-tag">${escapeHtml(c)}</span>`).join('')
        : `<span class="category-pill-tag">${escapeHtml(catLabel || 'Proyecto')}</span>`;

      const gVers = Array.isArray(item.gameVersions) && item.gameVersions.length > 0 ? item.gameVersions : [mcVersion || '1.21.1'];
      const gameVersionBadge = gVers.length > 1 ? `${gVers[0]} +${gVers.length - 1}` : gVers[0];

      const rawLoaders = Array.isArray(item.loaders) ? item.loaders : [];
      let itemLoaders = rawLoaders.filter(l => String(l).toLowerCase() !== 'vanilla');
      if (itemLoaders.length === 0) {
        if (loader && loader.toLowerCase() !== 'vanilla') {
          itemLoaders = [loader];
        } else {
          itemLoaders = ['Fabric'];
        }
      }
      const primaryLoader = itemLoaders[0];
      const loaderBadgeStr = itemLoaders.length > 1 ? `${primaryLoader} +${itemLoaders.length - 1}` : primaryLoader;
      const loaderSvg = getLoaderSvgIcon(primaryLoader);

      const itemEnv = resolveModEnvironment(item);
      let environmentStr = window.i18n?.t ? window.i18n.t('catalog.clientAndServer', 'Cliente y Servidor') : 'Cliente y Servidor';
      let envBadgeClass = 'env-both';
      if (itemEnv === 'client') {
        environmentStr = window.i18n?.t ? window.i18n.t('catalog.clientOnly', 'Solo Cliente') : 'Solo Cliente';
        envBadgeClass = 'env-client';
      } else if (itemEnv === 'server') {
        environmentStr = window.i18n?.t ? window.i18n.t('catalog.serverOnly', 'Solo Servidor') : 'Solo Servidor';
        envBadgeClass = 'env-server';
      }

      if (catalogViewMode === 'list') {
        card.innerHTML = `
          <div class="mod-row-left">
            <img src="${escapeHtml(iconSrc)}" class="mod-row-thumb" alt="Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
          </div>
          <div class="mod-row-center">
            <div class="mod-row-header">
              <span class="mod-source-icon ${sourceClass}">${escapeHtml(sourceName)}</span>
              <h3 class="mod-row-title" title="${escapeHtml(item.title || item.name)}">${escapeHtml(item.title || item.name)}</h3>
              <span class="mod-row-author">${window.i18n?.t ? window.i18n.t('catalog.byAuthor', 'por') : 'por'} <strong>${escapeHtml(item.author || 'Autor')}</strong></span>
            </div>
            <p class="mod-row-desc">${escapeHtml(item.summary || item.description || 'Sin descripción disponible.')}</p>
            <div class="mod-row-categories">
              ${categoryPillsHtml}
            </div>
          </div>
          <div class="mod-row-right">
            <div class="mod-row-action-top">
              ${installedActionHtml}
            </div>
            <div class="mod-row-meta-bottom">
              <span class="meta-stat" title="Descargas">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                ${escapeHtml(formattedDownloads)}
              </span>
              <span class="meta-stat" title="Última actualización">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                ${escapeHtml(relativeDate)}
              </span>
              ${formattedSize ? `
              <span class="meta-stat" title="Tamaño del archivo">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
                ${escapeHtml(formattedSize)}
              </span>` : ''}
              <span class="meta-stat" title="Versión compatible de Minecraft">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="8" cy="12" r="1.5"/><circle cx="16" cy="12" r="1.5"/></svg>
                ${escapeHtml(gameVersionBadge)}
              </span>
              <span class="meta-stat ${envBadgeClass}" title="Entorno">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                ${escapeHtml(environmentStr)}
              </span>
              <span class="meta-stat loader-stat" title="Modloader compatible">
                ${loaderSvg}
                <span>${escapeHtml(loaderBadgeStr)}</span>
              </span>
            </div>
          </div>
        `;
      } else {
        card.innerHTML = `
          <div class="mod-card-top">
            <img src="${escapeHtml(iconSrc)}" class="mod-card-icon" alt="Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
            <div class="mod-card-body">
              <div class="mod-card-title-row">
                <span class="mod-card-title" title="${escapeHtml(item.title || item.name)}">${escapeHtml(item.title || item.name)}</span>
                <span class="badge ${sourceClass}">${escapeHtml(sourceName.toUpperCase())}</span>
              </div>
              <div class="mod-card-author">${window.i18n?.t ? window.i18n.t('catalog.byAuthor', 'por') : 'de'} ${escapeHtml(item.author || 'Autor')}</div>
              <div class="mod-card-desc" title="${escapeHtml(item.summary || item.description)}">${escapeHtml(item.summary || item.description || 'Sin descripción disponible.')}</div>
            </div>
          </div>
          <div class="mod-card-footer">
            <span class="hint">${escapeHtml(formattedDownloads)} ${window.i18n?.t ? window.i18n.t('catalog.downloads', 'descargas') : 'descargas'}</span>
            ${installedActionHtml}
          </div>
        `;
      }

      card.style.cursor = 'pointer';
      card.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('a') || e.target.closest('.btn-download-content')) return;
        openModDetailModal(item);
      });

      container.appendChild(card);
    });

    // Wire listeners for download buttons
    container.querySelectorAll('.btn-download-content').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const target = e.currentTarget;
        const projectId = target.getAttribute('data-id');
        const itemSource = target.getAttribute('data-source');
        const itemTitle = target.getAttribute('data-title');
        const itemIcon = target.getAttribute('data-icon') || '';

        target.disabled = true;
        target.innerHTML = '<span>Descargando...</span>';

        appendLog(`[Descarga] Obteniendo "${itemTitle}" (${catLabel || 'Proyecto'})...`, 'info');

        try {
          const targetInstance = activeProfileRef?.instancePath || null;
          const res = await api.content.download({
            projectId,
            source: itemSource,
            contentType: currentContentType,
            mcVersion,
            loader,
            instancePath: targetInstance,
            iconUrl: itemIcon,
            title: itemTitle
          });

          if (res.success) {
            if (currentContentType === 'modpacks') {
              const packName = res.profile?.name || res.item?.profile?.name || itemTitle;
              appendLog(`[Modpack] ¡Modpack "${packName}" instalado con éxito como nueva instancia!`, 'success');
              target.innerHTML = '<span>Instalado</span>';
              try {
                const newProfileId = res.profile?.id || res.item?.profile?.id;
                if (newProfileId) {
                  await api.profiles.setActive(newProfileId);
                }
                await loadProfiles();
                switchMainView('profiles');
              } catch (uiErr) {
                console.warn('[Modpack UI] Advertencia al refrescar vista de instancias:', uiErr);
                appendLog(`[Modpack UI] Advertencia al refrescar vista de instancias: ${uiErr.message}`, 'warn');
              }
            } else {
              appendLog(`[Descarga] ¡"${itemTitle}" instalado con éxito! Archivo: ${res.fileName}`, 'success');
              target.className = 'badge-catalog-updated';
              target.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><span>Actualizado</span>`;
              target.disabled = true;
              await loadInstalledMods();
              await syncCatalogInstalledStatus();
            }
          } else {
            throw new Error(res.error || 'Error desconocido al descargar.');
          }
        } catch (err) {
          target.disabled = false;
          target.innerHTML = '<span>Reintentar</span>';
          appendLog(`[Descarga Error] ${err.message}`, 'error');
          alert(`Error al descargar ${itemTitle}: ${err.message}`);
        }
      });
    });
  }

  async function syncCatalogInstalledStatus() {
    const activeProfileRef = catalogContextProfile || currentActiveProfile;
    const targetInstance = activeProfileRef?.instancePath || null;
    if (!targetInstance) return;

    let installedMods = [];
    try {
      installedMods = await api.mods.listInstalled(targetInstance);
      currentInstalledModsList = installedMods;
    } catch (_) {
      return;
    }

    const installedMap = new Map();
    (installedMods || []).forEach(m => {
      if (m.projectId) installedMap.set(String(m.projectId).toLowerCase(), m);
      if (m.fileName) installedMap.set(m.fileName.toLowerCase(), m);
      if (m.name) installedMap.set(m.name.toLowerCase(), m);
      if (m.title) installedMap.set(m.title.toLowerCase(), m);
    });

    lastCatalogInstalledMap = installedMap;

    if (Array.isArray(lastCatalogResults) && lastCatalogResults.length > 0 && modsSearchResults) {
      renderCatalogItems(
        lastCatalogResults,
        modsSearchResults,
        installedMap,
        lastCatalogActiveProfileRef || activeProfileRef,
        lastCatalogMcVersion,
        lastCatalogLoader,
        lastCatalogCatLabel
      );
    }

    if (modalModDetail && modalModDetail.classList.contains('active') && currentProjectDetail) {
      const detailId = String(currentProjectDetail.id || currentProjectDetail.fileName || '').toLowerCase();
      const detailTitle = String(currentProjectDetail.title || currentProjectDetail.name || '').toLowerCase();
      const isDetailInstalled = installedMap.has(detailId) || installedMap.has(detailTitle);
      if (btnDetailInstallTop && detailInstallTopLabel) {
        if (isDetailInstalled) {
          detailInstallTopLabel.textContent = window.i18n?.t ? window.i18n.t('catalog.installed', 'Instalado') : 'Instalado';
          btnDetailInstallTop.className = 'badge-catalog-updated btn-small';
          btnDetailInstallTop.disabled = true;
        } else {
          detailInstallTopLabel.textContent = window.i18n?.t ? window.i18n.t('catalog.install', 'Instalar') : 'Instalar';
          btnDetailInstallTop.className = 'btn btn-install-catalog btn-small';
          btnDetailInstallTop.disabled = false;
        }
      }
    }
  }

  if (btnCatalogViewList) {
    btnCatalogViewList.addEventListener('click', () => {
      catalogViewMode = 'list';
      btnCatalogViewList.classList.add('active');
      if (btnCatalogViewGrid) btnCatalogViewGrid.classList.remove('active');
      if (lastCatalogResults.length > 0) {
        renderCatalogItems(lastCatalogResults, modsSearchResults, lastCatalogInstalledMap, lastCatalogActiveProfileRef, lastCatalogMcVersion, lastCatalogLoader, lastCatalogCatLabel);
      } else if (modsSearchResults) {
        modsSearchResults.className = 'catalog-list-view';
      }
    });
  }

  if (btnCatalogViewGrid) {
    btnCatalogViewGrid.addEventListener('click', () => {
      catalogViewMode = 'grid';
      btnCatalogViewGrid.classList.add('active');
      if (btnCatalogViewList) btnCatalogViewList.classList.remove('active');
      if (lastCatalogResults.length > 0) {
        renderCatalogItems(lastCatalogResults, modsSearchResults, lastCatalogInstalledMap, lastCatalogActiveProfileRef, lastCatalogMcVersion, lastCatalogLoader, lastCatalogCatLabel);
      } else if (modsSearchResults) {
        modsSearchResults.className = 'catalog-grid';
      }
    });
  }

  if (selectCatalogLoader) {
    selectCatalogLoader.addEventListener('change', () => {
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (selectCatalogMcVersion) {
    selectCatalogMcVersion.addEventListener('change', () => {
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (selectCatalogEnvironment) {
    selectCatalogEnvironment.addEventListener('change', () => {
      currentContentPage = 1;
      performModSearch();
    });
  }

  catPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      catPills.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentContentType = btn.getAttribute('data-cat') || 'mods';
      if (selectCatalogContentType) selectCatalogContentType.value = currentContentType;
      if (currentContentType === 'modpacks') {
        catalogContextProfile = null;
      }
      updateCatalogContextBar();
      if (currentContentType === 'github') {
        if (selectModSource) selectModSource.value = 'github';
        if (selectCatalogPlatform) selectCatalogPlatform.disabled = true;
      } else {
        if (selectCatalogPlatform) selectCatalogPlatform.disabled = false;
        if (selectModSource && selectModSource.value === 'github') {
          selectModSource.value = (selectCatalogPlatform ? selectCatalogPlatform.value : 'both');
        }
      }
      currentContentPage = 1;
      performModSearch();
    });
  });

  btnPrevPage.addEventListener('click', () => {
    if (currentContentPage > 1) {
      currentContentPage--;
      performModSearch();
    }
  });

  btnNextPage.addEventListener('click', () => {
    if (currentContentPage < totalContentPages) {
      currentContentPage++;
      performModSearch();
    }
  });

  let isPerformingCatalogSearch = false;
  async function performModSearch() {
    if (isPerformingCatalogSearch) return;
    isPerformingCatalogSearch = true;
    const query = inputModSearch.value.trim();
    let source = selectModSource ? selectModSource.value : 'both';
    const sortBy = selectModSort ? selectModSort.value : 'popular';
    const category = selectModCategory ? selectModCategory.value : 'all';

    const activeProfileRef = catalogContextProfile || currentActiveProfile;
    const isBedrock = activeProfileRef && (activeProfileRef.edition === 'bedrock' || String(activeProfileRef.loader).toLowerCase() === 'bedrock');
    const isModpack = (currentContentType === 'modpacks');

    let mcVersion = '';
    let loader = '';

    if (isModpack) {
      mcVersion = (selectCatalogMcVersion?.value && selectCatalogMcVersion.value !== 'active' && selectCatalogMcVersion.value !== 'all')
        ? selectCatalogMcVersion.value
        : '';
      loader = (selectCatalogLoader?.value && selectCatalogLoader.value !== 'active' && selectCatalogLoader.value !== 'all')
        ? selectCatalogLoader.value
        : '';
    } else {
      mcVersion = selectCatalogMcVersion?.value && selectCatalogMcVersion.value !== 'active'
        ? selectCatalogMcVersion.value
        : (activeProfileRef?.mcVersion || '1.21.1');
      if (mcVersion === 'all' || isBedrock) mcVersion = '';

      const isVanillaInstance = (activeProfileRef?.loader || '').toLowerCase() === 'vanilla';
      loader = selectCatalogLoader?.value && selectCatalogLoader.value !== 'active'
        ? selectCatalogLoader.value
        : (activeProfileRef?.loader || 'neoforge').toLowerCase();
      if (loader === 'all') loader = '';
      if (isBedrock) loader = 'bedrock';

      // Si la instancia es Vanilla y se exploran mods, no filtrar por 'vanilla' para no romper resultados
      if (isVanillaInstance && (currentContentType === 'mods' || currentContentType === 'github')) {
        if (!selectCatalogLoader || selectCatalogLoader.value === 'active' || selectCatalogLoader.value === 'vanilla') {
          loader = '';
        }
      }
    }

    if (isBedrock && !isModpack) source = 'curseforge';

    renderActiveFilterChips(loader, mcVersion, query, category, source);

    btnSearchMods.disabled = true;

    const isGithub = (source === 'github' || currentContentType === 'github');
    if (btnRefreshGithubMods) btnRefreshGithubMods.style.display = isGithub ? 'inline-flex' : 'none';
    if (btnConfigGithubRepo) btnConfigGithubRepo.style.display = isGithub ? 'inline-flex' : 'none';
    if (btnUploadGithubMod) btnUploadGithubMod.style.display = isGithub ? 'inline-flex' : 'none';

    if (isGithub) {
      if (query) {
        resultsHeadline.textContent = (window.i18n?.getLanguage() === 'en') ? `Results for "${query}" (Custom GitHub Mods)` : `Resultados para "${query}" (Mods Custom GitHub)`;
        resultsSubhint.textContent = (window.i18n?.getLanguage() === 'en') ? 'Filtering community GitHub repository' : 'Filtrando en repositorio de GitHub';
      } else {
        resultsHeadline.textContent = `🔥 Mods Custom (GitHub Repository)`;
        resultsSubhint.textContent = (window.i18n?.getLanguage() === 'en') ? 'Direct from community GitHub repository' : 'Directos desde el repositorio comunitario de GitHub';
      }
      modsSearchResults.innerHTML = '<div class="empty-state">Consultando mods custom en GitHub...</div>';

      try {
        const ghMods = await api.githubMods.fetch();
        const targetInstance = activeProfileRef?.instancePath || null;
        let installedMods = [];
        try {
          if (targetInstance) {
            if (Array.isArray(currentInstalledModsList) && currentInstalledModsList.length > 0 && (!catalogContextProfile || catalogContextProfile.instancePath === targetInstance)) {
              installedMods = currentInstalledModsList;
            } else {
              installedMods = await api.mods.listInstalled(targetInstance);
            }
          }
        } catch (_) {}
        const installedFileMap = new Map((installedMods || []).map(m => [m.fileName?.toLowerCase(), m]));

        let filtered = Array.isArray(ghMods) ? ghMods : [];
        if (query) {
          const q = query.toLowerCase();
          filtered = filtered.filter(m =>
            (m.title || m.name || '').toLowerCase().includes(q) ||
            (m.fileName || '').toLowerCase().includes(q) ||
            (m.summary || m.description || '').toLowerCase().includes(q)
          );
        }

        const ghEnvFilter = selectCatalogEnvironment ? selectCatalogEnvironment.value : 'all';
        if (ghEnvFilter && ghEnvFilter !== 'all') {
          filtered = filtered.filter((m) => {
            const mEnv = resolveModEnvironment(m);
            if (ghEnvFilter === 'client') return mEnv === 'client';
            if (ghEnvFilter === 'server') return mEnv === 'server';
            if (ghEnvFilter === 'both') return mEnv === 'both';
            return true;
          });
        }

        totalContentCount = filtered.length;
        totalContentPages = 1;
        spanPageIndicator.textContent = `Página 1 de 1 (${totalContentCount} mods)`;
        if (catalogResultsCount) {
          catalogResultsCount.textContent = (window.i18n?.getLanguage() === 'en') ? `${totalContentCount} projects found` : `${totalContentCount} proyectos encontrados`;
        }

        if (filtered.length === 0) {
          modsSearchResults.innerHTML = `
            <div class="empty-state" style="padding: 30px 20px;">
              <p style="font-size: 14px; margin-bottom: 8px;">No se encontraron mods custom en el repositorio de GitHub.</p>
              <small style="color: var(--text-dim);">Sube archivos .jar para compartir mods custom con tus amigos a través del release <code>custom-mods</code>.</small>
              <div style="margin-top: 14px; display: flex; gap: 10px; justify-content: center; align-items: center;">
                <button class="btn btn-primary btn-small" id="btn-empty-upload-gh" style="background: #10b981; border-color: #10b981; color: #ffffff; font-weight: 600;">☁ Subir Mod (.jar)</button>
                <button class="btn btn-secondary btn-small" id="btn-empty-config-gh">Configurar Repositorio</button>
              </div>
            </div>`;
          const emptyCfg = document.getElementById('btn-empty-config-gh');
          if (emptyCfg) emptyCfg.addEventListener('click', openGhRepoModal);
          const emptyUpload = document.getElementById('btn-empty-upload-gh');
          if (emptyUpload) emptyUpload.addEventListener('click', handleUploadCustomMod);
          return;
        }

        modsSearchResults.innerHTML = '';
        filtered.forEach((item) => {
          const card = document.createElement('div');
          card.className = catalogViewMode === 'list' ? 'catalog-mod-row' : 'mod-card';

          const isInstalled = installedFileMap.has(item.fileName?.toLowerCase());
          const installedMod = isInstalled ? installedFileMap.get(item.fileName?.toLowerCase()) : null;
          const isOutdated = isInstalled && installedMod && (installedMod.version && item.version && installedMod.version !== item.version);

          let actionBtnHtml = '';
          if (!isInstalled) {
            actionBtnHtml = `
              <button class="btn btn-small btn-install-catalog btn-download-gh-mod" data-filename="${escapeHtml(item.fileName)}" data-url="${escapeHtml(item.downloadUrl || '')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                <span>Instalar</span>
              </button>
            `;
          } else if (isOutdated) {
            actionBtnHtml = `
              <button class="btn btn-small btn-catalog-update btn-download-gh-mod" data-filename="${escapeHtml(item.fileName)}" data-url="${escapeHtml(item.downloadUrl || '')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 11 12 6 7 11"/><line x1="12" y1="6" x2="12" y2="18"/></svg>
                <span>Actualizar Custom</span>
              </button>
            `;
          } else {
            actionBtnHtml = `
              <div class="badge-catalog-updated">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                <span>${window.i18n?.t ? window.i18n.t('catalog.updatedBadge', 'Actualizado') : 'Actualizado'}</span>
              </div>
            `;
          }

          const formattedSize = item.size ? formatFileSize(item.size) : '';
          const modIcon = item.iconDataUrl || item.iconUrl || 'assets/logo.png';

          if (catalogViewMode === 'list') {
            card.innerHTML = `
              <div class="mod-row-left">
                <img src="${escapeHtml(modIcon)}" class="mod-row-thumb" alt="Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
              </div>
              <div class="mod-row-center">
                <div class="mod-row-header">
                  <span class="mod-source-icon badge-github">GITHUB</span>
                  <h3 class="mod-row-title" title="${escapeHtml(item.title || item.name)}">${escapeHtml(item.title || item.name)}</h3>
                  <span class="mod-row-author">por <strong>${escapeHtml(item.author || 'Landa6543')}</strong> · v${escapeHtml(item.version || '1.0.0')}</span>
                </div>
                <p class="mod-row-desc">${escapeHtml(item.summary || item.description || 'Mod custom de la comunidad.')}</p>
                <div class="mod-row-categories">
                  <span class="category-pill-tag">🔥 Custom Mod</span>
                  <span class="category-pill-tag">Comunidad</span>
                </div>
              </div>
              <div class="mod-row-right">
                <div class="mod-row-action-top">
                  ${actionBtnHtml}
                </div>
                <div class="mod-row-meta-bottom">
                  <span class="meta-stat" title="Archivo"><code>${escapeHtml(item.fileName)}</code></span>
                  ${formattedSize ? `<span class="meta-stat" title="Tamaño">💾 ${escapeHtml(formattedSize)}</span>` : ''}
                </div>
              </div>
            `;
          } else {
            card.innerHTML = `
              <div class="mod-card-top">
                <img src="${escapeHtml(modIcon)}" class="mod-card-icon" alt="Icon" onerror="this.onerror=null; this.src='assets/logo.png';">
                <div class="mod-card-body">
                  <div class="mod-card-title-row">
                    <span class="mod-card-title" title="${escapeHtml(item.title || item.name)}">${escapeHtml(item.title || item.name)}</span>
                    <span class="badge badge-github">GITHUB CUSTOM</span>
                  </div>
                  <div class="mod-card-author">por ${escapeHtml(item.author || 'Landa6543')} · v${escapeHtml(item.version || '1.0.0')}</div>
                  <div class="mod-card-desc" title="${escapeHtml(item.summary || item.description)}">${escapeHtml(item.summary || item.description || 'Mod custom de la comunidad.')}</div>
                </div>
              </div>
              <div class="mod-card-footer">
                <span class="hint" style="font-family: var(--font-mono); font-size: 11px;">${escapeHtml(item.fileName)} ${formattedSize ? '· ' + formattedSize : ''}</span>
                ${actionBtnHtml}
              </div>
            `;
          }

          if (api.githubMods?.extractIcon && item.downloadUrl && !item.iconDataUrl) {
            api.githubMods.extractIcon({ url: item.downloadUrl, fileName: item.fileName }).then((extRes) => {
              if (extRes && extRes.iconBase64) {
                const imgElem = card.querySelector('.mod-row-thumb, .mod-card-icon');
                if (imgElem) imgElem.src = extRes.iconBase64;
              }
            }).catch(() => {});
          }

          card.style.cursor = 'pointer';
          card.addEventListener('click', (e) => {
            if (e.target.closest('button') || e.target.closest('a') || e.target.closest('.btn-download-gh-mod')) return;
            openModDetailModal({
              ...item,
              title: item.title || item.name,
              summary: item.summary || item.description,
              author: item.author || 'Landa6543',
              source: 'github',
              iconUrl: modIcon,
              downloads: item.downloads || 1,
              websiteUrl: item.htmlUrl || 'https://github.com/Landa6543/ShubaCore-Mods'
            });
          });

          modsSearchResults.appendChild(card);
        });

        document.querySelectorAll('.btn-download-gh-mod').forEach((btn) => {
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const btnEl = e.currentTarget;
            const fName = btnEl.getAttribute('data-filename');
            const dUrl = btnEl.getAttribute('data-url');
            if (!fName || !dUrl) return;

            btnEl.disabled = true;
            btnEl.innerHTML = `<span>Descargando...</span>`;
            appendLog(`[GitHub Mods] Descargando mod custom "${fName}"...`, 'info');

            try {
              const res = await api.githubMods.install({
                downloadUrl: dUrl,
                fileName: fName,
                instancePath: activeProfileRef?.instancePath || null
              });

              if (res.success) {
                appendLog(`[GitHub Mods] ¡Mod "${fName}" instalado correctamente!`, 'success');
                btnEl.className = 'badge-catalog-updated';
                btnEl.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg><span>Actualizado</span>`;
                btnEl.disabled = true;

                if (res.iconUrl) {
                  const cardEl = btnEl.closest('.catalog-mod-row, .mod-card');
                  if (cardEl) {
                    const img = cardEl.querySelector('.mod-row-thumb, .mod-card-icon');
                    if (img) img.src = res.iconUrl;
                  }
                }
                await loadInstalledMods();
                await syncCatalogInstalledStatus();
              } else {
                throw new Error(res.error || 'Error al descargar mod custom.');
              }
            } catch (dlErr) {
              btnEl.disabled = false;
              btnEl.innerHTML = `<span>Reintentar</span>`;
              appendLog(`[GitHub Mods Error] ${dlErr.message}`, 'error');
              alert(`Error al descargar mod custom: ${dlErr.message}`);
            }
          });
        });

      } catch (err) {
        modsSearchResults.innerHTML = `<div class="empty-state">Error al consultar GitHub: ${escapeHtml(err.message)}</div>`;
        appendLog(`[GitHub Mods Error] ${err.message}`, 'error');
      } finally {
        isPerformingCatalogSearch = false;
        btnSearchMods.disabled = false;
        if (btnPrevPage) btnPrevPage.disabled = true;
        if (btnNextPage) btnNextPage.disabled = true;
      }
      return;
    }

    const catLabels = {
      mods: 'Mods',
      modpacks: 'Modpacks',
      resourcepacks: 'Resource Packs',
      shaders: 'Shaders',
      addons: 'Add-ons',
      'bedrock-resourcepacks': 'Texturas (Bedrock)',
      'bedrock-worlds': 'Mundos (Bedrock)'
    };
    const catLabel = catLabels[currentContentType] || 'Proyectos';

    if (query) {
      const isEn = window.i18n?.getLanguage() === 'en';
      resultsHeadline.textContent = isEn ? `Results for "${query}" (${catLabel})` : `Resultados para "${query}" (${catLabel})`;
      resultsSubhint.textContent = (window.i18n?.getLanguage() === 'en') ? `Page ${currentContentPage} of ~${totalContentPages}` : `Página ${currentContentPage} de ~${totalContentPages}`;
    } else {
      resultsHeadline.textContent = (window.i18n?.getLanguage() === 'en') ? `Most Popular ${catLabel}` : `${catLabel} Más Populares`;
      if (isModpack) {
        resultsSubhint.textContent = (window.i18n?.getLanguage() === 'en')
          ? (mcVersion ? `Modpacks for Minecraft ${mcVersion}` : 'Explore and install full modpacks as new instances')
          : (mcVersion ? `Modpacks para Minecraft ${mcVersion}` : 'Explora e instala modpacks completos como nuevas instancias');
      } else {
        resultsSubhint.textContent = isBedrock
          ? 'Contenido y Add-ons oficiales para Minecraft Bedrock Edition'
          : ((window.i18n?.getLanguage() === 'en') ? `Compatible with Minecraft ${mcVersion || 'all'}` : `Compatibles con Minecraft ${mcVersion || 'todas'}`);
      }
    }

    modsSearchResults.innerHTML = '<div class="empty-state">Consultando catálogo en tiempo real...</div>';

    try {
      const envFilter = selectCatalogEnvironment ? selectCatalogEnvironment.value : 'all';

      const data = await api.content.search({
        query,
        mcVersion,
        loader,
        source,
        contentType: currentContentType,
        page: currentContentPage,
        pageSize: contentPageSize,
        sortBy,
        category,
        environment: envFilter
      });

      const results = Array.isArray(data) ? data : (data.results || []);
      totalContentCount = data.totalCount !== undefined ? data.totalCount : results.length;
      totalContentPages = data.totalPages || Math.max(1, Math.ceil(totalContentCount / contentPageSize));
      spanPageIndicator.textContent = (window.i18n?.getLanguage() === 'en') ? `Page ${currentContentPage} of ${totalContentPages}` : `Página ${currentContentPage} de ${totalContentPages}`;
      if (catalogResultsCount) {
        catalogResultsCount.textContent = (window.i18n?.getLanguage() === 'en') ? `${totalContentCount} projects found` : `${totalContentCount} proyectos encontrados`;
      }

      if (!results || results.length === 0) {
        modsSearchResults.innerHTML = `<div class="empty-state">No se encontraron ${catLabel.toLowerCase()} compatibles con Minecraft ${mcVersion || 'seleccionada'}.</div>`;
        return;
      }

      // Consultar mods instalados para comprobar estado "Actualizado" / "Instalar"
      const targetInstance = activeProfileRef?.instancePath || null;
      let installedMods = [];
      try {
        if (targetInstance) {
          if (Array.isArray(currentInstalledModsList) && currentInstalledModsList.length > 0 && (!catalogContextProfile || catalogContextProfile.instancePath === targetInstance)) {
            installedMods = currentInstalledModsList;
          } else {
            installedMods = await api.mods.listInstalled(targetInstance);
          }
        }
      } catch (_) {}

      const installedMap = new Map();
      (installedMods || []).forEach(m => {
        if (m.projectId) installedMap.set(String(m.projectId).toLowerCase(), m);
        if (m.fileName) installedMap.set(m.fileName.toLowerCase(), m);
        if (m.name) installedMap.set(m.name.toLowerCase(), m);
      });

      // Filtrado opcional por entorno (Cliente / Servidor / Ambos)
      let filteredResults = results;
      if (envFilter && envFilter !== 'all') {
        filteredResults = results.filter((item) => {
          const itemEnv = resolveModEnvironment(item);
          if (envFilter === 'client') return itemEnv === 'client';
          if (envFilter === 'server') return itemEnv === 'server';
          if (envFilter === 'both') return itemEnv === 'both';
          return true;
        });
      }

      lastCatalogResults = filteredResults;
      lastCatalogInstalledMap = installedMap;
      lastCatalogActiveProfileRef = activeProfileRef;
      lastCatalogMcVersion = mcVersion;
      lastCatalogLoader = loader;
      lastCatalogCatLabel = catLabel;

      renderCatalogItems(filteredResults, modsSearchResults, installedMap, activeProfileRef, mcVersion, loader, catLabel);
    } catch (err) {
      modsSearchResults.innerHTML = `<div class="empty-state">Error al buscar ${catLabel.toLowerCase()}: ${err.message}</div>`;
      appendLog(`[Catálogo Error] ${err.message}`, 'error');
    } finally {
      isPerformingCatalogSearch = false;
      if (btnSearchMods) btnSearchMods.disabled = false;
      if (btnPrevPage) btnPrevPage.disabled = currentContentPage <= 1;
      if (btnNextPage) btnNextPage.disabled = currentContentPage >= totalContentPages;
    }
  }

  btnSearchMods.addEventListener('click', performModSearch);
  inputModSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') performModSearch();
  });
  selectModSource.addEventListener('change', () => {
    currentContentPage = 1;
    if (selectCatalogPlatform) {
      if (selectModSource.value === 'curseforge' || selectModSource.value === 'modrinth') {
        selectCatalogPlatform.value = selectModSource.value;
      } else if (selectModSource.value === 'both') {
        selectCatalogPlatform.value = 'both';
      }
    }
    if (selectModSource.value === 'github') {
      catPills.forEach((b) => b.classList.remove('active'));
      if (pillCatGithub) pillCatGithub.classList.add('active');
      currentContentType = 'github';
    } else {
      if (pillCatGithub) pillCatGithub.classList.remove('active');
      if (currentContentType === 'github') {
        currentContentType = 'mods';
        const modPill = document.querySelector('.cat-pill[data-cat="mods"]');
        if (modPill) modPill.classList.add('active');
      }
    }
    performModSearch();
  });

  if (btnRefreshGithubMods) {
    btnRefreshGithubMods.addEventListener('click', async () => {
      btnRefreshGithubMods.disabled = true;
      appendLog('[GitHub Mods] Refrescando catálogo de mods desde GitHub...', 'info');
      try {
        await api.githubMods.fetch(true);
        await performModSearch();
      } finally {
        btnRefreshGithubMods.disabled = false;
      }
    });
  }

  async function handleUploadCustomMod() {
    try {
      const fileRes = await api.githubMods.selectFiles();
      if (!fileRes || fileRes.canceled || !fileRes.filePaths || fileRes.filePaths.length === 0) {
        return;
      }

      const count = fileRes.filePaths.length;
      if (btnUploadGithubMod) {
        btnUploadGithubMod.disabled = true;
        btnUploadGithubMod.innerHTML = `<span>Subiendo (${count})...</span>`;
      }
      const emptyBtn = document.getElementById('btn-empty-upload-gh');
      if (emptyBtn) {
        emptyBtn.disabled = true;
        emptyBtn.textContent = `Subiendo (${count})...`;
      }

      appendLog(`[GitHub Mods] Subiendo ${count} mod(s) a GitHub Releases (custom-mods)...`, 'info');

      const uploadRes = await api.githubMods.upload(fileRes.filePaths);
      if (uploadRes && uploadRes.success) {
        appendLog(`[GitHub Mods] ¡${count} mod(s) subido(s) con éxito a GitHub Releases!`, 'success');
        alert(`¡${count} mod(s) subido(s) con éxito a GitHub Releases! El catálogo se actualizará ahora.`);
        await api.githubMods.fetch(true);
        await performModSearch();
      } else {
        throw new Error(uploadRes?.error || 'Fallo desconocido al subir mods.');
      }
    } catch (err) {
      alert(`Error al subir mod(s) a GitHub: ${err.message}`);
      appendLog(`[GitHub Upload Error] ${err.message}`, 'error');
    } finally {
      if (btnUploadGithubMod) {
        btnUploadGithubMod.disabled = false;
        btnUploadGithubMod.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg><span>Subir Mod (.jar)</span>`;
      }
      const emptyBtn = document.getElementById('btn-empty-upload-gh');
      if (emptyBtn) {
        emptyBtn.disabled = false;
        emptyBtn.textContent = 'Subir Mod (.jar)';
      }
    }
  }

  if (btnUploadGithubMod) {
    btnUploadGithubMod.addEventListener('click', handleUploadCustomMod);
  }

  if (selectModSort) {
    selectModSort.addEventListener('change', () => {
      currentContentPage = 1;
      performModSearch();
    });
  }

  if (selectModCategory) {
    selectModCategory.addEventListener('change', () => {
      currentContentPage = 1;
      performModSearch();
    });
  }

  // =======================================================
  // MODAL DE DETALLE DE PROYECTO Y SELECTOR DE VERSIONES (5 PESTAÑAS)
  // =======================================================
  function closeModDetailModal() {
    if (modalModDetail) {
      modalModDetail.classList.remove('active');
      modalModDetail.style.setProperty('display', 'none', 'important');
    }
    currentProjectDetail = null;
  }

  if (btnCloseModDetail) btnCloseModDetail.addEventListener('click', closeModDetailModal);
  if (btnDismissModDetail) btnDismissModDetail.addEventListener('click', closeModDetailModal);
  if (modalModDetail) {
    modalModDetail.addEventListener('click', (e) => {
      if (e.target === modalModDetail) {
        closeModDetailModal();
      }
    });
  }

  function switchDetailTab(activeTabName) {
    const detailTabs = [
      { name: 'summary', btn: tabDetailSummary || tabDetailDesc, panel: panelDetailSummary || panelDetailDesc },
      { name: 'content', btn: tabDetailContent, panel: panelDetailContent },
      { name: 'changelog', btn: tabDetailChangelog, panel: panelDetailChangelog },
      { name: 'gallery', btn: tabDetailGallery, panel: panelDetailGallery },
      { name: 'versions', btn: tabDetailVersions, panel: panelDetailVersions }
    ];

    detailTabs.forEach(({ name, btn, panel }) => {
      const isCurrent = name === activeTabName;
      if (btn) btn.classList.toggle('active', isCurrent);
      if (panel) {
        panel.classList.toggle('active', isCurrent);
        panel.style.display = isCurrent ? 'flex' : 'none';
      }
    });
  }

  if (tabDetailSummary) tabDetailSummary.addEventListener('click', () => switchDetailTab('summary'));
  if (tabDetailDesc) tabDetailDesc.addEventListener('click', () => switchDetailTab('summary'));
  if (tabDetailContent) tabDetailContent.addEventListener('click', () => switchDetailTab('content'));
  if (tabDetailChangelog) tabDetailChangelog.addEventListener('click', () => switchDetailTab('changelog'));
  if (tabDetailGallery) tabDetailGallery.addEventListener('click', () => switchDetailTab('gallery'));
  if (tabDetailVersions) tabDetailVersions.addEventListener('click', () => switchDetailTab('versions'));

  if (btnOpenModWeb) {
    btnOpenModWeb.addEventListener('click', async () => {
      if (currentProjectDetail && currentProjectDetail.websiteUrl) {
        await api.system.openExternal(currentProjectDetail.websiteUrl);
      }
    });
  }

  async function openModDetailModal(item) {
    if (!modalModDetail) return;
    currentProjectDetail = item;

    modalModDetail.classList.add('active');
    modalModDetail.style.setProperty('display', 'flex', 'important');
    switchDetailTab('summary');

    const activeProfileRef = catalogContextProfile || currentActiveProfile;
    const isBedrock = activeProfileRef && (activeProfileRef.edition === 'bedrock' || String(activeProfileRef.loader).toLowerCase() === 'bedrock');
    const mcVersion = isBedrock ? '' : (activeProfileRef?.mcVersion || '1.21.1');
    const loader = isBedrock ? 'bedrock' : (activeProfileRef?.loader || 'neoforge').toLowerCase();

    if (detailModIcon) detailModIcon.src = item.iconUrl || 'assets/logo.png';
    if (detailModTitle) detailModTitle.textContent = item.title || 'Detalle del Proyecto';
    if (detailModBadge) {
      if (item.source === 'curseforge') {
        detailModBadge.textContent = isBedrock ? 'BEDROCK ADD-ON' : 'CURSEFORGE';
        detailModBadge.className = 'badge badge-curseforge';
      } else if (item.source === 'github') {
        detailModBadge.textContent = 'GITHUB';
        detailModBadge.className = 'badge badge-github';
      } else if (item.source === 'custom' || item.source === 'shubacore') {
        detailModBadge.textContent = 'CUSTOM';
        detailModBadge.className = 'badge badge-github';
      } else {
        detailModBadge.textContent = (item.source || 'modrinth').toUpperCase();
        detailModBadge.className = 'badge badge-modrinth';
      }
    }
    if (detailModAuthor) detailModAuthor.textContent = item.author || 'Autor desconocido';
    if (detailModDownloads) detailModDownloads.textContent = `${formatDownloads(item.downloads || 0)} descargas`;
    if (detailModSummary) detailModSummary.textContent = item.summary || '';
    if (detailModBody) detailModBody.innerHTML = '<div class="empty-state">Cargando descripción completa...</div>';
    if (detailDependenciesList) detailDependenciesList.innerHTML = '<div class="empty-state">Comprobando dependencias...</div>';
    if (detailDependenciesCount) detailDependenciesCount.textContent = '0';
    if (detailChangelogsList) detailChangelogsList.innerHTML = '<div class="empty-state">Consultando registros de cambios...</div>';
    if (detailGalleryGrid) detailGalleryGrid.innerHTML = '';
    if (detailGalleryCount) detailGalleryCount.textContent = '0';
    if (detailVersionsList) detailVersionsList.innerHTML = '<div class="empty-state">Consultando versiones disponibles...</div>';
    if (detailVersionsCount) detailVersionsCount.textContent = '...';
    if (detailCompatBadge) {
      detailCompatBadge.textContent = isBedrock ? 'Minecraft Bedrock Edition' : `Minecraft ${mcVersion} (${loader.toUpperCase()})`;
    }

    // Estado del botón Instalar superior
    const targetInstance = activeProfileRef?.instancePath || null;
    let installedMods = [];
    try {
      if (targetInstance) {
        installedMods = await api.mods.listInstalled(targetInstance);
      }
    } catch (_) {}

    const targetProjId = item.id || item.projectId || item.slug;
    const installedMatch = (installedMods || []).find((m) =>
      (m.projectId && String(m.projectId).toLowerCase() === String(targetProjId).toLowerCase()) ||
      (m.fileName && item.fileName && m.fileName.toLowerCase() === item.fileName.toLowerCase()) ||
      (m.name && m.name.toLowerCase() === (item.title || '').toLowerCase())
    );

    if (btnDetailInstallTop && detailInstallTopLabel) {
      if (installedMatch) {
        detailInstallTopLabel.textContent = 'Actualizado';
        btnDetailInstallTop.className = 'btn badge-catalog-updated btn-small';
        btnDetailInstallTop.onclick = null;
      } else {
        detailInstallTopLabel.textContent = 'Instalar';
        btnDetailInstallTop.className = 'btn btn-install-catalog btn-small';
        btnDetailInstallTop.onclick = async () => {
          btnDetailInstallTop.disabled = true;
          detailInstallTopLabel.textContent = 'Instalando...';
          try {
            if (item.source === 'github') {
              await api.githubMods.install({
                downloadUrl: item.downloadUrl,
                fileName: item.fileName,
                instancePath: targetInstance
              });
            } else {
              const res = await api.content.download({
                projectId: targetProjId,
                source: item.source,
                contentType: currentContentType,
                mcVersion,
                loader,
                instancePath: targetInstance,
                iconUrl: item.iconUrl || '',
                title: item.title
              });
              if (currentContentType === 'modpacks' && res && res.success) {
                const packName = res.profile?.name || res.item?.profile?.name || item.title;
                appendLog(`[Modpack] ¡Modpack "${packName}" instalado con éxito como nueva instancia!`, 'success');
                if (typeof closeModDetailModal === 'function') closeModDetailModal();
                const newProfileId = res.profile?.id || res.item?.profile?.id;
                if (newProfileId) {
                  await api.profiles.setActive(newProfileId);
                }
                await loadProfiles();
                switchMainView('profiles');
                return;
              }
            }
            appendLog(`[Instalación] ¡"${item.title}" instalado exitosamente!`, 'success');
            await openModDetailModal(item);
            await loadInstalledMods();
          } catch (instErr) {
            alert(`Error al instalar: ${instErr.message}`);
            btnDetailInstallTop.disabled = false;
            detailInstallTopLabel.textContent = 'Instalar';
          }
        };
      }
    }

    // Si es un mod custom de GitHub
    if (item.source === 'github') {
      if (detailModBadge) {
        detailModBadge.textContent = 'GITHUB CUSTOM';
        detailModBadge.className = 'badge badge-github';
      }
      if (detailModBody) {
        detailModBody.innerHTML = `
          <div class="empty-state" style="padding: 24px; text-align: left;">
            <h4 style="margin-bottom: 8px; color: var(--text-primary); font-size: 15px;">Mod Custom de GitHub</h4>
            <p style="color: var(--text-secondary); font-size: 13px; line-height: 1.5; margin-bottom: 12px;">
              ${escapeHtml(item.summary || item.description || 'Mod personalizado distribuido a través del repositorio privado de GitHub.')}
            </p>
            <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border); border-radius: 8px; padding: 12px; font-size: 12px; color: var(--text-secondary); display: flex; flex-direction: column; gap: 6px;">
              <span><strong>Archivo:</strong> ${escapeHtml(item.fileName || 'custom.jar')}</span>
              <span><strong>Versión:</strong> ${escapeHtml(item.version || '1.0.0')}</span>
              <span><strong>Autor:</strong> ${escapeHtml(item.author || 'Landa6543')}</span>
              ${item.size ? `<span><strong>Tamaño:</strong> ${formatFileSize(item.size)}</span>` : ''}
              ${item.downloadUrl ? `<span style="word-break: break-all;"><strong>Origen:</strong> <a href="#" style="color: var(--accent-emerald);" onclick="window.shubaCoreAPI.system.openExternal('${escapeHtml(item.downloadUrl)}'); return false;">Enlace directo GitHub</a></span>` : ''}
            </div>
          </div>
        `;
      }
      if (detailDependenciesList) {
        detailDependenciesList.innerHTML = '<div class="empty-state">Los mods custom no requieren dependencias adicionales de CurseForge ni Modrinth.</div>';
      }
      if (detailChangelogsList) {
        detailChangelogsList.innerHTML = `
          <div class="detail-changelog-card">
            <div class="detail-changelog-header">
              <span class="detail-changelog-ver">Versión ${escapeHtml(item.version || '1.0.0')}</span>
              <span class="badge badge-release">Release</span>
            </div>
            <div class="detail-changelog-body">Distribución directa de mod custom empaquetado en release comunitario.</div>
          </div>
        `;
      }
      if (detailVersionsList) {
        detailVersionsList.innerHTML = '<div class="empty-state">Este mod custom se distribuye directamente como archivo .jar único desde el repositorio de GitHub.</div>';
      }
      if (detailVersionsCount) detailVersionsCount.textContent = '1';
      return;
    }

    if (!targetProjId || targetProjId === 'undefined' || (item.source === 'custom' && targetProjId !== 'shubaclient' && targetProjId !== 'shubaclient-263')) {
      if (detailModBody) {
        detailModBody.innerHTML = `
          <div class="empty-state" style="padding: 24px; text-align: left;">
            <h4 style="margin-bottom: 8px; color: var(--text-primary); font-size: 15px;">Mod Local / Personalizado</h4>
            <p style="color: var(--text-muted); font-size: 13px; line-height: 1.5;">
              Este archivo (<strong>${escapeHtml(item.fileName || item.title || 'mod.jar')}</strong>) fue instalado manualmente en la carpeta <code>mods/</code> de la instancia y no posee una ficha pública en CurseForge o Modrinth.
            </p>
          </div>
        `;
      }
      return;
    }

    try {
      const details = await api.mods.getProjectDetails({
        projectId: targetProjId,
        source: item.source,
        mcVersion,
        loader
      });

      if (!details || details.error) {
        throw new Error(details?.error || 'No se pudieron consultar los detalles del proyecto.');
      }

      currentProjectDetail = { ...item, ...details };

      if (detailModAuthor && details.author) detailModAuthor.textContent = details.author;
      if (detailModSummary && details.summary) detailModSummary.textContent = details.summary;

      // 1. Resumen: Renderizado enriquecido de Markdown o HTML
      const rawBody = details.descriptionHtml || details.summary || 'Sin descripción detallada disponible.';
      detailModBody.innerHTML = renderMarkdownHtml(rawBody);
      detailModBody.querySelectorAll('.detail-ext-link').forEach((link) => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const href = link.getAttribute('data-url');
          if (href) api.system.openExternal(href);
        });
      });

      // 2. Contenido: Dependencias requeridas y opcionales
      const deps = details.dependencies || [];
      if (detailDependenciesCount) detailDependenciesCount.textContent = deps.length;
      if (detailDependenciesList) {
        if (deps.length === 0) {
          detailDependenciesList.innerHTML = '<div class="empty-state">No se requieren dependencias adicionales para este proyecto.</div>';
        } else {
          detailDependenciesList.innerHTML = '';
          deps.forEach((dep) => {
            const depRow = document.createElement('div');
            depRow.className = 'detail-dep-item';
            const depName = dep.projectId || dep.modId || 'Librería Requerida';
            const isReq = dep.relationType === 'Requerido';
            const isShuba = /shuba/i.test(depName) || /polyplus|oneconfig|polydium|compose bundle/i.test(depName);
            const iconSrc = dep.iconUrl || (isShuba ? 'assets/logo.png' : null);
            const iconHtml = iconSrc
              ? `<img src="${iconSrc}" class="detail-dep-icon" style="width: 22px; height: 22px; object-fit: contain; border-radius: 4px; flex-shrink: 0;" alt="" onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='inline';"><span style="display:none; font-size: 15px; flex-shrink: 0;">📦</span>`
              : `<span style="font-size: 15px; flex-shrink: 0;">📦</span>`;

            depRow.innerHTML = `
              <div class="detail-dep-name" style="display: flex; align-items: center; gap: 10px;">
                ${iconHtml}
                <span style="font-weight: 500;">${escapeHtml(depName)}</span>
              </div>
              <span class="badge ${isReq ? 'badge-beta' : 'badge-idle'}">${escapeHtml(dep.relationType || 'Requerido')}</span>
            `;
            detailDependenciesList.appendChild(depRow);
          });
        }
      }

      // 3. Registro de Cambios (Changelogs de Versiones)
      const logs = details.changelogs || [];
      if (detailChangelogsList) {
        if (logs.length === 0) {
          detailChangelogsList.innerHTML = '<div class="empty-state">No hay registros de cambios detallados publicados por el autor.</div>';
        } else {
          detailChangelogsList.innerHTML = '';
          logs.forEach((log) => {
            const logCard = document.createElement('div');
            logCard.className = 'detail-changelog-card';
            const relBadge = log.releaseType === 'Release' ? 'badge-release' : (log.releaseType === 'Beta' ? 'badge-beta' : 'badge-alpha');
            logCard.innerHTML = `
              <div class="detail-changelog-header">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="detail-changelog-ver">${escapeHtml(log.versionNumber || log.fileName)}</span>
                  <span class="${relBadge}">${escapeHtml(log.releaseType)}</span>
                </div>
                ${log.releaseDate ? `<span class="detail-changelog-date">${escapeHtml(log.releaseDate)}</span>` : ''}
              </div>
              <div class="detail-changelog-body">${renderMarkdownHtml(log.changelog)}</div>
            `;
            detailChangelogsList.appendChild(logCard);
          });
        }
      }

      // 4. Galería de Capturas
      const rawGallery = details.gallery || details.screenshots || [];
      const screenshots = Array.isArray(rawGallery) ? rawGallery : [];
      if (detailGalleryCount) detailGalleryCount.textContent = screenshots.length;
      if (detailGalleryGrid) {
        if (screenshots.length === 0) {
          detailGalleryGrid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;">No hay capturas disponibles para este proyecto.</div>';
        } else {
          detailGalleryGrid.innerHTML = '';
          screenshots.forEach((item) => {
            const imgUrl = typeof item === 'string' ? item : (item.raw_url || item.url || item.thumbnailUrl);
            if (!imgUrl) return;
            const itemTitle = (typeof item === 'object' && item.title) ? item.title : 'Captura';
            const itemDiv = document.createElement('div');
            itemDiv.className = 'gallery-grid-item';
            itemDiv.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(itemTitle)}" loading="lazy" />`;
            itemDiv.addEventListener('click', () => {
              if (imgUrl) {
                openActiveImageLightbox(imgUrl);
              } else {
                api.system.openExternal(imgUrl);
              }
            });
            detailGalleryGrid.appendChild(itemDiv);
          });
        }
      }

      // 5. Lista de Versiones y Selector de Canales
      const allFiles = details.files || [];

      function renderDetailVersions(channel = 'release') {
        const cLow = (channel || 'release').toLowerCase();
        let filteredFiles = allFiles;
        if (cLow === 'release') {
          filteredFiles = allFiles.filter((f) => (f.releaseType || '').toLowerCase() === 'release');
        } else if (cLow === 'beta') {
          filteredFiles = allFiles.filter((f) => {
            const rt = (f.releaseType || '').toLowerCase();
            return rt === 'release' || rt === 'beta';
          });
        }
        if (detailVersionsCount) detailVersionsCount.textContent = filteredFiles.length;

        if (filteredFiles.length === 0) {
          if (allFiles.length > 0) {
            filteredFiles = allFiles;
            if (detailVersionsCount) detailVersionsCount.textContent = filteredFiles.length;
          } else {
            detailVersionsList.innerHTML = `<div class="empty-state">No hay versiones en el canal "${cLow.toUpperCase()}" para ${isBedrock ? 'Minecraft Bedrock Edition' : `Minecraft ${mcVersion} (${loader.toUpperCase()})`}.</div>`;
            return;
          }
        }

        detailVersionsList.innerHTML = '';
        filteredFiles.forEach((f) => {
          const row = document.createElement('div');
          row.className = 'version-row-item';

          const isCurrent = installedMatch && (
            (f.fileId && String(f.fileId) === String(installedMatch.fileId)) ||
            (f.fileName && f.fileName === installedMatch.fileName)
          );

          const badgeTypeClass = f.releaseType === 'Release' ? 'badge-release' : (f.releaseType === 'Beta' ? 'badge-beta' : 'badge-alpha');

          row.innerHTML = `
            <div class="version-row-left">
              <div class="version-row-title">
                <span>${escapeHtml(f.displayName || f.versionNumber || f.fileName)}</span>
                <span class="${badgeTypeClass}">${escapeHtml(f.releaseType)}</span>
              </div>
              <div class="version-row-meta">
                <span>${escapeHtml(f.fileName)}</span>
                ${f.sizeFormatted ? ` • <span>${escapeHtml(f.sizeFormatted)}</span>` : ''}
                ${f.releaseDate ? ` • <span>${escapeHtml(f.releaseDate)}</span>` : ''}
              </div>
            </div>
            <div class="version-row-right">
              ${isCurrent
                ? '<span class="badge-installed-now">✔ Instalada actualmente</span>'
                : `<button class="btn btn-small btn-secondary btn-install-ver" data-fileid="${escapeHtml(f.fileId)}" data-filename="${escapeHtml(f.fileName)}" data-display="${escapeHtml(f.displayName || f.fileName)}" data-version="${escapeHtml(f.versionNumber || '')}" data-url="${escapeHtml(f.downloadUrl || '')}">Instalar esta versión</button>`
              }
            </div>
          `;
          detailVersionsList.appendChild(row);
        });

        detailVersionsList.querySelectorAll('.btn-install-ver').forEach((btn) => {
          btn.addEventListener('click', async (e) => {
            const b = e.currentTarget;
            const fileId = b.getAttribute('data-fileid');
            const fileName = b.getAttribute('data-filename');
            const displayName = b.getAttribute('data-display');
            const versionNumber = b.getAttribute('data-version');
            const downloadUrl = b.getAttribute('data-url');

            b.disabled = true;
            b.textContent = 'Instalando...';
            appendLog(`[Versión] Instalando versión "${displayName}" (${fileName})...`, 'info');

            try {
              const installRes = await api.mods.installVersion({
                projectId: targetProjId,
                source: item.source,
                fileId,
                downloadUrl,
                fileName,
                displayName,
                versionNumber,
                instancePath: targetInstance,
                mcVersion,
                loader
              });

              if (installRes.success) {
                appendLog(`[Versión] ¡Mod "${displayName}" instalado exitosamente!`, 'success');
                await openModDetailModal(item);
                switchDetailTab('versions');
              } else {
                throw new Error(installRes.error || 'Error al instalar versión.');
              }
            } catch (err) {
              appendLog(`[Versión Error] ${err.message}`, 'error');
              alert(`Error al instalar versión: ${err.message}`);
              b.disabled = false;
              b.textContent = 'Instalar esta versión';
            }
          });
        });
      }

      if (selectDetailChannel) {
        selectDetailChannel.value = 'release';
        selectDetailChannel.onchange = () => {
          renderDetailVersions(selectDetailChannel.value);
        };
      }
      renderDetailVersions('release');
    } catch (err) {
      detailModBody.innerHTML = `<div class="empty-state" style="color: var(--accent-danger);">Error al cargar detalles: ${err.message}</div>`;
      detailVersionsList.innerHTML = `<div class="empty-state" style="color: var(--accent-danger);">Error al cargar versiones: ${err.message}</div>`;
      appendLog(`[Error Detalle] ${err.message}`, 'error');
    }
  }

  // =======================================================
  // MOTOR DE LANZAMIENTO (JUGAR INSTANCIA ACTIVA & MULTI-SESIÓN)
  // =======================================================
  let activeSessionsCount = 0;

  function updateLaunchUIState(count) {
    activeSessionsCount = count || 0;
    if (activeSessionsCount > 0) {
      btnLaunch.disabled = false;
      btnLaunch.classList.add('btn-launch-multi');
      if (btnLaunchText) {
        btnLaunchText.textContent = `${window.i18n?.t ? window.i18n.t('launch.session', '+ Sesión') : '+ Sesión'} (${activeSessionsCount})`;
      }
      if (btnStopSessions) {
        btnStopSessions.style.display = 'inline-flex';
      }
      launchBadge.textContent = `${activeSessionsCount} ${window.i18n?.t ? window.i18n.t('launch.inGame', 'en juego') : 'en juego'}`;
      launchBadge.className = 'badge badge-running';
    } else {
      btnLaunch.disabled = false;
      btnLaunch.classList.remove('btn-launch-multi');
      if (btnLaunchText) {
        btnLaunchText.textContent = window.i18n?.t ? window.i18n.t('launch.play', 'JUGAR') : 'JUGAR';
      }
      if (btnStopSessions) {
        btnStopSessions.style.display = 'none';
      }
      launchBadge.textContent = window.i18n?.t ? window.i18n.t('launch.idle', 'En espera') : 'En espera';
      launchBadge.className = 'badge badge-idle';
    }
  }

  if (btnStopSessions) {
    btnStopSessions.addEventListener('click', async () => {
      btnStopSessions.disabled = true;
      btnStopSessions.innerHTML = '<span>Deteniendo...</span>';
      try {
        await api.launcher.killAll();
      } catch (err) {
        appendLog(`[Detener] Error al detener instancias: ${err.message}`, 'error');
      } finally {
        btnStopSessions.disabled = false;
        btnStopSessions.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <rect x="5" y="5" width="14" height="14" rx="2"/>
          </svg>
          <span>Detener</span>
        `;
      }
    });
  }

  btnLaunch.addEventListener('click', async () => {
    btnLaunch.disabled = true;
    if (btnLaunchText) btnLaunchText.textContent = window.i18n?.t ? window.i18n.t('launch.launching', 'INICIANDO...') : 'INICIANDO...';
    launchBadge.textContent = window.i18n?.t ? window.i18n.t('launch.launchingShort', 'Iniciando') : 'Iniciando';
    launchBadge.className = 'badge badge-launching';

    if (dockLaunchProgress) dockLaunchProgress.style.display = 'flex';
    progressBar.style.width = '10%';
    progressTaskLabel.textContent = 'Preparando entorno...';
    progressPercentLabel.textContent = '10%';

    appendLog('===========================================================', 'info');
    appendLog(`[Lanzador] Iniciando instancia "${currentActiveProfile?.name || 'Minecraft'}"...`, 'info');

    try {
      const launchRes = await api.launcher.launch({
        instancePath: currentActiveProfile?.instancePath || null,
        mcVersion: currentActiveProfile?.mcVersion || currentActiveProfile?.gameVersion || gameInfo.mc || '26.3',
        loader: currentActiveProfile?.loader || gameInfo.loader || 'fabric',
        loaderVersion: currentActiveProfile?.loaderVersion || '',
        memoryMin: inputMinRam.value.trim() || '2G',
        memoryMax: inputMaxRam.value.trim() || '8G',
        javaSelection: currentActiveProfile?.javaSelection || selectGlobalJava.value || 'auto',
        javaPath: currentActiveProfile?.javaPath || inputCustomJava?.value || ''
      });

      if (!launchRes.success) {
        if (launchRes.notInstalled) {
          if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
          btnLaunch.disabled = false;
          launchBadge.textContent = window.i18n?.t ? window.i18n.t('launch.ready', 'Listo') : 'Listo';
          launchBadge.className = 'badge badge-idle';
          updateLaunchUIState(activeSessionsCount);
          openBedrockNotInstalledModal();
          return;
        }
        throw new Error(launchRes.error || 'Fallo desconocido en el motor de lanzamiento.');
      }
    } catch (err) {
      appendLog(`[Error Crítico de Lanzamiento] ${err.message}`, 'error');
      launchBadge.textContent = 'Error';
      launchBadge.className = 'badge badge-idle';
      updateLaunchUIState(activeSessionsCount);
      if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
      alert(`Error al lanzar Minecraft:\n${err.message}`);
    }
  });

  // =======================================================
  // EVENTOS DEL BACKEND EN TIEMPO REAL
  // =======================================================
  api.events.on('launch:status', (data) => {
    progressTaskLabel.textContent = data.message;
    appendLog(`[Estado] ${data.message}`, 'info');
  });

  api.events.on('launch:progress', (data) => {
    if (data.percent !== undefined) {
      progressBar.style.width = `${data.percent}%`;
      progressPercentLabel.textContent = `${data.percent}%`;
    }
    if (data.message) {
      progressTaskLabel.textContent = data.message;
    }
  });

  api.events.on('launch:download-status', (data) => {
    if (data.current && data.total) {
      const pct = Math.round((data.current / data.total) * 100);
      progressBar.style.width = `${pct}%`;
      progressPercentLabel.textContent = `${pct}%`;
      progressTaskLabel.textContent = `Descargando: ${data.name || 'recursos'} (${pct}%)`;
    }
  });

  api.events.on('launch:started', (data) => {
    appendLog(`[ShubaCore] Proceso de Minecraft (${data.profile} - ${data.username}) iniciado con PID: ${data.pid}`, 'success');
    if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
    progressBar.style.width = '0%';
    updateLaunchUIState(data.runningCount);
  });

  api.events.on('game:sessions-changed', (data) => {
    updateLaunchUIState(data.runningCount);
  });

  api.events.on('launch:log', (line) => {
    appendLog(line, 'game');
  });

  api.events.on('launch:log-batch', (batch) => {
    appendLogBatch(batch, 'game');
  });

  api.events.on('app:freeze-ui', (freeze) => {
    if (freeze) {
      document.body.classList.add('app-frozen');
    } else {
      document.body.classList.remove('app-frozen');
    }
  });

  api.events.on('launch:debug', (line) => {
    if (line.includes('Launching') || line.includes('Version') || line.includes('Natives') || line.includes('Crash') || line.includes('DETECCIÓN DE CRASH') || line.includes('Problematic frame')) {
      const level = (line.includes('Crash') || line.includes('Problematic frame') || line.includes('DETECCIÓN')) ? 'error' : 'info';
      appendLog(`[Debug] ${line}`, level);
    }
  });

  api.events.on('launch:game-ready', (data) => {
    appendLog(`[ShubaCore] ¡Ventana de Minecraft (${data?.profile || 'Sesión'}) abierta y lista!`, 'success');
    if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
    progressBar.style.width = '0%';
    if (data?.runningCount !== undefined) {
      updateLaunchUIState(data.runningCount);
    }
  });

  api.events.on('launch:closing-launcher', (data) => {
    appendLog(`[Rendimiento] ${data.message}`, 'warn');
    launchBadge.textContent = 'En juego';
    launchBadge.className = 'badge badge-running';
    progressTaskLabel.textContent = 'Liberando 100% de RAM y CPU para Minecraft...';
  });

  api.events.on('launch:close', (data) => {
    const isNormalExit = data.code === 0;
    appendLog(`[Launcher] El proceso de Minecraft finalizó con código: ${data.code}${isNormalExit ? ' (Cierre normal del juego)' : ' (Error o terminación del proceso)'}`, isNormalExit ? 'info' : 'error');
    if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
    progressBar.style.width = '0%';
    progressPercentLabel.textContent = '0%';
    progressTaskLabel.textContent = 'Listo';
    updateLaunchUIState(data.runningCount !== undefined ? data.runningCount : 0);
  });

  api.events.on('mods:performance-pack-progress', (progress) => {
    if (progress.message) appendLog(`[Optimización] ${progress.message}`, 'info');
  });

  api.events.on('mods:modpack-progress', (progress) => {
    if (progress.message) {
      appendLog(`[Modpack] ${progress.message}`, 'info');
    } else if (progress.name) {
      appendLog(`[Modpack] Instalando archivo ${progress.current}/${progress.total}: ${progress.name} (${progress.percent || 0}%)`, 'info');
    }
  });

  api.events.on('content:download-progress', (progress) => {
    if (progress.message) appendLog(`[Descarga] ${progress.message}`, 'info');
  });

  api.events.on('packs:export-progress', (progress) => {
    if (progress.message) appendLog(`[PackPorter] ${progress.message}`, 'info');
  });

  api.events.on('packs:import-progress', (progress) => {
    if (progress.message) appendLog(`[PackPorter] ${progress.message}`, 'info');
  });

  api.events.on('jvm:download-progress', (progress) => {
    if (!javaInstallStatusBox) return;
    javaInstallStatusBox.style.display = 'flex';
    if (progress.percent !== undefined) {
      if (javaInstallProgressBar) javaInstallProgressBar.style.width = `${progress.percent}%`;
    }
    if (progress.message) {
      if (javaInstallStatusText) javaInstallStatusText.textContent = progress.message;
    }
  });

  api.events.on('app:log', (entry) => {
    if (entry.level === 'ERROR') {
      appendLog(`[Error Backend] ${entry.message}`, 'error');
    }
  });

  // =======================================================
  // LIGHTBOX DE IMÁGENES / CAPTURAS
  // =======================================================
  const btnCloseSimpleLightbox = document.getElementById('btn-close-simple-lightbox');

  const closeActiveImageLightbox = () => {
    if (imageLightbox) {
      imageLightbox.classList.remove('active');
      imageLightbox.style.setProperty('display', 'none', 'important');
    }
    const simpleImg = document.getElementById('simple-lightbox-image');
    if (simpleImg) {
      simpleImg.onerror = null;
      simpleImg.onload = null;
      simpleImg.src = '';
      simpleImg.style.display = 'none';
    }
    if (lightboxImage) {
      lightboxImage.onerror = null;
      lightboxImage.onload = null;
      lightboxImage.src = '';
      lightboxImage.style.display = 'none';
    }
  };

  let lastLightboxErrorToast = 0;
  const openActiveImageLightbox = (imgUrl) => {
    if (!imageLightbox || !imgUrl) return;
    const simpleImg = document.getElementById('simple-lightbox-image');
    if (simpleImg) {
      simpleImg.onerror = null;
      simpleImg.onload = null;
      simpleImg.style.display = 'block';
      simpleImg.src = imgUrl;
      simpleImg.onerror = () => {
        simpleImg.onerror = null;
        closeActiveImageLightbox();
        const now = Date.now();
        if (now - lastLightboxErrorToast > 6000) {
          lastLightboxErrorToast = now;
          if (typeof showToast === 'function') {
            showToast('No se pudo cargar la imagen en resolución completa.', 'warning');
          }
        }
      };
    }
    if (lightboxImage) {
      lightboxImage.onerror = null;
      lightboxImage.onload = null;
      lightboxImage.style.display = 'block';
      lightboxImage.src = imgUrl;
    }
    imageLightbox.classList.add('active');
    imageLightbox.style.setProperty('display', 'flex', 'important');
  };

  if (btnCloseSimpleLightbox) {
    btnCloseSimpleLightbox.addEventListener('click', (e) => {
      e.stopPropagation();
      closeActiveImageLightbox();
    });
  }

  if (btnCloseLightbox) {
    btnCloseLightbox.addEventListener('click', (e) => {
      e.stopPropagation();
      closeActiveImageLightbox();
    });
  }

  if (imageLightbox) {
    imageLightbox.addEventListener('click', (e) => {
      if (e.target === imageLightbox || e.target.classList.contains('image-lightbox-wrapper') || e.target.closest('#btn-close-simple-lightbox')) {
        closeActiveImageLightbox();
      }
    });
  }

  // =======================================================
  // ATAJO GLOBAL CON LA TECLA "ESCAPE" (PRIORIDAD EN CASCADA)
  // =======================================================
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;

    // Prioridad 1: Cerrar lightbox / visor de imágenes a pantalla completa
    if (imageLightbox && imageLightbox.classList.contains('active')) {
      closeActiveImageLightbox();
      return;
    }

    // Prioridad 2: Cerrar cualquier modal activo
    if (modalMsDeviceCode && modalMsDeviceCode.classList.contains('active')) {
      closeMsDeviceModal();
      return;
    }
    if (modalModDetail && modalModDetail.classList.contains('active')) {
      modalModDetail.classList.remove('active');
      return;
    }
    if (modalAccountManager && modalAccountManager.classList.contains('active')) {
      modalAccountManager.classList.remove('active');
      return;
    }
    if (modalCreateProfile && modalCreateProfile.classList.contains('active')) {
      closeCreateProfileModal();
      return;
    }
    if (modalChooseProfileIcon && modalChooseProfileIcon.classList.contains('active')) {
      closeChooseIconModal();
      return;
    }
    if (modalEditProfile && modalEditProfile.classList.contains('active')) {
      closeEditProfileModal();
      return;
    }
    const genericModal = document.querySelector('.modal-overlay.active');
    if (genericModal) {
      genericModal.classList.remove('active');
      return;
    }

    // Prioridad 3: Sub-vista abierta (e.g. view-mods) -> volver a "profiles"
    const activeViewPanel = document.querySelector('.view-panel.active');
    if (activeViewPanel && activeViewPanel.id === 'view-mods') {
      switchMainView('profiles');
    }
  });

  // =======================================================
  // MOTOR DE AUTO-ACTUALIZACIÓN (ELECTRON-UPDATER)
  // =======================================================
  async function initLauncherUpdater() {
    try {
      const ver = await api.updater.getVersion();
      if (launcherCurrentVersion && ver) {
        launcherCurrentVersion.textContent = 'v' + ver;
      }
    } catch (_) {}
  }

  if (btnCheckLauncherUpdates) {
    btnCheckLauncherUpdates.addEventListener('click', async () => {
      btnCheckLauncherUpdates.disabled = true;
      if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
      if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = 'Consultando GitHub Releases...';

      try {
        const res = await api.updater.check();
        if (res && res.isDev) {
          if (launcherUpdateStatusText) {
            launcherUpdateStatusText.textContent = 'Estás en entorno de desarrollo. Las actualizaciones automáticas se aplican en ejecutables empaquetados.';
          }
        }
      } catch (err) {
        if (launcherUpdateStatusText) {
          launcherUpdateStatusText.textContent = `Error al comprobar actualizaciones: ${err.message}`;
        }
      } finally {
        setTimeout(() => {
          btnCheckLauncherUpdates.disabled = false;
        }, 3000);
      }
    });
  }

  if (btnInstallLauncherUpdate) {
    btnInstallLauncherUpdate.addEventListener('click', async () => {
      btnInstallLauncherUpdate.disabled = true;
      btnInstallLauncherUpdate.textContent = 'Reiniciando...';
      appendLog('[AutoUpdater] Reiniciando ShubaCore para instalar la nueva versión...', 'success');
      await api.updater.quitAndInstall();
    });
  }

  if (btnDismissUpdateBanner) {
    btnDismissUpdateBanner.addEventListener('click', () => {
      if (launcherUpdateBanner) launcherUpdateBanner.style.display = 'none';
    });
  }

  // Sincronización reactiva ante cambio de idioma (i18n) sin bucle recursivo
  let langDebounceTimer = null;
  window.addEventListener('shubacore:language-changed', () => {
    if (langDebounceTimer) clearTimeout(langDebounceTimer);
    langDebounceTimer = setTimeout(() => {
      try {
        if (typeof loadProfiles === 'function') loadProfiles();
      } catch (_) {}
      try {
        if (btnLaunchText && !currentRunningProcess) {
          btnLaunchText.textContent = window.i18n?.t ? window.i18n.t('launch.play', 'JUGAR') : 'JUGAR';
        }
      } catch (_) {}
      try {
        if (typeof renderControllerBindingsGrid === 'function') renderControllerBindingsGrid();
      } catch (_) {}
      try {
        if (typeof renderJavaRuntimes === 'function') renderJavaRuntimes();
      } catch (_) {}
      try {
        if (typeof renderServers === 'function') renderServers();
        if (typeof renderServersList === 'function') renderServersList();
        const curServer = localServersCache.find((s) => s.id === currentSelectedServerId);
        if (curServer && typeof updateServerStatusUI === 'function') updateServerStatusUI(curServer.status);
        if (curServer && typeof updateServerPlayersUI === 'function') updateServerPlayersUI(curServer.players || []);
        if (typeof loadNewsFeed === 'function') loadNewsFeed(false);
        if (typeof loadScreenshotsInstancesFilter === 'function') loadScreenshotsInstancesFilter();
        if (typeof loadHudState === 'function') loadHudState();
        if (typeof updateLaunchUIState === 'function') updateLaunchUIState(activeSessionsCount);
        if (typeof loadMySocialProfile === 'function') loadMySocialProfile();
        if (typeof renderCatalogItems === 'function' && Array.isArray(lastCatalogResults) && lastCatalogResults.length > 0 && modsSearchResults) {
          renderCatalogItems(lastCatalogResults, modsSearchResults, lastCatalogInstalledMap, lastCatalogActiveProfileRef, lastCatalogMcVersion, lastCatalogLoader, lastCatalogCatLabel);
        }
      } catch (_) {}
    }, 50);
  });

  // Eventos de auto-actualización emitidos desde Main Process
  api.events.on('updater:checking', () => {
    appendLog('[AutoUpdater] Buscando actualizaciones en GitHub Releases...', 'info');
    if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
    if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = 'Buscando actualizaciones en GitHub Releases...';
  });

  api.events.on('updater:update-available', (info) => {
    appendLog(`[AutoUpdater] ¡Nueva versión v${info.version} disponible! Descargando...`, 'success');
    if (launcherUpdateBanner) launcherUpdateBanner.style.display = 'block';
    if (updateBannerVersion) updateBannerVersion.textContent = 'v' + info.version;
    if (updateBannerDesc) updateBannerDesc.textContent = 'Descargando nueva versión en segundo plano...';
    if (updateBannerProgressWrap) updateBannerProgressWrap.style.display = 'block';
    if (updateBannerProgressBar) updateBannerProgressBar.style.width = '2%';
    if (btnInstallLauncherUpdate) btnInstallLauncherUpdate.style.display = 'none';

    if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
    if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = `Nueva versión v${info.version} encontrada. Descargando instalador...`;
  });

  api.events.on('updater:update-not-available', (info) => {
    const msg = info?.message || `El launcher está en la versión más reciente (${info?.version ? 'v' + info.version : 'v1.2.0'}).`;
    appendLog(`[AutoUpdater] ${msg}`, 'info');
    if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
    if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = msg;
    setTimeout(() => {
      if (launcherUpdateStatus && launcherUpdateBanner && !launcherUpdateBanner.style.display.includes('block')) {
        launcherUpdateStatus.style.display = 'none';
      }
    }, 6000);
  });

  api.events.on('updater:download-progress', (progress) => {
    if (updateBannerProgressBar) updateBannerProgressBar.style.width = `${progress.percent}%`;
    const speed = progress.bytesPerSecond ? ` (${(progress.bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s)` : '';
    if (updateBannerDesc) updateBannerDesc.textContent = `Descargando actualización: ${progress.percent}%${speed}`;
    if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = `Descargando actualización: ${progress.percent}%${speed}`;
  });

  api.events.on('updater:update-downloaded', (info) => {
    appendLog(`[AutoUpdater] ¡Versión v${info.version} descargada y lista para instalar!`, 'success');
    if (launcherUpdateBanner) launcherUpdateBanner.style.display = 'block';
    if (updateBannerVersion) updateBannerVersion.textContent = 'v' + info.version;
    if (updateBannerDesc) updateBannerDesc.textContent = '¡Descarga completa! Reinicia para aplicar los cambios.';
    if (updateBannerProgressWrap) updateBannerProgressWrap.style.display = 'none';
    if (btnInstallLauncherUpdate) btnInstallLauncherUpdate.style.display = 'inline-flex';

    if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
    if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = `¡Versión v${info.version} lista para instalar! Haz clic en el botón flotante para reiniciar.`;
  });

  api.events.on('updater:error', (data) => {
    const errorMsg = data?.message || 'Error desconocido';
    if (errorMsg.includes('dev-app-update.yml') || errorMsg.includes('cannot check for updates') || errorMsg.includes('not packaged')) {
      console.debug('[AutoUpdater Dev]', errorMsg);
    } else {
      appendLog(`[AutoUpdater Error] ${errorMsg}`, 'warn');
      if (launcherUpdateStatus) launcherUpdateStatus.style.display = 'flex';
      if (launcherUpdateStatusText) launcherUpdateStatusText.textContent = `Aviso del actualizador: ${errorMsg}`;
    }
  });

  // =======================================================
  // CONFIGURACIÓN DE REPOSITORIO DE GITHUB
  // =======================================================
  async function openGhRepoModal() {
    if (!modalGithubRepo) return;
    try {
      const repoInfo = await api.githubMods.getRepo();
      if (inputGhRepoOwner) inputGhRepoOwner.value = repoInfo?.owner || 'Landa6543';
      if (inputGhRepoName) inputGhRepoName.value = repoInfo?.repo || 'ShubaCore-Mods';
      if (inputGhCustomToken) inputGhCustomToken.value = '';
    } catch (_) {}
    modalGithubRepo.style.display = 'flex';
  }

  function closeGhRepoModal() {
    if (modalGithubRepo) modalGithubRepo.style.display = 'none';
  }

  if (btnConfigGithubRepo) btnConfigGithubRepo.addEventListener('click', openGhRepoModal);
  if (btnCloseGhRepoModal) btnCloseGhRepoModal.addEventListener('click', closeGhRepoModal);
  if (btnCancelGhRepo) btnCancelGhRepo.addEventListener('click', closeGhRepoModal);

  if (btnSaveGhRepo) {
    btnSaveGhRepo.addEventListener('click', async () => {
      const owner = (inputGhRepoOwner?.value || 'Landa6543').trim();
      const repo = (inputGhRepoName?.value || 'ShubaCore-Mods').trim();
      const token = inputGhCustomToken?.value?.trim() || undefined;

      btnSaveGhRepo.disabled = true;
      btnSaveGhRepo.textContent = 'Guardando...';
      try {
        await api.githubMods.setRepo({ owner, repo, token });
        appendLog(`[GitHub] Repositorio configurado: https://github.com/${owner}/${repo}`, 'success');
        closeGhRepoModal();
        if (selectModSource.value === 'github' || currentContentType === 'github') {
          await api.githubMods.fetch(true);
          performModSearch();
        }
      } catch (err) {
        alert(`Error al guardar configuración: ${err.message}`);
      } finally {
        btnSaveGhRepo.disabled = false;
        btnSaveGhRepo.textContent = 'Guardar Configuración';
      }
    });
  }

  // =======================================================
  // PUBLICAR PERFIL PARA AMIGOS (.shubasync.json)
  // =======================================================
  async function openPublishProfileModal(profileId) {
    if (!modalPublishProfile) return;
    const allProfilesRes = await api.profiles.getAll();
    const allProfiles = Array.isArray(allProfilesRes) ? allProfilesRes : (allProfilesRes?.profiles || []);
    const targetId = profileId || currentActiveProfile?.id;
    const targetProfile = targetId ? allProfiles.find(p => p.id === targetId) : currentActiveProfile;
    if (!targetProfile) {
      alert('Selecciona una instancia antes de publicar.');
      return;
    }

    currentPublishTargetProfileId = targetProfile.id;
    if (publishProfileTargetName) publishProfileTargetName.textContent = targetProfile.name || 'Mi Instancia';

    let count = 0;
    try {
      const mods = await api.mods.listInstalled(targetProfile.instancePath);
      count = Array.isArray(mods) ? mods.length : 0;
    } catch (_) {}

    if (publishProfileModCount) publishProfileModCount.textContent = `${count} mods`;
    if (publishProfileTargetMeta) {
      const loaderCap = (targetProfile.loader || 'NeoForge').toUpperCase();
      publishProfileTargetMeta.textContent = `Minecraft ${targetProfile.mcVersion || '1.21.1'} · ${loaderCap}`;
    }

    if (publishSuccessBox) publishSuccessBox.style.display = 'none';
    if (publishStatusText) publishStatusText.style.display = 'none';
    const publishProgressBox = document.getElementById('publish-progress-box');
    if (publishProgressBox) publishProgressBox.style.display = 'none';
    if (btnConfirmPublishProfile) {
      btnConfirmPublishProfile.disabled = false;
      btnConfirmPublishProfile.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span>Publicar para Amigos</span>
      `;
    }

    modalPublishProfile.style.display = 'flex';
  }

  function closePublishProfileModal() {
    if (modalPublishProfile) modalPublishProfile.style.display = 'none';
  }

  if (btnPublishProfileMods) {
    btnPublishProfileMods.addEventListener('click', () => openPublishProfileModal(currentActiveProfile?.id));
  }
  if (btnClosePublishModal) btnClosePublishModal.addEventListener('click', closePublishProfileModal);
  if (btnCancelPublishProfile) btnCancelPublishProfile.addEventListener('click', closePublishProfileModal);

  const publishProgressBox = document.getElementById('publish-progress-box');
  const publishProgressStatus = document.getElementById('publish-progress-status');
  const publishProgressPct = document.getElementById('publish-progress-pct');
  const publishProgressFill = document.getElementById('publish-progress-fill');
  const inputPublishShareLink = document.getElementById('input-publish-share-link');
  const btnCopyShareLink = document.getElementById('btn-copy-share-link');

  if (btnConfirmPublishProfile) {
    btnConfirmPublishProfile.addEventListener('click', async () => {
      if (!currentPublishTargetProfileId) return;
      btnConfirmPublishProfile.disabled = true;
      btnConfirmPublishProfile.innerHTML = `<span>Publicando en GitHub...</span>`;

      if (publishProgressBox) {
        publishProgressBox.style.display = 'flex';
        if (publishProgressStatus) publishProgressStatus.textContent = 'Analizando mods y calculando hashes...';
        if (publishProgressPct) publishProgressPct.textContent = '25%';
        if (publishProgressFill) publishProgressFill.style.width = '25%';
      }

      let currentPct = 25;
      const progressTimer = setInterval(() => {
        if (currentPct < 85) {
          currentPct += 15;
          if (publishProgressFill) publishProgressFill.style.width = `${currentPct}%`;
          if (publishProgressPct) publishProgressPct.textContent = `${currentPct}%`;
          if (publishProgressStatus) publishProgressStatus.textContent = currentPct > 55 ? 'Empaquetando manifiesto ligero...' : 'Subiendo a repositorio GitHub...';
        }
      }, 350);

      const includeConfigs = checkPublishIncludeConfigs ? checkPublishIncludeConfigs.checked : true;

      try {
        const res = await api.sync.publish({
          profileId: currentPublishTargetProfileId,
          includeConfigs
        });

        clearInterval(progressTimer);
        if (publishProgressFill) publishProgressFill.style.width = '100%';
        if (publishProgressPct) publishProgressPct.textContent = '100%';
        if (publishProgressStatus) publishProgressStatus.textContent = '¡Completado con éxito!';

        setTimeout(() => {
          if (publishProgressBox) publishProgressBox.style.display = 'none';
        }, 500);

        if (res.success) {
          appendLog(`[ProfileSync] ¡Perfil "${res.profileName}" publicado exitosamente con ${res.modCount} mods!`, 'success');
          if (publishStatusText) publishStatusText.style.display = 'none';
          if (publishSuccessBox) {
            publishSuccessBox.style.display = 'block';
            if (inputPublishShareCode) inputPublishShareCode.value = res.shareCode;
            if (inputPublishShareLink) inputPublishShareLink.value = res.repoUrl || `https://github.com/Landa6543/ShubaCore-Mods/tree/main/shared-profiles/${res.slug}.shubasync.json`;
          }
          btnConfirmPublishProfile.innerHTML = `<span>✓ Publicado</span>`;
        } else {
          throw new Error(res.error || 'Error al publicar el perfil en GitHub.');
        }
      } catch (pubErr) {
        clearInterval(progressTimer);
        if (publishProgressBox) publishProgressBox.style.display = 'none';
        btnConfirmPublishProfile.disabled = false;
        btnConfirmPublishProfile.innerHTML = `<span>Reintentar</span>`;
        if (publishStatusText) {
          publishStatusText.textContent = `Error: ${pubErr.message}`;
          publishStatusText.style.color = 'var(--accent-red)';
        }
        appendLog(`[ProfileSync Error] ${pubErr.message}`, 'error');
        alert(`Error al publicar perfil: ${pubErr.message}`);
      }
    });
  }

  if (btnCopyShareCode && inputPublishShareCode) {
    btnCopyShareCode.addEventListener('click', () => {
      inputPublishShareCode.select();
      navigator.clipboard.writeText(inputPublishShareCode.value);
      btnCopyShareCode.textContent = '¡Copiado!';
      setTimeout(() => { btnCopyShareCode.textContent = 'Copiar Código'; }, 2000);
    });
  }

  if (btnCopyShareLink && inputPublishShareLink) {
    btnCopyShareLink.addEventListener('click', () => {
      inputPublishShareLink.select();
      navigator.clipboard.writeText(inputPublishShareLink.value);
      btnCopyShareLink.textContent = '¡Copiado!';
      setTimeout(() => { btnCopyShareLink.textContent = 'Copiar Link'; }, 2000);
    });
  }

  // =======================================================
  // SINCRONIZADOR DE PERFILES EN 1 CLIC (MODPACK SYNC)
  // =======================================================
  async function openSyncProfileModal(targetProfileId) {
    if (!modalSyncProfile) return;
    const allProfilesRes = await api.profiles.getAll();
    const allProfiles = Array.isArray(allProfilesRes) ? allProfilesRes : (allProfilesRes?.profiles || []);
    const targetId = targetProfileId || currentActiveProfile?.id;
    const targetProfile = targetId ? allProfiles.find(p => p.id === targetId) : currentActiveProfile;
    if (!targetProfile) {
      alert('Selecciona una instancia antes de sincronizar.');
      return;
    }

    currentSyncTargetProfileId = targetProfile.id;
    if (syncTargetInstanceName) syncTargetInstanceName.textContent = targetProfile.name || 'Mi Instancia';
    if (syncProgressBox) syncProgressBox.style.display = 'none';

    modalSyncProfile.style.display = 'flex';
    await loadSharedProfilesList();
  }

  function closeSyncProfileModal() {
    if (modalSyncProfile) modalSyncProfile.style.display = 'none';
  }

  if (btnSyncCloudInstances) {
    btnSyncCloudInstances.addEventListener('click', () => openSyncProfileModal(currentActiveProfile?.id));
  }
  if (btnSyncProfileMods) {
    btnSyncProfileMods.addEventListener('click', () => openSyncProfileModal(currentActiveProfile?.id));
  }
  if (btnCloseSyncModal) btnCloseSyncModal.addEventListener('click', closeSyncProfileModal);
  if (btnDismissSyncModal) btnDismissSyncModal.addEventListener('click', closeSyncProfileModal);
  if (btnRefreshSharedList) btnRefreshSharedList.addEventListener('click', () => loadSharedProfilesList());

  async function loadSharedProfilesList() {
    if (!sharedProfilesList) return;
    sharedProfilesList.innerHTML = '<div class="empty-state">Consultando perfiles compartidos en GitHub...</div>';

    try {
      const list = await api.sync.listShared();
      if (!list || list.length === 0) {
        sharedProfilesList.innerHTML = `
          <div class="empty-state" style="padding: 24px;">
            <p style="font-size: 13.5px; margin-bottom: 6px;">No hay perfiles compartidos publicados aún.</p>
            <small style="color: var(--text-dim);">Usa el botón "☁ Publicar Perfil" para ser el primero en compartir tu configuración con amigos.</small>
          </div>
        `;
        return;
      }

      sharedProfilesList.innerHTML = '';
      list.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'shared-profile-card';

        const pubDate = new Date(item.publishedAt).toLocaleDateString();
        const loaderUpper = (item.loader || 'neoforge').toUpperCase();

        card.innerHTML = `
          <div class="shared-profile-left">
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="color: var(--text-primary); font-size: 14px;">${escapeHtml(item.name)}</strong>
              <span class="badge badge-success">${item.modCount} mods</span>
              <span class="badge badge-secondary">${escapeHtml(loaderUpper)} ${escapeHtml(item.mcVersion)}</span>
            </div>
            <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 4px;">
              Por <strong>${escapeHtml(item.author)}</strong> · Publicado el ${pubDate}
              ${item.hasConfigs ? ' · <span style="color: var(--accent-emerald);">Incluye configs</span>' : ''}
            </div>
          </div>
          <div class="shared-profile-right">
            <button class="btn btn-small btn-primary btn-apply-sync" data-slug="${escapeHtml(item.slug)}" data-name="${escapeHtml(item.name)}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 15 16 10 5 21"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/></svg>
              <span>Sincronizar</span>
            </button>
          </div>
        `;

        sharedProfilesList.appendChild(card);
      });

      document.querySelectorAll('.btn-apply-sync').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const targetSlug = e.currentTarget.getAttribute('data-slug');
          const targetName = e.currentTarget.getAttribute('data-name');
          if (!targetSlug || !currentSyncTargetProfileId) return;

          if (!confirm(`¿Deseas sincronizar tu instancia con "${targetName}"?\nSe descargarán los mods faltantes y se actualizarán las configs.`)) {
            return;
          }

          if (syncProgressBox) syncProgressBox.style.display = 'block';
          if (syncProgressLabel) syncProgressLabel.textContent = `Iniciando sincronización con "${targetName}"...`;
          if (syncProgressBar) syncProgressBar.style.width = '0%';
          if (syncProgressPct) syncProgressPct.textContent = '0%';

          document.querySelectorAll('.btn-apply-sync').forEach(b => b.disabled = true);

          try {
            const res = await api.sync.apply({
              profileId: currentSyncTargetProfileId,
              slugOrManifest: targetSlug
            });

            if (res.success) {
              if (syncProgressLabel) syncProgressLabel.textContent = `¡Sincronización completada! (${res.downloadedCount || 0} mods descargados)`;
              if (syncProgressBar) syncProgressBar.style.width = '100%';
              if (syncProgressPct) syncProgressPct.textContent = '100%';
              appendLog(`[ProfileSync] ¡Instancia sincronizada exitosamente con "${targetName}"!`, 'success');

              await loadProfiles();
              await loadInstalledMods();

              setTimeout(() => {
                closeSyncProfileModal();
              }, 1500);
            } else {
              throw new Error(res.error || 'Error al aplicar sincronización.');
            }
          } catch (syncErr) {
            if (syncProgressLabel) syncProgressLabel.textContent = `Error: ${syncErr.message}`;
            appendLog(`[ProfileSync Error] ${syncErr.message}`, 'error');
            alert(`Error durante la sincronización: ${syncErr.message}`);
          } finally {
            document.querySelectorAll('.btn-apply-sync').forEach(b => b.disabled = false);
          }
        });
      });

    } catch (err) {
      sharedProfilesList.innerHTML = `<div class="empty-state">Error al cargar perfiles: ${escapeHtml(err.message)}</div>`;
      appendLog(`[ProfileSync Error] ${err.message}`, 'error');
    }
  }

  // Listener de eventos de sincronización y descarga
  api.events.on('sync:progress', (progress) => {
    if (!syncProgressBox || syncProgressBox.style.display === 'none') return;
    if (progress.message && syncProgressLabel) {
      syncProgressLabel.textContent = progress.message;
    }
    if (progress.pct !== undefined) {
      const pctVal = Math.min(100, Math.max(0, Math.round(progress.pct)));
      if (syncProgressBar) syncProgressBar.style.width = `${pctVal}%`;
      if (syncProgressPct) syncProgressPct.textContent = `${pctVal}%`;
    }
  });

  api.events.on('github-mods:download-progress', (progress) => {
    if (progress.message) {
      appendLog(`[GitHub Mods] ${progress.message}`, 'info');
    }
  });

  // =======================================================
  // 🖥 MIS SERVIDORES DEDICADOS LOCALES (HOST LOCAL)
  // =======================================================
  let currentSelectedServerId = null;
  let currentServerSubtab = 'console';
  let localServersCache = [];

  const serversListContainer = document.getElementById('servers-list-container');
  const badgeTotalServers = document.getElementById('badge-total-servers');
  const btnOpenCreateServerModal = document.getElementById('btn-open-create-server-modal');
  const btnEmptyCreateServer = document.getElementById('btn-empty-create-server');
  const btnRefreshServersList = document.getElementById('btn-refresh-servers-list');

  const serverDashboardEmpty = document.getElementById('server-dashboard-empty');
  const serverDashboardContent = document.getElementById('server-dashboard-content');
  const serverStatusPill = document.getElementById('server-status-pill');
  const serverDetailName = document.getElementById('server-detail-name');
  const serverDetailLoaderBadge = document.getElementById('server-detail-loader-badge');
  const serverDetailPort = document.getElementById('server-detail-port');
  const serverDetailRam = document.getElementById('server-detail-ram');
  const serverDetailModsCount = document.getElementById('server-detail-mods-count');

  const btnStartServer = document.getElementById('btn-start-server');
  const btnStartServerText = document.getElementById('btn-start-server-text');
  const btnStopServer = document.getElementById('btn-stop-server');
  const btnSyncServerModsTop = document.getElementById('btn-sync-server-mods-top');
  const btnExportServerPack = document.getElementById('btn-export-server-pack');
  const btnOpenServerFolder = document.getElementById('btn-open-server-folder');
  const btnDeleteServer = document.getElementById('btn-delete-server');

  // Métricas y Consola
  const serverStatRam = document.getElementById('server-stat-ram');
  const serverStatRamMax = document.getElementById('server-stat-ram-max');
  const serverStatCpu = document.getElementById('server-stat-cpu');
  const serverStatPlayersCount = document.getElementById('server-stat-players-count');
  const serverStatIp = document.getElementById('server-stat-ip');
  const btnCopyServerIp = document.getElementById('btn-copy-server-ip');

  const serverPlayersList = document.getElementById('server-players-list');
  const serverPlayersHeaderCount = document.getElementById('server-players-header-count');
  const serverTerminalLogs = document.getElementById('server-terminal-logs');
  const inputServerCmd = document.getElementById('input-server-cmd');
  const btnSendServerCmd = document.getElementById('btn-send-server-cmd');

  // Modal Crear Servidor
  const modalCreateServer = document.getElementById('modal-create-server');
  const btnCloseCreateServerModal = document.getElementById('btn-close-create-server-modal');
  const btnCancelCreateServer = document.getElementById('btn-cancel-create-server');
  const btnSubmitCreateServer = document.getElementById('btn-submit-create-server');
  const inputServerCreateName = document.getElementById('input-server-create-name');
  const selectServerCreateMc = document.getElementById('select-server-create-mc');
  const selectServerCreateLoader = document.getElementById('select-server-create-loader');
  const selectServerCreateRam = document.getElementById('select-server-create-ram');
  const inputServerCreatePort = document.getElementById('input-server-create-port');
  const checkServerSyncModsOnCreate = document.getElementById('check-server-sync-mods-on-create');
  const boxServerSyncInstanceSelector = document.getElementById('box-server-sync-instance-selector');
  const selectServerSyncInstance = document.getElementById('select-server-sync-instance');
  const serverInstallProgressBox = document.getElementById('server-install-progress-box');
  const serverInstallProgressFill = document.getElementById('server-install-progress-fill');
  const serverInstallProgressText = document.getElementById('server-install-progress-text');

  // Modal Sincronizar Mods
  const modalSyncServerMods = document.getElementById('modal-sync-server-mods');
  const btnCloseSyncServerModal = document.getElementById('btn-close-sync-server-modal');
  const btnCancelSyncServer = document.getElementById('btn-cancel-sync-server');
  const btnExecuteSyncServer = document.getElementById('btn-execute-sync-server');
  const btnExecuteSyncServerText = document.getElementById('btn-execute-sync-server-text');
  const selectSyncSourceInstance = document.getElementById('select-sync-source-instance');
  const checkSyncCopyConfigs = document.getElementById('check-sync-copy-configs');
  const syncServerResultBox = document.getElementById('sync-server-result-box');
  const syncServerResultText = document.getElementById('sync-server-result-text');

  const boxServerCustomRam = document.getElementById('box-server-custom-ram');
  const inputServerCustomRam = document.getElementById('input-server-custom-ram');
  const btnImportServer = document.getElementById('btn-import-server');
  const btnEmptyImportServer = document.getElementById('btn-empty-import-server');

  async function loadDedicatedServers() {
    if (!api.servers) return;
    try {
      const servers = await api.servers.list();
      localServersCache = Array.isArray(servers) ? servers : [];
      if (badgeTotalServers) badgeTotalServers.textContent = localServersCache.length;

      renderServersList();

      if (localServersCache.length === 0) {
        currentSelectedServerId = null;
        if (serverDashboardEmpty) serverDashboardEmpty.style.display = 'flex';
        if (serverDashboardContent) serverDashboardContent.style.display = 'none';
      } else {
        const found = localServersCache.find((s) => s.id === currentSelectedServerId);
        if (found) {
          selectDedicatedServer(found.id);
        } else {
          selectDedicatedServer(localServersCache[0].id);
        }
      }
    } catch (err) {
      appendLog(`[Servers] Error al listar servidores: ${err.message}`, 'error');
    }
  }

  function renderServersList() {
    if (!serversListContainer) return;
    if (localServersCache.length === 0) {
      const emptyMsg = window.i18n?.t ? window.i18n.t('servers.noServers', 'No hay servidores creados aún. Haz clic en "➕ Crear Nuevo Servidor".') : 'No hay servidores creados aún. Haz clic en "➕ Crear Nuevo Servidor".';
      serversListContainer.innerHTML = `<div class="empty-state" style="padding: 24px 12px; font-size: 13px;" data-i18n="servers.noServers">${escapeHtml(emptyMsg)}</div>`;
      return;
    }

    serversListContainer.innerHTML = '';
    localServersCache.forEach((server) => {
      const card = document.createElement('div');
      card.className = `server-item-card ${server.id === currentSelectedServerId ? 'active' : ''}`;
      card.setAttribute('data-server-id', server.id);

      let statusBadge = `<span class="badge badge-idle" style="font-size: 10px;">${escapeHtml(window.i18n?.t ? window.i18n.t('servers.statusOff', '🔴 APAGADO') : '🔴 APAGADO')}</span>`;
      if (server.status === 'online') {
        statusBadge = `<span class="badge badge-success" style="font-size: 10px;">${escapeHtml(window.i18n?.t ? window.i18n.t('servers.statusRunning', '🟢 EN LÍNEA') : '🟢 EN LÍNEA')}</span>`;
      } else if (server.status === 'starting') {
        statusBadge = `<span class="badge badge-warning" style="font-size: 10px;">${escapeHtml(window.i18n?.t ? window.i18n.t('servers.statusStarting', '🟡 INICIANDO...') : '🟡 INICIANDO...')}</span>`;
      } else if (server.status === 'stopping') {
        statusBadge = `<span class="badge badge-danger" style="font-size: 10px;">${escapeHtml(window.i18n?.t ? window.i18n.t('servers.statusStopping', '🟠 DETENIENDO...') : '🟠 DETENIENDO...')}</span>`;
      }

      card.innerHTML = `
        <div class="server-item-title-row">
          <span class="server-item-name" title="${escapeHtml(server.name)}">${escapeHtml(server.name)}</span>
          ${statusBadge}
        </div>
        <div class="server-item-meta">
          <span>${escapeHtml(server.loader.toUpperCase())} ${escapeHtml(server.mcVersion)}</span>
          <span>·</span>
          <span>:${escapeHtml(server.port)}</span>
          <span>·</span>
          <span>${server.modsCount} mods</span>
        </div>
      `;

      card.addEventListener('click', () => {
        selectDedicatedServer(server.id);
      });

      serversListContainer.appendChild(card);
    });
  }

  async function selectDedicatedServer(id) {
    currentSelectedServerId = id;
    const server = localServersCache.find((s) => s.id === id);
    if (!server) return;

    // Actualizar clase activa en la lista lateral
    document.querySelectorAll('.server-item-card').forEach((c) => {
      c.classList.toggle('active', c.getAttribute('data-server-id') === id);
    });

    if (serverDashboardEmpty) serverDashboardEmpty.style.display = 'none';
    if (serverDashboardContent) serverDashboardContent.style.display = 'flex';

    if (serverDetailName) serverDetailName.textContent = server.name;
    if (serverDetailLoaderBadge) serverDetailLoaderBadge.textContent = `${server.loader.toUpperCase()} ${server.mcVersion}`;
    if (serverDetailPort) serverDetailPort.textContent = server.port;
    if (serverDetailRam) serverDetailRam.textContent = server.ram || '6G';
    if (serverDetailModsCount) serverDetailModsCount.textContent = server.modsCount || 0;
    if (serverStatRamMax) serverStatRamMax.textContent = `${window.i18n?.t ? window.i18n.t('servers.limitLabel', 'Límite:') : 'Límite:'} ${server.ram || '6G'}`;
    if (serverStatIp) serverStatIp.textContent = `localhost:${server.port}`;

    updateServerStatusUI(server.status);
    updateServerPlayersUI(server.players || []);

    if (currentServerSubtab === 'properties') {
      loadServerProperties(id);
    } else if (currentServerSubtab === 'mods') {
      loadServerMods(id);
    }
  }

  function updateServerStatusUI(status) {
    if (!serverStatusPill) return;

    if (status === 'online') {
      serverStatusPill.className = 'badge badge-success';
      serverStatusPill.textContent = window.i18n?.t ? window.i18n.t('servers.statusRunning', '🟢 EN LÍNEA') : '🟢 EN LÍNEA';
      if (btnStartServer) btnStartServer.style.display = 'none';
      if (btnStopServer) btnStopServer.style.display = 'inline-flex';
    } else if (status === 'starting') {
      serverStatusPill.className = 'badge badge-warning';
      serverStatusPill.textContent = window.i18n?.t ? window.i18n.t('servers.statusStarting', '🟡 INICIANDO...') : '🟡 INICIANDO...';
      if (btnStartServer) {
        btnStartServer.style.display = 'inline-flex';
        btnStartServer.disabled = true;
        if (btnStartServerText) btnStartServerText.textContent = window.i18n?.t ? window.i18n.t('servers.starting', 'Iniciando...') : 'Iniciando...';
      }
      if (btnStopServer) btnStopServer.style.display = 'none';
    } else if (status === 'stopping') {
      serverStatusPill.className = 'badge badge-danger';
      serverStatusPill.textContent = window.i18n?.t ? window.i18n.t('servers.statusStopping', '🟠 DETENIENDO...') : '🟠 DETENIENDO...';
      if (btnStartServer) btnStartServer.style.display = 'none';
      if (btnStopServer) {
        btnStopServer.style.display = 'inline-flex';
        btnStopServer.disabled = true;
      }
    } else {
      serverStatusPill.className = 'badge badge-idle';
      serverStatusPill.textContent = window.i18n?.t ? window.i18n.t('servers.statusOff', '🔴 APAGADO') : '🔴 APAGADO';
      if (btnStartServer) {
        btnStartServer.style.display = 'inline-flex';
        btnStartServer.disabled = false;
        if (btnStartServerText) btnStartServerText.textContent = window.i18n?.t ? window.i18n.t('servers.start', 'Iniciar Servidor') : 'Iniciar Servidor';
      }
      if (btnStopServer) {
        btnStopServer.style.display = 'none';
        btnStopServer.disabled = false;
      }
    }

    const btnPlayJoinServerEl = document.getElementById('btn-play-join-server');
    if (btnPlayJoinServerEl) {
      btnPlayJoinServerEl.style.display = status === 'online' ? 'inline-flex' : 'none';
    }
  }

  function updateServerPlayersUI(players) {
    const list = Array.isArray(players) ? players : [];
    const playerUnit = list.length === 1
      ? (window.i18n?.t ? window.i18n.t('servers.playerSingular', 'jugador') : 'jugador')
      : (window.i18n?.t ? window.i18n.t('servers.playerPlural', 'jugadores') : 'jugadores');
    if (serverPlayersHeaderCount) serverPlayersHeaderCount.textContent = `${list.length} ${playerUnit}`;
    if (serverStatPlayersCount) serverStatPlayersCount.textContent = `${list.length} / 20`;
    if (!serverPlayersList) return;

    if (list.length === 0) {
      const noPlayersMsg = window.i18n?.t ? window.i18n.t('servers.noPlayersConnected', 'Sin jugadores conectados en este momento.') : 'Sin jugadores conectados en este momento.';
      serverPlayersList.innerHTML = `<div class="empty-state" style="padding: 12px; font-size: 12.5px;" data-i18n="servers.noPlayersConnected">${escapeHtml(noPlayersMsg)}</div>`;
      return;
    }

    serverPlayersList.innerHTML = '';
    list.forEach((player) => {
      const row = document.createElement('div');
      row.className = 'server-player-row';
      const avatarUrl = `https://mc-heads.net/avatar/${encodeURIComponent(player)}/28`;

      row.innerHTML = `
        <div class="server-player-left">
          <img src="${avatarUrl}" class="server-player-avatar" alt="${escapeHtml(player)}" onerror="this.onerror=null; this.src='assets/logo.png';">
          <span class="server-player-name">${escapeHtml(player)}</span>
        </div>
        <div class="server-player-actions">
          <button class="btn btn-small btn-secondary btn-player-op" data-player="${escapeHtml(player)}" title="Dar Operador (OP)">👑 OP</button>
          <button class="btn btn-small btn-secondary btn-player-tp" data-player="${escapeHtml(player)}" title="Teletransportar">📍 TP</button>
          <button class="btn btn-small btn-secondary btn-player-kick" data-player="${escapeHtml(player)}" title="Expulsar">🥾 Kick</button>
          <button class="btn btn-small btn-danger btn-player-ban" data-player="${escapeHtml(player)}" title="Banear">🚫 Ban</button>
        </div>
      `;

      row.querySelector('.btn-player-op').addEventListener('click', async () => {
        if (confirm(`¿Dar permisos de Operador (OP) a "${player}"?`)) {
          await api.servers.sendCommand(currentSelectedServerId, `op ${player}`);
        }
      });

      row.querySelector('.btn-player-tp').addEventListener('click', async () => {
        const target = prompt(`Teletransportar a "${player}" hacia jugador o coordenadas (x y z):`, '0 100 0');
        if (target) {
          await api.servers.sendCommand(currentSelectedServerId, `tp ${player} ${target}`);
        }
      });

      row.querySelector('.btn-player-kick').addEventListener('click', async () => {
        if (confirm(`¿Expulsar a "${player}" del servidor?`)) {
          await api.servers.sendCommand(currentSelectedServerId, `kick ${player} Expulsado por el host`);
        }
      });

      row.querySelector('.btn-player-ban').addEventListener('click', async () => {
        if (confirm(`¿Banear permanentemente a "${player}"?`)) {
          await api.servers.sendCommand(currentSelectedServerId, `ban ${player}`);
        }
      });

      serverPlayersList.appendChild(row);
    });
  }

  function appendServerLog(line, isError = false) {
    if (!serverTerminalLogs) return;
    const div = document.createElement('div');
    div.className = `log-line ${isError ? 'log-error' : 'log-info'}`;

    // Estilizar niveles de log conocidos
    if (line.includes('WARN')) div.className = 'log-line log-warn';
    else if (line.includes('ERROR') || line.includes('Exception') || isError) div.className = 'log-line log-error';
    else if (line.includes('Done (') || line.includes('joined the game')) div.className = 'log-line log-success';

    div.textContent = line;
    serverTerminalLogs.appendChild(div);

    // Limitar histórico de logs en el DOM a 800 líneas
    if (serverTerminalLogs.children.length > 800) {
      serverTerminalLogs.removeChild(serverTerminalLogs.children[0]);
    }

    serverTerminalLogs.scrollTop = serverTerminalLogs.scrollHeight;
  }

  // Sub-pestañas dentro del servidor (Consola | server.properties | Mods)
  function switchServerSubtab(tabName) {
    currentServerSubtab = tabName;
    document.querySelectorAll('.server-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-server-tab') === tabName);
    });

    const panels = {
      console: document.getElementById('server-subpanel-console'),
      properties: document.getElementById('server-subpanel-properties'),
      mods: document.getElementById('server-subpanel-mods')
    };

    Object.keys(panels).forEach((k) => {
      if (panels[k]) {
        panels[k].style.display = (k === tabName) ? 'flex' : 'none';
        panels[k].classList.toggle('active', k === tabName);
      }
    });

    if (currentSelectedServerId) {
      if (tabName === 'properties') loadServerProperties(currentSelectedServerId);
      if (tabName === 'mods') loadServerMods(currentSelectedServerId);
    }
  }

  document.querySelectorAll('.server-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-server-tab');
      if (target) switchServerSubtab(target);
    });
  });

  // Consola Interactiva: Enviar comandos
  async function sendServerCommandFromUI() {
    if (!currentSelectedServerId || !inputServerCmd) return;
    const cmd = inputServerCmd.value.trim();
    if (!cmd) return;

    try {
      inputServerCmd.value = '';
      await api.servers.sendCommand(currentSelectedServerId, cmd);
    } catch (err) {
      appendServerLog(`[Error] ${err.message}`, true);
    }
  }

  if (btnSendServerCmd) btnSendServerCmd.addEventListener('click', sendServerCommandFromUI);
  if (inputServerCmd) {
    inputServerCmd.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendServerCommandFromUI();
      }
    });
  }

  // Botones Rápidos de Comandos (Día, Lluvia, Guardar, Stop)
  document.querySelectorAll('.btn-quick-cmd').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cmd = btn.getAttribute('data-cmd');
      if (cmd && currentSelectedServerId) {
        await api.servers.sendCommand(currentSelectedServerId, cmd);
      }
    });
  });

  // Copiar IP local
  if (btnCopyServerIp) {
    btnCopyServerIp.addEventListener('click', () => {
      const text = serverStatIp ? serverStatIp.textContent : 'localhost:25565';
      navigator.clipboard.writeText(text);
      btnCopyServerIp.textContent = window.i18n?.t ? window.i18n.t('servers.ipCopied', '¡Copiado!') : '¡Copiado!';
      setTimeout(() => { btnCopyServerIp.textContent = window.i18n?.t ? window.i18n.t('servers.copyIp', 'Copiar IP') : 'Copiar IP'; }, 2000);
    });
  }

  // Iniciar y Detener Servidor
  if (btnStartServer) {
    btnStartServer.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      btnStartServer.disabled = true;
      if (btnStartServerText) btnStartServerText.textContent = 'Iniciando...';
      try {
        appendServerLog(`[ShubaCore] Lanzando servidor dedicado...`);
        const res = await api.servers.start(currentSelectedServerId);
        if (res.success) {
          updateServerStatusUI('starting');
        }
      } catch (err) {
        alert(`Error al iniciar servidor: ${err.message}`);
        appendServerLog(`[Error al Iniciar] ${err.message}`, true);
        updateServerStatusUI('offline');
      }
    });
  }

  if (btnStopServer) {
    btnStopServer.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      btnStopServer.disabled = true;
      try {
        appendServerLog(`[ShubaCore] Enviando comando "stop" al servidor...`);
        await api.servers.stop(currentSelectedServerId);
      } catch (err) {
        alert(`Error al detener servidor: ${err.message}`);
      }
    });
  }

  // Jugar y Entrar Directo al Servidor Dedicado
  const btnPlayJoinServer = document.getElementById('btn-play-join-server');
  if (btnPlayJoinServer) {
    btnPlayJoinServer.addEventListener('click', async () => {
      const server = localServersCache.find((s) => s.id === currentSelectedServerId);
      if (!server) return;

      const serverPort = server.port || 25565;
      const targetAddress = `localhost:${serverPort}`;

      let targetProfile = currentActiveProfile;
      if (profilesCache && profilesCache.length > 0) {
        const exactMatch = profilesCache.find((p) => p.mcVersion === server.mcVersion && (p.loader || 'vanilla').toLowerCase() === (server.loader || 'vanilla').toLowerCase());
        const versionMatch = profilesCache.find((p) => p.mcVersion === server.mcVersion);
        targetProfile = exactMatch || versionMatch || currentActiveProfile || profilesCache[0];
      }

      if (!targetProfile) {
        alert('No hay instancias de Minecraft disponibles para conectar.');
        return;
      }

      appendLog(`[Servidor] Lanzando instancia "${targetProfile.name}" para unirse directo a ${targetAddress}...`, 'info');
      try {
        btnPlayJoinServer.disabled = true;
        btnPlayJoinServer.textContent = '🎮 Entrando...';
        await api.launcher.launch({
          instancePath: targetProfile.instancePath || null,
          mcVersion: targetProfile.mcVersion,
          loader: targetProfile.loader,
          loaderVersion: targetProfile.loaderVersion,
          memoryMin: inputMinRam?.value?.trim() || '2G',
          memoryMax: inputMaxRam?.value?.trim() || '8G',
          javaSelection: targetProfile.javaSelection || selectGlobalJava?.value || 'auto',
          javaPath: targetProfile.javaPath || inputCustomJava?.value || '',
          quickPlayMultiplayer: targetAddress
        });
      } catch (launchErr) {
        alert(`Error al unirse al servidor: ${launchErr.message}`);
      } finally {
        btnPlayJoinServer.disabled = false;
        btnPlayJoinServer.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>🎮 Jugar y Entrar Directo</span>
        `;
      }
    });
  }

  // Detección y limpieza de crash por mod exclusivo de cliente
  const serverClientModAlert = document.getElementById('server-client-mod-alert');
  const serverClientModErrorText = document.getElementById('server-client-mod-error-text');
  const btnCleanServerClientMods = document.getElementById('btn-clean-server-client-mods');

  if (api?.events?.on) {
    api.events.on('server:client-mod-crash', ({ serverId, errorLine }) => {
      if (currentSelectedServerId === serverId) {
        if (serverClientModAlert) {
          serverClientModAlert.style.display = 'flex';
          if (serverClientModErrorText) {
            serverClientModErrorText.textContent = `Crash detectado: ${errorLine || 'Mod exclusivo de cliente en servidor'}`;
          }
        }
      }
    });
  }

  if (btnCleanServerClientMods) {
    btnCleanServerClientMods.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      btnCleanServerClientMods.disabled = true;
      btnCleanServerClientMods.textContent = 'Limpiando y reiniciando...';
      try {
        const res = await api.servers.cleanClientMods(currentSelectedServerId);
        if (res.success) {
          appendLog(`[ServerModFilter] ${res.removedCount} mods de cliente eliminados con éxito del servidor.`, 'success');
          if (serverClientModAlert) serverClientModAlert.style.display = 'none';
          await loadDedicatedServers();
        } else {
          alert(`Error al limpiar mods: ${res.error || 'Desconocido'}`);
        }
      } catch (err) {
        alert(`Error al limpiar mods: ${err.message}`);
      } finally {
        btnCleanServerClientMods.disabled = false;
        btnCleanServerClientMods.textContent = '🧹 Eliminar Mods de Cliente Detectados y Reiniciar';
      }
    });
  }

  // Abrir carpeta del servidor
  if (btnOpenServerFolder) {
    btnOpenServerFolder.addEventListener('click', async () => {
      if (currentSelectedServerId) await api.servers.openFolder(currentSelectedServerId);
    });
  }

  // Exportar Pack de Servidor para VPS/Hosting
  if (btnExportServerPack) {
    btnExportServerPack.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      const server = localServersCache.find((s) => s.id === currentSelectedServerId);
      const targetPath = await api.servers.selectExportZip(server?.name || 'Servidor');
      if (!targetPath) return;

      btnExportServerPack.disabled = true;
      btnExportServerPack.innerHTML = '<span>Empaquetando...</span>';

      try {
        const res = await api.servers.exportPack(currentSelectedServerId, targetPath);
        if (res.success) {
          alert(`¡Pack de servidor exportado con éxito!\n\nArchivo: ${targetPath}\nTamaño: ${res.sizeFormatted}\n\nListo para subir a tu VPS, Aternos o hosting.`);
          appendLog(`[Server Export] Pack exportado: "${targetPath}" (${res.sizeFormatted})`, 'success');
        }
      } catch (err) {
        alert(`Error al exportar pack de servidor: ${err.message}`);
      } finally {
        btnExportServerPack.disabled = false;
        btnExportServerPack.innerHTML = `
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
          <span>📤 Exportar Pack</span>
        `;
      }
    });
  }

  // Eliminar Servidor
  if (btnDeleteServer) {
    btnDeleteServer.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      const server = localServersCache.find((s) => s.id === currentSelectedServerId);
      if (confirm(`¿Estás seguro de eliminar el servidor "${server?.name}"?\nEsta acción no se puede deshacer.`)) {
        await api.servers.delete(currentSelectedServerId, true);
        appendLog(`[Servers] Servidor "${server?.name}" eliminado.`, 'info');
        currentSelectedServerId = null;
        await loadDedicatedServers();
      }
    });
  }

  // --- EDITOR VISUAL SERVER.PROPERTIES ---
  async function loadServerProperties(id) {
    try {
      const props = await api.servers.getProperties(id);
      const setVal = (elId, val) => {
        const el = document.getElementById(elId);
        if (el) el.value = String(val !== undefined ? val : '');
      };

      setVal('prop-online-mode', props['online-mode'] !== undefined ? props['online-mode'] : 'false');
      setVal('prop-server-port', props['server-port'] || 25565);
      setVal('prop-difficulty', props['difficulty'] || 'normal');
      setVal('prop-gamemode', props['gamemode'] || 'survival');
      setVal('prop-pvp', props['pvp'] !== undefined ? props['pvp'] : 'true');
      setVal('prop-max-players', props['max-players'] || 20);
      setVal('prop-view-distance', props['view-distance'] || 10);
      setVal('prop-simulation-distance', props['simulation-distance'] || 10);
      setVal('prop-motd', props['motd'] || 'Servidor de Minecraft - ShubaCore');
      setVal('prop-white-list', props['white-list'] !== undefined ? props['white-list'] : 'false');
      setVal('prop-command-blocks', props['enable-command-block'] !== undefined ? props['enable-command-block'] : 'true');
    } catch (err) {
      appendLog(`[Properties Error] ${err.message}`, 'error');
    }
  }

  const btnSaveServerProperties = document.getElementById('btn-save-server-properties');
  if (btnSaveServerProperties) {
    btnSaveServerProperties.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;

      const getVal = (elId) => {
        const el = document.getElementById(elId);
        return el ? el.value : '';
      };

      const props = {
        'online-mode': getVal('prop-online-mode') === 'true',
        'server-port': Number(getVal('prop-server-port')) || 25565,
        'difficulty': getVal('prop-difficulty'),
        'gamemode': getVal('prop-gamemode'),
        'pvp': getVal('prop-pvp') === 'true',
        'max-players': Number(getVal('prop-max-players')) || 20,
        'view-distance': Number(getVal('prop-view-distance')) || 10,
        'simulation-distance': Number(getVal('prop-simulation-distance')) || 10,
        'motd': getVal('prop-motd'),
        'white-list': getVal('prop-white-list') === 'true',
        'enable-command-block': getVal('prop-command-blocks') === 'true'
      };

      btnSaveServerProperties.disabled = true;
      btnSaveServerProperties.textContent = 'Guardando...';

      try {
        await api.servers.saveProperties(currentSelectedServerId, props);
        alert('¡server.properties guardado exitosamente!');
        appendLog(`[Servers] Configuración server.properties actualizada.`, 'success');
        if (serverDetailPort) serverDetailPort.textContent = props['server-port'];
        if (serverStatIp) serverStatIp.textContent = `localhost:${props['server-port']}`;
      } catch (err) {
        alert(`Error al guardar propiedades: ${err.message}`);
      } finally {
        btnSaveServerProperties.disabled = false;
        btnSaveServerProperties.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span>💾 Guardar Propiedades</span>
        `;
      }
    });
  }

  // --- MODS DEL SERVIDOR ---
  const serverModsListContainer = document.getElementById('server-mods-list-container');
  const serverInstalledModsBadge = document.getElementById('server-installed-mods-badge');
  const btnOpenServerModsDir = document.getElementById('btn-open-server-mods-dir');

  async function loadServerMods(id) {
    if (!serverModsListContainer) return;
    serverModsListContainer.innerHTML = '<div class="empty-state">Consultando mods del servidor...</div>';

    try {
      const server = localServersCache.find((s) => s.id === id);
      if (!server || !server.serverDir) return;

      // Listar mods instalados mediante la API oficial de mods de ShubaCore
      const mods = await api.mods.listInstalled(server.serverDir).catch(() => []);
      const list = Array.isArray(mods) ? mods : [];

      server.modsCount = list.length;
      if (serverInstalledModsBadge) serverInstalledModsBadge.textContent = `${list.length} mods`;
      if (serverDetailModsCount) serverDetailModsCount.textContent = list.length;

      // Actualizar también el contador en la tarjeta de la barra lateral si existe
      const serverSidebarCard = document.querySelector(`.server-item-card[data-server-id="${id}"] .server-item-meta`);
      if (serverSidebarCard) {
        const parts = serverSidebarCard.textContent.split('·').map(p => p.trim());
        if (parts.length >= 2) {
          parts[parts.length - 1] = `${list.length} mods`;
          serverSidebarCard.textContent = parts.join(' · ');
        }
      }

      if (list.length === 0) {
        serverModsListContainer.innerHTML = `
          <div class="empty-state" style="padding: 28px 16px;">
            <p style="font-size: 14px; margin-bottom: 6px;">No hay mods instalados en este servidor todavía.</p>
            <small style="color: var(--text-dim);">Haz clic en "🔄 Sincronizar desde Instancia Cliente" para copiar todos los mods compatibles automáticamente con filtro anti-crash.</small>
          </div>
        `;
        return;
      }

      serverModsListContainer.innerHTML = '';
      list.forEach((mod) => {
        const card = document.createElement('div');
        card.className = 'pack-card';
        const iconSrc = mod.iconUrl || 'assets/logo.png';
        const modTitle = mod.displayName || mod.name || mod.fileName;
        const modSize = mod.sizeFormatted || mod.formattedSize || '';
        const modVer = mod.versionNumber || mod.version || '';
        let modDesc = (mod.summary || mod.description || '').replace(/\r?\n/g, ' ').trim();
        if (modDesc.length > 85) modDesc = modDesc.substring(0, 82) + '...';

        card.innerHTML = `
          <div class="pack-card-left">
            <img src="${escapeHtml(iconSrc)}" class="pack-card-icon" alt="Mod" onerror="this.src='assets/logo.png'">
            <div class="pack-card-info">
              <div class="pack-card-title-row">
                <span class="pack-card-title">${escapeHtml(modTitle)}</span>
                ${modVer ? `<span class="badge badge-secondary" style="font-size: 10.5px; padding: 1px 6px;">v${escapeHtml(modVer)}</span>` : ''}
              </div>
              ${modDesc ? `<div class="pack-card-desc" title="${escapeHtml(modDesc)}">${escapeHtml(modDesc)}</div>` : ''}
              <div class="pack-card-meta">
                <span>📁 ${escapeHtml(mod.fileName)}</span>
                ${modSize ? `<span>·</span><span>📦 ${escapeHtml(modSize)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="pack-card-actions">
            <button class="btn btn-small btn-danger btn-icon-square btn-del-server-mod" data-filename="${escapeHtml(mod.fileName)}" title="Eliminar mod del servidor">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        card.querySelector('.btn-del-server-mod').addEventListener('click', async (e) => {
          e.stopPropagation();
          const fn = e.currentTarget.getAttribute('data-filename');
          const confirmed = (typeof showConfirmDialog === 'function')
            ? await showConfirmDialog(`¿Eliminar el mod "${fn}" del servidor?`, 'Eliminar Mod')
            : confirm(`¿Eliminar el mod "${fn}" del servidor?`);
          if (confirmed) {
            await api.mods.delete(fn, server.serverDir);
            appendLog(`[Servers] Mod "${fn}" eliminado del servidor.`, 'info');
            await loadServerMods(id);
            if (typeof loadDedicatedServers === 'function') await loadDedicatedServers();
          }
        });

        serverModsListContainer.appendChild(card);
      });
    } catch (err) {
      serverModsListContainer.innerHTML = `<div class="empty-state">Error al cargar mods: ${escapeHtml(err.message)}</div>`;
    }
  }

  if (btnOpenServerModsDir) {
    btnOpenServerModsDir.addEventListener('click', async () => {
      if (currentSelectedServerId) {
        const s = localServersCache.find((x) => x.id === currentSelectedServerId);
        if (s && s.serverDir) {
          if (api.mods?.openFolder) {
            await api.mods.openFolder(s.serverDir);
          } else {
            await api.servers.openFolder(currentSelectedServerId);
          }
        } else {
          await api.servers.openFolder(currentSelectedServerId);
        }
      }
    });
  }

  // --- MODAL: CREAR NUEVO SERVIDOR & IMPORTACIÓN (CRONOLÓGICO: 26.X HASTA 1.0 + SNAPSHOTS) ---
  async function populateServerMcVersions(includeSnapshots = false) {
    if (!selectServerCreateMc || !api.servers?.getMcVersions) return;
    try {
      const snapActive = includeSnapshots || (checkIncludeSnapshotsServer ? checkIncludeSnapshotsServer.checked : false);
      const versions = await api.servers.getMcVersions({ includeSnapshots: snapActive });
      if (Array.isArray(versions) && versions.length > 0) {
        const defaultVer = versions.includes('26.3')
          ? '26.3'
          : (versions.includes('1.21.4') ? '1.21.4' : (versions.includes('1.21.1') ? '1.21.1' : versions[0]));
        const currentVal = selectServerCreateMc.value || defaultVer;
        selectServerCreateMc.innerHTML = '';
        versions.forEach((v) => {
          const isSnapshot = v.includes('snapshot');
          const opt = document.createElement('option');
          opt.value = v;
          opt.textContent = isSnapshot ? `Minecraft ${v} (Snapshot)` : `Minecraft ${v}${v === defaultVer ? ' (Recomendado)' : ''}`;
          if (v === currentVal) opt.selected = true;
          selectServerCreateMc.appendChild(opt);
        });
        if (!selectServerCreateMc.value) {
          selectServerCreateMc.value = defaultVer;
        }
      }
    } catch (_) {}
  }

  if (checkIncludeSnapshotsServer) {
    checkIncludeSnapshotsServer.addEventListener('change', () => {
      populateServerMcVersions(checkIncludeSnapshotsServer.checked);
    });
  }

  function applySelectedInstanceDefaults() {
    if (!checkServerSyncModsOnCreate || !checkServerSyncModsOnCreate.checked) return;
    if (!selectServerSyncInstance) return;
    const opt = selectServerSyncInstance.selectedOptions[0];
    if (!opt) return;
    const mc = opt.dataset.mc;
    const loader = opt.dataset.loader;

    if (mc && selectServerCreateMc) {
      let found = false;
      for (const o of selectServerCreateMc.options) {
        if (o.value === mc) {
          selectServerCreateMc.value = mc;
          found = true;
          break;
        }
      }
      if (!found) {
        const newOpt = document.createElement('option');
        newOpt.value = mc;
        newOpt.textContent = `Minecraft ${mc}`;
        selectServerCreateMc.prepend(newOpt);
        selectServerCreateMc.value = mc;
      }
    }

    if (loader && selectServerCreateLoader) {
      for (const o of selectServerCreateLoader.options) {
        if (o.value.toLowerCase() === loader) {
          selectServerCreateLoader.value = o.value;
          break;
        }
      }
    }
  }

  if (selectServerSyncInstance) {
    selectServerSyncInstance.addEventListener('change', () => {
      if (checkServerSyncModsOnCreate && checkServerSyncModsOnCreate.checked) {
        applySelectedInstanceDefaults();
      }
    });
  }

  if (checkServerSyncModsOnCreate) {
    checkServerSyncModsOnCreate.addEventListener('change', () => {
      if (checkServerSyncModsOnCreate.checked) {
        applySelectedInstanceDefaults();
      }
    });
  }

  if (selectServerCreateRam) {
    selectServerCreateRam.addEventListener('change', () => {
      if (boxServerCustomRam) {
        boxServerCustomRam.style.display = selectServerCreateRam.value === 'custom' ? 'block' : 'none';
      }
    });
  }

  async function populateInstancesDropdown(selectElement) {
    if (!selectElement) return;
    try {
      const res = await api.profiles.getAll();
      const list = Array.isArray(res) ? res : (res?.profiles || []);
      selectElement.innerHTML = '';
      if (list.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'No hay instancias creadas aún';
        selectElement.appendChild(opt);
        return;
      }
      list.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.instancePath;
        const loader = (p.loader || 'vanilla').toLowerCase();
        const mc = p.gameVersion || p.mcVersion || '1.21.1';
        const modsCount = Array.isArray(p.mods) ? p.mods.length : (p.modsCount || 0);
        opt.dataset.mc = mc;
        opt.dataset.loader = loader;
        opt.textContent = `${p.name} (${loader.toUpperCase()} ${mc}) — ${modsCount} mods`;
        selectElement.appendChild(opt);
      });

      if (selectElement === selectServerSyncInstance && checkServerSyncModsOnCreate?.checked) {
        applySelectedInstanceDefaults();
      }
    } catch (_) {}
  }

  async function handleImportServer() {
    try {
      const res = await api.servers.importDialog();
      if (res && !res.canceled) {
        if (res.success) {
          appendLog(`[Servers] Servidor importado exitosamente: "${res.server.name}" (${(res.server.loader || 'vanilla').toUpperCase()} ${res.server.mcVersion})`, 'success');
          await loadDedicatedServers();
          if (res.server?.id) selectDedicatedServer(res.server.id);
        } else if (res.error) {
          alert(`Error al importar servidor: ${res.error}`);
        }
      }
    } catch (err) {
      alert(`Error al importar servidor: ${err.message}`);
    }
  }

  if (btnImportServer) btnImportServer.addEventListener('click', handleImportServer);
  if (btnEmptyImportServer) btnEmptyImportServer.addEventListener('click', handleImportServer);

  if (btnOpenCreateServerModal) {
    btnOpenCreateServerModal.addEventListener('click', async () => {
      if (modalCreateServer) {
        modalCreateServer.classList.add('active');
        modalCreateServer.style.setProperty('display', 'flex', 'important');
      }
      await populateServerMcVersions();
      await populateInstancesDropdown(selectServerSyncInstance);
    });
  }

  if (btnEmptyCreateServer) {
    btnEmptyCreateServer.addEventListener('click', async () => {
      if (modalCreateServer) {
        modalCreateServer.classList.add('active');
        modalCreateServer.style.setProperty('display', 'flex', 'important');
      }
      await populateServerMcVersions();
      await populateInstancesDropdown(selectServerSyncInstance);
    });
  }

  if (btnCloseCreateServerModal) btnCloseCreateServerModal.addEventListener('click', () => {
    if (modalCreateServer) {
      modalCreateServer.classList.remove('active');
      modalCreateServer.style.setProperty('display', 'none', 'important');
    }
  });
  if (btnCancelCreateServer) btnCancelCreateServer.addEventListener('click', () => {
    if (modalCreateServer) {
      modalCreateServer.classList.remove('active');
      modalCreateServer.style.setProperty('display', 'none', 'important');
    }
  });

  if (btnSubmitCreateServer) {
    btnSubmitCreateServer.addEventListener('click', async () => {
      const name = inputServerCreateName ? inputServerCreateName.value.trim() : 'Mi Servidor';
      const mcVersion = selectServerCreateMc ? selectServerCreateMc.value : '1.21.1';
      const loader = selectServerCreateLoader ? selectServerCreateLoader.value : 'neoforge';
      let ram = selectServerCreateRam ? selectServerCreateRam.value : '6G';
      if (ram === 'custom') {
        const customVal = inputServerCustomRam ? parseFloat(inputServerCustomRam.value) : 7;
        ram = `${customVal || 6}G`;
      }
      const port = inputServerCreatePort ? Number(inputServerCreatePort.value) || 25565 : 25565;
      const syncMods = Boolean(checkServerSyncModsOnCreate && checkServerSyncModsOnCreate.checked);
      const sourceInstancePath = selectServerSyncInstance ? selectServerSyncInstance.value : null;

      btnSubmitCreateServer.disabled = true;
      if (btnCancelCreateServer) btnCancelCreateServer.disabled = true;
      if (serverInstallProgressBox) serverInstallProgressBox.style.display = 'block';

      try {
        const res = await api.servers.create({
          name,
          mcVersion,
          loader,
          ram,
          port,
          syncMods,
          sourceInstancePath
        });

        if (res.success) {
          appendLog(`[Servers] ¡Servidor "${name}" creado exitosamente!`, 'success');
          if (res.server?.syncStats) {
            appendLog(`[ServerModFilter] Sincronizados ${res.server.syncStats.totalCopied} mods al servidor (${res.server.syncStats.totalSkipped} mods exclusivos de cliente omitidos).`, 'info');
          }
          if (modalCreateServer) {
            modalCreateServer.classList.remove('active');
            modalCreateServer.style.setProperty('display', 'none', 'important');
          }
          await loadDedicatedServers();
          if (res.server?.id) selectDedicatedServer(res.server.id);
        } else {
          throw new Error(res.error || 'Error desconocido al crear servidor.');
        }
      } catch (err) {
        alert(`Error al crear servidor: ${err.message}`);
        appendLog(`[Server Error] ${err.message}`, 'error');
      } finally {
        btnSubmitCreateServer.disabled = false;
        if (btnCancelCreateServer) btnCancelCreateServer.disabled = false;
        if (serverInstallProgressBox) serverInstallProgressBox.style.display = 'none';
      }
    });
  }

  // --- MODAL: SINCRONIZAR MODS DESDE INSTANCIA CLIENTE ---
  async function openSyncServerModal() {
    if (!currentSelectedServerId || !modalSyncServerMods) return;
    modalSyncServerMods.classList.add('active');
    modalSyncServerMods.style.setProperty('display', 'flex', 'important');
    if (syncServerResultBox) syncServerResultBox.style.display = 'none';
    await populateInstancesDropdown(selectSyncSourceInstance);
  }

  const btnSyncServerMods = document.getElementById('btn-sync-server-mods');
  if (btnSyncServerMods) btnSyncServerMods.addEventListener('click', openSyncServerModal);
  if (btnSyncServerModsTop) btnSyncServerModsTop.addEventListener('click', openSyncServerModal);

  if (btnCloseSyncServerModal) btnCloseSyncServerModal.addEventListener('click', () => {
    if (modalSyncServerMods) {
      modalSyncServerMods.classList.remove('active');
      modalSyncServerMods.style.setProperty('display', 'none', 'important');
    }
  });
  if (btnCancelSyncServer) btnCancelSyncServer.addEventListener('click', () => {
    if (modalSyncServerMods) {
      modalSyncServerMods.classList.remove('active');
      modalSyncServerMods.style.setProperty('display', 'none', 'important');
    }
  });

  if (btnExecuteSyncServer) {
    btnExecuteSyncServer.addEventListener('click', async () => {
      if (!currentSelectedServerId) return;
      const instancePath = selectSyncSourceInstance ? selectSyncSourceInstance.value : null;
      if (!instancePath) {
        alert('Por favor selecciona una instancia cliente de origen.');
        return;
      }
      const copyConfigs = checkSyncCopyConfigs ? checkSyncCopyConfigs.checked : true;

      btnExecuteSyncServer.disabled = true;
      if (btnExecuteSyncServerText) btnExecuteSyncServerText.textContent = 'Sincronizando...';

      try {
        const res = await api.servers.syncMods(currentSelectedServerId, instancePath, copyConfigs);
        if (res.success) {
          const msg = `⚡ ¡Sincronización completada! ${res.totalCopied} mods copiados al servidor (${res.totalSkipped} mods exclusivos de cliente omitidos automáticamente para evitar crasheos).`;
          if (syncServerResultBox) syncServerResultBox.style.display = 'block';
          if (syncServerResultText) syncServerResultText.innerHTML = `<span style="color: #34d399;">${escapeHtml(msg)}</span>`;
          appendLog(`[ServerModFilter] ${msg}`, 'success');
          await loadDedicatedServers();
          await loadServerMods(currentSelectedServerId);
          setTimeout(() => {
            if (modalSyncServerMods) {
              modalSyncServerMods.classList.remove('active');
              modalSyncServerMods.style.setProperty('display', 'none', 'important');
            }
          }, 1800);
        }
      } catch (err) {
        alert(`Error al sincronizar mods: ${err.message}`);
        appendLog(`[Sync Error] ${err.message}`, 'error');
      } finally {
        btnExecuteSyncServer.disabled = false;
        if (btnExecuteSyncServerText) btnExecuteSyncServerText.textContent = 'Iniciar Sincronización';
      }
    });
  }

  if (btnRefreshServersList) {
    btnRefreshServersList.addEventListener('click', () => loadDedicatedServers());
  }

  // --- LISTENERS DE EVENTOS EN TIEMPO REAL DEL SERVIDOR ---
  api.events.on('server:log', ({ serverId, line, isError }) => {
    if (serverId === currentSelectedServerId) {
      appendServerLog(line, isError);
    }
  });

  api.events.on('server:status', ({ serverId, status }) => {
    const s = localServersCache.find((x) => x.id === serverId);
    if (s) s.status = status;
    renderServersList();

    if (serverId === currentSelectedServerId) {
      updateServerStatusUI(status);
    }
  });

  api.events.on('server:players', ({ serverId, players }) => {
    const s = localServersCache.find((x) => x.id === serverId);
    if (s) s.players = players;

    if (serverId === currentSelectedServerId) {
      updateServerPlayersUI(players);
    }
  });

  api.events.on('server:stats', ({ serverId, memoryMb, cpuPercent, uptime }) => {
    if (serverId === currentSelectedServerId) {
      if (serverStatRam) serverStatRam.textContent = `${memoryMb} MB`;
      if (serverStatCpu) serverStatCpu.textContent = `${cpuPercent}%`;
    }
  });

  api.events.on('server:install-progress', ({ serverId, message, percent }) => {
    if (serverInstallProgressFill && percent !== undefined) {
      serverInstallProgressFill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
    }
    if (serverInstallProgressText && message) {
      serverInstallProgressText.textContent = message;
    }
  });

  // =======================================================
  // RED SOCIAL & AMIGOS SHUBACORE (SUPABASE)
  // =======================================================
  const viewFriends = document.getElementById('view-friends');
  const tabViewFriends = document.getElementById('tab-view-friends');
  const friendsBadgeCount = document.getElementById('friends-badge-count');
  const friendsGuestBanner = document.getElementById('friends-guest-banner');
  const btnOpenAccountFromFriends = document.getElementById('btn-open-account-from-friends');
  const friendsLoggedContainer = document.getElementById('friends-logged-container');
  const inputSearchAddFriend = document.getElementById('input-search-add-friend');
  const btnSendFriendRequest = document.getElementById('btn-send-friend-request');
  const friendAddFeedback = document.getElementById('friend-add-feedback');
  const btnRefreshFriends = document.getElementById('btn-refresh-friends');
  const tabSocialFriends = document.getElementById('tab-social-friends');
  const tabSocialPending = document.getElementById('tab-social-pending');
  const friendsCountPill = document.getElementById('friends-count-pill');
  const pendingCountPill = document.getElementById('pending-count-pill');
  const panelSocialFriends = document.getElementById('panel-social-friends');
  const panelSocialPending = document.getElementById('panel-social-pending');
  const panelSocialChat = document.getElementById('panel-social-chat');
  const friendsListContainer = document.getElementById('friends-list-container');
  const friendsEmptyState = document.getElementById('friends-empty-state');
  const incomingRequestsContainer = document.getElementById('incoming-requests-container');
  const incomingEmpty = document.getElementById('incoming-empty');
  const outgoingRequestsContainer = document.getElementById('outgoing-requests-container');
  const outgoingEmpty = document.getElementById('outgoing-empty');

  // Elementos del Buscador de Perfiles e Invitaciones
  const btnSearchUserProfile = document.getElementById('btn-search-user-profile');
  const friendSearchResults = document.getElementById('friend-search-results');
  const tabSocialCommunity = document.getElementById('tab-social-community');
  const communityCountPill = document.getElementById('community-count-pill');
  const panelSocialCommunity = document.getElementById('panel-social-community');
  const communityUsersContainer = document.getElementById('community-users-container');
  const communityEmptyState = document.getElementById('community-empty-state');
  const btnRefreshCommunity = document.getElementById('btn-refresh-community');
  const tabSocialInvites = document.getElementById('tab-social-invites');
  const tabSocialProfile = document.getElementById('tab-social-profile');
  const invitesCountPill = document.getElementById('invites-count-pill');
  const panelSocialInvites = document.getElementById('panel-social-invites');
  const panelSocialProfile = document.getElementById('panel-social-profile');
  const btnRefreshInvites = document.getElementById('btn-refresh-invites');
  const gameInvitesContainer = document.getElementById('game-invites-container');
  const gameInvitesEmpty = document.getElementById('game-invites-empty');

  // Elementos de Mi Perfil Social
  const myProfileAvatarCanvas = document.getElementById('my-profile-avatar-canvas');
  const myProfileNameTitle = document.getElementById('my-profile-name-title');
  const myProfileBadge = document.getElementById('my-profile-badge');
  const myProfileUsernameTag = document.getElementById('my-profile-username-tag');
  const myProfileCreatedDate = document.getElementById('my-profile-created-date');
  const myProfilePlaytimeBadge = document.getElementById('my-profile-playtime-badge');
  const inputProfileDisplayName = document.getElementById('input-profile-display-name');
  const selectProfileModloader = document.getElementById('select-profile-modloader');
  const selectProfilePlaystyle = document.getElementById('select-profile-playstyle');
  const inputProfileBio = document.getElementById('input-profile-bio');
  const btnSaveSocialProfile = document.getElementById('btn-save-social-profile');
  const profileSaveFeedback = document.getElementById('profile-save-feedback');

  // Modal de Perfil de Usuario
  const modalUserProfile = document.getElementById('modal-user-profile');
  const userProfileModalBody = document.getElementById('user-profile-modal-body');
  const btnCloseUserProfileModal = document.getElementById('btn-close-user-profile-modal');

  // Elementos del Chat Directo
  const btnChatBack = document.getElementById('btn-chat-back');
  const btnChatClose = document.getElementById('btn-chat-close');
  const chatFriendAvatar = document.getElementById('chat-friend-avatar');
  const chatFriendPresenceDot = document.getElementById('chat-friend-presence-dot');
  const chatFriendName = document.getElementById('chat-friend-name');
  const chatFriendTypeBadge = document.getElementById('chat-friend-type-badge');
  const chatFriendStatus = document.getElementById('chat-friend-status');
  const btnChatInviteGame = document.getElementById('btn-chat-invite-game');
  const chatMessagesContainer = document.getElementById('chat-messages-container');
  const inputChatMessage = document.getElementById('input-chat-message');
  const btnSendChatMessage = document.getElementById('btn-send-chat-message');

  let activeChatFriend = null;
  let cachedFriendsList = [];
  let unreadChatCounts = {};
  const notifiedHostServers = new Set();

  let currentSocialSubtab = 'friends';

  function formatPlayTime(seconds) {
    const total = Number(seconds) || 0;
    if (total <= 0) return '0 min';
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes} min`;
  }

  function formatCreationDate(dateStr) {
    const isEn = window.i18n?.getLanguage() === 'en';
    if (!dateStr) return isEn ? 'Recent' : 'Reciente';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(isEn ? 'en-US' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (_) {
      return String(dateStr).split('T')[0] || (isEn ? 'Recent' : 'Reciente');
    }
  }

  function switchSocialSubtab(tab) {
    currentSocialSubtab = tab;
    if (panelSocialChat) panelSocialChat.style.display = 'none';

    [tabSocialFriends, tabSocialCommunity, tabSocialPending, tabSocialInvites, tabSocialProfile].forEach(t => t?.classList?.remove('active'));
    [panelSocialFriends, panelSocialCommunity, panelSocialPending, panelSocialInvites, panelSocialProfile].forEach(p => { if (p) p.style.display = 'none'; });

    if (api.discord && api.discord.updateView) {
      try { api.discord.updateView(tab === 'community' ? 'community' : 'social'); } catch (_) {}
    }

    if (tab === 'community') {
      if (tabSocialCommunity) tabSocialCommunity.classList.add('active');
      if (panelSocialCommunity) panelSocialCommunity.style.display = 'flex';
      loadCommunityUsers();
    } else if (tab === 'pending') {
      if (tabSocialPending) tabSocialPending.classList.add('active');
      if (panelSocialPending) panelSocialPending.style.display = 'flex';
      api.friends.getPending().then(renderPendingRequests).catch(() => {});
    } else if (tab === 'invites') {
      if (tabSocialInvites) tabSocialInvites.classList.add('active');
      if (panelSocialInvites) panelSocialInvites.style.display = 'flex';
      api.friends.getGameInvites().then(renderGameInvites).catch(() => {});
    } else if (tab === 'profile') {
      if (tabSocialProfile) tabSocialProfile.classList.add('active');
      if (panelSocialProfile) panelSocialProfile.style.display = 'flex';
      loadMySocialProfile();
    } else {
      if (tabSocialFriends) tabSocialFriends.classList.add('active');
      if (panelSocialFriends) panelSocialFriends.style.display = 'flex';
      loadFriendsView();
    }
  }

  if (tabSocialFriends) tabSocialFriends.addEventListener('click', () => switchSocialSubtab('friends'));
  if (tabSocialCommunity) tabSocialCommunity.addEventListener('click', () => switchSocialSubtab('community'));
  if (tabSocialPending) tabSocialPending.addEventListener('click', () => switchSocialSubtab('pending'));
  if (tabSocialInvites) tabSocialInvites.addEventListener('click', () => switchSocialSubtab('invites'));
  if (tabSocialProfile) tabSocialProfile.addEventListener('click', () => switchSocialSubtab('profile'));
  if (btnRefreshCommunity) btnRefreshCommunity.addEventListener('click', () => loadCommunityUsers());

  if (btnRefreshInvites) {
    btnRefreshInvites.addEventListener('click', () => {
      api.friends.getGameInvites().then(renderGameInvites).catch(() => {});
    });
  }

  if (btnOpenAccountFromFriends) {
    btnOpenAccountFromFriends.addEventListener('click', () => {
      if (accountStatus) accountStatus.click();
    });
  }

  if (btnRefreshFriends) {
    btnRefreshFriends.addEventListener('click', () => {
      loadFriendsView();
    });
  }

  async function loadFriendsView() {
    try {
      // Limpiar inmediatamente listas y estados para evitar mezclar solicitudes entre cuentas
      if (friendsListContainer) friendsListContainer.innerHTML = '';
      if (incomingRequestsContainer) incomingRequestsContainer.innerHTML = '';
      if (outgoingRequestsContainer) outgoingRequestsContainer.innerHTML = '';
      if (gameInvitesContainer) gameInvitesContainer.innerHTML = '';
      if (friendsCountPill) friendsCountPill.textContent = '0';
      if (pendingCountPill) pendingCountPill.textContent = '0';
      if (invitesCountPill) invitesCountPill.style.display = 'none';
      if (friendsBadgeCount) friendsBadgeCount.style.display = 'none';

      const sess = await api.auth.getSavedSession().catch(() => null);
      const shubaAcc = sess?.shubacoreAccount || await api.auth.getShubaCoreAccount().catch(() => null);

      if (!shubaAcc || !shubaAcc.id) {
        if (friendsGuestBanner) friendsGuestBanner.style.display = 'block';
        if (friendsLoggedContainer) friendsLoggedContainer.style.display = 'none';
        return;
      }

      if (friendsGuestBanner) friendsGuestBanner.style.display = 'none';
      if (friendsLoggedContainer) friendsLoggedContainer.style.display = 'flex';

      // Garantizar que la suscripción a eventos en tiempo real esté activa para este usuario
      api.friends.startRealtime().catch(() => {});

      const [friends, pending, unread, invites] = await Promise.all([
        api.friends.getList().catch(() => []),
        api.friends.getPending().catch(() => ({ incoming: [], outgoing: [] })),
        api.chat.getUnreadCount().catch(() => ({})),
        api.friends.getGameInvites().catch(() => [])
      ]);

      cachedFriendsList = Array.isArray(friends) ? friends : [];
      unreadChatCounts = unread || {};

      const incomingCount = pending?.incoming?.length || 0;
      const outgoingCount = pending?.outgoing?.length || 0;
      const totalPending = incomingCount + outgoingCount;
      const pendingInvitesCount = (invites || []).length;

      if (friendsCountPill) friendsCountPill.textContent = String(friends.length);
      if (pendingCountPill) pendingCountPill.textContent = String(totalPending);
      if (invitesCountPill) {
        invitesCountPill.textContent = String(pendingInvitesCount);
        invitesCountPill.style.display = pendingInvitesCount > 0 ? 'inline-block' : 'none';
      }

      updateChatBadges(incomingCount + pendingInvitesCount);

      if (!activeChatFriend) {
        renderFriendsList(friends);
      }
      renderPendingRequests(pending);
      renderGameInvites(invites);
    } catch (err) {
      console.warn('[loadFriendsView] Error:', err);
    }
  }

  function updateChatBadges(incomingCount = 0) {
    let totalUnread = 0;
    Object.values(unreadChatCounts || {}).forEach((c) => { totalUnread += (Number(c) || 0); });
    const totalBadge = incomingCount + totalUnread;
    if (friendsBadgeCount) {
      if (totalBadge > 0) {
        friendsBadgeCount.textContent = String(totalBadge);
        friendsBadgeCount.style.display = 'inline-block';
      } else {
        friendsBadgeCount.style.display = 'none';
      }
    }
  }

  async function launchJoinGame(serverAddress, gameInfo = {}) {
    if (!serverAddress) return;

    if (btnLaunch && btnLaunch.disabled) {
      alert('Ya hay un lanzamiento en curso o una partida activa.');
      return;
    }

    appendLog('===========================================================', 'info');
    appendLog(`[ShubaCore Social] 🚀 Unirse a la partida (${gameInfo.worldName || 'Mundo ShubaHost'})...`, 'info');

    try {
      const res = await (api.profiles.getAll ? api.profiles.getAll() : (api.profiles.list ? api.profiles.list() : [])).catch(() => ({ profiles: [] }));
      const allProfiles = Array.isArray(res) ? res : (res?.profiles || []);
      if (gameInfo.mc && Array.isArray(allProfiles) && allProfiles.length > 0) {
        const exactMatch = allProfiles.find(p => (p.mcVersion === gameInfo.mc || p.gameVersion === gameInfo.mc) && (!gameInfo.loader || (p.loader || '').toLowerCase() === (gameInfo.loader || '').toLowerCase()));
        const mcMatch = allProfiles.find(p => p.mcVersion === gameInfo.mc || p.gameVersion === gameInfo.mc);
        const bestProfile = exactMatch || mcMatch;
        if (bestProfile && bestProfile.id !== currentActiveProfile?.id) {
          appendLog(`[ShubaCore Social] Cambiando automáticamente al perfil compatible "${bestProfile.name}" (${bestProfile.mcVersion || bestProfile.gameVersion})...`, 'info');
          await api.profiles.setActive(bestProfile.id);
          currentActiveProfile = bestProfile;
          if (typeof loadProfiles === 'function') await loadProfiles().catch(() => {});
        }
      }

      if (!currentActiveProfile) {
        const activeRes = await api.profiles.getActive().catch(() => null);
        if (activeRes) currentActiveProfile = activeRes;
      }

      if (btnLaunch) btnLaunch.disabled = true;
      if (btnLaunchText) btnLaunchText.textContent = window.i18n?.t ? window.i18n.t('launch.connecting', 'CONECTANDO...') : 'CONECTANDO...';
      if (launchBadge) {
        launchBadge.textContent = 'Unirse';
        launchBadge.className = 'badge badge-launching';
      }

      if (dockLaunchProgress) dockLaunchProgress.style.display = 'flex';
      if (progressBar) progressBar.style.width = '20%';
      if (progressTaskLabel) progressTaskLabel.textContent = `Conectando con la partida...`;
      if (progressPercentLabel) progressPercentLabel.textContent = '20%';

      const launchRes = await api.launcher.launch({
        instancePath: currentActiveProfile?.instancePath || null,
        mcVersion: currentActiveProfile?.mcVersion || currentActiveProfile?.gameVersion || gameInfo.mc || '26.3',
        loader: currentActiveProfile?.loader || gameInfo.loader || 'fabric',
        loaderVersion: currentActiveProfile?.loaderVersion || '',
        memoryMin: inputMinRam?.value?.trim() || '2G',
        memoryMax: inputMaxRam?.value?.trim() || '8G',
        javaSelection: currentActiveProfile?.javaSelection || selectGlobalJava?.value || 'auto',
        javaPath: currentActiveProfile?.javaPath || inputCustomJava?.value || '',
        quickPlayMultiplayer: serverAddress
      });

      if (!launchRes.success) {
        throw new Error(launchRes.error || 'Fallo al iniciar Minecraft.');
      }
      appendLog(`[ShubaCore Social] ¡Minecraft iniciado con éxito! Conexión directa establecida.`, 'success');
    } catch (err) {
      appendLog(`[ShubaCore Social Error] No se pudo unir a la partida: ${err.message}`, 'error');
      alert(`No se pudo conectar a la partida: ${err.message}`);
      if (launchBadge) {
        launchBadge.textContent = 'Error';
        launchBadge.className = 'badge badge-idle';
      }
      if (dockLaunchProgress) dockLaunchProgress.style.display = 'none';
      if (typeof updateLaunchUIState === 'function') updateLaunchUIState(activeSessionsCount);
    }
  }

  function renderFriendsList(friends) {
    if (!friendsListContainer) return;
    friendsListContainer.innerHTML = '';

    if (!Array.isArray(friends) || friends.length === 0) {
      if (friendsEmptyState) friendsEmptyState.style.display = 'block';
      return;
    }

    if (friendsEmptyState) friendsEmptyState.style.display = 'none';

    friends.forEach((friend) => {
      const card = document.createElement('div');
      card.className = 'friend-card';

      let isRecent = true;
      if (friend.lastSeen) {
        const diffMs = Date.now() - new Date(friend.lastSeen).getTime();
        if (diffMs > 3 * 60 * 1000) {
          isRecent = false;
        }
      }
      const hasActiveGame = Boolean(friend.currentGame && friend.currentGame.server);
      const isPlaying = friend.status === 'playing' && hasActiveGame && isRecent;
      const isOnline = (isPlaying || friend.status === 'online') && isRecent;
      const statusClass = isPlaying ? 'playing' : (isOnline ? 'online' : 'offline');
      const statusText = isPlaying
        ? (window.i18n?.t ? window.i18n.t('social.playingStatus', 'Jugando a Minecraft') : 'Jugando a Minecraft')
        : (isOnline
            ? (window.i18n?.t ? window.i18n.t('social.online', 'En línea') : 'En línea')
            : (window.i18n?.t ? window.i18n.t('social.offline', 'Desconectado') : 'Desconectado'));

      const isPrem = friend.accountType === 'premium' || Boolean(friend.msGamertag);

      const unreadCount = unreadChatCounts[friend.friendId] || 0;

      card.innerHTML = `
        <div class="friend-header">
          <div class="friend-avatar-wrap">
            <canvas class="friend-avatar-canvas" width="44" height="44"></canvas>
          </div>
          <div class="friend-info">
            <div class="friend-top-row">
              <span class="friend-name">${escapeHtml(friend.displayName || friend.username)}</span>
              ${isPrem ? '<span class="badge badge-success" style="font-size: 9.5px; padding: 1px 5px;">PREMIUM</span>' : '<span class="badge badge-offline" style="font-size: 9.5px; padding: 1px 5px;">SHUBA</span>'}
            </div>
            <span class="friend-user-handle">@${escapeHtml(friend.username)}</span>
            <div class="status-pill">
              <span class="status-dot-circle ${statusClass}"></span>
              <span style="color: ${isPlaying ? '#a78bfa' : (isOnline ? '#10b981' : 'var(--text-dim)')};">${statusText}</span>
            </div>
            ${friend.bio ? `<p class="friend-bio" title="${escapeHtml(friend.bio)}">"${escapeHtml(friend.bio)}"</p>` : ''}
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px;">
              <span class="badge" style="font-size: 10px; background: rgba(255,255,255,0.06); color: var(--text-secondary);" title="Tiempo total jugado">⏱ ${formatPlayTime(friend.playTimeSeconds)}</span>
              <span class="badge" style="font-size: 10px; background: rgba(16, 185, 129, 0.15); color: #10b981;" title="Modloader favorito">${escapeHtml(friend.favoriteModloader || 'Fabric')}</span>
              ${friend.playStyle ? `<span class="badge" style="font-size: 10px; background: rgba(139, 92, 246, 0.15); color: #c4b5fd;" title="Estilo de juego">${escapeHtml(friend.playStyle)}</span>` : ''}
            </div>
          </div>
          <button class="btn btn-secondary btn-small btn-remove-friend" data-id="${friend.friendId}" data-name="${escapeHtml(friend.username)}" title="Eliminar de amigos" style="padding: 4px 8px; opacity: 0.6;">
            ✕
          </button>
        </div>
        <div class="friend-card-actions" style="display: flex; gap: 6px; margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.06); flex-wrap: wrap;">
          <button class="btn btn-secondary btn-small btn-open-friend-chat" data-id="${friend.friendId}" style="flex: 1; min-width: 65px; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 10px; font-size: 12px; border-radius: 6px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <span>${window.i18n?.t ? window.i18n.t('social.chatBtn', 'Chat') : 'Chat'}</span>
            ${unreadCount > 0 ? `<span class="badge" style="background: #ef4444; color: #fff; font-size: 10px; padding: 1px 6px; border-radius: 10px; font-weight: bold; margin-left: 2px;">${unreadCount}</span>` : ''}
          </button>
          <button class="btn btn-secondary btn-small btn-view-profile" data-id="${friend.friendId}" style="padding: 6px 10px; font-size: 12px; border-radius: 6px;" title="Ver perfil detallado">
            <span>${window.i18n?.t ? window.i18n.t('social.profileBtn', 'Perfil') : 'Perfil'}</span>
          </button>
          <button class="btn btn-primary btn-small btn-invite-game" data-id="${friend.friendId}" style="padding: 6px 12px; font-size: 12px; border-radius: 6px;" title="Invitar a tu partida abierta con ShubaHost">
            <span>${window.i18n?.t ? window.i18n.t('social.inviteBtn', '🎮 Invitar') : '🎮 Invitar'}</span>
          </button>
        </div>
      `;

      if (isPlaying && friend.currentGame && friend.currentGame.server) {
        const gameDiv = document.createElement('div');
        gameDiv.className = 'friend-game-badge';
        gameDiv.innerHTML = `
          <div style="display: flex; flex-direction: column; gap: 2px;">
            <strong style="color: #fff;">${escapeHtml(friend.currentGame.worldName || 'Mundo LAN')}</strong>
            <span style="font-size: 10.5px; opacity: 0.85;">MC ${escapeHtml(friend.currentGame.mc || '')} · ${escapeHtml(friend.currentGame.loader || '')}</span>
          </div>
          <button class="btn btn-primary btn-small btn-join-game" data-server="${escapeHtml(friend.currentGame.server)}">
            <span>${window.i18n?.t ? window.i18n.t('social.joinBtn', '🚀 Unirse') : '🚀 Unirse'}</span>
          </button>
        `;
        const btnJoin = gameDiv.querySelector('.btn-join-game');
        if (btnJoin) {
          btnJoin.addEventListener('click', async () => {
            btnJoin.disabled = true;
            try {
              await launchJoinGame(friend.currentGame.server, friend.currentGame);
            } finally {
              btnJoin.disabled = false;
            }
          });
        }
        card.appendChild(gameDiv);
      }

      const canvas = card.querySelector('.friend-avatar-canvas');
      const skinUrl = friend.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(friend.username)}`;
      if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

      const btnRemove = card.querySelector('.btn-remove-friend');
      if (btnRemove) {
        btnRemove.addEventListener('click', async () => {
          if (!confirm(`¿Eliminar a @${friend.username} de tus amigos?`)) return;
          try {
            await api.friends.remove(friend.friendId);
            appendLog(`[Social] Amistad con @${friend.username} eliminada.`, 'info');
            loadFriendsView();
          } catch (err) {
            alert('Error al eliminar: ' + err.message);
          }
        });
      }

      const btnChat = card.querySelector('.btn-open-friend-chat');
      if (btnChat) {
        btnChat.addEventListener('click', (e) => {
          e.stopPropagation();
          openFriendChat(friend);
        });
      }

      const btnViewProf = card.querySelector('.btn-view-profile');
      if (btnViewProf) {
        btnViewProf.addEventListener('click', (e) => {
          e.stopPropagation();
          openUserProfileModal(friend);
        });
      }

      const btnInvite = card.querySelector('.btn-invite-game');
      if (btnInvite) {
        btnInvite.addEventListener('click', async (e) => {
          e.stopPropagation();
          btnInvite.disabled = true;
          try {
            const res = await api.friends.createGameInvite({ guestId: friend.friendId });
            if (res && res.success) {
              btnInvite.textContent = '✔ Invitado';
              appendLog(`[ShubaCore Social] ¡Invitación enviada a @${friend.username}!`, 'success');
              setTimeout(() => {
                if (btnInvite) {
                  btnInvite.textContent = '🎮 Invitar';
                  btnInvite.disabled = false;
                }
              }, 3000);
            } else {
              alert(res?.error || 'Para invitar a tu amigo a jugar, abre tu mundo LAN con ShubaHost in-game o inicia tu partida.');
              btnInvite.disabled = false;
            }
          } catch (err) {
            alert('Error al enviar invitación: ' + err.message);
            btnInvite.disabled = false;
          }
        });
      }

      friendsListContainer.appendChild(card);
    });
  }

  let cachedCommunityUsers = [];
  let cachedPendingRequests = { incoming: [], outgoing: [] };
  const inputSearchCommunity = document.getElementById('input-search-community');

  async function loadCommunityUsers(isSilent = false) {
    if (!communityUsersContainer) return;
    if (!isSilent) {
      communityUsersContainer.innerHTML = '<div style="padding: 24px; color: var(--text-dim); text-align: center; grid-column: 1 / -1;">Cargando jugadores registrados...</div>';
    }
    if (communityEmptyState) communityEmptyState.style.display = 'none';

    try {
      const [users, pending] = await Promise.all([
        api.friends.getCommunityUsers().catch(() => []),
        api.friends.getPending().catch(() => ({ incoming: [], outgoing: [] }))
      ]);
      cachedCommunityUsers = Array.isArray(users) ? users : [];
      cachedPendingRequests = pending || { incoming: [], outgoing: [] };

      if (communityCountPill) {
        communityCountPill.textContent = String(cachedCommunityUsers.length);
      }
      filterAndRenderCommunityUsers();
    } catch (err) {
      if (!isSilent) {
        communityUsersContainer.innerHTML = `<div style="padding: 24px; color: #ef4444; text-align: center; grid-column: 1 / -1;">Error al cargar comunidad: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  function filterAndRenderCommunityUsers() {
    const query = inputSearchCommunity?.value?.trim().toLowerCase() || '';
    const filtered = query
      ? cachedCommunityUsers.filter(u =>
          (u.username && u.username.toLowerCase().includes(query)) ||
          (u.displayName && u.displayName.toLowerCase().includes(query))
        )
      : cachedCommunityUsers;

    renderCommunityUsers(filtered);
  }

  if (inputSearchCommunity) {
    inputSearchCommunity.addEventListener('input', () => {
      filterAndRenderCommunityUsers();
    });
  }

  function renderCommunityUsers(users) {
    if (!communityUsersContainer) return;
    communityUsersContainer.innerHTML = '';
    if (!Array.isArray(users) || users.length === 0) {
      if (communityEmptyState) communityEmptyState.style.display = 'block';
      return;
    }
    if (communityEmptyState) communityEmptyState.style.display = 'none';

    const outgoingUsernames = new Set((cachedPendingRequests?.outgoing || []).map(r => r.receiver?.username?.toLowerCase()).filter(Boolean));

    users.forEach((user) => {
      const card = document.createElement('div');
      card.className = 'friend-card';
      const skinUrl = user.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(user.username)}`;
      const isPrem = user.accountType === 'premium' || Boolean(user.msGamertag);
      const isFriend = (cachedFriendsList || []).some(f => f.friendId === user.id || f.username?.toLowerCase() === user.username?.toLowerCase());
      const isPendingSent = outgoingUsernames.has(user.username?.toLowerCase());

      card.innerHTML = `
        <div class="friend-card-main">
          <div class="friend-avatar-wrap" style="width: 48px; height: 48px;">
            <canvas class="community-avatar-canvas" width="48" height="48"></canvas>
          </div>
          <div class="friend-info">
            <div class="friend-top-row">
              <span class="friend-name">${escapeHtml(user.displayName || user.username)}</span>
              ${isPrem ? '<span class="badge badge-success" style="font-size: 9.5px; padding: 1px 5px;">PREMIUM</span>' : '<span class="badge badge-offline" style="font-size: 9.5px; padding: 1px 5px;">SHUBA</span>'}
            </div>
            <span class="friend-user-handle">@${escapeHtml(user.username)}</span>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px;">
              <span class="badge" style="font-size: 10px; background: rgba(255,255,255,0.06); color: var(--text-secondary);" title="Tiempo total jugado">⏱ ${formatPlayTime(user.playTimeSeconds)}</span>
              <span class="badge" style="font-size: 10px; background: rgba(16, 185, 129, 0.15); color: #10b981;" title="Modloader favorito">${escapeHtml(user.favoriteModloader || 'Fabric')}</span>
              ${user.playStyle ? `<span class="badge" style="font-size: 10px; background: rgba(139, 92, 246, 0.15); color: #c4b5fd;" title="Estilo de juego">${escapeHtml(user.playStyle)}</span>` : ''}
            </div>
            ${user.bio ? `<p class="friend-bio" style="margin-top: 4px;" title="${escapeHtml(user.bio)}">"${escapeHtml(user.bio)}"</p>` : ''}
          </div>
        </div>
        <div class="friend-card-actions" style="display: flex; gap: 8px; margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.06); justify-content: flex-end;">
          <button class="btn btn-secondary btn-small btn-view-community-profile" style="font-size: 11.5px; padding: 4px 10px;">
            <span>${window.i18n?.t ? window.i18n.t('social.viewProfile', 'Ver Perfil') : 'Ver Perfil'}</span>
          </button>
          ${isFriend ? `
            <button class="btn btn-secondary btn-small" disabled style="opacity: 0.8; font-size: 11.5px; padding: 4px 10px;">
              <span>${window.i18n?.t ? window.i18n.t('social.friendsBadge', '✔ Amigos') : '✔ Amigos'}</span>
            </button>
          ` : isPendingSent ? `
            <button class="btn btn-secondary btn-small" disabled style="opacity: 0.8; font-size: 11.5px; padding: 4px 10px;">
              <span>✔ Solicitado</span>
            </button>
          ` : `
            <button class="btn btn-primary btn-small btn-add-community-friend" data-username="${escapeHtml(user.username)}" style="font-size: 11.5px; padding: 4px 12px;">
              <span>${window.i18n?.t ? window.i18n.t('social.addFriend', '+ Agregar Amigo') : '+ Agregar Amigo'}</span>
            </button>
          `}
        </div>
      `;

      const canvas = card.querySelector('.community-avatar-canvas');
      if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

      card.querySelector('.btn-view-community-profile')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openUserProfileModal(user);
      });

      const btnAdd = card.querySelector('.btn-add-community-friend');
      if (btnAdd) {
        btnAdd.addEventListener('click', async (e) => {
          e.stopPropagation();
          btnAdd.disabled = true;
          try {
            const res = await api.friends.sendRequest(user.username);
            if (res && res.success) {
              btnAdd.textContent = '✔ Solicitado';
              appendLog(`[ShubaCore Social] ¡Solicitud enviada a @${user.username}!`, 'success');
              showToast(`✉ Solicitud de amistad enviada a @${user.username}`, 'success');
              if (cachedPendingRequests?.outgoing) {
                cachedPendingRequests.outgoing.push({ receiver: { username: user.username } });
              }
              await loadFriendsView();
            } else {
              alert(res?.error || 'Error al enviar solicitud.');
              btnAdd.disabled = false;
            }
          } catch (err) {
            alert('Error al enviar: ' + err.message);
            btnAdd.disabled = false;
          }
        });
      }

      communityUsersContainer.appendChild(card);
    });
  }

  function renderPendingRequests(pending) {
    const incoming = pending?.incoming || [];
    const outgoing = pending?.outgoing || [];

    if (incomingRequestsContainer) {
      incomingRequestsContainer.innerHTML = '';
      if (incoming.length === 0) {
        if (incomingEmpty) incomingEmpty.style.display = 'block';
      } else {
        if (incomingEmpty) incomingEmpty.style.display = 'none';
        incoming.forEach((req) => {
          const row = document.createElement('div');
          row.className = 'request-card';
          row.innerHTML = `
            <div class="request-user-col">
              <div class="friend-avatar-wrap" style="width: 36px; height: 36px;">
                <canvas class="req-avatar" width="36" height="36"></canvas>
              </div>
              <div>
                <strong style="font-size: 13px; color: var(--text-primary); display: block;">${escapeHtml(req.sender.displayName || req.sender.username)}</strong>
                <span style="font-size: 11px; color: var(--text-dim);">@${escapeHtml(req.sender.username)}</span>
              </div>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-primary btn-small btn-accept-req" data-id="${req.id}" style="padding: 4px 10px;">✔ Aceptar</button>
              <button class="btn btn-secondary btn-small btn-reject-req" data-id="${req.id}" style="padding: 4px 10px;">✕ Rechazar</button>
            </div>
          `;

          const canvas = row.querySelector('.req-avatar');
          const skinUrl = req.sender.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(req.sender.username)}`;
          if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

          const btnAccept = row.querySelector('.btn-accept-req');
          const btnReject = row.querySelector('.btn-reject-req');

          if (btnAccept) {
            btnAccept.addEventListener('click', async () => {
              btnAccept.disabled = true;
              await api.friends.acceptRequest(req.id);
              appendLog(`[Social] ¡Ahora eres amigo de @${req.sender.username}!`, 'success');
              loadFriendsView();
            });
          }
          if (btnReject) {
            btnReject.addEventListener('click', async () => {
              btnReject.disabled = true;
              await api.friends.rejectRequest(req.id);
              loadFriendsView();
            });
          }

          incomingRequestsContainer.appendChild(row);
        });
      }
    }

    if (outgoingRequestsContainer) {
      outgoingRequestsContainer.innerHTML = '';
      if (outgoing.length === 0) {
        if (outgoingEmpty) outgoingEmpty.style.display = 'block';
      } else {
        if (outgoingEmpty) outgoingEmpty.style.display = 'none';
        outgoing.forEach((req) => {
          const row = document.createElement('div');
          row.className = 'request-card';
          row.innerHTML = `
            <div class="request-user-col">
              <div class="friend-avatar-wrap" style="width: 36px; height: 36px;">
                <canvas class="req-avatar" width="36" height="36"></canvas>
              </div>
              <div>
                <strong style="font-size: 13px; color: var(--text-primary); display: block;">${escapeHtml(req.target.displayName || req.target.username)}</strong>
                <span style="font-size: 11px; color: var(--text-dim);">@${escapeHtml(req.target.username)} · Solicitud enviada</span>
              </div>
            </div>
            <button class="btn btn-secondary btn-small btn-cancel-req" data-id="${req.id}" style="padding: 4px 10px;">✕ Cancelar</button>
          `;

          const canvas = row.querySelector('.req-avatar');
          const skinUrl = req.target.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(req.target.username)}`;
          if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

          const btnCancel = row.querySelector('.btn-cancel-req');
          if (btnCancel) {
            btnCancel.addEventListener('click', async () => {
              btnCancel.disabled = true;
              await api.friends.rejectRequest(req.id);
              loadFriendsView();
            });
          }

          outgoingRequestsContainer.appendChild(row);
        });
      }
    }
  }

  // Enviar Solicitud de Amistad
  if (btnSendFriendRequest) {
    btnSendFriendRequest.addEventListener('click', async () => {
      const userToSearch = (inputSearchAddFriend?.value || '').trim();
      if (!userToSearch) {
        showFriendFeedback('Ingresa el nombre de usuario de tu amigo.', 'error');
        return;
      }

      btnSendFriendRequest.disabled = true;
      try {
        const res = await api.friends.sendRequest(userToSearch);
        if (res && res.success) {
          if (res.autoAccepted) {
            showFriendFeedback(`¡@${userToSearch} también te había agregado! Ahora son amigos.`, 'success');
          } else {
            showFriendFeedback(`¡Solicitud enviada con éxito a @${userToSearch}!`, 'success');
          }
          if (inputSearchAddFriend) inputSearchAddFriend.value = '';
          await loadFriendsView();
        } else {
          showFriendFeedback(res?.error || 'No se pudo enviar la solicitud.', 'error');
        }
      } catch (err) {
        showFriendFeedback(err.message || 'Error inesperado.', 'error');
      } finally {
        btnSendFriendRequest.disabled = false;
      }
    });
  }

  function showFriendFeedback(msg, type = 'info') {
    if (!friendAddFeedback) return;
    friendAddFeedback.textContent = msg;
    friendAddFeedback.className = type === 'success' ? 'auth-alert success' : 'auth-alert error';
    friendAddFeedback.style.display = 'block';
    setTimeout(() => {
      if (friendAddFeedback) friendAddFeedback.style.display = 'none';
    }, 5000);
  }

  // ==========================================
  // INVITACIONES A PARTIDAS (SHUBAHOST / REALTIME)
  // ==========================================
  function renderGameInvites(invites) {
    if (!gameInvitesContainer) return;
    gameInvitesContainer.innerHTML = '';
    if (!Array.isArray(invites) || invites.length === 0) {
      if (gameInvitesEmpty) gameInvitesEmpty.style.display = 'block';
      return;
    }
    if (gameInvitesEmpty) gameInvitesEmpty.style.display = 'none';

    invites.forEach((inv) => {
      const card = document.createElement('div');
      card.className = 'invite-card';
      const hostSkinUrl = inv.host?.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(inv.host?.username || 'Steve')}`;

      card.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px; flex: 1;">
          <div class="friend-avatar-wrap" style="width: 44px; height: 44px;">
            <canvas class="inv-avatar" width="44" height="44"></canvas>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="font-size: 13.5px; color: var(--text-primary);">${escapeHtml(inv.host?.displayName || inv.host?.username || 'Amigo')}</strong>
              <span class="badge badge-success" style="font-size: 9px; padding: 1px 5px;">ANFITRIÓN</span>
            </div>
            <p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-secondary);">
              Te invita a jugar a: <b style="color: #10b981;">${escapeHtml(inv.worldName || 'Mundo ShubaCore')}</b>
            </p>
            <div style="display: flex; gap: 8px; margin-top: 4px; font-size: 11px; color: var(--text-dim); flex-wrap: wrap;">
              <span>MC ${escapeHtml(inv.mcVersion || '26.3')} (${escapeHtml(inv.loader || 'Fabric')})</span>
              <span>·</span>
              <span style="color: #10b981; font-weight: 500;">⚡ Conexión Directa Automática</span>
            </div>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-primary btn-small btn-join-invite" data-id="${inv.id}" style="padding: 6px 14px;">
            <span>${window.i18n?.t ? window.i18n.t('social.joinBtn', '🚀 Unirse') : '🚀 Unirse'}</span>
          </button>
          <button class="btn btn-secondary btn-small btn-reject-invite" data-id="${inv.id}" style="padding: 6px 12px;">
            <span>✕ Rechazar</span>
          </button>
        </div>
      `;

      const canvas = card.querySelector('.inv-avatar');
      if (canvas) renderSkinFaceToCanvas(hostSkinUrl, canvas);

      const btnJoin = card.querySelector('.btn-join-invite');
      if (btnJoin) {
        btnJoin.addEventListener('click', async () => {
          btnJoin.disabled = true;
          btnJoin.textContent = 'Conectando...';
          try {
            appendLog(`[ShubaCore Social] Aceptando invitación de ${inv.host?.displayName || inv.host?.username}...`, 'info');
            if (typeof launchJoinGame === 'function') {
              await api.friends.respondGameInvite(inv.id, true).catch(() => {});
              await launchJoinGame(inv.serverAddress, { mc: inv.mcVersion, loader: inv.loader, worldName: inv.worldName });
            } else {
              const res = await api.friends.acceptAndJoinInvite(inv.id);
              if (!res || !res.success) {
                alert(res?.error || 'No se pudo conectar a la partida.');
              }
            }
          } catch (err) {
            alert('Error al unirse: ' + err.message);
          } finally {
            btnJoin.disabled = false;
            btnJoin.innerHTML = '<span>🚀 Unirse</span>';
            loadFriendsView();
          }
        });
      }

      const btnReject = card.querySelector('.btn-reject-invite');
      if (btnReject) {
        btnReject.addEventListener('click', async () => {
          btnReject.disabled = true;
          await api.friends.respondGameInvite(inv.id, false);
          loadFriendsView();
        });
      }

      gameInvitesContainer.appendChild(card);
    });
  }

  // ==========================================
  // MI PERFIL SOCIAL (BIO, MODLOADER, TIEMPO, AVATAR CUSTOM)
  // ==========================================
  let myCustomAvatarDataUrl = null;
  const btnUploadCustomAvatar = document.getElementById('btn-upload-custom-avatar');
  const inputProfileCustomAvatar = document.getElementById('input-profile-custom-avatar');
  const btnUseSkinAvatar = document.getElementById('btn-use-skin-avatar');
  const myProfileAvatarLabel = document.getElementById('my-profile-avatar-label');

  if (btnUploadCustomAvatar && inputProfileCustomAvatar) {
    btnUploadCustomAvatar.addEventListener('click', () => {
      inputProfileCustomAvatar.click();
    });

    inputProfileCustomAvatar.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const rawSrc = loadEvent.target.result;
        const tempImg = new Image();
        tempImg.onload = () => {
          // Escalar la imagen a un máximo de 160x160 para optimizar almacenamiento sin confundirse con skin 128x128
          const offCanvas = document.createElement('canvas');
          const maxDim = 160;
          let w = tempImg.width;
          let h = tempImg.height;
          if (w > h) {
            if (w > maxDim) { h = Math.round((h * maxDim) / w); w = maxDim; }
          } else {
            if (h > maxDim) { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          offCanvas.width = w;
          offCanvas.height = h;
          const offCtx = offCanvas.getContext('2d');
          offCtx.imageSmoothingEnabled = true;
          offCtx.drawImage(tempImg, 0, 0, w, h);

          myCustomAvatarDataUrl = offCanvas.toDataURL('image/jpeg', 0.88);
          try { localStorage.setItem('shuba_has_custom_avatar', '1'); } catch (_) {}
          if (myProfileAvatarCanvas) {
            renderSkinFaceToCanvas(myCustomAvatarDataUrl, myProfileAvatarCanvas, { isCustomAvatar: true });
          }
          if (myProfileAvatarLabel) {
            myProfileAvatarLabel.textContent = window.i18n?.t ? window.i18n.t('social.avatarCustom', 'Personalizado') : 'Personalizado';
            myProfileAvatarLabel.className = 'badge badge-success';
          }
        };
        tempImg.src = rawSrc;
      };
      reader.readAsDataURL(file);
    });
  }

  if (btnUseSkinAvatar) {
    btnUseSkinAvatar.addEventListener('click', async () => {
      myCustomAvatarDataUrl = ''; // Forzar volver a la cara de la skin oficial
      try { localStorage.removeItem('shuba_has_custom_avatar'); } catch (_) {}
      const sess = await api.auth.getSavedSession().catch(() => null);
      const shubaAcc = sess?.shubacoreAccount || await api.auth.getShubaCoreAccount().catch(() => null);
      const skinName = shubaAcc?.username || 'Steve';
      const defaultSkinUrl = `https://mc-heads.net/skin/${encodeURIComponent(skinName)}`;
      if (myProfileAvatarCanvas) {
        renderSkinFaceToCanvas(defaultSkinUrl, myProfileAvatarCanvas);
      }
      if (myProfileAvatarLabel) {
        myProfileAvatarLabel.textContent = window.i18n?.t ? window.i18n.t('social.avatarOfficial', 'Skin Oficial') : 'Skin Oficial';
        myProfileAvatarLabel.className = 'badge badge-idle';
      }
    });
  }

  // =======================================================
  // ICONOS REALES DE MEDALLAS (CERO EMOJIS) Y MARCOS DE AVATAR (IA)
  // =======================================================
  function getBadgeIconHtml(b, size = 24) {
    if (!b) return '';
    const id = String(b.id || '');
    const tier = String(b.tier || 'bronze');
    const color = tier === 'diamond' ? '#38bdf8' : (tier === 'gold' ? '#f59e0b' : (tier === 'silver' ? '#cbd5e1' : (tier === 'evolution' ? '#a78bfa' : '#10b981')));

    if (b.isEvolving && b.evolutionType) {
      const stageLvl = b.currentStage?.level || 1;
      const stageColors = ['#94a3b8', '#a3e635', '#22c55e', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#f43f5e', '#eab308'];
      const sc = stageColors[Math.min(Math.max(stageLvl - 1, 0), 9)];
      if (b.evolutionType === 'modpacks') {
        return `<img src="assets/badges/badge_modpack.png" alt="Modpacks" style="width: ${size}px; height: ${size}px; object-fit: contain; mix-blend-mode: screen; flex-shrink: 0; border-radius: 4px;">`;
      }
      return getDiscordStageIconHtml(b.evolutionType, { level: stageLvl }, sc, true, size);
    }

    if (id.includes('owner') || id.includes('pioneer')) {
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0; filter: drop-shadow(0 0 5px ${color}80);">
          <path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18Z" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M4 20h16" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    }

    if (id.includes('streak') || id.includes('flame')) {
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0; filter: drop-shadow(0 0 5px ${color}80);">
          <path d="M12 2c.5 3.5-2 5.5-2 8.5 0 1.5 1 2.5 2 2.5s2-1 2-3c2.5 1.5 4 4 4 7a6 6 0 1 1-12 0c0-3.5 2.5-6.5 6-15Z" fill="${color}" fill-opacity="0.28" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      `;
    }

    if (id.includes('night')) {
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0; filter: drop-shadow(0 0 4px ${color}70);">
          <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" fill="${color}" fill-opacity="0.25" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      `;
    }

    if (id.includes('playtime')) {
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0; filter: drop-shadow(0 0 5px ${color}70);">
          <circle cx="12" cy="12" r="9" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>
          <polyline points="12 7 12 12 15.5 14" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    }

    if (id.includes('mod') || id.includes('pack')) {
      return `<img src="assets/badges/badge_modpack.png" alt="Mod" style="width: ${size}px; height: ${size}px; object-fit: contain; mix-blend-mode: screen; flex-shrink: 0; border-radius: 4px;">`;
    }

    // Medalla escudo genérica limpia (cero emojis)
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0; filter: drop-shadow(0 0 5px ${color}70);">
        <path d="M12 2l7 3v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V5l7-3Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
        <polyline points="9 12 11 14 15 10" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  function applyGlobalAccentTheme(hex) {
    const valid = /^#[0-9a-fA-F]{6}$/.test(hex || '') ? hex : '#10b981';
    const r = parseInt(valid.slice(1, 3), 16);
    const g = parseInt(valid.slice(3, 5), 16);
    const b = parseInt(valid.slice(5, 7), 16);
    const hover = `rgb(${Math.max(0, r - 18)}, ${Math.max(0, g - 18)}, ${Math.max(0, b - 18)})`;
    const root = document.documentElement;
    root.style.setProperty('--accent-emerald', valid);
    root.style.setProperty('--accent-emerald-hover', hover);
    root.style.setProperty('--accent-emerald-subtle', `rgba(${r}, ${g}, ${b}, 0.14)`);
    root.style.setProperty('--border-focus', valid);
  }

  // Banner y Color de Acento Global (aplicado a toda la aplicación)
  (function initMyProfileBannerEditor() {
    const bannerBox = document.getElementById('my-profile-banner-box');
    const btnUploadBanner = document.getElementById('btn-upload-profile-banner');
    const btnClearBanner = document.getElementById('btn-clear-profile-banner');
    const inputBannerFile = document.getElementById('input-profile-banner-file');

    function applyMyProfileBannerUI() {
      let savedBanner = '';
      let savedAccent = '#10b981';
      try {
        savedBanner = localStorage.getItem('shuba_my_profile_banner') || '';
        savedAccent = localStorage.getItem('shuba_my_profile_accent') || '#10b981';
      } catch (_) {}
      applyGlobalAccentTheme(savedAccent);
      if (bannerBox) {
        if (savedBanner) {
          bannerBox.style.backgroundImage = `url("${savedBanner}")`;
        } else {
          bannerBox.style.backgroundImage = `linear-gradient(135deg, ${savedAccent} 0%, #0f172a 100%)`;
        }
        bannerBox.style.borderBottomColor = `${savedAccent}66`;
      }
      if (btnClearBanner) btnClearBanner.style.display = savedBanner ? 'inline-flex' : 'none';
      document.querySelectorAll('#my-profile-accent-swatches .accent-swatch').forEach((sw) => {
        sw.classList.toggle('active', sw.getAttribute('data-color') === savedAccent);
      });
    }

    if (btnUploadBanner && inputBannerFile) {
      btnUploadBanner.addEventListener('click', () => inputBannerFile.click());
      inputBannerFile.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxW = 720;
            const maxH = 220;
            const scale = Math.min(maxW / img.width, maxH / img.height, 1);
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            try { localStorage.setItem('shuba_my_profile_banner', dataUrl); } catch (_) {}
            applyMyProfileBannerUI();
            if (typeof showToast === 'function') showToast('Banner de perfil actualizado', 'success');
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        inputBannerFile.value = '';
      });
    }

    if (btnClearBanner) {
      btnClearBanner.addEventListener('click', () => {
        try { localStorage.removeItem('shuba_my_profile_banner'); } catch (_) {}
        applyMyProfileBannerUI();
      });
    }

    document.querySelectorAll('#my-profile-accent-swatches .accent-swatch').forEach((sw) => {
      sw.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const color = sw.getAttribute('data-color') || '#10b981';
        try { localStorage.setItem('shuba_my_profile_accent', color); } catch (_) {}
        applyMyProfileBannerUI();
      });
    });

    applyMyProfileBannerUI();
  })();

  async function renderMyProfileEquippedBadges() {
    const previewContainer = document.getElementById('my-profile-equipped-badges-preview');
    const availableContainer = document.getElementById('my-profile-available-badges-list');
    const countBadge = document.getElementById('equipped-badges-count-badge');
    if (!previewContainer || !availableContainer) return;

    try {
      let badges = await api.badges.getAll();
      if (!Array.isArray(badges) || badges.length === 0) {
        badges = await api.badges.getAll(0, 0, { isOwner: true, username: 'LanderAlo' });
      }
      const equippedIds = (await api.badges.getEquipped()) || [];

      // 1. Renderizar Vista Previa de Equipadas
      previewContainer.innerHTML = '';
      const equippedBadgesList = (badges || []).filter(b => equippedIds.includes(b.id));

      if (countBadge) {
        countBadge.textContent = `${equippedBadgesList.length} Visibles`;
      }

      if (equippedBadgesList.length === 0) {
        previewContainer.innerHTML = '<span style="font-size: 11px; color: var(--text-dim); font-style: italic;">No tienes insignias equipadas. Haz clic en las medallas abajo para colocártelas.</span>';
      } else {
        equippedBadgesList.forEach(b => {
          const pill = document.createElement('div');
          const tierColor = b.tier === 'diamond' ? '#38bdf8' : (b.tier === 'gold' ? '#f59e0b' : (b.tier === 'evolution' ? '#a78bfa' : '#10b981'));
          pill.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            border-radius: 8px;
            background: ${tierColor}15;
            border: 1px solid ${tierColor}40;
            font-size: 12px;
            box-shadow: 0 0 8px ${tierColor}20;
            cursor: ${b.isEvolving ? 'pointer' : 'default'};
          `;
          pill.title = b.isEvolving ? `${b.title} (Haz clic para ver etapas evolutivas estilo Discord)` : b.description;
          pill.innerHTML = `
            ${getBadgeIconHtml(b, 18)}
            <span style="font-weight: 700; color: ${tierColor};">${escapeHtml(b.title)}</span>
            <button type="button" class="btn-unequip-badge" title="Desequipar" style="background: none; border: none; color: var(--text-dim); cursor: pointer; padding: 0 0 0 4px; font-size: 11px; font-weight: bold;">✕</button>
          `;

          if (b.isEvolving) {
            pill.onclick = (e) => {
              if (e.target.classList.contains('btn-unequip-badge')) return;
              if (typeof openBadgeEvolutionModal === 'function') openBadgeEvolutionModal(b);
            };
          }

          pill.querySelector('.btn-unequip-badge').onclick = async (e) => {
            e.stopPropagation();
            await api.badges.toggleEquip(b.id);
            renderMyProfileEquippedBadges();
          };

          previewContainer.appendChild(pill);
        });
      }

      // 2. Renderizar Lista de Medallas Disponibles (Desbloqueadas)
      availableContainer.innerHTML = '';
      const unlockedBadges = badges.filter(b => b.unlocked);

      if (unlockedBadges.length === 0) {
        availableContainer.innerHTML = '<span style="font-size: 11px; color: var(--text-dim);">Aún no tienes medallas desbloqueadas. ¡Juega y completa logros para equipártelas!</span>';
      } else {
        unlockedBadges.forEach(b => {
          const isEquipped = equippedIds.includes(b.id);
          const btn = document.createElement('div');
          const tierColor = b.tier === 'diamond' ? '#38bdf8' : (b.tier === 'gold' ? '#f59e0b' : (b.tier === 'evolution' ? '#a78bfa' : '#10b981'));

          btn.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 5px 10px;
            border-radius: 6px;
            border: 1px solid ${isEquipped ? tierColor : 'var(--border)'};
            background: ${isEquipped ? `${tierColor}20` : 'var(--bg-surface)'};
            color: ${isEquipped ? tierColor : 'var(--text-secondary)'};
            cursor: pointer;
            font-size: 11.5px;
            font-weight: 600;
            transition: all 0.15s ease;
          `;

          btn.title = b.description;
          btn.innerHTML = `
            ${getBadgeIconHtml(b, 16)}
            <span>${escapeHtml(b.title)}</span>
            <span class="badge-equip-action-tag" style="font-size: 10px; padding: 1px 4px; border-radius: 4px; background: ${isEquipped ? tierColor : 'rgba(255,255,255,0.06)'}; color: ${isEquipped ? '#000' : 'var(--text-dim)'}; font-weight: 700;">
              ${isEquipped ? '✓ VISIBLE' : '+ MOSTRAR'}
            </span>
          `;

          btn.onclick = async (e) => {
            if (e.target.classList.contains('btn-inspect-evolution')) {
              e.stopPropagation();
              if (typeof openBadgeEvolutionModal === 'function') openBadgeEvolutionModal(b);
              return;
            }
            const res = await api.badges.toggleEquip(b.id);
            if (res && res.error) {
              alert(res.error);
            }
            renderMyProfileEquippedBadges();
          };

          availableContainer.appendChild(btn);
        });
      }
    } catch (err) {
      console.warn('[renderMyProfileEquippedBadges] Error:', err);
    }
  }

  async function loadMySocialProfile() {
    try {
      const sess = await api.auth.getSavedSession().catch(() => null);
      const shubaAcc = sess?.shubacoreAccount || await api.auth.getShubaCoreAccount().catch(() => null);
      if (!shubaAcc?.id) return;

      const prof = await api.friends.getUserProfile(shubaAcc.id);
      if (!prof) return;

      if (myProfileNameTitle) myProfileNameTitle.textContent = prof.displayName || prof.username;
      if (myProfileUsernameTag) myProfileUsernameTag.textContent = `@${prof.username}`;
      if (myProfileCreatedDate) myProfileCreatedDate.textContent = `${window.i18n?.t ? window.i18n.t('social.memberSince', '📅 Miembro desde:') : '📅 Miembro desde:'} ${formatCreationDate(prof.createdAt)}`;
      if (myProfilePlaytimeBadge) myProfilePlaytimeBadge.textContent = `${window.i18n?.t ? window.i18n.t('social.timePlayed', '⏱ Tiempo jugado:') : '⏱ Tiempo jugado:'} ${formatPlayTime(prof.playTimeSeconds)}`;

      if (inputProfileDisplayName) inputProfileDisplayName.value = prof.displayName || prof.username;
      if (selectProfileModloader) selectProfileModloader.value = prof.favoriteModloader || 'Fabric';
      if (selectProfilePlaystyle) selectProfilePlaystyle.value = prof.playStyle || 'Modded';
      if (inputProfileBio) inputProfileBio.value = prof.bio || '';

      const isCustomAvatar = Boolean(prof.skinUrl && (prof.skinUrl.startsWith('data:') || prof.skinUrl.includes('custom')));
      myCustomAvatarDataUrl = prof.skinUrl || null;
      if (myProfileAvatarLabel) {
        myProfileAvatarLabel.textContent = isCustomAvatar ? (window.i18n?.t ? window.i18n.t('social.avatarCustom', 'Personalizado') : 'Personalizado') : (window.i18n?.t ? window.i18n.t('social.avatarOfficial', 'Skin Oficial') : 'Skin Oficial');
        myProfileAvatarLabel.className = isCustomAvatar ? 'badge badge-success' : 'badge badge-idle';
      }

      const skinUrl = prof.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(prof.username)}`;
      if (myProfileAvatarCanvas) renderSkinFaceToCanvas(skinUrl, myProfileAvatarCanvas);

      await renderMyProfileEquippedBadges();
    } catch (err) {
      console.warn('[loadMySocialProfile] Error:', err);
    }
  }

  if (btnSaveSocialProfile) {
    btnSaveSocialProfile.addEventListener('click', async () => {
      btnSaveSocialProfile.disabled = true;
      if (profileSaveFeedback) profileSaveFeedback.style.display = 'none';

      try {
        const updatePayload = {
          displayName: inputProfileDisplayName?.value?.trim(),
          favoriteModloader: selectProfileModloader?.value,
          playStyle: selectProfilePlaystyle?.value,
          bio: inputProfileBio?.value?.trim()
        };
        if (myCustomAvatarDataUrl !== null) {
          updatePayload.avatarUrl = myCustomAvatarDataUrl;
        }

        const res = await api.friends.updateSocialProfile(updatePayload);

        if (res && res.success) {
          if (profileSaveFeedback) {
            profileSaveFeedback.textContent = '✔ Perfil social guardado correctamente.';
            profileSaveFeedback.className = 'auth-alert success';
            profileSaveFeedback.style.display = 'block';
          }
          // Actualizar inmediatamente avatar en cabecera si está presente
          if (shubacoreAvatar && (myCustomAvatarDataUrl || res.profile?.skinUrl)) {
            renderSkinFaceToCanvas(myCustomAvatarDataUrl || res.profile?.skinUrl, shubacoreAvatar);
          }
          await loadMySocialProfile();
        } else {
          if (profileSaveFeedback) {
            profileSaveFeedback.textContent = res?.error || 'Error al guardar perfil.';
            profileSaveFeedback.className = 'auth-alert error';
            profileSaveFeedback.style.display = 'block';
          }
        }
      } catch (err) {
        if (profileSaveFeedback) {
          profileSaveFeedback.textContent = err.message || 'Error inesperado.';
          profileSaveFeedback.className = 'auth-alert error';
          profileSaveFeedback.style.display = 'block';
        }
      } finally {
        btnSaveSocialProfile.disabled = false;
      }
    });
  }

  // ==========================================
  // BUSCADOR Y VISUALIZADOR DE PERFILES SOCIALES
  // ==========================================
  async function searchAndDisplayUserProfile() {
    const query = (inputSearchAddFriend?.value || '').trim();
    if (!query) {
      showFriendFeedback('Escribe un @nombre de usuario para buscar.', 'error');
      return;
    }
    if (friendSearchResults) {
      friendSearchResults.style.display = 'block';
      friendSearchResults.innerHTML = '<div style="padding: 12px; color: var(--text-dim); text-align: center;">Buscando perfil en ShubaCore...</div>';
    }

    try {
      const prof = await api.friends.getUserProfile(query);
      if (!prof || !prof.id) {
        if (friendSearchResults) {
          friendSearchResults.innerHTML = `
            <div style="padding: 12px 14px; text-align: center; color: var(--text-secondary); display: flex; justify-content: space-between; align-items: center;">
              <span>No se encontró ningún jugador registrado con el nombre "<b>${escapeHtml(query)}</b>".</span>
              <button id="btn-clear-search-result" class="btn btn-secondary btn-small" style="font-size: 11px; padding: 3px 8px;">✕ Limpiar</button>
            </div>
          `;
          document.getElementById('btn-clear-search-result')?.addEventListener('click', () => {
            friendSearchResults.innerHTML = '';
            friendSearchResults.style.display = 'none';
            if (inputSearchAddFriend) inputSearchAddFriend.value = '';
          });
        }
        return;
      }

      const sess = await api.auth.getSavedSession().catch(() => null);
      const myId = sess?.shubacoreAccount?.id;
      const isMe = myId === prof.id;
      const isFriend = (cachedFriendsList || []).some(f => f.friendId === prof.id || f.username?.toLowerCase() === prof.username?.toLowerCase());
      const skinUrl = prof.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(prof.username)}`;

      friendSearchResults.innerHTML = `
        <div class="friend-search-card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 6px;">
            <span style="font-size: 11.5px; color: var(--text-secondary); font-weight: 600;" data-i18n="social.searchResultTitle">${window.i18n?.t ? window.i18n.t('social.searchResultTitle', 'Resultado de Búsqueda') : 'Resultado de Búsqueda'}</span>
            <button id="btn-clear-search-result" class="btn btn-secondary btn-small" style="font-size: 11px; padding: 2px 8px;" title="Cerrar resultado">${window.i18n?.t ? window.i18n.t('social.clearBtn', '✕ Limpiar') : '✕ Limpiar'}</button>
          </div>
          <div style="display: flex; gap: 14px; align-items: center;">
            <div class="friend-avatar-wrap" style="width: 52px; height: 52px;">
              <canvas id="search-result-avatar" width="52" height="52"></canvas>
            </div>
            <div style="flex: 1;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <strong style="font-size: 15px; color: var(--text-primary);">${escapeHtml(prof.displayName || prof.username)}</strong>
                <span class="badge ${prof.accountType === 'premium' ? 'badge-success' : 'badge-offline'}" style="font-size: 9.5px; padding: 1px 5px;">${prof.accountType === 'premium' ? 'PREMIUM' : 'SHUBA'}</span>
              </div>
              <span style="font-size: 12px; color: var(--text-dim);">@${escapeHtml(prof.username)}</span>
              <div style="display: flex; gap: 12px; margin-top: 6px; font-size: 11px; color: var(--text-secondary); flex-wrap: wrap;">
                <span>${window.i18n?.t ? window.i18n.t('social.memberSince', '📅 Miembro desde:') : '📅 Miembro desde:'} <b>${formatCreationDate(prof.createdAt)}</b></span>
                <span>${window.i18n?.t ? window.i18n.t('social.timePlayed', '⏱ Tiempo jugado:') : '⏱ Jugado:'} <b>${formatPlayTime(prof.playTimeSeconds)}</b></span>
                <span>${window.i18n?.t ? window.i18n.t('social.favModloaderShort', '⚙ Modloader fav:') : '⚙ Modloader fav:'} <b style="color: #10b981;">${escapeHtml(prof.favoriteModloader || 'Fabric')}</b></span>
                <span>${window.i18n?.t ? window.i18n.t('social.playstyleShort', '🎮 Estilo:') : '🎮 Estilo:'} <b style="color: #c4b5fd;">${escapeHtml(prof.playStyle || 'Modded')}</b></span>
              </div>
            </div>
          </div>
          ${prof.bio ? `<div style="font-size: 12px; color: var(--text-primary); background: rgba(0,0,0,0.25); border-left: 3px solid #10b981; padding: 8px 12px; border-radius: 4px; margin-top: 8px;"><i>"${escapeHtml(prof.bio)}"</i></div>` : ''}
          <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px;">
            ${isMe ? `<span style="font-size: 12px; color: var(--text-dim); margin-top: 6px;">${window.i18n?.t ? window.i18n.t('social.ownProfile', 'Este es tu propio perfil') : 'Este es tu propio perfil'}</span>` :
              (isFriend ? `<button class="btn btn-secondary btn-small" disabled style="opacity: 0.9;">${window.i18n?.t ? window.i18n.t('social.alreadyFriends', '✔ Ya son amigos') : '✔ Ya son amigos'}</button>` :
                `<button id="btn-add-from-search" class="btn btn-primary btn-small">
                  <span>${window.i18n?.t ? window.i18n.t('social.addFriend', '+ Agregar Amigo') : '+ Agregar a Amigos'}</span>
                </button>`
              )
            }
          </div>
        </div>
      `;

      const canvas = document.getElementById('search-result-avatar');
      if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

      document.getElementById('btn-clear-search-result')?.addEventListener('click', () => {
        friendSearchResults.innerHTML = '';
        friendSearchResults.style.display = 'none';
        if (inputSearchAddFriend) inputSearchAddFriend.value = '';
      });

      const btnAddFromSearch = document.getElementById('btn-add-from-search');
      if (btnAddFromSearch) {
        btnAddFromSearch.addEventListener('click', async () => {
          btnAddFromSearch.disabled = true;
          try {
            const res = await api.friends.sendRequest(prof.username);
            if (res && res.success) {
              btnAddFromSearch.textContent = '✔ Solicitud Enviada';
              showFriendFeedback(`¡Solicitud de amistad enviada a @${prof.username}!`, 'success');
              await loadFriendsView();
            } else {
              showFriendFeedback(res?.error || 'Error al enviar solicitud.', 'error');
              btnAddFromSearch.disabled = false;
            }
          } catch (err) {
            showFriendFeedback(err.message || 'Error inesperado.', 'error');
            btnAddFromSearch.disabled = false;
          }
        });
      }
    } catch (err) {
      if (friendSearchResults) {
        friendSearchResults.innerHTML = `<div style="padding: 10px; color: #ef4444; font-size: 12px;">Error al buscar perfil: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  if (btnSearchUserProfile) {
    btnSearchUserProfile.addEventListener('click', () => searchAndDisplayUserProfile());
  }
  if (inputSearchAddFriend) {
    inputSearchAddFriend.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        searchAndDisplayUserProfile();
      }
    });
  }

  function closeUserProfileModal() {
    if (!modalUserProfile) return;
    modalUserProfile.classList.remove('active');
    modalUserProfile.style.setProperty('display', 'none', 'important');
  }

  async function openUserProfileModal(user) {
    if (!modalUserProfile || !userProfileModalBody) return;
    const skinUrl = user.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(user.username)}`;
    const isPrem = user.accountType === 'premium' || Boolean(user.msGamertag);

    const sess = await api.auth.getSavedSession().catch(() => null);
    const myId = sess?.shubacoreAccount?.id || sess?.microsoftAccount?.id;
    const myUsername = sess?.shubacoreAccount?.username?.toLowerCase();
    const myMsUsername = sess?.microsoftAccount?.username?.toLowerCase();
    const userLower = (user.username || '').toLowerCase();
    const isMe = Boolean(
      (myId && (user.id === myId || user.friendId === myId)) ||
      (myUsername && userLower === myUsername) ||
      (myMsUsername && userLower === myMsUsername)
    );
    const isFriend = (cachedFriendsList || []).some(f => 
      (f.friendId && (f.friendId === user.id || f.friendId === user.friendId)) ||
      (f.username && user.username && f.username.toLowerCase() === user.username.toLowerCase())
    );

    const isOwner = userLower === 'landeralo' || userLower === 'landaalo' || userLower.includes('landeralo') || userLower.includes('landaalo') || userLower.includes('chubacorp') || userLower.includes('shubacorp') || (isMe && (sess?.shubacoreAccount?.username?.toLowerCase() === 'landeralo' || sess?.shubacoreAccount?.username?.toLowerCase() === 'landaalo' || sess?.microsoftAccount?.username?.toLowerCase() === 'landeralo'));

    let unlockedBadges = [];
    try {
      const allBadges = await api.badges.getAll();
      unlockedBadges = (allBadges || []).filter(b => b.unlocked);
    } catch (_) {}

    const userBanner = user.bannerUrl || (isMe ? (localStorage.getItem('shuba_my_profile_banner') || '') : '');
    const userAccent = user.accentColor || (isMe ? (localStorage.getItem('shuba_my_profile_accent') || '#10b981') : '#10b981');
    const popoutBannerStyle = userBanner
      ? `background-image: url('${userBanner}');`
      : `background: linear-gradient(135deg, ${userAccent} 0%, #0f172a 100%);`;
    const isPlayingNow = user.status === 'playing' && Boolean(user.currentGame?.server);
    const isOnlineNow = isPlayingNow || user.status === 'online';
    const dotStatusClass = isPlayingNow ? 'playing' : (isOnlineNow ? 'online' : 'offline');

    userProfileModalBody.innerHTML = `
      <div class="discord-popout-banner" style="${popoutBannerStyle}"></div>
      <div class="discord-popout-avatar-row">
        <div class="discord-popout-avatar-wrap">
          <canvas id="modal-profile-avatar" width="60" height="60"></canvas>
          <span class="discord-popout-status-dot ${dotStatusClass}" title="${isPlayingNow ? 'Jugando' : (isOnlineNow ? 'En línea' : 'Desconectado')}"></span>
        </div>
        <div style="display: flex; gap: 6px; align-items: center; padding-bottom: 4px;">
          <span class="badge ${isPrem ? 'badge-success' : 'badge-offline'}">${isPrem ? 'PREMIUM' : 'SHUBA'}</span>
          ${isOwner ? '<span class="badge badge-warning" style="background: rgba(245, 158, 11, 0.2); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.45); font-size: 9.5px; font-weight: 800;">👑 DUEÑO</span>' : ''}
        </div>
      </div>

      <div style="border-bottom: 1px solid var(--border); padding-bottom: 12px;">
        <strong style="font-size: 17px; color: var(--text-primary); display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(user.displayName || user.username)}</strong>
        <span style="font-size: 12px; color: var(--text-dim);">@${escapeHtml(user.username)}</span>
        ${user.bio ? `<p style="margin: 8px 0 0 0; font-size: 12.5px; color: var(--text-secondary); line-height: 1.4;">${escapeHtml(user.bio)}</p>` : ''}
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12px;">
        <div class="card" style="padding: 10px;">
          <small style="color: var(--text-dim); display: block;" data-i18n="social.memberSinceTitle">${window.i18n?.t ? window.i18n.t('social.memberSinceTitle', 'Miembro Desde') : 'Miembro Desde'}</small>
          <strong style="color: var(--text-primary);">${formatCreationDate(user.createdAt || user.since)}</strong>
        </div>
        <div class="card" style="padding: 10px;">
          <small style="color: var(--text-dim); display: block;" data-i18n="social.timePlayedTitle">${window.i18n?.t ? window.i18n.t('social.timePlayedTitle', 'Tiempo Jugado') : 'Tiempo Jugado'}</small>
          <strong style="color: #10b981;">${formatPlayTime(user.playTimeSeconds)}</strong>
        </div>
        <div class="card" style="padding: 10px;">
          <small style="color: var(--text-dim); display: block;" data-i18n="social.favModloaderTitle">${window.i18n?.t ? window.i18n.t('social.favModloaderTitle', 'Modloader Favorito') : 'Modloader Favorito'}</small>
          <strong style="color: var(--text-primary);">${escapeHtml(user.favoriteModloader || 'Fabric')}</strong>
        </div>
        <div class="card" style="padding: 10px;">
          <small style="color: var(--text-dim); display: block;" data-i18n="social.playstyleTitle">${window.i18n?.t ? window.i18n.t('social.playstyleTitle', 'Estilo de Juego') : 'Estilo de Juego'}</small>
          <strong style="color: #c4b5fd;">${escapeHtml(user.playStyle || 'Modded')}</strong>
        </div>
      </div>

      <!-- INSIGNIAS Y MEDALLAS DE PERFIL -->
      <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px;">
        <small style="color: var(--text-dim); display: block; margin-bottom: 6px; font-weight: 600; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px;">
          🏆 Insignias de Perfil ShubaCore
        </small>
        <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
          ${isOwner && !(isMe && unlockedBadges.some(b => b.id === 'badge_owner_creator')) ? `
            <div class="profile-badge-pill" title="Fundador y Dueño Supremo de ShubaCore Network" style="display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 6px; background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(239, 68, 68, 0.2)); border: 1px solid rgba(245, 158, 11, 0.6); font-size: 11.5px; box-shadow: 0 0 10px rgba(245, 158, 11, 0.3);">
              ${getBadgeIconHtml({ id: 'badge_owner_creator', tier: 'gold' }, 16)}
              <span style="font-weight: 800; font-size: 11.5px; color: #f59e0b; text-transform: uppercase; letter-spacing: 0.5px;">Creador Supremo</span>
            </div>
          ` : ''}

          ${isMe && unlockedBadges.length > 0 ? unlockedBadges.map(b => {
            const tierColor = b.tier === 'diamond' ? '#38bdf8' : (b.tier === 'gold' ? '#f59e0b' : (b.tier === 'evolution' ? '#a78bfa' : '#10b981'));
            return `
              <div class="profile-badge-pill popout-clickable-badge" data-badge-id="${escapeHtml(b.id)}" title="${escapeHtml(b.isEvolving ? `${b.title} — Clic para ver nivel y etapas` : (b.description || b.title))}" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: ${tierColor}15; border: 1px solid ${tierColor}35; font-size: 11.5px; cursor: ${b.isEvolving ? 'pointer' : 'help'};">
                ${getBadgeIconHtml(b, 15)}
                <span style="font-weight: 600; font-size: 11px; color: ${tierColor};">${escapeHtml(b.title)}</span>
              </div>
            `;
          }).join('') : `
            <!-- Insignia Evolutiva de Antigüedad (Estilo Discord con número) -->
            ${(() => {
              const userDate = user.createdAt || user.since || '2026-01-01';
              const daysSince = Math.max(1, Math.floor((Date.now() - new Date(userDate).getTime()) / (1000 * 60 * 60 * 24)));
              let lvl = 1;
              let treeLabel = 'Semilla (<1 mes)';
              if (isOwner || daysSince >= 365) { lvl = 10; treeLabel = 'Primordial (1+ Año)'; }
              else if (daysSince >= 180) { lvl = 6; treeLabel = 'Roble Guardián (6+ Meses)'; }
              else if (daysSince >= 90) { lvl = 4; treeLabel = 'Árbol Maduro (3+ Meses)'; }
              else if (daysSince >= 30) { lvl = 2; treeLabel = 'Brote Joven (1+ Mes)'; }
              return `
                <div class="profile-badge-pill" title="Antigüedad ShubaCore: ${treeLabel} (${daysSince} días activa)" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); font-size: 11.5px; cursor: help;">
                  ${getBadgeIconHtml({ id: 'badge_evolution_tree', isEvolving: true, evolutionType: 'seniority', currentStage: { level: lvl } }, 16)}
                  <span style="font-weight: 600; font-size: 11px; color: #10b981;">${treeLabel}</span>
                </div>
              `;
            })()}

            <!-- Insignia Pionero Fundador -->
            <div class="profile-badge-pill" title="Pionero Fundador de ShubaCore Network" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); font-size: 11.5px; cursor: help;">
              <span style="font-size: 13px;">👑</span>
              <span style="font-weight: 600; font-size: 11px; color: #f59e0b;">Pionero Alfa</span>
            </div>

            <!-- Insignia Horas Jugadas -->
            ${(() => {
              const h = (Number(user.playTimeSeconds) || 0) / 3600;
              if (isOwner || h >= 500) {
                return '<div class="profile-badge-pill" title="Titán legendario de Minecraft (+500 Horas)" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.4); font-size: 11.5px; cursor: help;"><span style="font-size: 13px;">💎</span><span style="font-weight: 600; font-size: 11px; color: #38bdf8;">Leyenda (500h+)</span></div>';
              } else if (h >= 100) {
                return '<div class="profile-badge-pill" title="Maestro de la supervivencia (+100 Horas)" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(234, 179, 8, 0.15); border: 1px solid rgba(234, 179, 8, 0.4); font-size: 11.5px; cursor: help;"><span style="font-size: 13px;">🥇</span><span style="font-weight: 600; font-size: 11px; color: #eab308;">Maestro (100h+)</span></div>';
              } else if (h >= 50) {
                return '<div class="profile-badge-pill" title="Explorador veterano (+50 Horas)" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(148, 163, 184, 0.15); border: 1px solid rgba(148, 163, 184, 0.4); font-size: 11.5px; cursor: help;"><span style="font-size: 13px;">🥈</span><span style="font-weight: 600; font-size: 11px; color: #cbd5e1;">Veterano (50h+)</span></div>';
              } else if (h >= 5) {
                return '<div class="profile-badge-pill" title="Iniciado Shuba (+5 Horas)" style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; background: rgba(249, 115, 22, 0.15); border: 1px solid rgba(249, 115, 22, 0.4); font-size: 11.5px; cursor: help;"><span style="font-size: 13px;">🥉</span><span style="font-weight: 600; font-size: 11px; color: #f97316;">Iniciado (5h+)</span></div>';
              }
              return '';
            })()}
          `}
        </div>
      </div>

      ${user.bio ? `
        <div style="background: rgba(0,0,0,0.25); border-left: 3px solid #10b981; padding: 10px 12px; border-radius: 4px;">
          <small style="color: var(--text-dim); display: block; margin-bottom: 4px;" data-i18n="social.bioTitle">${window.i18n?.t ? window.i18n.t('social.bioTitle', 'Descripción Personal:') : 'Descripción Personal:'}</small>
          <p style="margin: 0; font-size: 12px; color: var(--text-primary); font-style: italic;">"${escapeHtml(user.bio)}"</p>
        </div>
      ` : ''}

      <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border);">
        ${!isMe ? (isFriend ? `
          <button class="btn btn-secondary btn-small" id="btn-modal-chat-profile" style="display: flex; align-items: center; gap: 6px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <span data-i18n="social.openChat">${window.i18n?.t ? window.i18n.t('social.openChat', '💬 Abrir Chat') : '💬 Abrir Chat'}</span>
          </button>
        ` : `
          <button class="btn btn-primary btn-small" id="btn-modal-add-profile">
            <span data-i18n="social.addFriend">${window.i18n?.t ? window.i18n.t('social.addFriend', '+ Agregar Amigo') : '+ Agregar Amigo'}</span>
          </button>
        `) : ''}
        <button class="btn btn-secondary btn-small" id="btn-modal-close-profile" data-i18n="common.close">${window.i18n?.t ? window.i18n.t('common.close', 'Cerrar') : 'Cerrar'}</button>
      </div>
    `;

    const canvas = document.getElementById('modal-profile-avatar');
    if (canvas) renderSkinFaceToCanvas(skinUrl, canvas);

    userProfileModalBody.querySelectorAll('.popout-clickable-badge').forEach((el) => {
      const bid = el.getAttribute('data-badge-id');
      const badgeObj = unlockedBadges.find((x) => x.id === bid);
      if (badgeObj && badgeObj.isEvolving) {
        el.addEventListener('click', () => {
          if (typeof openBadgeEvolutionModal === 'function') openBadgeEvolutionModal(badgeObj);
        });
      }
    });

    const btnClose = document.getElementById('btn-modal-close-profile');
    if (btnClose) {
      btnClose.addEventListener('click', closeUserProfileModal);
    }

    const btnChat = document.getElementById('btn-modal-chat-profile');
    if (btnChat) {
      btnChat.addEventListener('click', () => {
        closeUserProfileModal();
        let targetFriend = (cachedFriendsList || []).find(f => 
          (f.friendId && (f.friendId === user.id || f.friendId === user.friendId)) ||
          (f.username && user.username && f.username.toLowerCase() === user.username.toLowerCase())
        ) || user;
        openFriendChat(targetFriend);
      });
    }

    const btnAdd = document.getElementById('btn-modal-add-profile');
    if (btnAdd) {
      btnAdd.addEventListener('click', async () => {
        btnAdd.disabled = true;
        try {
          const res = await api.friends.sendRequest(user.username);
          if (res && res.success) {
            btnAdd.textContent = '✔ Solicitud Enviada';
            showToast(`¡Solicitud de amistad enviada a @${user.username}!`, 'success');
            await loadFriendsView();
          } else {
            alert(res?.error || 'Error al enviar solicitud.');
            btnAdd.disabled = false;
          }
        } catch (err) {
          alert('Error al enviar: ' + err.message);
          btnAdd.disabled = false;
        }
      });
    }

    modalUserProfile.classList.add('active');
    modalUserProfile.style.setProperty('display', 'flex', 'important');
  }

  if (btnCloseUserProfileModal) {
    btnCloseUserProfileModal.addEventListener('click', closeUserProfileModal);
  }

  if (modalUserProfile) {
    modalUserProfile.addEventListener('click', (e) => {
      if (e.target === modalUserProfile) {
        closeUserProfileModal();
      }
    });
  }

  // ==========================================
  // FUNCIONES DE CHAT DIRECTO Y MENSAJERÍA
  // ==========================================
  async function openFriendChat(friend) {
    if (!friend) return;
    activeChatFriend = friend;
    if (panelSocialFriends) panelSocialFriends.style.display = 'none';
    if (panelSocialPending) panelSocialPending.style.display = 'none';
    if (panelSocialChat) panelSocialChat.style.display = 'flex';

    if (chatFriendName) chatFriendName.textContent = friend.displayName || friend.username;
    if (chatFriendTypeBadge) {
      const isPrem = friend.accountType === 'premium' || Boolean(friend.msGamertag);
      chatFriendTypeBadge.textContent = isPrem ? 'PREMIUM' : 'SHUBA';
      chatFriendTypeBadge.className = isPrem ? 'badge badge-success' : 'badge badge-offline';
    }

    if (chatFriendPresenceDot && chatFriendStatus) {
      let isRecent = true;
      if (friend.lastSeen) {
        const diffMs = Date.now() - new Date(friend.lastSeen).getTime();
        if (diffMs > 3 * 60 * 1000) isRecent = false;
      }
      const hasActiveGame = Boolean(friend.currentGame && friend.currentGame.server);
      const isPlaying = friend.status === 'playing' && hasActiveGame && isRecent;
      const isOnline = (isPlaying || friend.status === 'online') && isRecent;
      chatFriendPresenceDot.className = `presence-dot ${isPlaying ? 'playing' : (isOnline ? 'online' : 'offline')}`;
      chatFriendStatus.textContent = isPlaying 
        ? `Jugando a ${friend.currentGame?.worldName || 'Minecraft'} (MC ${friend.currentGame?.mc || ''})` 
        : (isOnline ? 'En línea' : 'Desconectado');
    }

    const skinUrl = friend.skinUrl || `https://mc-heads.net/skin/${encodeURIComponent(friend.username)}`;
    if (chatFriendAvatar) renderSkinFaceToCanvas(skinUrl, chatFriendAvatar);

    if (btnChatInviteGame) {
      const isGameRunning = typeof activeSessionsCount === 'number' && activeSessionsCount > 0;
      btnChatInviteGame.style.display = isGameRunning ? 'inline-flex' : 'none';
    }

    if (chatMessagesContainer) {
      chatMessagesContainer.innerHTML = '<div style="color: var(--text-dim); text-align: center; font-size: 12px; margin: auto;">Cargando mensajes...</div>';
    }

    try {
      const conversation = await api.chat.getConversation(friend.friendId);
      renderChatMessages(conversation, friend);
      await api.chat.markAsRead(friend.friendId).catch(() => {});
      unreadChatCounts[friend.friendId] = 0;
      updateChatBadges();
    } catch (err) {
      if (chatMessagesContainer) {
        chatMessagesContainer.innerHTML = `<div class="empty-state">No se pudieron cargar los mensajes: ${escapeHtml(err.message)}</div>`;
      }
    }

    if (inputChatMessage) {
      inputChatMessage.focus();
    }
  }

  function closeFriendChat() {
    activeChatFriend = null;
    if (panelSocialChat) panelSocialChat.style.display = 'none';
    if (panelSocialFriends) panelSocialFriends.style.display = 'flex';
    loadFriendsView();
  }

  function renderChatMessages(messages, friend) {
    if (!chatMessagesContainer) return;
    chatMessagesContainer.innerHTML = '';

    if (!Array.isArray(messages) || messages.length === 0) {
      chatMessagesContainer.innerHTML = `
        <div style="margin: auto; text-align: center; color: var(--text-dim); padding: 20px;">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 8px; opacity: 0.6;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          <p style="font-size: 13px; font-weight: 500; color: var(--text-secondary);">Comienza a chatear con @${escapeHtml(friend.username)}</p>
          <small style="font-size: 11px;">Ponte de acuerdo para jugar juntos o invítalo a tu partida.</small>
        </div>
      `;
      return;
    }

    messages.forEach((msg) => {
      appendChatMessageBubble(msg, friend);
    });

    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
  }

  function appendChatMessageBubble(msg, friend) {
    if (!chatMessagesContainer) return;
    const isSentByMe = msg.sender_id !== friend.friendId;

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.flexDirection = 'column';
    row.style.alignSelf = isSentByMe ? 'flex-end' : 'flex-start';
    row.style.maxWidth = '75%';

    const timeStr = msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

    const bubble = document.createElement('div');
    if (isSentByMe) {
      bubble.style.background = 'linear-gradient(135deg, #10b981, #059669)';
      bubble.style.color = '#ffffff';
      bubble.style.borderRadius = '14px 14px 3px 14px';
    } else {
      bubble.style.background = 'rgba(255, 255, 255, 0.08)';
      bubble.style.border = '1px solid rgba(255, 255, 255, 0.12)';
      bubble.style.color = '#f1f5f9';
      bubble.style.borderRadius = '14px 14px 14px 3px';
    }
    bubble.style.padding = '8px 14px';
    bubble.style.fontSize = '13px';
    bubble.style.wordBreak = 'break-word';
    bubble.style.boxShadow = '0 2px 6px rgba(0,0,0,0.2)';
    bubble.innerHTML = escapeHtml(msg.content);

    const meta = document.createElement('span');
    meta.style.fontSize = '10px';
    meta.style.color = 'var(--text-dim)';
    meta.style.marginTop = '2px';
    meta.style.alignSelf = isSentByMe ? 'flex-end' : 'flex-start';
    meta.textContent = timeStr;

    row.appendChild(bubble);
    row.appendChild(meta);
    chatMessagesContainer.appendChild(row);
  }

  async function handleSendChatMessage() {
    if (!activeChatFriend || !inputChatMessage) return;
    const content = inputChatMessage.value.trim();
    if (!content) return;

    inputChatMessage.value = '';
    try {
      const res = await api.chat.sendMessage(activeChatFriend.friendId, content);
      if (res && res.success && res.message) {
        appendChatMessageBubble(res.message, activeChatFriend);
        if (chatMessagesContainer) {
          chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
        }
      } else {
        alert(res?.error || 'Error al enviar el mensaje.');
      }
    } catch (err) {
      alert('Error de conexión al enviar mensaje: ' + err.message);
    }
  }

  if (btnChatBack) btnChatBack.addEventListener('click', closeFriendChat);
  if (btnChatClose) btnChatClose.addEventListener('click', closeFriendChat);
  if (btnSendChatMessage) btnSendChatMessage.addEventListener('click', handleSendChatMessage);
  if (inputChatMessage) {
    inputChatMessage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSendChatMessage();
      }
    });
  }

  if (btnChatInviteGame) {
    btnChatInviteGame.addEventListener('click', async () => {
      if (!activeChatFriend) return;
      const sess = await api.auth.getSavedSession().catch(() => null);
      const shubaAcc = sess?.shubacoreAccount;
      const currentGame = shubaAcc?.currentGame;
      let text = '🚀 ¡Hola! ¿Jugamos? Entra a mi mundo en LAN.';
      if (currentGame && currentGame.server) {
        text = `🚀 ¡Únete a mi partida de Minecraft! Servidor LAN de ShubaHost: ${currentGame.server} (Mundo: ${currentGame.worldName || 'LAN'})`;
      }
      if (inputChatMessage) inputChatMessage.value = text;
      handleSendChatMessage();
    });
  }

  // ==========================================
  // REALTIME Y NOTIFICACIONES DE ESCRITORIO
  // ==========================================
  try {
    api.friends.startRealtime().catch(() => {});

    api.events.on('social:realtime-update', async (update) => {
      if (!update) return;

      if (update.table === 'direct_messages' && update.new) {
        const newMsg = update.new;
        const sess = await api.auth.getSavedSession().catch(() => null);
        const myId = sess?.shubacoreAccount?.id;

        if (myId && newMsg.receiver_id === myId) {
          if (activeChatFriend && activeChatFriend.friendId === newMsg.sender_id) {
            appendChatMessageBubble(newMsg, activeChatFriend);
            if (chatMessagesContainer) chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
            api.chat.markAsRead(newMsg.sender_id).catch(() => {});
          } else {
            unreadChatCounts[newMsg.sender_id] = (unreadChatCounts[newMsg.sender_id] || 0) + 1;
            updateChatBadges();

            const senderFriend = cachedFriendsList.find(f => f.friendId === newMsg.sender_id);
            const senderName = senderFriend?.displayName || senderFriend?.username || 'Amigo';

            api.system.showNotification({
              title: `💬 Mensaje de @${senderName}`,
              body: newMsg.content,
              action: 'open-chat',
              payload: senderFriend || { friendId: newMsg.sender_id, username: senderName }
            }).catch(() => {});
          }
        }
      } else if (update.table === 'profiles') {
        api.friends.getList().then((updatedFriends) => {
          (updatedFriends || []).forEach((fr) => {
            const isRecent = fr.lastSeen ? (Date.now() - new Date(fr.lastSeen).getTime() < 3 * 60 * 1000) : false;
            if (fr.status === 'playing' && fr.currentGame?.server && isRecent) {
              const serverAddr = fr.currentGame.server;
              if (!notifiedHostServers.has(serverAddr)) {
                notifiedHostServers.add(serverAddr);
                api.system.showNotification({
                  title: `🌐 ¡${fr.displayName || fr.username} abrió su mundo!`,
                  body: `Mundo "${fr.currentGame.worldName || 'LAN'}" en Minecraft ${fr.currentGame.mc || ''}. ¡Haz clic para unirte!`,
                  action: 'join-game',
                  payload: fr.currentGame
                }).catch(() => {});
              }
            }
          });
          if (!activeChatFriend) {
            renderFriendsList(updatedFriends);
          }
        }).catch(() => {});
      } else if (update.table === 'friendships') {
        api.friends.getPending().then((pending) => {
          if (pending?.incoming?.length > 0) {
            const first = pending.incoming[0];
            api.system.showNotification({
              title: '👥 Solicitud de amistad',
              body: `¡@${first.sender?.username || 'Un jugador'} te ha enviado una solicitud de amistad!`,
              action: 'open-pending',
              payload: {}
            }).catch(() => {});
          }
          if (!activeChatFriend) {
            renderPendingRequests(pending);
          }
        }).catch(() => {});
      } else if (update.table === 'game_invites') {
        api.friends.getGameInvites().then((invites) => {
          const count = (invites || []).length;
          if (invitesCountPill) {
            invitesCountPill.textContent = String(count);
            invitesCountPill.style.display = count > 0 ? 'inline-block' : 'none';
          }
          renderGameInvites(invites);

          if (count > 0 && update.eventType === 'INSERT') {
            const latest = invites[0];
            const hostName = latest?.host?.displayName || latest?.host?.username || 'Un amigo';
            api.system.showNotification({
              title: `🎮 ¡${hostName} te invitó a su partida!`,
              body: `Mundo "${latest.worldName || 'ShubaCore'}" en MC ${latest.mcVersion || '26.3'}. Haz clic para unirte.`,
              action: 'open-invites',
              payload: latest
            }).catch(() => {});
            showGameInvitePopup(latest);
          }
        }).catch(() => {});
      }
    });

    api.events.on('shubahost:invite-sent', (data) => {
      if (data && data.target) {
        appendLog(`[ShubaHost In-Game] ¡Invitación enviada con éxito a @${data.target}!`, 'success');
        showToast(`✉ Invitación enviada a @${data.target}`, 'success');
      }
    });

    api.events.on('notification:clicked', async ({ action, payload }) => {
      if (tabViewFriends) tabViewFriends.click();
      if (action === 'open-chat' && payload) {
        let friend = (cachedFriendsList || []).find(f => f.friendId === payload.friendId);
        if (!friend) {
          friend = { friendId: payload.friendId, username: payload.username || 'Amigo', displayName: payload.username || 'Amigo' };
        }
        openFriendChat(friend);
      } else if (action === 'join-game' && payload?.server) {
        await launchJoinGame(payload.server, payload);
      } else if (action === 'open-pending') {
        switchSocialSubtab('pending');
      } else if (action === 'open-invites') {
        switchSocialSubtab('invites');
      }
    });

    // Sincronización activa en tiempo real (Sondeo + Notificaciones en vivo)
    let lastKnownIncomingIds = new Set();
    let hasInitializedIncomingIds = false;
    let lastKnownInvitesIds = new Set();
    let hasInitializedInvitesIds = false;
    let isSocialSyncing = false;
    let communityAutoRefreshCounter = 0;

    async function syncSocialPresenceAndRequests() {
      if (isSocialSyncing) return;
      isSocialSyncing = true;
      try {
        const sess = await api.auth.getSavedSession().catch(() => null);
        const shubaAcc = sess?.shubacoreAccount || await api.auth.getShubaCoreAccount().catch(() => null);
        if (!shubaAcc || !shubaAcc.id) return;

        // Asegurar que el canal realtime de Supabase permanezca vivo
        api.friends.startRealtime().catch(() => {});

        // 1. Consultar solicitudes pendientes
        const pending = await api.friends.getPending().catch(() => ({ incoming: [], outgoing: [] }));
        const incoming = pending?.incoming || [];
        const outgoing = pending?.outgoing || [];
        const incomingIds = incoming.map(r => r.id);

        cachedPendingRequests = pending || { incoming: [], outgoing: [] };

        if (!hasInitializedIncomingIds) {
          lastKnownIncomingIds = new Set(incomingIds);
          hasInitializedIncomingIds = true;
        } else {
          // Detectar solicitudes entrantes nuevas que no se habían notificado
          const newIncoming = incoming.filter(r => !lastKnownIncomingIds.has(r.id));
          if (newIncoming.length > 0) {
            newIncoming.forEach(req => {
              lastKnownIncomingIds.add(req.id);
              const senderName = req.sender?.displayName || req.sender?.username || 'Un jugador';
              api.system.showNotification({
                title: '👥 Solicitud de amistad recibida',
                body: `¡@${senderName} te ha enviado una solicitud de amistad en ShubaCore!`,
                action: 'open-pending',
                payload: {}
              }).catch(() => {});
              showToast(`👥 ¡Nueva solicitud de amistad de @${senderName}!`, 'info', 5000);
              appendLog(`[ShubaCore Social] ¡Nueva solicitud de amistad recibida de @${req.sender?.username || senderName}!`, 'success');
            });
          }
          lastKnownIncomingIds = new Set(incomingIds);
        }

        const incomingCount = incoming.length;
        const totalPending = incomingCount + outgoing.length;
        if (pendingCountPill) pendingCountPill.textContent = String(totalPending);

        // 2. Consultar invitaciones a partida activa
        const invites = await api.friends.getGameInvites().catch(() => []);
        const invitesList = Array.isArray(invites) ? invites : [];
        const inviteIds = invitesList.map(i => i.id);

        if (!hasInitializedInvitesIds) {
          lastKnownInvitesIds = new Set(inviteIds);
          hasInitializedInvitesIds = true;
        } else {
          const newInvites = invitesList.filter(i => !lastKnownInvitesIds.has(i.id));
          if (newInvites.length > 0) {
            newInvites.forEach(inv => {
              lastKnownInvitesIds.add(inv.id);
              const hostName = inv.host?.displayName || inv.host?.username || 'Un amigo';
              api.system.showNotification({
                title: `🎮 ¡${hostName} te invitó a su partida!`,
                body: `Mundo "${inv.worldName || 'LAN'}" en MC ${inv.mcVersion || '26.3'}. Haz clic para unirte.`,
                action: 'open-invites',
                payload: inv
              }).catch(() => {});
              showToast(`🎮 ¡${hostName} te invitó a su partida!`, 'success', 6000);
              showGameInvitePopup(inv);
            });
          }
          lastKnownInvitesIds = new Set(inviteIds);
        }

        if (invitesCountPill) {
          invitesCountPill.textContent = String(invitesList.length);
          invitesCountPill.style.display = invitesList.length > 0 ? 'inline-block' : 'none';
        }

        updateChatBadges(incomingCount + invitesList.length);

        // Si la pestaña social está abierta, refrescar vista correspondiente
        const isSocialOpen = viewFriends && !viewFriends.classList.contains('hidden') && viewFriends.style.display !== 'none';
        if (isSocialOpen && !activeChatFriend) {
          if (currentSocialSubtab === 'pending') {
            renderPendingRequests(pending);
          } else if (currentSocialSubtab === 'invites') {
            renderGameInvites(invitesList);
          } else if (currentSocialSubtab === 'friends') {
            const friends = await api.friends.getList().catch(() => []);
            cachedFriendsList = Array.isArray(friends) ? friends : [];
            if (friendsCountPill) friendsCountPill.textContent = String(cachedFriendsList.length);
            renderFriendsList(cachedFriendsList);
          } else if (currentSocialSubtab === 'community') {
            communityAutoRefreshCounter++;
            if (communityAutoRefreshCounter >= 3) {
              communityAutoRefreshCounter = 0;
              loadCommunityUsers(true);
            }
          }
        }
      } catch (_) {}
      finally {
        isSocialSyncing = false;
      }
    }

    // Sondeo de sincronización activa cada 3.5 segundos en primer o segundo plano
    setInterval(() => {
      syncSocialPresenceAndRequests();
    }, 3500);
  } catch (realtimeErr) {
    console.warn('[Social Realtime Init] Aviso:', realtimeErr);
  }

  // ==========================================
  // SISTEMA DE TOASTS Y NOTIFICACIONES FLOTANTES (BOTTOM-RIGHT)
  // ==========================================
  function ensureToastContainer() {
    let container = document.getElementById('shubacore-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'shubacore-toast-container';
      container.style.cssText = 'position: fixed; bottom: 24px; right: 28px; z-index: 9999999; display: flex; flex-direction: column-reverse; gap: 12px; pointer-events: none; max-width: 380px; width: calc(100% - 56px);';
      document.body.appendChild(container);
    }
    return container;
  }

  let lastToastMsg = '';
  let lastToastTime = 0;

  function showToast(message, type = 'info', durationMs = 3800) {
    const now = Date.now();
    if (message === lastToastMsg && now - lastToastTime < 5000) {
      return;
    }
    lastToastMsg = message;
    lastToastTime = now;

    const container = ensureToastContainer();
    while (container.children.length >= 3) {
      container.removeChild(container.firstChild);
    }
    const toast = document.createElement('div');
    toast.className = 'shuba-toast';
    const bg = type === 'success' ? '#065f46' : (type === 'error' ? '#991b1b' : '#1e293b');
    const border = type === 'success' ? '#10b981' : (type === 'error' ? '#ef4444' : '#3b82f6');
    toast.style.cssText = `background: ${bg}; color: #fff; border: 1px solid ${border}; border-radius: 8px; padding: 10px 14px; font-size: 12.5px; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5); pointer-events: auto; display: flex; align-items: center; justify-content: space-between; gap: 10px; transition: opacity 0.2s, transform 0.2s;`;
    toast.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <span>${message}</span>
      </div>
      <button style="background: transparent; border: none; color: #9ca3af; font-size: 14px; cursor: pointer; padding: 0 4px;" title="Cerrar">✕</button>
    `;

    const closeBtn = toast.querySelector('button');
    let timer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 200);
    }, durationMs);

    closeBtn.addEventListener('click', () => {
      clearTimeout(timer);
      toast.remove();
    });

    container.appendChild(toast);
  }

  function showGameInvitePopup(invite) {
    if (!invite) return;
    const container = ensureToastContainer();
    const hostName = invite.host?.displayName || invite.host?.username || 'Un amigo';
    const worldName = invite.worldName || 'Mundo ShubaHost';
    const mcVer = invite.mcVersion || '26.3';
    const loader = invite.modloader || 'Fabric';

    const card = document.createElement('div');
    card.className = 'shuba-invite-toast';
    card.style.cssText = 'background: #18181b; color: #fff; border: 1px solid #10b981; border-radius: 10px; padding: 14px 16px; box-shadow: 0 14px 30px rgba(0,0,0,0.65), 0 0 20px rgba(16, 185, 129, 0.25); pointer-events: auto; display: flex; flex-direction: column; gap: 10px; transition: opacity 0.25s, transform 0.25s;';

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 20px;">🎮</span>
          <div>
            <strong style="font-size: 13.5px; color: #fff; display: block;">¡Invitación a Partida!</strong>
            <small style="color: #a1a1aa; font-size: 11.5px;">De <b>@${escapeHtml(hostName)}</b></small>
          </div>
        </div>
        <button class="btn-dismiss-invite" style="background: transparent; border: none; color: #9ca3af; font-size: 14px; cursor: pointer; padding: 2px 4px;" title="Descartar">✕</button>
      </div>

      <div style="background: rgba(0,0,0,0.3); border-radius: 6px; padding: 8px 10px; font-size: 11.5px; display: flex; justify-content: space-between; align-items: center;">
        <span style="color: #e4e4e7;">🌍 ${escapeHtml(worldName)}</span>
        <span class="badge badge-success" style="font-size: 10px; padding: 2px 6px;">MC ${escapeHtml(mcVer)} · ${escapeHtml(loader)}</span>
      </div>

      <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 2px;">
        <button class="btn btn-secondary btn-small btn-dismiss-invite-btn" style="font-size: 11px; padding: 5px 10px;">Rechazar</button>
        <button class="btn btn-primary btn-small btn-join-invite-btn" style="font-size: 11.5px; padding: 5px 14px; font-weight: 600;">🚀 Unirse Ahora</button>
      </div>
    `;

    const dismiss = () => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(10px)';
      setTimeout(() => card.remove(), 250);
    };

    let timer = setTimeout(dismiss, 28000);

    card.querySelectorAll('.btn-dismiss-invite, .btn-dismiss-invite-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        clearTimeout(timer);
        dismiss();
      });
    });

    const btnJoin = card.querySelector('.btn-join-invite-btn');
    if (btnJoin) {
      btnJoin.addEventListener('click', async () => {
        clearTimeout(timer);
        dismiss();
        if (invite.serverAddress) {
          await launchJoinGame(invite.serverAddress, {
            worldName: invite.worldName,
            mc: invite.mcVersion,
            loader: invite.modloader
          });
        } else {
          switchSocialSubtab('invites');
        }
      });
    }

    container.appendChild(card);
  }

  // =======================================================
  // GALERÍA DE CAPTURAS DE PANTALLA (F2)
  // =======================================================
  const selectScreenshotsInstanceFilter = document.getElementById('select-screenshots-instance-filter');
  const btnOpenActiveScreenshotsFolder = document.getElementById('btn-open-active-screenshots-folder');
  const btnRefreshScreenshots = document.getElementById('btn-refresh-screenshots');
  const screenshotsGridContainer = document.getElementById('screenshots-grid-container');

  // Modal Lightbox (Fotos)
  const modalScreenshotLightbox = document.getElementById('modal-screenshot-lightbox');
  const btnCloseScreenshotLightbox = document.getElementById('btn-close-lightbox');
  const lightboxFilename = document.getElementById('lightbox-filename');
  const lightboxMeta = document.getElementById('lightbox-meta');
  const btnLightboxCopy = document.getElementById('btn-lightbox-copy');
  const btnLightboxFolder = document.getElementById('btn-lightbox-folder');
  const btnLightboxDelete = document.getElementById('btn-lightbox-delete');

  let currentActiveLightboxScreenshot = null;

  async function loadScreenshotsInstancesFilter() {
    if (!selectScreenshotsInstanceFilter) return;
    try {
      const pRes = await api.profiles.getAll();
      const profiles = Array.isArray(pRes) ? pRes : (pRes?.profiles || []);
      const currentVal = selectScreenshotsInstanceFilter.value || 'all';
      const allOpt = window.i18n?.t ? window.i18n.t('screenshots.allInstances', 'Todas las instancias') : 'Todas las instancias';
      selectScreenshotsInstanceFilter.innerHTML = `<option value="all">${escapeHtml(allOpt)}</option>`;
      (profiles || []).forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Instancia';
        selectScreenshotsInstanceFilter.appendChild(opt);
      });
      selectScreenshotsInstanceFilter.value = currentVal;
    } catch (_) {}
  }

  async function loadScreenshotsGallery() {
    if (!screenshotsGridContainer) return;
    const filterId = selectScreenshotsInstanceFilter?.value || 'all';
    const searchMsg = window.i18n?.t ? window.i18n.t('screenshots.searching', 'Buscando capturas de pantalla...') : 'Buscando capturas de pantalla...';
    screenshotsGridContainer.innerHTML = `<div class="empty-state">${escapeHtml(searchMsg)}</div>`;

    try {
      const items = await api.screenshots.list({ instanceId: filterId, mediaType: 'photos' });

      if (!items || items.length === 0) {
        screenshotsGridContainer.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1; padding: 48px 16px;">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color: var(--text-dim); margin-bottom: 12px;">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            <p style="margin: 0; font-size: 14px; color: var(--text-primary); font-weight: 500;">${escapeHtml(window.i18n?.t ? window.i18n.t('screenshots.emptyTitle', 'No se encontraron capturas de pantalla') : 'No se encontraron capturas de pantalla')}</p>
            <small style="color: var(--text-muted); margin-top: 4px; display: block;">${escapeHtml(window.i18n?.t ? window.i18n.t('screenshots.emptyDesc', 'Presiona F2 en el juego para tomar fotos de tus mundos y servidores.') : 'Presiona F2 en el juego para tomar fotos de tus mundos y servidores.')}</small>
          </div>
        `;
        return;
      }

      screenshotsGridContainer.innerHTML = '';
      items.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'screenshot-card';

        card.innerHTML = `
          <div class="screenshot-thumb-box" title="Clic para ampliar en pantalla completa">
            <img class="screenshot-thumb" src="${escapeHtml(item.fileUrl)}" alt="${escapeHtml(item.fileName)}" loading="lazy" onerror="this.onerror=null; this.src='assets/logo.png';" />
            <span class="screenshot-badge-instance">${escapeHtml(item.instanceName)}</span>
          </div>
          <div class="screenshot-card-body">
            <span class="screenshot-card-filename" title="${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</span>
            <div class="screenshot-card-meta">
              <span>${escapeHtml(item.dateFormatted)}</span>
              <span>${escapeHtml(item.sizeFormatted)}</span>
            </div>
          </div>
          <div class="screenshot-card-actions">
            <button class="btn btn-secondary btn-compact btn-card-copy" title="Copiar imagen al portapapeles (Ctrl+V en Discord)">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
              <span>Copiar</span>
            </button>
            <button class="btn btn-secondary btn-compact btn-card-folder" title="Mostrar en el Explorador de Windows">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              <span>Carpeta</span>
            </button>
            <button class="btn btn-danger btn-compact btn-card-delete" title="Eliminar archivo">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        // Click en la tarjeta o thumbnail para ampliar en pantalla completa
        card.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          openScreenshotLightbox(item);
        });

        // Copiar al portapapeles
        const btnCopy = card.querySelector('.btn-card-copy');
        if (btnCopy) {
          btnCopy.addEventListener('click', async (e) => {
            e.stopPropagation();
            try {
              await api.screenshots.copyToClipboard(item.filePath);
              btnCopy.innerHTML = '<span>✔ ¡Copiada!</span>';
              setTimeout(() => {
                btnCopy.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg><span>Copiar</span>';
              }, 2000);
              appendLog('[Capturas] Imagen copiada al portapapeles. Pégala directamente con Ctrl+V en Discord o Paint.', 'success');
            } catch (err) {
              alert(`Error al copiar: ${err.message}`);
            }
          });
        }

        // Mostrar en carpeta
        const btnFolder = card.querySelector('.btn-card-folder');
        if (btnFolder) {
          btnFolder.addEventListener('click', async (e) => {
            e.stopPropagation();
            await api.screenshots.showInFolder(item.filePath);
          });
        }

        // Botón eliminar
        const btnDel = card.querySelector('.btn-card-delete');
        if (btnDel) {
          btnDel.addEventListener('click', async (e) => {
            e.stopPropagation();
            const confirmed = await showConfirmDialog(`¿Eliminar la captura "${item.fileName}"?`, 'Eliminar Captura');
            if (confirmed) {
              await api.screenshots.delete(item.filePath);
              loadScreenshotsGallery();
            }
          });
        }

        screenshotsGridContainer.appendChild(card);
      });
    } catch (err) {
      screenshotsGridContainer.innerHTML = `<div class="empty-state">Error cargando capturas: ${escapeHtml(err.message)}</div>`;
    }
  }

  function openScreenshotLightbox(item) {
    if (!modalScreenshotLightbox) return;
    currentActiveLightboxScreenshot = item;
    const modalImg = document.getElementById('lightbox-image');
    if (modalImg) modalImg.src = item.fileUrl;
    if (lightboxFilename) lightboxFilename.textContent = item.fileName;
    if (lightboxMeta) lightboxMeta.textContent = `Instancia: ${item.instanceName} · ${item.sizeFormatted} · ${item.dateFormatted}`;
    modalScreenshotLightbox.classList.remove('hidden');
  }

  function closeScreenshotLightbox() {
    if (!modalScreenshotLightbox) return;
    modalScreenshotLightbox.classList.add('hidden');
    currentActiveLightboxScreenshot = null;
    const modalImg = document.getElementById('lightbox-image');
    if (modalImg) modalImg.src = '';
  }

  if (btnCloseScreenshotLightbox) {
    btnCloseScreenshotLightbox.addEventListener('click', closeScreenshotLightbox);
  }

  if (modalScreenshotLightbox) {
    modalScreenshotLightbox.addEventListener('click', (e) => {
      if (e.target === modalScreenshotLightbox) {
        closeScreenshotLightbox();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modalScreenshotLightbox.classList.contains('hidden')) {
        closeScreenshotLightbox();
      }
    });
  }

  if (btnLightboxCopy) {
    btnLightboxCopy.addEventListener('click', async () => {
      if (!currentActiveLightboxScreenshot) return;
      try {
        await api.screenshots.copyToClipboard(currentActiveLightboxScreenshot.filePath);
        const originalText = btnLightboxCopy.innerHTML;
        btnLightboxCopy.innerHTML = '<span>✔ ¡Copiada al Portapapeles!</span>';
        setTimeout(() => {
          btnLightboxCopy.innerHTML = originalText;
        }, 2200);
        appendLog('[Capturas] Captura copiada al portapapeles. Pégala con Ctrl+V en Discord.', 'success');
      } catch (err) {
        alert(`Error al copiar: ${err.message}`);
      }
    });
  }

  if (btnLightboxFolder) {
    btnLightboxFolder.addEventListener('click', async () => {
      if (currentActiveLightboxScreenshot) {
        await api.screenshots.showInFolder(currentActiveLightboxScreenshot.filePath);
      }
    });
  }

  if (btnLightboxDelete) {
    btnLightboxDelete.addEventListener('click', async () => {
      if (!currentActiveLightboxScreenshot) return;
      const confirmed = await showConfirmDialog(`¿Eliminar definitivamente la captura "${currentActiveLightboxScreenshot.fileName}"?`, 'Eliminar Captura');
      if (confirmed) {
        await api.screenshots.delete(currentActiveLightboxScreenshot.filePath);
        closeScreenshotLightbox();
        loadScreenshotsGallery();
      }
    });
  }

  if (selectScreenshotsInstanceFilter) {
    selectScreenshotsInstanceFilter.addEventListener('change', () => {
      loadScreenshotsGallery();
    });
  }

  if (btnRefreshScreenshots) {
    btnRefreshScreenshots.addEventListener('click', () => {
      loadScreenshotsGallery();
    });
  }

  if (btnOpenActiveScreenshotsFolder) {
    btnOpenActiveScreenshotsFolder.addEventListener('click', async () => {
      const filterId = selectScreenshotsInstanceFilter?.value || 'all';
      await api.screenshots.openFolder(filterId);
    });
  }

  // =======================================================
  // LIMPIADOR INTELIGENTE DE BASURA Y CACHÉ (1 CLIC)
  // =======================================================
  const btnScanGarbageSettings = document.getElementById('btn-scan-garbage-settings');
  const btnCleanGarbageSettings = document.getElementById('btn-clean-garbage-settings');
  const cleanerStatusBoxSettings = document.getElementById('cleaner-status-box-settings');
  const cleanerStatusTextSettings = document.getElementById('cleaner-status-text-settings');
  const btnCleanInstanceGarbage = document.getElementById('btn-clean-instance-garbage');

  async function handleGarbageScan(targetPath = null) {
    if (!api.cleaner) return;
    if (cleanerStatusBoxSettings) {
      cleanerStatusBoxSettings.style.display = 'block';
      if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = '🔍 Escaneando logs comprimidos (.log.gz), crash-reports antiguos y caché temporal...';
    }
    try {
      const res = await api.cleaner.scan(targetPath);
      if (res && res.success) {
        const msg = res.totalFiles > 0
          ? `⚠️ Se encontraron <strong>${res.totalFiles}</strong> archivos basura (<strong>${res.totalFormatted}</strong>) listos para eliminar de forma segura.`
          : `✅ Sistema optimizado: 0 archivos basura encontrados. Tu espacio está 100% limpio.`;
        if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = msg;
        appendLog(`[Limpiador] Escaneo: ${res.totalFiles} archivos (${res.totalFormatted}) encontrados.`, 'info');
      }
    } catch (err) {
      if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = `<span style="color: #ef4444;">Error al escanear: ${escapeHtml(err.message)}</span>`;
    }
  }

  async function handleGarbageClean(targetPath = null) {
    if (!api.cleaner) return;
    if (cleanerStatusBoxSettings) {
      cleanerStatusBoxSettings.style.display = 'block';
      if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = '🧹 Eliminando archivos basura de forma segura...';
    }
    try {
      const res = await api.cleaner.clean(targetPath);
      if (res && res.success) {
        const msg = res.cleanedFiles > 0
          ? `🎉 ¡Limpieza completada! Se eliminaron <strong>${res.cleanedFiles}</strong> archivos y se liberaron <strong>${res.freedFormatted}</strong> de disco.`
          : `✅ No se encontraron archivos temporales para borrar. Tu disco ya está limpio.`;
        if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = msg;
        appendLog(`[Limpiador] Limpieza completada: ${res.cleanedFiles} archivos eliminados, ${res.freedFormatted} liberados.`, 'success');
        showToast(res.cleanedFiles > 0 ? `🧹 ¡Liberados ${res.freedFormatted} de disco!` : 'Limpieza completada.', 'success');
      }
    } catch (err) {
      if (cleanerStatusTextSettings) cleanerStatusTextSettings.innerHTML = `<span style="color: #ef4444;">Error al limpiar: ${escapeHtml(err.message)}</span>`;
    }
  }

  if (btnScanGarbageSettings) btnScanGarbageSettings.addEventListener('click', () => handleGarbageScan(null));
  if (btnCleanGarbageSettings) btnCleanGarbageSettings.addEventListener('click', () => handleGarbageClean(null));
  if (btnCleanInstanceGarbage) {
    btnCleanInstanceGarbage.addEventListener('click', () => {
      const activeProf = profilesCache.find((p) => p.id === activeProfileId);
      const instPath = activeProf?.instancePath || null;
      handleGarbageClean(instPath);
    });
  }

  // =======================================================
  // OPTIMIZACIONES NATIVAS (OPTIONS.TXT — 100% SIN MODS)
  // =======================================================
  const switchHudFullbright = document.getElementById('switch-hud-fullbright');
  const statusHudFullbright = document.getElementById('status-hud-fullbright');
  const switchHudAutosprint = document.getElementById('switch-hud-autosprint');
  const statusHudAutosprint = document.getElementById('status-hud-autosprint');
  const switchHudNoClouds = document.getElementById('switch-hud-noclouds');
  const statusHudNoClouds = document.getElementById('status-hud-noclouds');
  const switchHudEntityShadows = document.getElementById('switch-hud-entityshadows');
  const statusHudEntityShadows = document.getElementById('status-hud-entityshadows');
  const switchHudNoVsync = document.getElementById('switch-hud-novsync');
  const statusHudNoVsync = document.getElementById('status-hud-novsync');
  const btnRefreshHudState = document.getElementById('btn-refresh-hud-state');

  function updateHudStatusText(elem, isChecked) {
    if (!elem) return;
    elem.textContent = isChecked ? (window.i18n?.t ? window.i18n.t('common.enabled', 'Activado') : 'Activado') : (window.i18n?.t ? window.i18n.t('common.disabled', 'Desactivado') : 'Desactivado');
    elem.classList.toggle('active', !!isChecked);
  }

  async function loadHudState() {
    try {
      const activeProfile = await api.profiles.getActive();
      const instanceDir = activeProfile?.instancePath || activeProfile?.gameDirectory || currentActiveProfile?.instancePath;
      if (!instanceDir) return;

      const res = await api.hud.getState(instanceDir);
      if (res && res.success && res.options) {
        if (switchHudFullbright) {
          switchHudFullbright.checked = !!res.options.fullbright;
          updateHudStatusText(statusHudFullbright, switchHudFullbright.checked);
        }
        if (switchHudAutosprint) {
          switchHudAutosprint.checked = !!res.options.autoSprint;
          updateHudStatusText(statusHudAutosprint, switchHudAutosprint.checked);
        }
        if (switchHudNoClouds) {
          switchHudNoClouds.checked = !!res.options.noClouds;
          updateHudStatusText(statusHudNoClouds, switchHudNoClouds.checked);
        }
        if (switchHudEntityShadows) {
          const isShadowsDisabled = (res.options.entityShadows === false || !!res.options.noEntityShadows);
          switchHudEntityShadows.checked = isShadowsDisabled;
          updateHudStatusText(statusHudEntityShadows, isShadowsDisabled);
        }
        if (switchHudNoVsync) {
          const isVsyncDisabled = (res.options.enableVsync === false || !!res.options.noVsync);
          switchHudNoVsync.checked = isVsyncDisabled;
          updateHudStatusText(statusHudNoVsync, isVsyncDisabled);
        }
        if (switchHudCustomSplash) {
          const isSplashOn = currentActiveProfile?.customSplash !== false;
          switchHudCustomSplash.checked = isSplashOn;
          updateHudStatusText(statusHudCustomSplash, isSplashOn);
        }
        const switchHudController = document.getElementById('switch-hud-controller');
        const statusHudController = document.getElementById('status-hud-controller');
        if (switchHudController) {
          const isControllerOn = !!(currentActiveProfile?.controllerSupport);
          switchHudController.checked = isControllerOn;
          updateHudStatusText(statusHudController, isControllerOn);
        }
        if (typeof loadControllerMapping === 'function') {
          loadControllerMapping(currentActiveProfile?.instancePath || null).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('[HUD] Error cargando estado de opciones:', err.message);
    }
  }

  async function handleOptionToggle(optionKey, value, statusElem) {
    try {
      const activeProfile = await api.profiles.getActive();
      const instanceDir = activeProfile?.instancePath || activeProfile?.gameDirectory || currentActiveProfile?.instancePath;
      if (!instanceDir) return;
      const res = await api.hud.setOption(instanceDir, optionKey, value);
      if (res && res.reason === 'game_running') {
        appendLog(`[Optimizaciones] Bloqueado: No se puede modificar options.txt mientras Minecraft está en ejecución.`, 'warn');
        if (statusElem) {
          const prevVal = !value;
          updateHudStatusText(statusElem, prevVal);
        }
        return;
      }
      updateHudStatusText(statusElem, value);
      appendLog(`[Optimizaciones] Ajuste "${optionKey}" ${value ? 'ACTIVADO' : 'DESACTIVADO'} en options.txt.`, 'info');
    } catch (err) {
      alert(`Error al actualizar options.txt: ${err.message}`);
    }
  }

  if (switchHudFullbright) {
    switchHudFullbright.addEventListener('change', (e) => handleOptionToggle('fullbright', e.target.checked, statusHudFullbright));
  }
  if (switchHudAutosprint) {
    switchHudAutosprint.addEventListener('change', (e) => handleOptionToggle('autoSprint', e.target.checked, statusHudAutosprint));
  }
  if (switchHudNoClouds) {
    switchHudNoClouds.addEventListener('change', (e) => handleOptionToggle('noClouds', e.target.checked, statusHudNoClouds));
  }
  if (switchHudEntityShadows) {
    switchHudEntityShadows.addEventListener('change', (e) => handleOptionToggle('noEntityShadows', e.target.checked, statusHudEntityShadows));
  }
  if (switchHudNoVsync) {
    switchHudNoVsync.addEventListener('change', (e) => handleOptionToggle('noVsync', e.target.checked, statusHudNoVsync));
  }

  const switchHudCustomSplash = document.getElementById('switch-hud-custom-splash');
  const statusHudCustomSplash = document.getElementById('status-hud-custom-splash');

  if (switchHudCustomSplash) {
    switchHudCustomSplash.addEventListener('change', async (e) => {
      const isChecked = e.target.checked;
      updateHudStatusText(statusHudCustomSplash, isChecked);
      if (currentActiveProfile) {
        currentActiveProfile.customSplash = isChecked;
        await api.profiles.update(currentActiveProfile.id, { customSplash: isChecked });
        const targetDir = currentActiveProfile.instancePath || null;
        if (targetDir && api.splash) {
          if (isChecked) {
            await api.splash.inject({ instancePath: targetDir, mcVersion: currentActiveProfile.mcVersion });
          } else {
            await api.splash.remove({ instancePath: targetDir });
          }
        }
      }
      appendLog(`[Splash Screen] Pantalla de carga personalizada ${isChecked ? 'ACTIVADA' : 'DESACTIVADA'}.`, 'info');
    });
  }

  const switchHudController = document.getElementById('switch-hud-controller');
  const statusHudController = document.getElementById('status-hud-controller');
  if (switchHudController) {
    switchHudController.addEventListener('change', async (e) => {
      const isChecked = e.target.checked;
      updateHudStatusText(statusHudController, isChecked);
      if (currentActiveProfile) {
        currentActiveProfile.controllerSupport = isChecked;
        await api.profiles.update(currentActiveProfile.id, { controllerSupport: isChecked });
        if (isChecked && api.controller) {
          await api.controller.ensure();
        }
      }
      appendLog(`[Mando] Soporte nativo para mando ${isChecked ? 'ACTIVADO' : 'DESACTIVADO'} (Java Agent GLFW sin mods).`, 'info');
    });
  }

  // ==========================================
  // ESTUDIO VISUAL DE MAPEO DE MANDO (HTML5 GAMEPAD API & PUENTE WIN32)
  // ==========================================
  let currentControllerMap = null;
  let availableControllerActions = [];
  let selectedButtonIndexToRebind = null;
  let gamepadPollIntervalId = null;

  const gamepadBadge = document.getElementById('gamepad-connection-badge');
  const gamepadBadgeText = document.getElementById('gamepad-connection-text');
  const controllerNavStatusBadge = document.getElementById('controller-nav-status-badge');
  const controllerNavStatusText = document.getElementById('controller-nav-status-text');
  const switchControllerMaster = document.getElementById('switch-controller-master');

  const btnResetControllerMapping = document.getElementById('btn-reset-controller-mapping');
  const btnSaveControllerMapping = document.getElementById('btn-save-controller-mapping');
  const btnViewResetController = document.getElementById('btn-view-reset-controller');
  const btnViewSaveController = document.getElementById('btn-view-save-controller');

  const controllerBindingsGrid = document.getElementById('controller-bindings-grid');
  const controllerViewBindingsGrid = document.getElementById('controller-view-bindings-grid');
  const presetTag = document.getElementById('current-controller-preset-tag');
  const controllerViewPresetTag = document.getElementById('controller-view-preset-tag');

  // Sliders de calibración de sticks
  const sliderDeadzone = document.getElementById('slider-controller-deadzone');
  const deadzoneValueLabel = document.getElementById('deadzone-value-label');
  const sliderSensitivity = document.getElementById('slider-controller-sensitivity');
  const sensitivityValueLabel = document.getElementById('sensitivity-value-label');
  const checkInvertY = document.getElementById('check-controller-invert-y');
  const stickLeftDot = document.getElementById('stick-left-dot');
  const stickRightDot = document.getElementById('stick-right-dot');

  // Modal de Reasignación
  const modalBindGamepad = document.getElementById('modal-bind-gamepad-action');
  const modalBindGamepadTitle = document.getElementById('modal-bind-gamepad-title');
  const modalBindGamepadSubtitle = document.getElementById('modal-bind-gamepad-subtitle');
  const modalGamepadActionsList = document.getElementById('modal-gamepad-actions-list');
  const btnCloseBindGamepadModal = document.getElementById('btn-close-bind-gamepad-modal');
  const btnCancelBindGamepad = document.getElementById('btn-cancel-bind-gamepad');

  async function loadControllerActions() {
    try {
      if (api.controller?.getActions) {
        const res = await api.controller.getActions();
        if (res && res.success && Array.isArray(res.actions)) {
          availableControllerActions = res.actions;
        }
      }
    } catch (e) {
      console.warn('[Gamepad] Error al obtener catálogo de acciones:', e);
    }
  }

  async function loadControllerMapping(instanceDir) {
    try {
      if (!api.controller?.getMap) return;
      if (availableControllerActions.length === 0) {
        await loadControllerActions();
      }
      const targetDir = instanceDir || currentActiveProfile?.instancePath || null;
      const res = await api.controller.getMap({ instanceDir: targetDir });
      if (res && res.success && res.map) {
        currentControllerMap = res.map;
        renderControllerBindingsGrid();
        syncControllerSliders();
        const pName = currentControllerMap.preset || 'Xbox Standard';
        if (presetTag) presetTag.textContent = pName;
        if (controllerViewPresetTag) controllerViewPresetTag.textContent = pName;
      }
    } catch (err) {
      console.warn('[Gamepad] Error al cargar mapa de controles:', err);
    }
  }

  function syncControllerSliders() {
    if (!currentControllerMap) return;
    if (sliderDeadzone) {
      const dz = Math.round((currentControllerMap.deadzone ?? 0.15) * 100);
      sliderDeadzone.value = dz;
      if (deadzoneValueLabel) deadzoneValueLabel.textContent = `${dz}%`;
    }
    if (sliderSensitivity) {
      const sens = Math.round((currentControllerMap.sensitivityX ?? 2.5) * 10);
      sliderSensitivity.value = sens;
      if (sensitivityValueLabel) sensitivityValueLabel.textContent = `${(sens / 10).toFixed(1)}x`;
    }
    if (checkInvertY) {
      checkInvertY.checked = !!currentControllerMap.invertY;
    }
  }

  function renderControllerBindingsGrid() {
    if (!currentControllerMap?.buttons) return;
    const containers = [controllerBindingsGrid, controllerViewBindingsGrid].filter(Boolean);
    containers.forEach(c => c.innerHTML = '');

    const buttons = currentControllerMap.buttons;
    const buttonIndices = Object.keys(buttons).sort((a, b) => Number(a) - Number(b));

    for (const idx of buttonIndices) {
      const btnData = buttons[idx];
      const actionObj = availableControllerActions.find(a => a.id === btnData.action) || {
        id: btnData.action,
        label: btnData.action || 'Desconocido',
        key: btnData.key || ''
      };

      const actionLabel = (window.i18n && actionObj.id)
        ? window.i18n.t(`controller.action.${actionObj.id}`, actionObj.label)
        : actionObj.label;

      let btnLabel = btnData.label || btnData.name || `Botón ${idx}`;
      if (window.i18n && window.i18n.getLanguage() === 'en') {
        btnLabel = btnLabel
          .replace('Botón', 'Button')
          .replace('(Verde)', '(Green)')
          .replace('(Rojo)', '(Red)')
          .replace('(Azul)', '(Blue)')
          .replace('(Amarillo)', '(Yellow)')
          .replace('Bumper Izquierdo', 'Left Bumper')
          .replace('Bumper Derecho', 'Right Bumper')
          .replace('Gatillo Izquierdo', 'Left Trigger')
          .replace('Gatillo Derecho', 'Right Trigger')
          .replace('Click Stick Izq', 'Left Stick Click')
          .replace('Click Stick Der', 'Right Stick Click')
          .replace('Correr', 'Sprint')
          .replace('Agacharse', 'Sneak')
          .replace('D-Pad Arriba', 'D-Pad Up')
          .replace('D-Pad Abajo', 'D-Pad Down')
          .replace('D-Pad Izquierda', 'D-Pad Left')
          .replace('D-Pad Derecha', 'D-Pad Right')
          .replace('(Perspectiva F5)', '(Perspective F5)')
          .replace('(Logros L)', '(Advancements L)');
      }

      containers.forEach(container => {
        const row = document.createElement('div');
        row.className = 'binding-row-item';
        row.id = `binding-row-${idx}`;
        row.setAttribute('data-btn-index', idx);

        row.innerHTML = `
          <div class="binding-btn-info">
            <span class="binding-badge">${btnData.name || idx}</span>
            <span class="binding-btn-name">${btnLabel}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="binding-action-chip">
              <span>${actionLabel}</span>
              ${actionObj.key ? `<span class="chip-key">${actionObj.key}</span>` : ''}
            </span>
            <span style="font-size: 11px; color: var(--text-muted); opacity: 0.6;">✏️</span>
          </div>
        `;

        row.addEventListener('click', () => {
          openRebindModal(idx);
        });

        container.appendChild(row);
      });
    }
  }

  function openRebindModal(btnIndex) {
    selectedButtonIndexToRebind = String(btnIndex);
    const btnData = currentControllerMap?.buttons?.[selectedButtonIndexToRebind] || { name: `Botón ${btnIndex}`, label: `Botón ${btnIndex}` };

    document.querySelectorAll('.gamepad-interactive-btn').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll(`[data-btn-index="${btnIndex}"]`).forEach(el => el.classList.add('selected'));

    if (modalBindGamepadTitle) {
      modalBindGamepadTitle.textContent = `🎮 Asignar Acción: [${btnData.name}] ${btnData.label || ''}`;
    }
    if (modalBindGamepadSubtitle) {
      modalBindGamepadSubtitle.textContent = `Selecciona qué acción de Minecraft se activará al presionar el botón "${btnData.name}":`;
    }

    if (modalGamepadActionsList) {
      modalGamepadActionsList.innerHTML = '';
      for (const action of availableControllerActions) {
        const card = document.createElement('div');
        const isCurrent = btnData.action === action.id;
        card.className = `action-picker-card ${isCurrent ? 'active' : ''}`;
        card.innerHTML = `
          <div class="action-picker-left">
            <span class="action-picker-title">${action.label}</span>
            <span class="action-picker-desc">${action.desc || ''}</span>
          </div>
          ${action.key ? `<span class="action-picker-key-chip">${action.key}</span>` : ''}
        `;
        card.addEventListener('click', () => {
          applyButtonAction(selectedButtonIndexToRebind, action);
        });
        modalGamepadActionsList.appendChild(card);
      }
    }

    if (modalBindGamepad) modalBindGamepad.style.display = 'flex';
  }

  function closeRebindModal() {
    if (modalBindGamepad) modalBindGamepad.style.display = 'none';
    document.querySelectorAll('.gamepad-interactive-btn').forEach(el => el.classList.remove('selected'));
    selectedButtonIndexToRebind = null;
  }

  async function applyButtonAction(btnIndex, action) {
    if (!currentControllerMap) return;
    if (!currentControllerMap.buttons[btnIndex]) {
      currentControllerMap.buttons[btnIndex] = { name: `Button_${btnIndex}` };
    }
    currentControllerMap.buttons[btnIndex].action = action.id;
    currentControllerMap.buttons[btnIndex].key = action.key || '';
    currentControllerMap.preset = 'Personalizado';
    if (presetTag) presetTag.textContent = 'Personalizado';
    if (controllerViewPresetTag) controllerViewPresetTag.textContent = 'Personalizado';

    closeRebindModal();
    renderControllerBindingsGrid();

    try {
      const targetDir = currentActiveProfile?.instancePath || null;
      if (targetDir && api.controller?.saveMap) {
        await api.controller.saveMap({ instanceDir: targetDir, mapData: currentControllerMap });
        appendLog(`[Mando] Botón "${currentControllerMap.buttons[btnIndex].name}" asignado a "${action.label}" (${action.key || 'N/A'}).`, 'info');
      }
    } catch (saveErr) {
      console.warn('[Gamepad] Error al guardar reasignación:', saveErr);
    }
  }

  function setupSvgInteractivity() {
    document.querySelectorAll('.gamepad-interactive-btn').forEach(elem => {
      elem.addEventListener('click', () => {
        const btnIndex = elem.getAttribute('data-btn-index');
        if (btnIndex !== null) {
          openRebindModal(btnIndex);
        }
      });
    });
  }

  function loadControllerView() {
    const isCtrlOn = !!(currentActiveProfile?.controllerSupport);
    if (switchControllerMaster) switchControllerMaster.checked = isCtrlOn;
    if (switchHudController) {
      switchHudController.checked = isCtrlOn;
      updateHudStatusText(statusHudController, isCtrlOn);
    }
    loadControllerMapping(currentActiveProfile?.instancePath || null);
  }

  let isGamepadPollingRunning = false;
  function startGamepadPolling() {
    if (isGamepadPollingRunning) return;
    isGamepadPollingRunning = true;

    function poll() {
      try {
        const gamepads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
        let activePad = null;
        for (let i = 0; i < gamepads.length; i++) {
          if (gamepads[i] && gamepads[i].connected) {
            activePad = gamepads[i];
            break;
          }
        }

        const badges = [
          { badge: gamepadBadge, text: gamepadBadgeText },
          { badge: controllerNavStatusBadge, text: controllerNavStatusText }
        ];

        badges.forEach(({ badge, text }) => {
          if (badge && text) {
            if (activePad) {
              if (!badge.classList.contains('connected')) {
                badge.className = 'badge-status-controller connected';
              }
              const cleanId = (activePad.id || (window.i18n?.t ? window.i18n.t('controller.standardPad', 'Mando Estándar') : 'Mando Estándar')).replace(/\(.*?\)/g, '').trim().slice(0, 32);
              text.textContent = `🎮 ${cleanId} (${window.i18n?.t ? window.i18n.t('controller.connectedStatus', 'Conectado') : 'Conectado'})`;
            } else {
              if (!badge.classList.contains('disconnected')) {
                badge.className = 'badge-status-controller disconnected';
              }
              text.textContent = window.i18n?.t ? window.i18n.t('controller.disconnectedPrompt', '⚠️ Ningún mando conectado (Mueve un joystick o pulsa un botón)') : '⚠️ Ningún mando conectado (Mueve un joystick o pulsa un botón)';
            }
          }
        });

        if (activePad && activePad.buttons) {
          for (let i = 0; i < Math.min(activePad.buttons.length, 16); i++) {
            const btn = activePad.buttons[i];
            const isPressed = !!(btn && (btn.pressed || btn.value > 0.2));
            const svgBtns = document.querySelectorAll(`[data-btn-index="${i}"]`);
            svgBtns.forEach(el => {
              if (isPressed) el.classList.add('pressed');
              else el.classList.remove('pressed');
            });
            const rowItems = document.querySelectorAll(`[id="binding-row-${i}"]`);
            rowItems.forEach(el => {
              if (isPressed) el.classList.add('pressed');
              else el.classList.remove('pressed');
            });
          }

          if (activePad.axes && activePad.axes.length >= 4) {
            const lx = activePad.axes[0] || 0;
            const ly = activePad.axes[1] || 0;
            const rx = activePad.axes[2] || 0;
            const ry = activePad.axes[3] || 0;

            if (stickLeftDot) {
              stickLeftDot.style.transform = `translate(${Math.round(lx * 26)}px, ${Math.round(ly * 26)}px)`;
            }
            if (stickRightDot) {
              stickRightDot.style.transform = `translate(${Math.round(rx * 26)}px, ${Math.round(ry * 26)}px)`;
            }

            const leftKnobModal = document.getElementById('stick-left-knob');
            const leftKnobMain = document.getElementById('main-stick-left-knob');
            if (leftKnobModal) {
              leftKnobModal.setAttribute('cx', String(140 + lx * 8));
              leftKnobModal.setAttribute('cy', String(115 + ly * 8));
            }
            if (leftKnobMain) {
              leftKnobMain.setAttribute('cx', String(190 + lx * 10));
              leftKnobMain.setAttribute('cy', String(165 + ly * 10));
            }
            const rightKnobModal = document.getElementById('stick-right-knob');
            const rightKnobMain = document.getElementById('main-stick-right-knob');
            if (rightKnobModal) {
              rightKnobModal.setAttribute('cx', String(275 + rx * 8));
              rightKnobModal.setAttribute('cy', String(180 + ry * 8));
            }
            if (rightKnobMain) {
              rightKnobMain.setAttribute('cx', String(365 + rx * 10));
              rightKnobMain.setAttribute('cy', String(230 + ry * 10));
            }

            // Enviar cuadro de control al puente Win32 cada 16ms
            if (api.controller?.sendGamepadFrame) {
              api.controller.sendGamepadFrame({
                axes: [lx, ly, rx, ry],
                buttons: Array.from(activePad.buttons).map(b => b.value)
              });
            }
          }
        } else {
          document.querySelectorAll('.gamepad-interactive-btn.pressed').forEach(el => el.classList.remove('pressed'));
          document.querySelectorAll('.binding-row-item.pressed').forEach(el => el.classList.remove('pressed'));
          if (stickLeftDot) stickLeftDot.style.transform = 'translate(0px, 0px)';
          if (stickRightDot) stickRightDot.style.transform = 'translate(0px, 0px)';
        }
      } catch (_) {}
    }

    if (gamepadPollIntervalId) clearInterval(gamepadPollIntervalId);
    gamepadPollIntervalId = setInterval(poll, 16);
  }

  // Sincronización del interruptor maestro de mando
  if (switchControllerMaster) {
    switchControllerMaster.addEventListener('change', async (e) => {
      const isChecked = e.target.checked;
      if (switchHudController) {
        switchHudController.checked = isChecked;
        updateHudStatusText(statusHudController, isChecked);
      }
      if (currentActiveProfile) {
        currentActiveProfile.controllerSupport = isChecked;
        await api.profiles.update(currentActiveProfile.id, { controllerSupport: isChecked });
        if (isChecked && api.controller) {
          await api.controller.ensure();
        }
      }
      appendLog(`[Mando] Soporte nativo para mando ${isChecked ? 'ACTIVADO' : 'DESACTIVADO'} (Puente Win32).`, 'info');
    });
  }

  // Sliders de calibración
  if (sliderDeadzone) {
    sliderDeadzone.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10) || 15;
      if (deadzoneValueLabel) deadzoneValueLabel.textContent = `${val}%`;
      if (currentControllerMap) currentControllerMap.deadzone = val / 100;
    });
  }

  if (sliderSensitivity) {
    sliderSensitivity.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10) || 25;
      const sens = val / 10;
      if (sensitivityValueLabel) sensitivityValueLabel.textContent = `${sens.toFixed(1)}x`;
      if (currentControllerMap) {
        currentControllerMap.sensitivityX = sens;
        currentControllerMap.sensitivityY = sens;
      }
    });
  }

  if (checkInvertY) {
    checkInvertY.addEventListener('change', (e) => {
      if (currentControllerMap) currentControllerMap.invertY = e.target.checked;
    });
  }

  async function executeResetControllerMapping() {
    try {
      const targetDir = currentActiveProfile?.instancePath || null;
      if (targetDir && api.controller?.resetMap) {
        const res = await api.controller.resetMap({ instanceDir: targetDir });
        if (res && res.success && res.map) {
          currentControllerMap = res.map;
          renderControllerBindingsGrid();
          syncControllerSliders();
          const pName = currentControllerMap.preset || 'Xbox Standard';
          if (presetTag) presetTag.textContent = pName;
          if (controllerViewPresetTag) controllerViewPresetTag.textContent = pName;
          appendLog('[Mando] Mapeo restablecido a la configuración estándar de Xbox / Bedrock.', 'info');
        }
      }
    } catch (err) {
      alert(`Error al restablecer mapeo: ${err.message}`);
    }
  }

  async function executeSaveControllerMapping() {
    try {
      const targetDir = currentActiveProfile?.instancePath || null;
      if (targetDir && currentControllerMap && api.controller?.saveMap) {
        await api.controller.saveMap({ instanceDir: targetDir, mapData: currentControllerMap });
        appendLog('[Mando] ✅ Mapeo de controles guardado correctamente en controller-map.json.', 'info');
        alert('¡Mapeo de mando guardado exitosamente en la instancia!');
      }
    } catch (err) {
      alert(`Error al guardar: ${err.message}`);
    }
  }

  if (btnResetControllerMapping) btnResetControllerMapping.addEventListener('click', executeResetControllerMapping);
  if (btnViewResetController) btnViewResetController.addEventListener('click', executeResetControllerMapping);
  if (btnSaveControllerMapping) btnSaveControllerMapping.addEventListener('click', executeSaveControllerMapping);
  if (btnViewSaveController) btnViewSaveController.addEventListener('click', executeSaveControllerMapping);

  const btnTestControllerInjection = document.getElementById('btn-test-controller-injection');
  if (btnTestControllerInjection) {
    btnTestControllerInjection.addEventListener('click', async () => {
      const origHtml = btnTestControllerInjection.innerHTML;
      btnTestControllerInjection.disabled = true;
      btnTestControllerInjection.innerHTML = '<span>⏳ Inyectando (5s)...</span>';
      appendLog('[Mando] Iniciando prueba de inyección Win32 (círculo de cursor + Espacio)...', 'info');

      try {
        if (api.controller?.testInjection) {
          const res = await api.controller.testInjection({ duration: 5000 });
          if (res.success) {
            appendLog('[Mando] ✅ Prueba de inyección de 5s iniciada en segundo plano.', 'info');
          } else {
            appendLog(`[Mando] ⚠️ Aviso en prueba de inyección: ${res.error || res.message}`, 'warn');
          }
        }
      } catch (err) {
        appendLog(`[Mando] ❌ Error en prueba de inyección: ${err.message}`, 'error');
      } finally {
        setTimeout(() => {
          btnTestControllerInjection.disabled = false;
          btnTestControllerInjection.innerHTML = origHtml;
        }, 5000);
      }
    });
  }

  if (btnCloseBindGamepadModal) btnCloseBindGamepadModal.addEventListener('click', closeRebindModal);
  if (btnCancelBindGamepad) btnCancelBindGamepad.addEventListener('click', closeRebindModal);

  window.addEventListener('gamepadconnected', (e) => {
    appendLog(`[Mando] Dispositivo detectado: "${e.gamepad.id}".`, 'info');
  });
  window.addEventListener('gamepaddisconnected', (e) => {
    appendLog(`[Mando] Dispositivo desconectado: "${e.gamepad.id}".`, 'warn');
  });

  setupSvgInteractivity();
  startGamepadPolling();
  loadControllerActions().catch(() => {});

  if (btnRefreshHudState) {
    btnRefreshHudState.addEventListener('click', () => loadHudState());
  }

  // ==========================================
  // SHUBACORE PRO: 1. COMPARTIR E IMPORTAR POR CÓDIGO CORTO
  // ==========================================
  const btnExportProfileCode = document.getElementById('btn-export-profile-code');
  const btnImportProfileCode = document.getElementById('btn-import-profile-code');
  const modalExportCode = document.getElementById('modal-export-code');
  const modalImportCode = document.getElementById('modal-import-code');
  const btnCloseExportCodeModal = document.getElementById('btn-close-export-code-modal');
  const btnCancelExportCode = document.getElementById('btn-cancel-export-code');
  const btnExecuteExportCode = document.getElementById('btn-execute-export-code');
  const selectExportCodeProfile = document.getElementById('select-export-code-profile');
  const exportCodeResultBox = document.getElementById('export-code-result-box');
  const exportCodeLoading = document.getElementById('export-code-loading');
  const displayGeneratedCode = document.getElementById('display-generated-code');
  const btnCopyGeneratedCode = document.getElementById('btn-copy-generated-code');
  const exportCodeDetails = document.getElementById('export-code-details');

  const btnCloseImportCodeModal = document.getElementById('btn-close-import-code-modal');
  const btnCancelImportCode = document.getElementById('btn-cancel-import-code');
  const btnExecuteImportCode = document.getElementById('btn-execute-import-code');
  const inputImportShortcode = document.getElementById('input-import-shortcode');
  const inputImportCodeName = document.getElementById('input-import-code-name');
  const importCodeProgressBox = document.getElementById('import-code-progress-box');
  const importCodeProgressStatus = document.getElementById('import-code-progress-status');
  const importCodeProgressPct = document.getElementById('import-code-progress-pct');
  const importCodeProgressFill = document.getElementById('import-code-progress-fill');
  const importCodeErrorBox = document.getElementById('import-code-error-box');

  const exportCodeInstancesList = document.getElementById('export-code-instances-list');

  async function openExportCodeModal(preselectedProfileId) {
    if (!modalExportCode) return;
    try {
      if (selectExportCodeProfile) {
        selectExportCodeProfile.innerHTML = '';
      }
      if (exportCodeInstancesList) {
        exportCodeInstancesList.innerHTML = '<div class="empty-state" style="padding: 12px; font-size: 12px;">Cargando instancias...</div>';
      }

      modalExportCode.classList.add('active');
      modalExportCode.style.setProperty('display', 'flex', 'important');
      if (exportCodeResultBox) exportCodeResultBox.style.display = 'none';
      if (exportCodeLoading) exportCodeLoading.style.display = 'none';
      if (btnExecuteExportCode) {
        btnExecuteExportCode.disabled = false;
        btnExecuteExportCode.innerHTML = '<span>🚀 Generar Código</span>';
      }

      // Obtener perfiles frescos
      let list = profilesCache;
      if (!list || list.length === 0) {
        const res = await api.profiles.getAll();
        profilesCache = Array.isArray(res) ? res : (res?.profiles || []);
        list = profilesCache;
      }
      if (exportCodeInstancesList) exportCodeInstancesList.innerHTML = '';

      if (!list || list.length === 0) {
        if (exportCodeInstancesList) {
          const noInstMsg = window.i18n?.t ? window.i18n.t('exportCode.noInstances', 'No hay instancias disponibles para compartir.') : 'No hay instancias disponibles para compartir.';
          exportCodeInstancesList.innerHTML = `<div class="empty-state" style="padding: 12px; font-size: 12px;" data-i18n="exportCode.noInstances">${escapeHtml(noInstMsg)}</div>`;
        }
      } else {
        const initialSelectedId = preselectedProfileId || currentActiveProfile?.id || list[0].id;
        list.forEach((p) => {
          if (selectExportCodeProfile) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `${p.name} (MC ${p.mcVersion} · ${p.loader})`;
            if (p.id === initialSelectedId) opt.selected = true;
            selectExportCodeProfile.appendChild(opt);
          }

          if (exportCodeInstancesList) {
            const item = document.createElement('div');
            item.className = `export-instance-item ${p.id === initialSelectedId ? 'selected' : ''}`;
            item.setAttribute('data-profile-id', p.id);
            const iconSrc = p.iconPath && p.iconPath.trim() ? p.iconPath : resolveInstanceIcon(p.icon, p.iconUrl, p);
            const modsCount = p.modsCount ?? (Array.isArray(p.mods) ? p.mods.length : 0);
            item.innerHTML = `
              <img src="${escapeHtml(iconSrc)}" class="export-instance-icon" onerror="this.onerror=null; this.src='assets/logo.png';" alt="Icono" />
              <div style="flex: 1; min-width: 0;">
                <div style="font-weight: 600; font-size: 13px; color: var(--text-primary); text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${escapeHtml(p.name)}</div>
                <div style="font-size: 11.5px; color: var(--text-secondary); display: flex; align-items: center; gap: 6px; margin-top: 2px;">
                  <span class="badge badge-loader" style="font-size: 10px; padding: 1px 6px;">${escapeHtml((p.loader || 'vanilla').toUpperCase())} ${escapeHtml(p.mcVersion || '')}</span>
                  <span>·</span>
                  <span>${modsCount} mods</span>
                </div>
              </div>
              <div class="radio-indicator" style="width: 16px; height: 16px; border-radius: 50%; border: 2px solid ${p.id === initialSelectedId ? 'var(--accent-emerald)' : 'rgba(255,255,255,0.2)'}; display: flex; align-items: center; justify-content: center;">
                <div style="width: 8px; height: 8px; border-radius: 50%; background: ${p.id === initialSelectedId ? 'var(--accent-emerald)' : 'transparent'};"></div>
              </div>
            `;
            item.addEventListener('click', () => {
              document.querySelectorAll('.export-instance-item').forEach((it) => {
                it.classList.remove('selected');
                const radioOuter = it.querySelector('.radio-indicator');
                const radioInner = radioOuter?.querySelector('div');
                if (radioOuter) radioOuter.style.borderColor = 'rgba(255,255,255,0.2)';
                if (radioInner) radioInner.style.background = 'transparent';
              });
              item.classList.add('selected');
              const selOuter = item.querySelector('.radio-indicator');
              const selInner = selOuter?.querySelector('div');
              if (selOuter) selOuter.style.borderColor = 'var(--accent-emerald)';
              if (selInner) selInner.style.background = 'var(--accent-emerald)';
              if (selectExportCodeProfile) selectExportCodeProfile.value = p.id;
            });
            exportCodeInstancesList.appendChild(item);
          }
        });
        if (selectExportCodeProfile) selectExportCodeProfile.value = initialSelectedId;
      }
    } catch (err) {
      console.warn('[ExportCode] Error abriendo modal:', err);
    }
  }

  function closeExportCodeModal() {
    if (modalExportCode) {
      modalExportCode.classList.remove('active');
      modalExportCode.style.setProperty('display', 'none', 'important');
    }
  }

  if (btnExportProfileCode) {
    btnExportProfileCode.addEventListener('click', () => openExportCodeModal());
  }
  if (btnCloseExportCodeModal) {
    btnCloseExportCodeModal.addEventListener('click', closeExportCodeModal);
  }
  if (btnCancelExportCode) {
    btnCancelExportCode.addEventListener('click', closeExportCodeModal);
  }
  if (modalExportCode) {
    modalExportCode.addEventListener('click', (e) => {
      if (e.target === modalExportCode) closeExportCodeModal();
    });
  }

  if (btnExecuteExportCode) {
    btnExecuteExportCode.addEventListener('click', async () => {
      const selectedId = selectExportCodeProfile?.value || currentActiveProfile?.id || (profilesCache && profilesCache[0]?.id);
      if (!selectedId) {
        alert('Por favor selecciona una instancia.');
        return;
      }
      btnExecuteExportCode.disabled = true;
      if (exportCodeLoading) exportCodeLoading.style.display = 'block';
      if (exportCodeResultBox) exportCodeResultBox.style.display = 'none';

      try {
        const res = await api.codeSharer.exportCode(selectedId);
        if (exportCodeLoading) exportCodeLoading.style.display = 'none';
        if (res && res.success) {
          if (exportCodeResultBox) exportCodeResultBox.style.display = 'flex';
          if (displayGeneratedCode) displayGeneratedCode.textContent = res.code;
          if (exportCodeDetails) {
            exportCodeDetails.textContent = `Instancia "${res.profileName}" · MC ${res.mcVersion} (${res.loader}) · ${res.modsCount} mods listados.${res.uploadedToGitHub ? ' · Sincronizado a GitHub' : ''}`;
          }
          btnExecuteExportCode.innerHTML = `<span>${window.i18n?.t ? window.i18n.t('exportCode.generated', '✔ Generado') : '✔ Generado'}</span>`;
          appendLog(`[Compartir Código] Instancia exportada con éxito. Código corto: ${res.code}`, 'success');
        } else {
          alert(`Error al generar código: ${res?.error || 'Desconocido'}`);
          btnExecuteExportCode.disabled = false;
          btnExecuteExportCode.innerHTML = `<span>${window.i18n?.t ? window.i18n.t('exportCode.retry', '🚀 Reintentar') : '🚀 Reintentar'}</span>`;
        }
      } catch (err) {
        if (exportCodeLoading) exportCodeLoading.style.display = 'none';
        btnExecuteExportCode.disabled = false;
        btnExecuteExportCode.innerHTML = `<span>${window.i18n?.t ? window.i18n.t('exportCode.retry', '🚀 Reintentar') : '🚀 Reintentar'}</span>`;
        alert(`Error al compartir instancia: ${err.message}`);
      }
    });
  }

  if (btnCopyGeneratedCode) {
    btnCopyGeneratedCode.addEventListener('click', () => {
      const code = displayGeneratedCode?.textContent;
      if (code && navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => {
          btnCopyGeneratedCode.textContent = window.i18n?.t ? window.i18n.t('exportCode.copiedBtn', '¡Copiado!') : '¡Copiado!';
          setTimeout(() => {
            btnCopyGeneratedCode.textContent = window.i18n?.t ? window.i18n.t('exportCode.copyBtn', '📋 Copiar') : '📋 Copiar';
          }, 2000);
        }).catch(() => {});
      }
    });
  }

  function openImportCodeModal() {
    if (!modalImportCode) return;
    if (inputImportShortcode) inputImportShortcode.value = '';
    if (inputImportCodeName) inputImportCodeName.value = '';
    if (importCodeProgressBox) importCodeProgressBox.style.display = 'none';
    if (importCodeErrorBox) importCodeErrorBox.style.display = 'none';
    if (btnExecuteImportCode) {
      btnExecuteImportCode.disabled = false;
      const installBtnText = window.i18n?.t ? window.i18n.t('importCode.btnInstall', '⚡ Descargar e Instalar') : '⚡ Descargar e Instalar';
      btnExecuteImportCode.innerHTML = `<span data-i18n="importCode.btnInstall">${escapeHtml(installBtnText)}</span>`;
    }
    modalImportCode.classList.add('active');
    modalImportCode.style.setProperty('display', 'flex', 'important');
  }

  function closeImportCodeModal() {
    if (modalImportCode) {
      modalImportCode.classList.remove('active');
      modalImportCode.style.setProperty('display', 'none', 'important');
    }
  }

  if (btnImportProfileCode) {
    btnImportProfileCode.addEventListener('click', () => openImportCodeModal());
  }
  if (btnCloseImportCodeModal) {
    btnCloseImportCodeModal.addEventListener('click', closeImportCodeModal);
  }
  if (btnCancelImportCode) {
    btnCancelImportCode.addEventListener('click', closeImportCodeModal);
  }
  if (modalImportCode) {
    modalImportCode.addEventListener('click', (e) => {
      if (e.target === modalImportCode) closeImportCodeModal();
    });
  }

  if (btnExecuteImportCode) {
    btnExecuteImportCode.addEventListener('click', async () => {
      const rawCode = inputImportShortcode?.value?.trim();
      if (!rawCode) {
        alert('Por favor introduce un código corto (ej. SHUBA-9F2A).');
        return;
      }
      const customName = inputImportCodeName?.value?.trim() || null;

      btnExecuteImportCode.disabled = true;
      if (importCodeProgressBox) importCodeProgressBox.style.display = 'flex';
      if (importCodeErrorBox) importCodeErrorBox.style.display = 'none';
      if (importCodeProgressFill) importCodeProgressFill.style.width = '5%';
      if (importCodeProgressPct) importCodeProgressPct.textContent = '5%';
      if (importCodeProgressStatus) importCodeProgressStatus.textContent = window.i18n?.t ? window.i18n.t('importCode.downloadingManifest', 'Descargando manifiesto de la instancia...') : 'Descargando manifiesto de la instancia...';

      // Listener de progreso
      const unsubProgress = api.events.on('sync:code-progress', (prog) => {
        if (!prog) return;
        if (prog.percent !== undefined && importCodeProgressFill) {
          importCodeProgressFill.style.width = `${Math.min(100, Math.max(0, prog.percent))}%`;
        }
        if (prog.percent !== undefined && importCodeProgressPct) {
          importCodeProgressPct.textContent = `${Math.round(prog.percent)}%`;
        }
        if (prog.message && importCodeProgressStatus) {
          importCodeProgressStatus.textContent = prog.message;
        }
      });

      try {
        const res = await api.codeSharer.importCode({ code: rawCode, customName });
        if (typeof unsubProgress === 'function') unsubProgress();

        if (res && res.success) {
          if (importCodeProgressFill) importCodeProgressFill.style.width = '100%';
          if (importCodeProgressPct) importCodeProgressPct.textContent = '100%';
          if (importCodeProgressStatus) importCodeProgressStatus.textContent = `¡Instancia "${res.profile?.name}" lista! (${res.installedCount} mods instalados).`;

          appendLog(`[Importar Código] Instancia "${res.profile?.name}" importada exitosamente con ${res.installedCount} mods.`, 'success');

          setTimeout(async () => {
            closeImportCodeModal();
            await loadProfiles();
            if (res.profile?.id) {
              await setActiveProfile(res.profile.id);
            }
          }, 1200);
        } else {
          btnExecuteImportCode.disabled = false;
          if (importCodeErrorBox) {
            importCodeErrorBox.textContent = res?.error || 'No se pudo importar la instancia.';
            importCodeErrorBox.style.display = 'block';
          }
        }
      } catch (err) {
        if (typeof unsubProgress === 'function') unsubProgress();
        btnExecuteImportCode.disabled = false;
        if (importCodeErrorBox) {
          importCodeErrorBox.textContent = `Error: ${err.message}`;
          importCodeErrorBox.style.display = 'block';
        }
      }
    });
  }

  // ==========================================
  // SHUBACORE PRO: 2. TABLÓN DE ANUNCIOS Y CHANGELOGS EN VIVO
  // ==========================================
  const newsFeedBanner = document.getElementById('news-feed-banner');
  const newsFeedList = document.getElementById('news-feed-list');
  const btnRefreshNews = document.getElementById('btn-refresh-news');
  const btnToggleNewsCollapse = document.getElementById('btn-toggle-news-collapse');
  const newsCollapseText = document.getElementById('news-collapse-text');
  const newsCounterBadge = document.getElementById('news-counter-badge');

  // Modal de detalles interno
  const modalNewsDetail = document.getElementById('modal-news-detail');
  const newsDetailTitle = document.getElementById('news-detail-title');
  const newsDetailBadge = document.getElementById('news-detail-badge');
  const newsDetailDate = document.getElementById('news-detail-date');
  const newsDetailAuthor = document.getElementById('news-detail-author');
  const newsDetailSummary = document.getElementById('news-detail-summary');
  const newsDetailChangelogList = document.getElementById('news-detail-changelog-list');
  const btnCloseNewsDetailModal = document.getElementById('btn-close-news-detail-modal');
  const btnDismissNewsDetail = document.getElementById('btn-dismiss-news-detail');
  const btnOpenNewsExternal = document.getElementById('btn-open-news-external');
  const btnOpenNewsExternalText = document.getElementById('btn-open-news-external-text');

  let cachedNewsItems = [];
  let isNewsCollapsed = false;
  let activeNewsDetailLink = null;

  try {
    isNewsCollapsed = localStorage.getItem('shubacore_news_collapsed') === 'true';
  } catch (_) {}

  if (btnOpenNewsExternal) {
    btnOpenNewsExternal.addEventListener('click', () => {
      if (activeNewsDetailLink && api.system && typeof api.system.openExternal === 'function') {
        api.system.openExternal(activeNewsDetailLink).catch(() => {});
      }
    });
  }

  function applyNewsCollapseState() {
    if (!newsFeedList) return;
    if (isNewsCollapsed) {
      newsFeedList.style.display = 'none';
      if (newsCollapseText) newsCollapseText.textContent = window.i18n?.t ? window.i18n.t('news.expand', '➕ Expandir') : '➕ Expandir';
    } else {
      newsFeedList.style.display = 'grid';
      if (newsCollapseText) newsCollapseText.textContent = window.i18n?.t ? window.i18n.t('news.minimize', '➖ Minimizar') : '➖ Minimizar';
    }
  }

  function localizeNewsItem(item) {
    if (!item) return item;
    const isEn = window.i18n?.getLanguage?.() === 'en';
    if (!isEn) return item;
    return {
      ...item,
      tag: item.tag_en || item.tag,
      title: item.title_en || item.title,
      date: item.date_en || item.date,
      summary: item.summary_en || item.summary,
      content: item.content_en || item.content,
      changelog: Array.isArray(item.changelog_en) ? item.changelog_en : item.changelog
    };
  }

  function openNewsDetailModal(rawItem) {
    const item = localizeNewsItem(rawItem);
    if (!item || !modalNewsDetail) return;
    const isEn = window.i18n?.getLanguage?.() === 'en';
    activeNewsDetailLink = item.link || item.url || null;

    if (newsDetailTitle) newsDetailTitle.textContent = item.title || (isEn ? 'Announcement' : 'Anuncio');
    if (newsDetailBadge) {
      newsDetailBadge.textContent = item.tag || (isEn ? 'NEWS' : 'NOVEDAD');
      newsDetailBadge.className = `badge ${item.badgeClass || 'badge-primary'}`;
    }
    if (newsDetailDate) newsDetailDate.textContent = item.date || '';
    if (newsDetailAuthor) newsDetailAuthor.textContent = `· ${item.author || 'SHUBATECH Core Team'}`;
    if (newsDetailSummary) {
      newsDetailSummary.textContent = item.content || item.summary || '';
    }

    if (btnOpenNewsExternal) {
      if (activeNewsDetailLink) {
        btnOpenNewsExternal.style.display = 'inline-flex';
        if (btnOpenNewsExternalText) {
          try {
            const parsed = new URL(activeNewsDetailLink);
            const host = parsed.hostname.replace(/^www\./i, '');
            btnOpenNewsExternalText.textContent = isEn ? `View on ${host}` : `Ver en ${host}`;
          } catch (_) {
            btnOpenNewsExternalText.textContent = isEn ? 'Open in Browser' : 'Abrir en el Navegador';
          }
        }
      } else {
        btnOpenNewsExternal.style.display = 'none';
      }
    }

    if (newsDetailChangelogList) {
      newsDetailChangelogList.innerHTML = '';
      let changelogItems = Array.isArray(item.changelog) ? item.changelog : [];
      if (changelogItems.length === 0 && item.summary) {
        changelogItems = item.summary.split('. ').map(s => s.trim()).filter(Boolean);
      }

      changelogItems.forEach((ch) => {
        const li = document.createElement('li');
        li.style.marginBottom = '4px';
        li.textContent = ch.endsWith('.') ? ch : `${ch}.`;
        newsDetailChangelogList.appendChild(li);
      });
    }

    modalNewsDetail.classList.add('active');
    modalNewsDetail.style.setProperty('display', 'flex', 'important');
  }

  function closeNewsDetailModal() {
    if (modalNewsDetail) {
      modalNewsDetail.classList.remove('active');
      modalNewsDetail.style.setProperty('display', 'none');
    }
    activeNewsDetailLink = null;
  }

  if (btnCloseNewsDetailModal) btnCloseNewsDetailModal.addEventListener('click', closeNewsDetailModal);
  if (btnDismissNewsDetail) btnDismissNewsDetail.addEventListener('click', closeNewsDetailModal);
  if (modalNewsDetail) {
    modalNewsDetail.addEventListener('click', (e) => {
      if (e.target === modalNewsDetail) closeNewsDetailModal();
    });
  }

  if (btnToggleNewsCollapse) {
    btnToggleNewsCollapse.addEventListener('click', () => {
      isNewsCollapsed = !isNewsCollapsed;
      try { localStorage.setItem('shubacore_news_collapsed', isNewsCollapsed ? 'true' : 'false'); } catch (_) {}
      applyNewsCollapseState();
    });
  }

  async function loadNewsFeed(force = false) {
    if (!newsFeedList) return;
    try {
      const res = await api.news.getFeed(force);
      const items = (res && res.news) ? res.news : [];
      cachedNewsItems = items;

      if (!items || items.length === 0) {
        if (newsFeedBanner) newsFeedBanner.style.display = 'none';
        return;
      }
      if (newsFeedBanner) newsFeedBanner.style.display = 'block';
      if (newsCounterBadge) newsCounterBadge.textContent = (window.i18n?.getLanguage() === 'en') ? `${items.length} AVAILABLE` : `${items.length} disponibles`;
      newsFeedList.innerHTML = '';
      applyNewsCollapseState();

      items.forEach((rawItem, index) => {
        const item = localizeNewsItem(rawItem);
        const card = document.createElement('div');
        card.className = 'news-card';
        card.style.cssText = 'padding: 10px 12px; border-radius: var(--radius-md); background: var(--bg-surface); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 4px; transition: all 0.2s ease; cursor: pointer;';

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span class="badge ${escapeHtml(item.badgeClass || 'badge-primary')}" style="font-size: 9.5px; font-weight: 700; padding: 1px 6px;">${escapeHtml(item.tag || 'NOVEDAD')}</span>
            <span style="font-size: 11px; color: var(--text-dim);">${escapeHtml(item.date || '')}</span>
          </div>
          <strong style="font-size: 13px; color: var(--text-primary); line-height: 1.3;">${escapeHtml(item.title || '')}</strong>
          <p style="font-size: 11.5px; color: var(--text-secondary); margin: 0; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${escapeHtml(item.summary || '')}</p>
          <button class="news-link-btn" data-news-idx="${index}" style="align-self: flex-start; background: none; border: none; padding: 2px 0; margin-top: 2px; font-size: 11.5px; font-weight: 600; color: var(--primary, #3b82f6); cursor: pointer; text-decoration: none;">
            ${window.i18n?.t ? window.i18n.t('news.readDetails', 'Leer detalles →') : 'Leer detalles →'}
          </button>
        `;

        const btnDetail = card.querySelector('.news-link-btn');
        if (btnDetail) {
          btnDetail.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openNewsDetailModal(rawItem);
          });
        }

        card.addEventListener('click', (e) => {
          if (e.target.closest('button') || e.target.closest('a')) return;
          openNewsDetailModal(rawItem);
        });

        newsFeedList.appendChild(card);
      });
    } catch (err) {
      console.warn('[NewsFeed] Error cargando noticias:', err);
    }
  }

  if (btnRefreshNews) {
    btnRefreshNews.addEventListener('click', () => loadNewsFeed(true));
  }

  // ==========================================
  // SHUBACORE PRO: 3. AUTO-OPTIMIZADOR DE HARDWARE
  // ==========================================
  const btnAutoOptimizeHardware = document.getElementById('btn-auto-optimize-hardware');
  const hardwareOptBanner = document.getElementById('hardware-opt-banner');
  const hardwareOptText = document.getElementById('hardware-opt-text');
  const hardwareOptBadge = document.getElementById('hardware-opt-badge');
  const hardwareOptDetails = document.getElementById('hardware-opt-details');

  if (btnAutoOptimizeHardware) {
    btnAutoOptimizeHardware.addEventListener('click', async () => {
      btnAutoOptimizeHardware.disabled = true;
      btnAutoOptimizeHardware.innerHTML = '<span>⚡ Analizando equipo...</span>';

      try {
        const targetDir = currentActiveProfile?.instancePath || null;
        const res = await api.hardware.autoOptimize({ instanceDir: targetDir });

        if (res && res.success) {
          if (hardwareOptBanner) hardwareOptBanner.style.display = 'block';
          if (hardwareOptBadge) {
            hardwareOptBadge.textContent = res.specs.tierLabel;
            if (res.tier === 'low') hardwareOptBadge.className = 'badge badge-warning';
            else if (res.tier === 'high') hardwareOptBadge.className = 'badge badge-success';
            else hardwareOptBadge.className = 'badge badge-primary';
          }
          if (hardwareOptText) {
            hardwareOptText.textContent = `¡Configuración auto-optimizada para tu PC! (${res.specs.cpuModel}, ${res.specs.cores} Núcleos, ${res.specs.totalRamGb} GB RAM)`;
          }
          if (hardwareOptDetails) {
            hardwareOptDetails.textContent = `Ajustes aplicados en options.txt: Render Distance: ${res.appliedPreset.renderDistance} chunks, Gráficos: ${res.appliedPreset.graphicsMode}, Nubes: ${res.appliedPreset.renderClouds}, Sombras de entidades: ${res.appliedPreset.entityShadows}, VSync: ${res.appliedPreset.enableVsync}`;
          }

          // Refrescar el estado de los toggles de HUD / options
          await loadHudState();
          appendLog(`[Auto-Optimizador] Perfil ${res.specs.tierLabel} aplicado exitosamente a options.txt.`, 'success');
        } else {
          alert(`Error al optimizar: ${res?.error || 'Desconocido'}`);
        }
      } catch (err) {
        alert(`Error en el optimizador de hardware: ${err.message}`);
      } finally {
        btnAutoOptimizeHardware.disabled = false;
        btnAutoOptimizeHardware.innerHTML = '<span>⚡ Auto-Optimizar para mi PC</span>';
      }
    });
  }

  // ==========================================
  // SHUBACORE PRO: 4. LIMPIEZA DE MEMORIA STANDBY
  // ==========================================
  const btnCleanStandbyMemory = document.getElementById('btn-clean-standby-memory');
  const standbyMemoryStatus = document.getElementById('standby-memory-status');

  if (btnCleanStandbyMemory) {
    btnCleanStandbyMemory.addEventListener('click', async () => {
      btnCleanStandbyMemory.disabled = true;
      if (standbyMemoryStatus) {
        standbyMemoryStatus.textContent = 'Limpiando memoria Standby...';
        standbyMemoryStatus.style.color = 'var(--text-secondary)';
      }

      try {
        const res = await api.system.cleanMemory();
        if (res && res.success) {
          const freed = res.freedMb || 0;
          if (standbyMemoryStatus) {
            standbyMemoryStatus.textContent = `✔ ¡Liberados ~${freed} MB de memoria Standby!`;
            standbyMemoryStatus.style.color = '#10b981';
          }
          appendLog(`[Memoria Standby] Limpieza completada con éxito. Liberados ~${freed} MB.`, 'success');
        } else {
          if (standbyMemoryStatus) {
            standbyMemoryStatus.textContent = 'Aviso: ' + (res?.error || 'No se pudo limpiar.');
            standbyMemoryStatus.style.color = 'var(--accent-warning)';
          }
        }
      } catch (err) {
        if (standbyMemoryStatus) {
          standbyMemoryStatus.textContent = 'Error: ' + err.message;
        }
      } finally {
        setTimeout(() => {
          btnCleanStandbyMemory.disabled = false;
        }, 2000);
      }
    });
  }

  // ==========================================
  // PLAYIT.GG: TÚNEL LAN P2P
  // ==========================================
  const btnOpenPlayItTunnelMods = document.getElementById('btn-open-playit-tunnel-mods');
  const btnOpenPlayItTunnelServers = document.getElementById('btn-open-playit-tunnel-servers');
  const modalPlayItTunnel = document.getElementById('modal-playit-tunnel');
  const btnClosePlayItModal = document.getElementById('btn-close-playit-modal');
  const btnClosePlayItBottom = document.getElementById('btn-close-playit-bottom');
  const btnStartPlayItTunnel = document.getElementById('btn-start-playit-tunnel');
  const btnStopPlayItTunnel = document.getElementById('btn-stop-playit-tunnel');
  const inputPlayItPort = document.getElementById('input-playit-port');
  const playItStatusBadge = document.getElementById('playit-status-badge');
  const playItActiveBox = document.getElementById('playit-active-box');
  const playItPublicAddress = document.getElementById('playit-public-address');
  const btnCopyPlayItIp = document.getElementById('btn-copy-playit-ip');
  const playItClaimBox = document.getElementById('playit-claim-box');
  const linkPlayItClaim = document.getElementById('link-playit-claim');
  const playItProgressBox = document.getElementById('playit-progress-box');
  const playItProgressText = document.getElementById('playit-progress-text');

  function updatePlayItUI(state) {
    if (!state) return;

    if (state.running) {
      if (playItStatusBadge) {
        playItStatusBadge.textContent = '🟢 En Línea';
        playItStatusBadge.className = 'badge badge-success';
      }
      if (btnStartPlayItTunnel) btnStartPlayItTunnel.style.display = 'none';
      if (btnStopPlayItTunnel) btnStopPlayItTunnel.style.display = 'inline-flex';
      if (playItProgressBox) playItProgressBox.style.display = 'none';

      if (state.tunnelAddress) {
        if (playItActiveBox) playItActiveBox.style.display = 'flex';
        if (playItPublicAddress) playItPublicAddress.textContent = state.tunnelAddress;
      }
    } else if (state.status === 'starting' || state.status === 'downloading') {
      if (playItStatusBadge) {
        playItStatusBadge.textContent = state.status === 'downloading' ? 'Descargando...' : 'Conectando...';
        playItStatusBadge.className = 'badge badge-warning';
      }
      if (playItProgressBox) {
        playItProgressBox.style.display = 'block';
        if (playItProgressText) playItProgressText.textContent = state.status === 'downloading' ? 'Descargando PlayIt.gg CLI oficial...' : 'Estableciendo túnel P2P...';
      }
    } else {
      if (playItStatusBadge) {
        playItStatusBadge.textContent = 'Detenido';
        playItStatusBadge.className = 'badge badge-idle';
      }
      if (btnStartPlayItTunnel) {
        btnStartPlayItTunnel.style.display = 'inline-flex';
        btnStartPlayItTunnel.disabled = false;
        btnStartPlayItTunnel.innerHTML = '<span>🚀 Iniciar Túnel PlayIt</span>';
      }
      if (btnStopPlayItTunnel) btnStopPlayItTunnel.style.display = 'none';
      if (playItActiveBox) playItActiveBox.style.display = 'none';
      if (playItProgressBox) playItProgressBox.style.display = 'none';
    }

    if (state.claimUrl && playItClaimBox && linkPlayItClaim) {
      playItClaimBox.style.display = 'block';
      linkPlayItClaim.href = state.claimUrl;
    }
  }

  async function openPlayItModal() {
    if (!modalPlayItTunnel) return;
    modalPlayItTunnel.style.display = 'flex';
    try {
      const res = await api.playit.getStatus();
      if (res && res.state) {
        updatePlayItUI(res.state);
      }
    } catch (_) {}
  }

  function closePlayItModal() {
    if (modalPlayItTunnel) modalPlayItTunnel.style.display = 'none';
  }

  if (btnOpenPlayItTunnelMods) btnOpenPlayItTunnelMods.addEventListener('click', openPlayItModal);
  if (btnOpenPlayItTunnelServers) btnOpenPlayItTunnelServers.addEventListener('click', openPlayItModal);
  if (btnClosePlayItModal) btnClosePlayItModal.addEventListener('click', closePlayItModal);
  if (btnClosePlayItBottom) btnClosePlayItBottom.addEventListener('click', closePlayItModal);

  if (btnStartPlayItTunnel) {
    btnStartPlayItTunnel.addEventListener('click', async () => {
      const port = parseInt(inputPlayItPort?.value, 10) || 25565;
      btnStartPlayItTunnel.disabled = true;
      btnStartPlayItTunnel.innerHTML = '<span>Conectando...</span>';
      try {
        const res = await api.playit.start({ localPort: port });
        if (!res.success) {
          alert(`Error al iniciar túnel PlayIt: ${res.error || 'Desconocido'}`);
          btnStartPlayItTunnel.disabled = false;
          btnStartPlayItTunnel.innerHTML = '<span>🚀 Iniciar Túnel PlayIt</span>';
        }
      } catch (err) {
        alert(`Error al iniciar PlayIt: ${err.message}`);
        btnStartPlayItTunnel.disabled = false;
        btnStartPlayItTunnel.innerHTML = '<span>🚀 Iniciar Túnel PlayIt</span>';
      }
    });
  }

  if (btnStopPlayItTunnel) {
    btnStopPlayItTunnel.addEventListener('click', async () => {
      btnStopPlayItTunnel.disabled = true;
      try {
        await api.playit.stop();
      } catch (_) {}
      btnStopPlayItTunnel.disabled = false;
    });
  }

  if (btnCopyPlayItIp) {
    btnCopyPlayItIp.addEventListener('click', () => {
      const addr = playItPublicAddress?.textContent;
      if (addr && navigator.clipboard) {
        navigator.clipboard.writeText(addr).then(() => {
          btnCopyPlayItIp.textContent = '✔ ¡Copiada!';
          setTimeout(() => { btnCopyPlayItIp.textContent = '📋 Copiar IP'; }, 2000);
        }).catch(() => {});
      }
    });
  }

  if (linkPlayItClaim) {
    linkPlayItClaim.addEventListener('click', (e) => {
      e.preventDefault();
      const url = linkPlayItClaim.href;
      if (url && api.system) api.system.openExternal(url);
    });
  }

  // Listeners de eventos de PlayIt
  api.events.on('playit:status', (state) => updatePlayItUI(state));
  api.events.on('playit:claim-url', (claimUrl) => {
    if (playItClaimBox && linkPlayItClaim) {
      playItClaimBox.style.display = 'block';
      linkPlayItClaim.href = claimUrl;
    }
  });
  api.events.on('playit:tunnel-ready', (address) => {
    if (playItActiveBox && playItPublicAddress) {
      playItActiveBox.style.display = 'flex';
      playItPublicAddress.textContent = address;
    }
  });

  // ==========================================
  // SERVER MONITOR: WIDGET DE ESTADO EN VIVO
  // ==========================================
  const instanceServerMonitorWidget = document.getElementById('instance-server-monitor-widget');
  const monitorServerStatusDot = document.getElementById('monitor-server-status-dot');
  const monitorServerName = document.getElementById('monitor-server-name');
  const monitorServerStatusBadge = document.getElementById('monitor-server-status-badge');
  const monitorServerPingBadge = document.getElementById('monitor-server-ping-badge');
  const monitorServerAddress = document.getElementById('monitor-server-address');
  const monitorServerPlayers = document.getElementById('monitor-server-players');
  const monitorServerMotd = document.getElementById('monitor-server-motd');
  const btnRefreshMonitoredServer = document.getElementById('btn-refresh-monitored-server');
  const btnEditMonitoredServer = document.getElementById('btn-edit-monitored-server');

  const modalEditMonitoredServer = document.getElementById('modal-edit-monitored-server');
  const inputTargetServerIp = document.getElementById('input-target-server-ip');
  const btnSaveTargetServer = document.getElementById('btn-save-target-server');
  const btnCancelTargetServer = document.getElementById('btn-cancel-target-server');
  const btnCloseEditMonitorModal = document.getElementById('btn-close-edit-monitor-modal');

  let currentMonitoredAddress = '127.0.0.1:25565';

  function renderServerMonitorStatus(res) {
    if (!res) return;

    if (monitorServerAddress) monitorServerAddress.textContent = res.address || currentMonitoredAddress;

    if (res.online) {
      if (monitorServerStatusDot) {
        monitorServerStatusDot.style.background = '#10b981';
        monitorServerStatusDot.style.boxShadow = '0 0 8px #10b981';
      }
      if (monitorServerStatusBadge) {
        monitorServerStatusBadge.textContent = '🟢 En Línea';
        monitorServerStatusBadge.className = 'badge badge-success';
      }
      if (monitorServerPingBadge) {
        monitorServerPingBadge.style.display = 'inline-block';
        monitorServerPingBadge.textContent = `${res.pingMs || 0}ms`;
        monitorServerPingBadge.className = (res.pingMs < 100) ? 'badge badge-success' : 'badge badge-warning';
      }
      if (monitorServerPlayers) {
        monitorServerPlayers.textContent = `👥 ${res.players?.online || 0}/${res.players?.max || 20}`;
      }
      if (monitorServerMotd) {
        monitorServerMotd.textContent = res.motd ? `· ${res.motd}` : '';
      }
    } else {
      if (monitorServerStatusDot) {
        monitorServerStatusDot.style.background = '#9ca3af';
        monitorServerStatusDot.style.boxShadow = 'none';
      }
      if (monitorServerStatusBadge) {
        monitorServerStatusBadge.textContent = '🔴 Fuera de línea';
        monitorServerStatusBadge.className = 'badge badge-idle';
      }
      if (monitorServerPingBadge) {
        monitorServerPingBadge.style.display = 'none';
      }
      if (monitorServerPlayers) {
        monitorServerPlayers.textContent = '';
      }
      if (monitorServerMotd) {
        monitorServerMotd.textContent = '· Servidor fuera de línea';
      }
    }
  }

  async function checkMonitoredServer() {
    if (!api.serverMonitor) return;
    if (monitorServerStatusBadge) monitorServerStatusBadge.textContent = 'Comprobando...';
    try {
      const res = await api.serverMonitor.ping({ host: currentMonitoredAddress });
      renderServerMonitorStatus(res);
    } catch (_) {}
  }

  if (btnRefreshMonitoredServer) {
    btnRefreshMonitoredServer.addEventListener('click', () => checkMonitoredServer());
  }

  if (btnEditMonitoredServer) {
    btnEditMonitoredServer.addEventListener('click', () => {
      if (inputTargetServerIp) inputTargetServerIp.value = currentMonitoredAddress;
      if (modalEditMonitoredServer) modalEditMonitoredServer.style.display = 'flex';
    });
  }

  function closeEditMonitorModal() {
    if (modalEditMonitoredServer) modalEditMonitoredServer.style.display = 'none';
  }

  if (btnCancelTargetServer) btnCancelTargetServer.addEventListener('click', closeEditMonitorModal);
  if (btnCloseEditMonitorModal) btnCloseEditMonitorModal.addEventListener('click', closeEditMonitorModal);

  if (btnSaveTargetServer) {
    btnSaveTargetServer.addEventListener('click', async () => {
      let newAddress = inputTargetServerIp?.value?.trim();
      if (!newAddress) {
        alert('Introduce una dirección o dominio válido (ej: mi-servidor.playit.gg o 127.0.0.1:25565).');
        return;
      }
      newAddress = newAddress.replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '');
      currentMonitoredAddress = newAddress;
      if (currentActiveProfile) {
        currentActiveProfile.favoriteServerIp = newAddress;
        await api.profiles.update(currentActiveProfile.id, { favoriteServerIp: newAddress });
      }
      closeEditMonitorModal();
      if (api.serverMonitor) {
        await api.serverMonitor.setTarget({ host: newAddress });
      }
      await checkMonitoredServer();
    });
  }

  api.events.on('server-monitor:update', (data) => renderServerMonitorStatus(data));

  // ==========================================
  // CIERRE DE MODALES CON ESCAPE
  // ==========================================
  function closeActiveModal() {
    const modals = document.querySelectorAll('.modal-overlay');
    modals.forEach((m) => {
      if (m.style.display === 'flex' || m.style.display === 'block' || m.classList.contains('active')) {
        m.style.display = 'none';
        m.classList.remove('active');
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeActiveModal();
    }
  });

  // ==========================================
  // FONDO PERSONALIZADO DE LA INTERFAZ
  // ==========================================
  async function initCustomBackground() {
    const bgLayer = document.getElementById('app-custom-bg-layer');
    const bgOverlay = document.getElementById('app-custom-bg-overlay');
    const btnSelectBg = document.getElementById('btn-select-custom-bg');
    const btnResetBg = document.getElementById('btn-reset-custom-bg');
    const bgCurrentName = document.getElementById('custom-bg-current-name');
    const rangeOpacity = document.getElementById('range-custom-bg-opacity');
    const valOpacity = document.getElementById('val-custom-bg-opacity');
    const rangeBlur = document.getElementById('range-custom-bg-blur');
    const valBlur = document.getElementById('val-custom-bg-blur');

    if (!api?.customBg) return;

    function applyBgUI(bgData) {
      if (!bgData || !bgData.enabled || !bgData.dataUrl) {
        document.body.classList.remove('has-custom-bg');
        if (bgLayer) {
          bgLayer.style.display = 'none';
          bgLayer.style.backgroundImage = 'none';
        }
        if (bgOverlay) bgOverlay.style.display = 'none';
        if (bgCurrentName) bgCurrentName.textContent = 'Fondo predeterminado activo';
        return;
      }

      document.body.classList.add('has-custom-bg');
      const opacity = typeof bgData.opacity === 'number' ? bgData.opacity : 50;
      const blur = typeof bgData.blur === 'number' ? bgData.blur : 0;

      if (bgLayer) {
        bgLayer.style.backgroundImage = `url("${bgData.dataUrl}")`;
        bgLayer.style.filter = blur > 0 ? `blur(${blur}px)` : 'none';
        bgLayer.style.display = 'block';
      }
      if (bgOverlay) {
        bgOverlay.style.backgroundColor = `rgba(10, 11, 14, ${opacity / 100})`;
        bgOverlay.style.display = 'block';
      }
      if (bgCurrentName) {
        bgCurrentName.textContent = `Fondo: ${bgData.originalName || 'Personalizado'}`;
      }
      if (rangeOpacity) rangeOpacity.value = opacity;
      if (valOpacity) valOpacity.textContent = `${opacity}%`;
      if (rangeBlur) rangeBlur.value = blur;
      if (valBlur) valBlur.textContent = `${blur}px`;
    }

    try {
      const currentBg = await api.customBg.get();
      applyBgUI(currentBg);
    } catch (err) {
      console.warn('[CustomBG] Error al cargar fondo:', err);
    }

    if (btnSelectBg) {
      btnSelectBg.addEventListener('click', async () => {
        try {
          const res = await api.customBg.select();
          if (res && res.success && res.customBg) {
            applyBgUI(res.customBg);
            appendLog('[Ajustes] Fondo de pantalla personalizado actualizado.', 'success');
          }
        } catch (err) {
          alert(`Error al seleccionar fondo: ${err.message}`);
        }
      });
    }

    if (btnResetBg) {
      btnResetBg.addEventListener('click', async () => {
        try {
          await api.customBg.reset();
          applyBgUI({ enabled: false });
          appendLog('[Ajustes] Fondo restablecido a los valores por defecto.', 'info');
        } catch (err) {
          alert(`Error al restablecer fondo: ${err.message}`);
        }
      });
    }

    if (rangeOpacity) {
      rangeOpacity.addEventListener('input', () => {
        const val = Number(rangeOpacity.value);
        if (valOpacity) valOpacity.textContent = `${val}%`;
        if (bgOverlay) bgOverlay.style.backgroundColor = `rgba(10, 11, 14, ${val / 100})`;
      });
      rangeOpacity.addEventListener('change', async () => {
        const val = Number(rangeOpacity.value);
        try {
          await api.customBg.setSettings({ opacity: val });
        } catch (_) {}
      });
    }

    if (rangeBlur) {
      rangeBlur.addEventListener('input', () => {
        const val = Number(rangeBlur.value);
        if (valBlur) valBlur.textContent = `${val}px`;
        if (bgLayer) bgLayer.style.filter = val > 0 ? `blur(${val}px)` : 'none';
      });
      rangeBlur.addEventListener('change', async () => {
        const val = Number(rangeBlur.value);
        try {
          await api.customBg.setSettings({ blur: val });
        } catch (_) {}
      });
    }
  }

  // ==========================================
  // DISMISS SPLASH SCREEN (SHUBATECH)
  // ==========================================
  const splashScreen = document.getElementById('shubacore-splash-screen');
  const splashStatusText = document.getElementById('splash-status-text');

  let splashDismissed = false;
  const dismissSplash = () => {
    if (splashDismissed) return;
    splashDismissed = true;
    if (splashScreen) {
      splashScreen.classList.add('splash-fading');
      setTimeout(() => {
        splashScreen.style.display = 'none';
      }, 500);
    }
  };

  if (splashScreen) {
    if (splashStatusText) splashStatusText.textContent = 'Subsistemas listos';
    splashScreen.addEventListener('click', dismissSplash);
    window.addEventListener('keydown', dismissSplash, { once: true });
    setTimeout(dismissSplash, 2500);
  }

  // Inicialización protegida contra caídas
  try {
    await initLauncherUpdater().catch(() => {});
    await loadConfig().catch(() => {});
    await detectJava().catch(() => {});
    await initCustomBackground().catch(() => {});
    try {
      loadNewsFeed().catch(() => {});
    } catch (_) {}
    try {
      if (api.serverMonitor) {
        const fav = currentActiveProfile?.favoriteServerIp || '127.0.0.1:25565';
        currentMonitoredAddress = fav;
        api.serverMonitor.setTarget({ host: fav }).catch(() => {});
      }
    } catch (_) {}
    try {
      const running = await api.launcher.getRunning();
      updateLaunchUIState(running ? running.length : 0);
    } catch (_) {}
  } catch (initErr) {
    console.error('[Startup Shield] Error en inicialización de ShubaCore:', initErr);
  } finally {
    setTimeout(dismissSplash, 600);
  }


  // =======================================================
  // MÓDULO MINECRAFT BEDROCK: MODALES Y GESTOR DE ADD-ONS
  // =======================================================
  let currentBedrockProfile = null;
  let activeBedrockTab = 'behavior';

  const modalBedrockAddons = document.getElementById('modal-bedrock-addons');
  const modalBedrockNotInstalled = document.getElementById('modal-bedrock-not-installed');
  const btnCloseBedrockNotInstalled = document.getElementById('btn-close-bedrock-not-installed');
  const btnOpenStoreBedrockNotInstalled = document.getElementById('btn-open-store-bedrock-not-installed');
  const btnViewStoreDownloads = document.getElementById('btn-view-store-downloads');
  const btnLaunchBedrockInstalled = document.getElementById('btn-launch-bedrock-installed');
  const bedrockInstallStatusBox = document.getElementById('bedrock-install-status-box');
  const bedrockInstallStatusText = document.getElementById('bedrock-install-status-text');
  const bedrockInstallStatusSub = document.getElementById('bedrock-install-status-sub');
  const bedrockInstallSuccessBox = document.getElementById('bedrock-install-success-box');
  const btnCloseBedrockAddons = document.getElementById('btn-close-bedrock-addons');
  const btnCloseBedrockAddonsFooter = document.getElementById('btn-close-bedrock-addons-footer');
  const btnImportBedrockAddon = document.getElementById('btn-import-bedrock-addon');
  const btnOpenMojangFolder = document.getElementById('btn-open-mojang-folder');
  const bedrockAddonsList = document.getElementById('bedrock-addons-list');

  let bedrockInstallPollTimer = null;

  function stopBedrockInstallPolling() {
    if (bedrockInstallPollTimer) {
      clearInterval(bedrockInstallPollTimer);
      bedrockInstallPollTimer = null;
    }
  }

  function openBedrockNotInstalledModal() {
    if (!modalBedrockNotInstalled) return;
    modalBedrockNotInstalled.classList.add('active');
    modalBedrockNotInstalled.style.setProperty('display', 'flex', 'important');

    // Resetear estados del modal
    if (bedrockInstallStatusBox) bedrockInstallStatusBox.style.display = 'none';
    if (bedrockInstallSuccessBox) bedrockInstallSuccessBox.style.display = 'none';
    if (btnViewStoreDownloads) btnViewStoreDownloads.style.display = 'none';
    if (btnLaunchBedrockInstalled) btnLaunchBedrockInstalled.style.display = 'none';
    if (btnOpenStoreBedrockNotInstalled) btnOpenStoreBedrockNotInstalled.style.display = 'inline-flex';
  }

  function closeBedrockNotInstalledModal() {
    stopBedrockInstallPolling();
    if (!modalBedrockNotInstalled) return;
    modalBedrockNotInstalled.classList.remove('active');
    modalBedrockNotInstalled.style.setProperty('display', 'none', 'important');
  }

  if (btnCloseBedrockNotInstalled) btnCloseBedrockNotInstalled.addEventListener('click', closeBedrockNotInstalledModal);

  if (btnOpenStoreBedrockNotInstalled) {
    btnOpenStoreBedrockNotInstalled.addEventListener('click', async () => {
      // 1. Mostrar estado de orden enviada
      if (bedrockInstallStatusBox) {
        bedrockInstallStatusBox.style.display = 'block';
        if (bedrockInstallStatusText) {
          bedrockInstallStatusText.textContent = window.i18n?.t ? window.i18n.t('bedrock.statusSending') : 'Abriendo Minecraft for Windows en Microsoft Store...';
        }
        if (bedrockInstallStatusSub) {
          bedrockInstallStatusSub.textContent = 'Pulsa el botón azul [Instalar] en la ventana de la tienda. ShubaCore monitoreará la instalación en segundo plano.';
        }
      }
      if (btnViewStoreDownloads) btnViewStoreDownloads.style.display = 'inline-flex';

      // 2. Mandar la orden directa de instalación a Windows Store
      try {
        await api.bedrock.openStoreInstall();
      } catch (_) {
        await api.bedrock.openStore().catch(() => {});
      }

      // 3. Iniciar sondeo continuo cada 2.5s para detectar si se está descargando o si ya terminó
      stopBedrockInstallPolling();
      bedrockInstallPollTimer = setInterval(async () => {
        try {
          const res = await api.bedrock.checkInstallStatus();
          if (res.installed) {
            stopBedrockInstallPolling();
            if (bedrockInstallStatusBox) bedrockInstallStatusBox.style.display = 'none';
            if (bedrockInstallSuccessBox) bedrockInstallSuccessBox.style.display = 'block';
            if (btnOpenStoreBedrockNotInstalled) btnOpenStoreBedrockNotInstalled.style.display = 'none';
            if (btnLaunchBedrockInstalled) btnLaunchBedrockInstalled.style.display = 'inline-flex';
            if (typeof showToast === 'function') {
              showToast(window.i18n?.t ? window.i18n.t('bedrock.statusInstalledSuccess') : '¡Minecraft Bedrock se ha detectado e instalado con éxito!', 'success');
            }
          } else if (res.downloading) {
            if (bedrockInstallStatusText) {
              bedrockInstallStatusText.textContent = window.i18n?.t ? window.i18n.t('bedrock.statusDownloading') : 'Descargando paquetes de Minecraft Bedrock en tu equipo...';
            }
            if (bedrockInstallStatusSub) {
              bedrockInstallStatusSub.textContent = 'La Microsoft Store está procesando o descargando los archivos.';
            }
          }
        } catch (_) {}
      }, 2500);
    });
  }

  if (btnViewStoreDownloads) {
    btnViewStoreDownloads.addEventListener('click', () => {
      api.bedrock.openStoreDownloads().catch(() => {});
    });
  }

  if (btnLaunchBedrockInstalled) {
    btnLaunchBedrockInstalled.addEventListener('click', async () => {
      closeBedrockNotInstalledModal();
      await launchCurrentProfile();
    });
  }
  if (modalBedrockNotInstalled) {
    modalBedrockNotInstalled.addEventListener('click', (e) => {
      if (e.target === modalBedrockNotInstalled) closeBedrockNotInstalledModal();
    });
  }

  async function openBedrockAddonsModal(profile) {
    if (!modalBedrockAddons) return;
    currentBedrockProfile = profile;
    modalBedrockAddons.classList.add('active');
    modalBedrockAddons.style.setProperty('display', 'flex', 'important');
    await loadBedrockAddonsList();
  }

  function closeBedrockAddonsModal() {
    if (!modalBedrockAddons) return;
    modalBedrockAddons.classList.remove('active');
    modalBedrockAddons.style.setProperty('display', 'none', 'important');
  }

  if (btnCloseBedrockAddons) btnCloseBedrockAddons.addEventListener('click', closeBedrockAddonsModal);
  if (btnCloseBedrockAddonsFooter) btnCloseBedrockAddonsFooter.addEventListener('click', closeBedrockAddonsModal);
  if (modalBedrockAddons) {
    modalBedrockAddons.addEventListener('click', (e) => {
      if (e.target === modalBedrockAddons) closeBedrockAddonsModal();
    });
  }

  document.querySelectorAll('.bedrock-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.bedrock-tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeBedrockTab = btn.getAttribute('data-bedrock-tab') || 'behavior';
      loadBedrockAddonsList();
    });
  });

  if (btnOpenMojangFolder) {
    btnOpenMojangFolder.addEventListener('click', async () => {
      const res = await api.bedrock.openComMojang();
      if (!res.success) {
        alert(res.error || 'No se encontró la carpeta com.mojang oficial de Bedrock.');
      }
    });
  }

  if (btnImportBedrockAddon) {
    btnImportBedrockAddon.addEventListener('click', async () => {
      if (!currentBedrockProfile) return;
      const dlg = await api.bedrock.selectAddonDialog();
      if (dlg.canceled || !dlg.filePath) return;

      btnImportBedrockAddon.disabled = true;
      btnImportBedrockAddon.textContent = 'Importando...';

      try {
        const res = await api.bedrock.importAddon(dlg.filePath, currentBedrockProfile.instancePath, true);
        if (res.success) {
          appendLog(`[Bedrock Add-ons] "${res.file}" importado exitosamente como ${res.type}.`, 'success');
          await loadBedrockAddonsList();
          await loadProfiles();
        } else {
          alert('Error al importar Add-on: ' + (res.error || 'Error desconocido'));
        }
      } catch (err) {
        alert('Error al importar Add-on: ' + err.message);
      } finally {
        btnImportBedrockAddon.disabled = false;
        btnImportBedrockAddon.textContent = window.i18n?.t ? window.i18n.t('bedrock.importBtn') : '+ Importar Add-on (.mcpack / .mcaddon)';
      }
    });
  }

  async function loadBedrockAddonsList() {
    if (!bedrockAddonsList || !currentBedrockProfile) return;
    bedrockAddonsList.innerHTML = '<div class="empty-state" style="padding: 20px; text-align: center; color: var(--text-muted);">Cargando packs...</div>';

    try {
      const data = await api.bedrock.getAddons(currentBedrockProfile.instancePath);
      let items = [];
      if (activeBedrockTab === 'behavior') items = data.behaviorPacks || [];
      else if (activeBedrockTab === 'resource') items = data.resourcePacks || [];
      else if (activeBedrockTab === 'worlds') items = data.worlds || [];

      if (items.length === 0) {
        const emptyMsg = window.i18n?.t ? window.i18n.t('bedrock.noAddons') : 'No hay packs instalados en esta categoría.';
        bedrockAddonsList.innerHTML = `
          <div class="empty-state" style="padding: 30px; text-align: center; color: var(--text-muted);">
            <div style="font-size: 28px; margin-bottom: 8px;">📦</div>
            <p style="font-size: 13px; margin: 0;">${emptyMsg}</p>
          </div>
        `;
        return;
      }

      bedrockAddonsList.innerHTML = '';
      items.forEach((item) => {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: var(--radius-sm);';

        const iconSrc = item.iconPath ? `file:///${item.iconPath.replace(/\\/g, '/')}` : 'assets/logo.png';

        row.innerHTML = `
          <div style="display: flex; align-items: center; gap: 10px; overflow: hidden;">
            <img src="${iconSrc}" style="width: 32px; height: 32px; border-radius: 4px; object-fit: cover;" onerror="this.src='assets/logo.png';">
            <div style="overflow: hidden;">
              <strong style="display: block; font-size: 13px; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">${escapeHtml(item.name || item.folderName)}</strong>
              <small style="font-size: 11px; color: var(--text-muted); display: block; text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">${escapeHtml(item.description || item.folderName)}</small>
            </div>
          </div>
          <div style="display: flex; gap: 6px; flex-shrink: 0;">
            <button class="btn btn-secondary btn-compact btn-open-addon-item" style="font-size: 11px; padding: 3px 8px;" title="Abrir carpeta de instancia">📂</button>
          </div>
        `;

        const btnOpen = row.querySelector('.btn-open-addon-item');
        if (btnOpen) {
          btnOpen.addEventListener('click', () => {
            api.profiles.openFolder(currentBedrockProfile.id);
          });
        }

        bedrockAddonsList.appendChild(row);
      });
    } catch (err) {
      bedrockAddonsList.innerHTML = `<div class="empty-state" style="padding: 20px; color: #ef4444;">Error al cargar: ${err.message}</div>`;
    }
  }

  // ==========================================
  // SHUBACORE CRASH DOCTOR (DIAGNÓSTICO INTELIGENTE)
  // ==========================================
  function initCrashDoctor() {
    const modalCrashDoctor = document.getElementById('modal-crash-doctor');
    const btnCloseCrashDoctor = document.getElementById('btn-close-crash-doctor');
    const btnCloseCrashDoctorFooter = document.getElementById('btn-close-crash-doctor-footer');
    const btnOpenCrashDoctor = document.getElementById('btn-open-crash-doctor');
    const crashDoctorTitle = document.getElementById('crash-doctor-title');
    const crashDoctorHeadline = document.getElementById('crash-doctor-headline');
    const crashDoctorExplanation = document.getElementById('crash-doctor-explanation');
    const crashDoctorExcerpt = document.getElementById('crash-doctor-excerpt');
    const culpritCard = document.getElementById('crash-doctor-culprit-card');
    const culpritModName = document.getElementById('crash-doctor-mod-name');
    const culpritModFilename = document.getElementById('crash-doctor-mod-filename');
    const btnDisableCulprit = document.getElementById('btn-crash-disable-culprit');
    const oomCard = document.getElementById('crash-doctor-oom-card');
    const btnIncreaseRam = document.getElementById('btn-crash-increase-ram');
    const btnCopyReport = document.getElementById('btn-crash-copy-clean-report');
    const btnOpenLogs = document.getElementById('btn-crash-open-logs');

    let currentDiagnosis = null;

    function openModalWithDiagnosis(diag) {
      currentDiagnosis = diag;
      if (!modalCrashDoctor) return;

      if (crashDoctorHeadline) crashDoctorHeadline.textContent = diag.title || 'Error detectado en Minecraft';
      if (crashDoctorExplanation) crashDoctorExplanation.textContent = diag.explanation || diag.summary || '';
      if (crashDoctorExcerpt) crashDoctorExcerpt.textContent = diag.stackTraceExcerpt || diag.summary || 'Sin fragmento disponible.';

      if (diag.culpritMod && diag.culpritMod.fileName && culpritCard) {
        culpritCard.style.display = 'block';
        if (culpritModName) culpritModName.textContent = diag.culpritMod.displayName || diag.culpritMod.name;
        if (culpritModFilename) culpritModFilename.textContent = diag.culpritMod.fileName;
        if (btnDisableCulprit) {
          btnDisableCulprit.onclick = async () => {
            btnDisableCulprit.disabled = true;
            btnDisableCulprit.textContent = 'Desactivando...';
            const res = await api.crash.disableMod(diag.culpritMod.fileName);
            btnDisableCulprit.disabled = false;
            btnDisableCulprit.textContent = '🚫 Desactivar Mod';
            if (res.success) {
              showToast(`Mod "${diag.culpritMod.fileName}" desactivado con éxito.`, 'success');
              modalCrashDoctor.style.display = 'none';
            } else {
              showToast(`Error: ${res.error}`, 'error');
            }
          };
        }
      } else if (culpritCard) {
        culpritCard.style.display = 'none';
      }

      if (diag.errorType === 'OUT_OF_MEMORY' && oomCard) {
        oomCard.style.display = 'block';
        if (btnIncreaseRam) {
          btnIncreaseRam.onclick = async () => {
            try {
              const cfg = await api.config.get();
              const currentMem = parseInt(cfg?.memory?.max, 10) || 4096;
              const newMem = currentMem + 2048;
              await api.config.set('memory', { ...cfg?.memory, max: newMem });
              showToast(`Memoria RAM incrementada a ${(newMem / 1024).toFixed(1)} GB.`, 'success');
              oomCard.style.display = 'none';
            } catch (err) {
              showToast(`Error al aumentar RAM: ${err.message}`, 'error');
            }
          };
        }
      } else if (oomCard) {
        oomCard.style.display = 'none';
      }

      modalCrashDoctor.style.display = 'flex';
    }

    if (btnCloseCrashDoctor) btnCloseCrashDoctor.onclick = () => modalCrashDoctor.style.display = 'none';
    if (btnCloseCrashDoctorFooter) btnCloseCrashDoctorFooter.onclick = () => modalCrashDoctor.style.display = 'none';

    if (btnCopyReport) {
      btnCopyReport.onclick = () => {
        if (!currentDiagnosis) return;
        const textToCopy = currentDiagnosis.cleanReport || currentDiagnosis.stackTraceExcerpt || '';
        navigator.clipboard.writeText(textToCopy);
        showToast('Reporte limpio copiado al portapapeles.', 'success');
      };
    }

    if (btnOpenLogs) {
      btnOpenLogs.onclick = () => {
        api.launcher.openLatestLog();
      };
    }

    if (btnOpenCrashDoctor) {
      btnOpenCrashDoctor.onclick = async () => {
        const diag = await api.crash.diagnose();
        if (diag && diag.hasCrash) {
          openModalWithDiagnosis(diag);
        } else {
          showToast('No se detectaron crashes recientes en esta instancia.', 'info');
        }
      };
    }

    if (api.events && typeof api.events.on === 'function') {
      api.events.on('launch:crashed', (data) => {
        if (data && data.diagnosis) {
          openModalWithDiagnosis(data.diagnosis);
        }
      });
    }
  }

  // ==========================================
  // PUNTOS DE RESTAURACIÓN (SNAPSHOTS)
  // ==========================================
  function initSnapshots() {
    const modalSnapshots = document.getElementById('modal-snapshots');
    const btnOpenSnapshots = document.getElementById('btn-open-snapshots');
    const btnOpenInstanceBackup = document.getElementById('btn-open-instance-backup');
    const btnInstanceHeaderBackup = document.getElementById('btn-instance-header-backup');
    const btnOpenInstanceBackupWorlds = document.getElementById('btn-open-instance-backup-worlds');
    const btnCloseSnapshots = document.getElementById('btn-close-snapshots');
    const btnCloseSnapshotsFooter = document.getElementById('btn-close-snapshots-footer');
    const btnCreateSnapshot = document.getElementById('btn-create-snapshot');
    const inputSnapshotLabel = document.getElementById('input-snapshot-label');
    const checkIncludeWorlds = document.getElementById('check-snapshot-include-worlds');
    const snapshotsList = document.getElementById('snapshots-list-container');

    const openSnapshotsModal = () => {
      if (modalSnapshots) {
        modalSnapshots.style.display = 'flex';
        loadSnapshots();
      }
    };

    if (btnOpenSnapshots) btnOpenSnapshots.onclick = openSnapshotsModal;
    if (btnOpenInstanceBackup) btnOpenInstanceBackup.onclick = openSnapshotsModal;
    if (btnInstanceHeaderBackup) btnInstanceHeaderBackup.onclick = openSnapshotsModal;
    if (btnOpenInstanceBackupWorlds) btnOpenInstanceBackupWorlds.onclick = openSnapshotsModal;

    async function loadSnapshots() {
      if (!snapshotsList) return;
      snapshotsList.innerHTML = '<div style="color: var(--text-dim); padding: 12px; text-align: center;">Cargando respaldos...</div>';
      try {
        const targetInst = currentActiveProfile?.instancePath || null;
        const list = await api.snapshots.list(targetInst);
        if (!list || list.length === 0) {
          snapshotsList.innerHTML = '<div style="color: var(--text-dim); padding: 16px; text-align: center;">No hay puntos de restauración creados aún para esta instancia.</div>';
          return;
        }

        snapshotsList.innerHTML = '';
        list.forEach(snap => {
          const item = document.createElement('div');
          item.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: 6px; gap: 10px;';
          const dateStr = new Date(snap.createdAt || snap.timestamp).toLocaleString();
          item.innerHTML = `
            <div style="min-width: 0;">
              <div style="font-weight: 600; font-size: 13px; color: var(--text-primary); text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${escapeHtml(snap.label)}</div>
              <div style="font-size: 11px; color: var(--text-dim); margin-top: 2px;">
                <span>📅 ${dateStr}</span> · 
                <span>📦 ${snap.modsCount || 0} mods</span> · 
                <span>💾 ${snap.sizeFormatted || '0 B'}</span>
                ${snap.includeWorlds ? ' · <span style="color: #10b981;">🌍 Mundos incluidos</span>' : ''}
              </div>
            </div>
            <div style="display: flex; gap: 6px; flex-shrink: 0;">
              <button class="btn btn-secondary btn-small btn-restore-snap" title="Restaurar este punto exacto">🔄 Restaurar</button>
              <button class="btn btn-danger btn-small btn-delete-snap" title="Eliminar">🗑</button>
            </div>
          `;

          item.querySelector('.btn-restore-snap').onclick = async () => {
            if (confirm(`¿Restaurar el punto "${snap.label}"? Se reemplazarán tus mods actuales por los del respaldo.`)) {
              const targetInst = currentActiveProfile?.instancePath || null;
              const res = await api.snapshots.restore(snap.id, targetInst);
              if (res.success) {
                showToast(`Punto de restauración "${snap.label}" restaurado con éxito.`, 'success');
                modalSnapshots.style.display = 'none';
                if (typeof loadInstalledMods === 'function') loadInstalledMods();
              } else {
                showToast(`Error al restaurar: ${res.error}`, 'error');
              }
            }
          };

          item.querySelector('.btn-delete-snap').onclick = async () => {
            if (confirm(`¿Eliminar este respaldo (${snap.label})?`)) {
              const targetInst = currentActiveProfile?.instancePath || null;
              await api.snapshots.delete(snap.id, targetInst);
              loadSnapshots();
              showToast('Respaldo eliminado.', 'info');
            }
          };

          snapshotsList.appendChild(item);
        });
      } catch (err) {
        snapshotsList.innerHTML = `<div style="color: #ef4444; padding: 12px;">Error: ${err.message}</div>`;
      }
    }

    if (btnCloseSnapshots) btnCloseSnapshots.onclick = () => modalSnapshots.style.display = 'none';
    if (btnCloseSnapshotsFooter) btnCloseSnapshotsFooter.onclick = () => modalSnapshots.style.display = 'none';

    if (btnCreateSnapshot) {
      btnCreateSnapshot.onclick = async () => {
        const label = inputSnapshotLabel.value.trim();
        const includeWorlds = checkIncludeWorlds.checked;
        btnCreateSnapshot.disabled = true;
        btnCreateSnapshot.textContent = 'Creando respaldo...';
        try {
          const targetInst = currentActiveProfile?.instancePath || null;
          const res = await api.snapshots.create({ label, includeWorlds }, targetInst);
          if (res.success) {
            showToast(`¡Punto de restauración creado con éxito! (${res.snapshot.sizeFormatted})`, 'success');
            inputSnapshotLabel.value = '';
            loadSnapshots();
          } else {
            showToast(`Error: ${res.error}`, 'error');
          }
        } catch (err) {
          showToast(`Error: ${err.message}`, 'error');
        } finally {
          btnCreateSnapshot.disabled = false;
          btnCreateSnapshot.textContent = '+ Crear Respaldo';
        }
      };
    }
  }

  // ==========================================
  // LIBRETA DE COORDENADAS Y NOTAS
  // ==========================================
  function initWorldNotebook() {
    const modalNotebook = document.getElementById('modal-world-notebook');
    const btnOpenNotebook = document.getElementById('btn-open-notebook');
    const btnCloseNotebook = document.getElementById('btn-close-world-notebook');
    const btnCloseNotebookFooter = document.getElementById('btn-close-world-notebook-footer');
    const btnAddNote = document.getElementById('btn-add-notebook-entry');
    const inputTitle = document.getElementById('input-note-title');
    const selectDim = document.getElementById('select-note-dim');
    const inputX = document.getElementById('input-note-x');
    const inputY = document.getElementById('input-note-y');
    const inputZ = document.getElementById('input-note-z');
    const inputDesc = document.getElementById('input-note-desc');
    const notebookList = document.getElementById('notebook-list-container');
    const filterBtns = document.querySelectorAll('.note-filter-btn');

    let activeFilter = 'all';

    async function loadNotes() {
      if (!notebookList) return;
      try {
        const notes = await api.notebook.getNotes();
        const filtered = activeFilter === 'all' ? notes : notes.filter(n => n.dimension === activeFilter);

        if (!filtered || filtered.length === 0) {
          notebookList.innerHTML = '<div style="color: var(--text-dim); padding: 16px; text-align: center;">No hay coordenadas guardadas en esta categoría.</div>';
          return;
        }

        notebookList.innerHTML = '';
        filtered.forEach(note => {
          const item = document.createElement('div');
          item.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: 6px; gap: 10px;';
          const dimIcon = note.dimension === 'nether' ? '🔥' : (note.dimension === 'end' ? '🌌' : '🌲');
          const dimName = note.dimension === 'nether' ? 'Nether' : (note.dimension === 'end' ? 'The End' : 'Overworld');

          item.innerHTML = `
            <div style="min-width: 0;">
              <div style="display: flex; align-items: center; gap: 6px;">
                <span>${dimIcon}</span>
                <span style="font-weight: 600; font-size: 13px; color: var(--text-primary);">${escapeHtml(note.title)}</span>
                <span style="font-size: 10px; padding: 1px 5px; border-radius: 4px; background: rgba(255,255,255,0.06); color: var(--text-dim);">${dimName}</span>
              </div>
              <div style="font-family: monospace; font-size: 11.5px; color: #10b981; margin-top: 3px;">
                X: <b>${note.x}</b>  Y: <b>${note.y}</b>  Z: <b>${note.z}</b>
              </div>
              ${note.description ? `<div style="font-size: 11px; color: var(--text-dim); margin-top: 2px;">${escapeHtml(note.description)}</div>` : ''}
            </div>
            <div style="display: flex; gap: 6px; flex-shrink: 0;">
              <button class="btn btn-secondary btn-small btn-copy-tp" title="Copiar comando /tp al portapapeles">📋 /tp</button>
              <button class="btn btn-danger btn-small btn-del-note" title="Eliminar">🗑</button>
            </div>
          `;

          item.querySelector('.btn-copy-tp').onclick = () => {
            navigator.clipboard.writeText(note.tpCommand || `/tp @s ${note.x} ${note.y} ${note.z}`);
            showToast(`Comando copiado: /tp @s ${note.x} ${note.y} ${note.z}`, 'success');
          };

          item.querySelector('.btn-del-note').onclick = async () => {
            await api.notebook.deleteNote(note.id);
            loadNotes();
          };

          notebookList.appendChild(item);
        });
      } catch (err) {
        notebookList.innerHTML = `<div style="color: #ef4444; padding: 12px;">Error: ${err.message}</div>`;
      }
    }

    filterBtns.forEach(btn => {
      btn.onclick = () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.getAttribute('data-filter') || 'all';
        loadNotes();
      };
    });

    if (btnOpenNotebook) {
      btnOpenNotebook.onclick = () => {
        modalNotebook.style.display = 'flex';
        loadNotes();
      };
    }
    if (btnCloseNotebook) btnCloseNotebook.onclick = () => modalNotebook.style.display = 'none';
    if (btnCloseNotebookFooter) btnCloseNotebookFooter.onclick = () => modalNotebook.style.display = 'none';

    if (btnAddNote) {
      btnAddNote.onclick = async () => {
        const title = inputTitle.value.trim() || 'Lugar de Interés';
        const dimension = selectDim.value;
        const x = parseInt(inputX.value, 10) || 0;
        const y = parseInt(inputY.value, 10) || 64;
        const z = parseInt(inputZ.value, 10) || 0;
        const description = inputDesc.value.trim();

        const res = await api.notebook.addNote({ title, dimension, x, y, z, description });
        if (res.success) {
          showToast(`Coordenada "${title}" guardada.`, 'success');
          inputTitle.value = '';
          inputDesc.value = '';
          loadNotes();
        }
      };
    }
  }

  // ==========================================
  // PRESETS GRÁFICOS (POTATO / BALANCED / ULTRA)
  // ==========================================
  function initGraphicPresets() {
    const modalPresets = document.getElementById('modal-graphic-presets');
    const btnOpenPresets = document.getElementById('btn-open-graphic-presets');
    const btnClosePresets = document.getElementById('btn-close-graphic-presets');
    const btnClosePresetsFooter = document.getElementById('btn-close-graphic-presets-footer');
    const presetButtons = document.querySelectorAll('.btn-apply-preset');

    async function highlightCurrentPreset() {
      try {
        const cur = await api.presets.getCurrent();
        presetButtons.forEach(btn => {
          const p = btn.getAttribute('data-preset');
          if (p === cur.detectedPreset) {
            btn.classList.remove('btn-secondary');
            btn.classList.add('btn-primary');
            btn.textContent = '✓ Activo Actualmente';
          } else {
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-secondary');
            btn.textContent = p === 'potato' ? 'Aplicar Modo Patata' : (p === 'ultra' ? 'Aplicar Modo Ultra' : 'Aplicar Equilibrado');
          }
        });
      } catch (_) {}
    }

    if (btnOpenPresets) {
      btnOpenPresets.onclick = () => {
        modalPresets.style.display = 'flex';
        highlightCurrentPreset();
      };
    }
    if (btnClosePresets) btnClosePresets.onclick = () => modalPresets.style.display = 'none';
    if (btnClosePresetsFooter) btnClosePresetsFooter.onclick = () => modalPresets.style.display = 'none';

    presetButtons.forEach(btn => {
      btn.onclick = async () => {
        const key = btn.getAttribute('data-preset');
        btn.disabled = true;
        btn.textContent = 'Aplicando...';
        try {
          const res = await api.presets.apply(key);
          if (res.success) {
            showToast(`¡Preset "${res.presetName}" aplicado correctamente en options.txt!`, 'success');
            highlightCurrentPreset();
          } else {
            showToast(`Error: ${res.error}`, 'error');
          }
        } catch (err) {
          showToast(`Error: ${err.message}`, 'error');
        } finally {
          btn.disabled = false;
        }
      };
    });
  }

  // ==========================================
  // SHUBABADGES (MEDALLAS Y HITOS REALES)
  // ==========================================
  async function loadBadgesView() {
    const viewGrid = document.getElementById('shuba-badges-view-grid');
    const modalGrid = document.getElementById('shuba-badges-grid');
    const unlockedCounter = document.getElementById('badges-unlocked-count');
    const playtimeCounter = document.getElementById('badges-total-playtime');
    const seniorityIcon = document.getElementById('badges-seniority-icon');
    const seniorityTitle = document.getElementById('badges-seniority-title');

    if (viewGrid) {
      viewGrid.innerHTML = '<div style="color: var(--text-dim); padding: 24px; text-align: center; grid-column: 1 / -1;">Cargando logros e hitos...</div>';
    }

    try {
      let badges = await api.badges.getAll();
      if (!Array.isArray(badges) || badges.length === 0) {
        badges = await api.badges.getAll(0, 0, { isOwner: true, username: 'LanderAlo' });
      }
      const unlockedCount = (badges || []).filter(b => b.unlocked).length;

      if (unlockedCounter) {
        unlockedCounter.textContent = `${unlockedCount} / ${badges.length}`;
      }

      // Buscar árbol de antigüedad
      const treeBadge = badges.find(b => b.id === 'badge_evolution_tree');
      if (treeBadge) {
        if (seniorityIcon) seniorityIcon.textContent = treeBadge.icon || '🌱';
        if (seniorityTitle) seniorityTitle.textContent = treeBadge.title ? treeBadge.title.replace('Antigüedad: ', '') : 'Brote Recién Nacido';
      }

      // Extraer tiempo de juego de los badges de tiempo
      const playEvolution = badges.find(b => b.id === 'badge_evolution_playtime');
      const play500 = badges.find(b => b.id === 'play_500h');
      if (playtimeCounter) {
        if (playEvolution && playEvolution.progressText) {
          playtimeCounter.textContent = playEvolution.progressText;
        } else if (play500 && play500.progressText) {
          const match = play500.progressText.match(/([\d\.]+)\s*\/\s*500/);
          if (match) {
            playtimeCounter.textContent = `${match[1]} hrs`;
          } else {
            playtimeCounter.textContent = 'Activo';
          }
        }
      }

      function renderCardsInto(targetEl) {
        if (!targetEl) return;
        targetEl.innerHTML = '';

        badges.forEach(b => {
          const card = document.createElement('div');
          const isUnlocked = b.unlocked;
          const tierColor = b.tier === 'diamond' ? '#38bdf8' : (b.tier === 'gold' ? '#f59e0b' : (b.tier === 'silver' ? '#cbd5e1' : (b.tier === 'evolution' ? '#a78bfa' : '#f97316')));

          card.style.cssText = `
            background: var(--bg-surface);
            border: 1px solid ${isUnlocked ? tierColor : 'rgba(255,255,255,0.06)'};
            border-radius: 10px;
            padding: 14px 16px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            position: relative;
            box-shadow: ${isUnlocked ? `0 0 14px ${tierColor}25` : 'none'};
            opacity: ${isUnlocked ? '1' : '0.7'};
            transition: transform 0.15s ease, box-shadow 0.15s ease;
            cursor: ${b.isEvolving ? 'pointer' : 'default'};
          `;

          card.addEventListener('mouseenter', () => {
            card.style.transform = 'translateY(-2px)';
            card.style.boxShadow = isUnlocked ? `0 4px 18px ${tierColor}35` : '0 4px 12px rgba(0,0,0,0.3)';
          });
          card.addEventListener('mouseleave', () => {
            card.style.transform = 'translateY(0)';
            card.style.boxShadow = isUnlocked ? `0 0 14px ${tierColor}25` : 'none';
          });

          if (b.isEvolving) {
            card.title = 'Haz clic para ver las 10 etapas de evolución estilo Discord';
            card.addEventListener('click', () => {
              openBadgeEvolutionModal(b);
            });
          }

          card.innerHTML = `
            <div>
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                <span style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: ${tierColor}15; border-radius: 10px; border: 1px solid ${tierColor}30;">${getBadgeIconHtml(b, 28)}</span>
                <span style="font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: ${tierColor}; padding: 3px 7px; border-radius: 4px; background: ${tierColor}15; border: 1px solid ${tierColor}35; letter-spacing: 0.3px;">
                  ${isUnlocked ? '✓ DESBLOQUEADO' : 'BLOQUEADO'}
                </span>
              </div>
              <div style="font-weight: 700; font-size: 14px; color: ${isUnlocked ? 'var(--text-primary)' : 'var(--text-secondary)'}; margin-bottom: 4px;">
                ${escapeHtml(b.title)}
              </div>
              <div style="font-size: 11.5px; color: var(--text-dim); line-height: 1.45; margin-bottom: 12px;">
                ${escapeHtml(b.description)}
              </div>
            </div>
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 10.5px; color: var(--text-muted); margin-bottom: 4px;">
                <span>Progreso</span>
                <span style="font-weight: 600; color: ${isUnlocked ? '#10b981' : 'var(--text-primary)'};">${b.progressText || (isUnlocked ? '100%' : '0%')}</span>
              </div>
              <div style="width: 100%; height: 7px; background: rgba(255,255,255,0.08); border-radius: 4px; overflow: hidden;">
                <div style="width: ${b.progressPct || (isUnlocked ? 100 : 0)}%; height: 100%; background: ${isUnlocked ? '#10b981' : tierColor}; border-radius: 4px; transition: width 0.3s ease;"></div>
              </div>
              ${b.isEvolving ? `
                <div style="font-size: 11px; color: #a78bfa; font-weight: 600; margin-top: 8px; display: flex; align-items: center; gap: 5px;">
                  <span>📈</span> <span>Ver etapas y progreso estilo Discord &rarr;</span>
                </div>
              ` : ''}
            </div>
          `;

          targetEl.appendChild(card);
        });
      }

      if (viewGrid) renderCardsInto(viewGrid);
      if (modalGrid) renderCardsInto(modalGrid);

    } catch (err) {
      if (viewGrid) viewGrid.innerHTML = `<div style="color: #ef4444; padding: 20px; grid-column: 1 / -1;">Error al cargar logros: ${err.message}</div>`;
      if (modalGrid) modalGrid.innerHTML = `<div style="color: #ef4444; padding: 12px;">Error: ${err.message}</div>`;
    }
  }

  function getDiscordStageIconHtml(type, stage, color, isUnlocked, size = 30) {
    const opacity = isUnlocked ? '1' : '0.35';
    const filter = isUnlocked ? `drop-shadow(0 0 6px ${color}80)` : 'grayscale(0.85)';
    if (type === 'playtime') {
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="opacity: ${opacity}; filter: ${filter};">
          <path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l2 2 4-4-2-2M19 5l-2-2M15 9l4 4" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M18.5 2.5l3 3-12 12-3-3 12-12z" fill="${color}" fill-opacity="${isUnlocked ? '0.28' : '0.08'}"/>
        </svg>
      `;
    } else if (type === 'seniority') {
      if (stage.level === 10) {
        return `
          <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" style="opacity: ${opacity}; filter: ${filter};">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
        `;
      }
      return `
        <div style="width: ${size}px; height: ${size}px; border-radius: 50%; background: ${isUnlocked ? color : '#3f4147'}; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: ${Math.round(size * 0.52)}px; color: ${isUnlocked ? '#fff' : '#80848e'}; box-shadow: ${isUnlocked ? `0 0 10px ${color}70` : 'none'}; opacity: ${opacity};">
          ${stage.level}
        </div>
      `;
    } else {
      // Modpacks Box / Chest
      return `
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="opacity: ${opacity}; filter: ${filter};">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" fill="${color}" fill-opacity="${isUnlocked ? '0.22' : '0.06'}" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    }
  }

  function openBadgeEvolutionModal(b) {
    const modal = document.getElementById('modal-badge-evolution');
    if (!modal || !b) return;

    const leftIcon = document.getElementById('evolution-modal-left-icon');
    const rightIcon = document.getElementById('evolution-modal-right-icon');
    const missingText = document.getElementById('evolution-modal-missing-text');
    const progressBar = document.getElementById('evolution-modal-progress-bar');
    const descText = document.getElementById('evolution-modal-description');
    const grid = document.getElementById('evolution-modal-stages-grid');
    const titleEl = document.getElementById('evolution-modal-title');

    const stageColors = [
      '#94a3b8', // 1: Gris / Casual
      '#a3e635', // 2: Verde claro / Recreativo
      '#22c55e', // 3: Verde esmeralda / Dedicado
      '#06b6d4', // 4: Cyan / Comprometido
      '#3b82f6', // 5: Azul cielo / Serio
      '#6366f1', // 6: Azul índigo / Entregado
      '#a855f7', // 7: Morado / Experimentado
      '#d946ef', // 8: Fucsia / Férreo
      '#f43f5e', // 9: Rubí / Inquebrantable
      '#eab308'  // 10: Dorado brillante / Eterno
    ];

    const currentLvl = b.currentStage?.level || 1;
    const nextLvl = b.nextStage?.level || Math.min(10, currentLvl + 1);

    if (titleEl) titleEl.textContent = 'Tu progreso';
    if (leftIcon) leftIcon.innerHTML = getDiscordStageIconHtml(b.evolutionType, b.currentStage || { level: currentLvl }, stageColors[currentLvl - 1] || '#00b0f4', true, 36);
    if (rightIcon) rightIcon.innerHTML = getDiscordStageIconHtml(b.evolutionType, b.nextStage || { level: nextLvl }, stageColors[nextLvl - 1] || '#00d26a', Boolean(b.nextStage), 36);
    if (missingText) missingText.textContent = b.missingText || (b.unlocked ? '¡Nivel Máximo Alcanzado!' : 'En progreso');
    if (progressBar) progressBar.style.width = `${Math.min(100, Math.max(5, b.progressPct || 0))}%`;

    if (descText) {
      if (b.evolutionType === 'seniority') {
        descText.textContent = 'Mantén tu cuenta de ShubaCore activa para subir de nivel esta insignia. El tiempo en la plataforma hará el resto.';
      } else if (b.evolutionType === 'playtime') {
        descText.textContent = 'Juega más horas a Minecraft en ShubaCore para subir de nivel esta insignia y evolucionar tu espada.';
      } else if (b.evolutionType === 'modpacks') {
        descText.textContent = 'Juega o crea distintos modpacks en ShubaCore (Custom, CurseForge, Modrinth o ShubaClient) para subir de nivel esta insignia.';
      } else {
        descText.textContent = b.description || '';
      }
    }

    if (grid) {
      grid.innerHTML = '';
      const stages = Array.isArray(b.stages) ? b.stages : [];

      stages.forEach((s, idx) => {
        const item = document.createElement('div');
        const color = stageColors[idx % stageColors.length];
        const isCurrent = Boolean(s.isCurrent);
        const isUnlocked = Boolean(s.unlocked);

        item.style.cssText = `
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 4px;
          padding: 8px 4px;
          border-radius: 8px;
          transition: transform 0.15s ease;
          opacity: ${isUnlocked ? '1' : '0.4'};
          ${isCurrent ? `background: ${color}15; border: 1px solid ${color}60; box-shadow: 0 0 12px ${color}30;` : 'border: 1px solid transparent;'}
          ${idx === 8 ? 'grid-column: 2 / 3;' : ''}
          ${idx === 9 ? 'grid-column: 3 / 4;' : ''}
        `;

        const iconWrapper = document.createElement('div');
        iconWrapper.style.cssText = `
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
        `;
        iconWrapper.innerHTML = getDiscordStageIconHtml(b.evolutionType, s, color, isUnlocked, 28);

        const nameLabel = document.createElement('div');
        nameLabel.style.cssText = `
          font-size: 12px;
          font-weight: 700;
          color: ${isUnlocked ? '#f2f3f5' : '#949ba4'};
          margin-top: 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 95px;
        `;
        nameLabel.textContent = s.name;

        const reqLabel = document.createElement('div');
        reqLabel.style.cssText = `
          font-size: 11px;
          color: ${isUnlocked ? '#dbdee1' : '#80848e'};
          display: flex;
          align-items: center;
          gap: 3px;
        `;
        reqLabel.innerHTML = isUnlocked ? (isCurrent ? `<span style="color: ${color}; font-weight: 600;">${escapeHtml(s.reqLabel)}</span>` : `${escapeHtml(s.reqLabel)}`) : `<span>🔒</span> <span>${escapeHtml(s.reqLabel)}</span>`;

        item.appendChild(iconWrapper);
        item.appendChild(nameLabel);
        item.appendChild(reqLabel);
        grid.appendChild(item);
      });
    }

    modal.style.display = 'flex';
  }

  function initShubaBadges() {
    const modalBadges = document.getElementById('modal-shuba-badges');
    const btnCloseBadges = document.getElementById('btn-close-shuba-badges');
    const btnCloseBadgesFooter = document.getElementById('btn-close-shuba-badges-footer');
    const btnRefreshBadges = document.getElementById('btn-refresh-badges');
    const modalEvol = document.getElementById('modal-badge-evolution');
    const btnCloseEvol = document.getElementById('btn-close-badge-evolution');

    if (btnRefreshBadges) {
      btnRefreshBadges.addEventListener('click', () => {
        loadBadgesView();
      });
    }

    if (btnCloseBadges && modalBadges) btnCloseBadges.onclick = () => modalBadges.style.display = 'none';
    if (btnCloseBadgesFooter && modalBadges) btnCloseBadgesFooter.onclick = () => modalBadges.style.display = 'none';

    if (btnCloseEvol && modalEvol) {
      btnCloseEvol.onclick = () => { modalEvol.style.display = 'none'; };
    }
    if (modalEvol) {
      modalEvol.onclick = (e) => {
        if (e.target === modalEvol) modalEvol.style.display = 'none';
      };
    }
  }

  // Paleta de Comandos Rápida (Ctrl+K)
  function initQuickCommandPalette() {
    let overlay = null;
    let selectedIndex = 0;
    let currentItems = [];

    function getItems(query) {
      const q = String(query || '').trim().toLowerCase();
      const items = [
        { label: 'Jugar instancia activa', tag: 'Acción', run: () => { if (btnLaunch && !btnLaunch.disabled) btnLaunch.click(); } },
        { label: 'Instancias', tag: 'Vista', run: () => switchMainView('profiles') },
        { label: 'Explorar Catálogo', tag: 'Vista', run: () => switchMainView('catalog') },
        { label: 'Gestor de Instancia / Mods', tag: 'Vista', run: () => switchMainView('mods') },
        { label: 'Mis Servidores', tag: 'Vista', run: () => switchMainView('servers') },
        { label: 'Amigos & Social', tag: 'Vista', run: () => switchMainView('social') },
        { label: 'ShubaBadges', tag: 'Vista', run: () => switchMainView('badges') },
        { label: 'Capturas', tag: 'Vista', run: () => switchMainView('screenshots') },
        { label: 'Vestidor de Skins', tag: 'Vista', run: () => switchMainView('skins') },
        { label: 'Configurar Mando', tag: 'Vista', run: () => switchMainView('controller') },
        { label: 'Java y Ajustes', tag: 'Vista', run: () => switchMainView('settings') },
        { label: 'Consola & Logs', tag: 'Vista', run: () => switchMainView('console') },
      ];
      (profilesCache || []).forEach((p) => {
        items.push({
          label: `Instancia: ${p.name}`,
          tag: `${p.mcVersion || ''} · ${p.loader || 'Vanilla'}`,
          run: () => {
            api.profiles.setActive(p.id).then(() => loadProfiles()).catch(() => {});
            switchMainView('profiles');
          }
        });
      });
      if (!q) return items;
      return items.filter((it) => it.label.toLowerCase().includes(q) || it.tag.toLowerCase().includes(q));
    }

    function closePalette() {
      if (overlay) {
        overlay.remove();
        overlay = null;
      }
    }

    function openPalette() {
      if (overlay) {
        closePalette();
        return;
      }
      overlay = document.createElement('div');
      overlay.className = 'shuba-cmd-overlay';
      overlay.innerHTML = `
        <div class="shuba-cmd-box">
          <input type="text" class="shuba-cmd-input" placeholder="Buscar instancia, vista o acción..." autofocus />
          <div class="shuba-cmd-list"></div>
          <div class="shuba-cmd-hint">
            <span>↑↓ navegar · Enter abrir</span>
            <span>Esc cerrar</span>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const input = overlay.querySelector('.shuba-cmd-input');
      const listEl = overlay.querySelector('.shuba-cmd-list');

      function renderList() {
        currentItems = getItems(input.value);
        if (selectedIndex >= currentItems.length) selectedIndex = 0;
        if (selectedIndex < 0) selectedIndex = Math.max(0, currentItems.length - 1);
        listEl.innerHTML = currentItems.length
          ? currentItems.map((it, i) => `
              <div class="shuba-cmd-item ${i === selectedIndex ? 'selected' : ''}" data-idx="${i}">
                <span>${escapeHtml(it.label)}</span>
                <small>${escapeHtml(it.tag)}</small>
              </div>
            `).join('')
          : '<div style="padding: 14px; text-align: center; color: var(--text-dim); font-size: 12.5px;">Sin resultados</div>';
        listEl.querySelectorAll('.shuba-cmd-item').forEach((el) => {
          el.addEventListener('click', () => {
            const idx = Number(el.getAttribute('data-idx'));
            const item = currentItems[idx];
            closePalette();
            if (item && item.run) item.run();
          });
        });
      }

      input.addEventListener('input', () => { selectedIndex = 0; renderList(); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); selectedIndex++; renderList(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); selectedIndex--; renderList(); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          const item = currentItems[selectedIndex];
          closePalette();
          if (item && item.run) item.run();
        }
      });
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closePalette();
      });

      selectedIndex = 0;
      renderList();
      setTimeout(() => input.focus(), 10);
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      } else if (e.key === 'Escape' && overlay) {
        closePalette();
      }
    });
  }

  // Inicializar todas las nuevas herramientas inteligentes
  try {
    initCrashDoctor();
    initSnapshots();
    initWorldNotebook();
    initGraphicPresets();
    initShubaBadges();
    initQuickCommandPalette();
  } catch (initFeatErr) {
    console.warn('[SmartFeatures] Error inicializando características inteligentes:', initFeatErr);
  }

});
