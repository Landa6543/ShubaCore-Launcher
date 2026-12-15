/**
 * ShubaCore - Secure Preload Bridge
 * Developed by SHUBATECH
 * Exposes safe APIs to the Renderer Process using contextBridge and IPC
 */

const { contextBridge, ipcRenderer } = require('electron');

const VALID_RECEIVE_CHANNELS = [
  'launch:status',
  'launch:progress',
  'launch:download-status',
  'launch:debug',
  'launch:log',
  'launch:log-batch',
  'game-log',
  'launch:started',
  'launch:game-ready',
  'launch:closing-launcher',
  'launch:close',
  'launch:error',
  'game:sessions-changed',
  'app:freeze-ui',
  'mods:performance-pack-progress',
  'mods:modpack-progress',
  'content:download-progress',
  'github-mods:download-progress',
  'github-mods:upload-progress',
  'sync:progress',
  'packs:export-progress',
  'packs:import-progress',
  'jvm:download-progress',
  'app:log',
  'updater:checking',
  'updater:update-available',
  'updater:update-not-available',
  'updater:download-progress',
  'updater:update-downloaded',
  'updater:error',
  'server:log',
  'server:status',
  'server:players',
  'server:stats',
  'server:install-progress',
  'sync:code-progress',
  'jvm:smart-progress',
  'discord:join-game',
  'discord:join-request',
  'playit:status',
  'playit:claim-url',
  'playit:tunnel-ready',
  'playit:progress',
  'server-monitor:update',
  'clips:shortcut-triggered',
  'server:client-mod-crash',
  'notification:clicked',
  'social:realtime-update',
  'chat:message-received',
  'launch:crashed',
  'badge:unlocked'
];

contextBridge.exposeInMainWorld('shubaCoreAPI', {
  app: {
    getLoaderIcons: () => ipcRenderer.invoke('app:get-loader-icons')
  },
  // ==========================================
  // SISTEMA DE PERFILES E INSTANCIAS AISLADAS
  // ==========================================
  profiles: {
    getAll: () => ipcRenderer.invoke('profiles:get-all'),
    list: () => ipcRenderer.invoke('profiles:get-all'),
    getActive: () => ipcRenderer.invoke('profiles:get-active'),
    setActive: (id) => ipcRenderer.invoke('profiles:set-active', id),
    create: (data) => ipcRenderer.invoke('profiles:create', data),
    update: (id, partial) => ipcRenderer.invoke('profiles:update', { id, partial }),
    delete: (id) => ipcRenderer.invoke('profiles:delete', id),
    openFolder: (id) => ipcRenderer.invoke('profiles:open-folder', id),
    selectIconDialog: () => ipcRenderer.invoke('profiles:select-icon-dialog'),
    getIconHistory: () => ipcRenderer.invoke('profiles:get-icon-history'),
    saveCustomIcon: (dataUrl) => ipcRenderer.invoke('profiles:save-custom-icon', dataUrl)
  },

  // ==========================================
  // SELECTOR DINÁMICO DE VERSIONES DE LOADERS
  // ==========================================
  loaders: {
    getVersions: (loader, mcVersion) => ipcRenderer.invoke('loaders:get-versions', { loader, mcVersion })
  },

  // ==========================================
  // CONFIGURACIÓN Y PERSISTENCIA
  // ==========================================
  config: {
    get: () => ipcRenderer.invoke('config:get'),
    getKey: (keyPath, defaultValue) => ipcRenderer.invoke('config:get-key', keyPath, defaultValue),
    set: (keyPath, value) => ipcRenderer.invoke('config:set', keyPath, value),
    setKey: (keyPath, value) => ipcRenderer.invoke('config:set', keyPath, value),
    update: (partial) => ipcRenderer.invoke('config:update', partial),
    selectDirectory: (defaultPath) => ipcRenderer.invoke('config:select-directory', defaultPath),
    selectJava: () => ipcRenderer.invoke('config:select-java')
  },

  // ==========================================
  // AUTENTICACIÓN HÍBRIDA (OFFLINE & MICROSOFT DEVICE CODE)
  // ==========================================
  auth: {
    getSavedSession: () => ipcRenderer.invoke('get-saved-session'),
    setActiveMode: (mode) => ipcRenderer.invoke('auth:set-active-mode', mode),
    refreshMsToken: (force) => ipcRenderer.invoke('auth:refresh-ms-token', force),
    getCurrent: () => ipcRenderer.invoke('auth:get-current'),
    getMsAccount: () => ipcRenderer.invoke('auth:get-ms-account'),
    loginOffline: (username) => ipcRenderer.invoke('auth:login-offline', username),
    loginMicrosoft: () => ipcRenderer.invoke('auth:login-microsoft'),
    requestDeviceCode: () => ipcRenderer.invoke('auth:ms-device-code'),
    pollDeviceCode: (deviceCode, interval) => ipcRenderer.invoke('auth:ms-poll', { deviceCode, interval }),
    cancelDeviceCode: () => ipcRenderer.invoke('auth:ms-cancel'),
    switchAccount: (uuid) => ipcRenderer.invoke('auth:switch-account', uuid),
    logoutMs: (uuid) => ipcRenderer.invoke('auth:logout-ms', uuid),
    logout: () => ipcRenderer.invoke('auth:logout'),
    registerShubaCore: (username, password) => ipcRenderer.invoke('auth:register-shubacore', { username, password }),
    loginShubaCore: (username, password) => ipcRenderer.invoke('auth:login-shubacore', { username, password }),
    logoutShubaCore: () => ipcRenderer.invoke('auth:logout-shubacore'),
    getShubaCoreAccount: () => ipcRenderer.invoke('auth:get-shubacore-account'),
    linkShubaCoreMs: () => ipcRenderer.invoke('auth:link-shubacore-ms'),
    unlinkShubaCoreMs: () => ipcRenderer.invoke('auth:unlink-shubacore-ms'),
    linkShubaCoreOffline: (offlineUsername) => ipcRenderer.invoke('auth:link-shubacore-offline', offlineUsername),
    setShubaCoreLaunchMode: (mode) => ipcRenderer.invoke('auth:set-shubacore-launch-mode', mode)
  },

  // ==========================================
  // SISTEMA DE AMIGOS Y SOCIAL (SUPABASE)
  // ==========================================
  friends: {
    search: (query) => ipcRenderer.invoke('friends:search', query),
    sendRequest: (targetUsername) => ipcRenderer.invoke('friends:send-request', targetUsername),
    getList: () => ipcRenderer.invoke('friends:get-list'),
    getPending: () => ipcRenderer.invoke('friends:get-pending'),
    acceptRequest: (requestId) => ipcRenderer.invoke('friends:accept-request', requestId),
    rejectRequest: (requestId) => ipcRenderer.invoke('friends:reject-request', requestId),
    remove: (friendId) => ipcRenderer.invoke('friends:remove', friendId),
    getUserProfile: (userIdOrUsername) => ipcRenderer.invoke('friends:get-user-profile', userIdOrUsername),
    getCommunityUsers: () => ipcRenderer.invoke('friends:get-community-users'),
    updateSocialProfile: (updates) => ipcRenderer.invoke('friends:update-social-profile', updates),
    createGameInvite: (inviteData) => ipcRenderer.invoke('friends:create-game-invite', inviteData),
    getGameInvites: () => ipcRenderer.invoke('friends:get-game-invites'),
    respondGameInvite: (inviteId, accept) => ipcRenderer.invoke('friends:respond-game-invite', { inviteId, accept }),
    acceptAndJoinInvite: (inviteId) => ipcRenderer.invoke('friends:accept-and-join-invite', inviteId),
    startRealtime: () => ipcRenderer.invoke('social:start-realtime'),
    stopRealtime: () => ipcRenderer.invoke('social:stop-realtime')
  },

  // ==========================================
  // CHAT DIRECTO Y MENSAJERÍA (SHUBACORE SOCIAL)
  // ==========================================
  chat: {
    sendMessage: (targetFriendId, content) => ipcRenderer.invoke('chat:send-message', { targetFriendId, content }),
    getConversation: (friendId) => ipcRenderer.invoke('chat:get-conversation', friendId),
    markAsRead: (friendId) => ipcRenderer.invoke('chat:mark-as-read', friendId),
    getUnreadCount: () => ipcRenderer.invoke('chat:get-unread-count')
  },

  // ==========================================
  // DETECCIÓN Y OPTIMIZACIÓN JVM / GESTOR RUNTIMES
  // ==========================================
  jvm: {
    detect: (customJavaPath, targetMcVersion) => ipcRenderer.invoke('jvm:detect', customJavaPath, targetMcVersion),
    getRecommendedArgs: (options) => ipcRenderer.invoke('jvm:get-recommended-args', options),
    scanInstalled: () => ipcRenderer.invoke('jvm:scan-installed'),
    install: (majorVersion) => ipcRenderer.invoke('jvm:install', majorVersion),
    getRequiredVersion: (mcVersion) => ipcRenderer.invoke('jvm:get-required-version', mcVersion),
    smartEnsureJava: (options) => ipcRenderer.invoke('jvm:smart-ensure-java', options),
    smartAutoTune: (options) => ipcRenderer.invoke('jvm:smart-auto-tune', options)
  },

  // ==========================================
  // MOTOR DE LANZAMIENTO
  // ==========================================
  launcher: {
    launch: (options) => ipcRenderer.invoke('launcher:launch', options),
    abort: () => ipcRenderer.invoke('launcher:abort'),
    getStatus: () => ipcRenderer.invoke('launcher:get-status'),
    getRunning: () => ipcRenderer.invoke('launcher:get-running'),
    killAll: () => ipcRenderer.invoke('launcher:kill-all'),
    killSession: (sessionId) => ipcRenderer.invoke('launcher:kill-session', sessionId),
    openLatestLog: (instancePath) => ipcRenderer.invoke('launcher:open-latest-log', instancePath),
    openLogsFolder: (instancePath) => ipcRenderer.invoke('launcher:open-logs-folder', instancePath),
    openCrashReports: (instancePath) => ipcRenderer.invoke('launcher:open-crash-reports', instancePath),
    setConsoleVisibility: (visible) => ipcRenderer.send('launcher:set-console-visibility', visible),
    getRecentLogs: () => ipcRenderer.invoke('launcher:get-recent-logs')
  },

  // ==========================================
  // GESTOR DE MODS DUAL (CurseForge + Modrinth)
  // ==========================================
  mods: {
    search: (options) => ipcRenderer.invoke('mods:search', options),
    download: (options) => ipcRenderer.invoke('mods:download', options),
    listInstalled: (instancePath) => ipcRenderer.invoke('mods:list-installed', instancePath),
    toggle: (fileName, enabled, instancePath) => ipcRenderer.invoke('mods:toggle', { fileName, enabled, instancePath }),
    delete: (fileName, instancePath) => ipcRenderer.invoke('mods:delete', { fileName, instancePath }),
    installPerformancePack: (options) => ipcRenderer.invoke('mods:install-performance-pack', options),
    searchModpacks: (options) => ipcRenderer.invoke('mods:search-modpacks', options),
    installModpackFile: (options) => ipcRenderer.invoke('mods:install-modpack-file', options),
    selectModpackFile: () => ipcRenderer.invoke('mods:select-modpack-file'),
    getProjectDetails: (options) => ipcRenderer.invoke('mods:get-project-details', options),
    getServerPackUrl: (options) => ipcRenderer.invoke('mods:get-server-pack-url', options),
    installVersion: (options) => ipcRenderer.invoke('mods:install-version', options),
    checkUpdates: (options) => ipcRenderer.invoke('mods:check-updates', options),
    updateAll: (options) => ipcRenderer.invoke('mods:update-all', options),
    onUpdateProgress: (callback) => {
      const handler = (event, data) => callback(data);
      ipcRenderer.on('mods:update-progress', handler);
      return () => ipcRenderer.removeListener('mods:update-progress', handler);
    },
    resolveIcons: (instancePath) => ipcRenderer.invoke('mods:resolve-icons', instancePath),
    purgeDuplicates: (instancePath) => ipcRenderer.invoke('mods:purge-duplicates', instancePath),
    openFolder: (instancePath) => ipcRenderer.invoke('mods:open-folder', instancePath)
  },

  // ==========================================
  // EXPLORADOR TOTAL MULTI-CATEGORÍA CON PAGINACIÓN
  // Mods, Modpacks, Texturas (Resourcepacks) y Shaders
  // ==========================================
  content: {
    search: (options) => ipcRenderer.invoke('content:search', options),
    download: (options) => ipcRenderer.invoke('content:download', options)
  },

  // ==========================================
  // SISTEMA DE SKINS OFFLINE (NO-PREMIUM)
  // ==========================================
  skins: {
    get: (username) => ipcRenderer.invoke('skins:get', username),
    fetchMojangPreview: (username) => ipcRenderer.invoke('skins:fetch-mojang-preview', username),
    setFromUsername: (offlineUser, mojangUser, skinModel) => ipcRenderer.invoke('skins:set-from-username', { offlineUser, mojangUser, skinModel }),
    setFromFile: (offlineUser, filePath, skinModel) => ipcRenderer.invoke('skins:set-from-file', { offlineUser, filePath, skinModel }),
    setModel: (skinModel) => ipcRenderer.invoke('skins:set-model', { skinModel }),
    selectFile: () => ipcRenderer.invoke('skins:select-file'),
    getAccountProfile: (username, mcAccessToken) => ipcRenderer.invoke('skins:get-account-profile', { username, mcAccessToken }),
    getDefaultSkins: () => ipcRenderer.invoke('skins:get-default-skins'),
    getVanillaElytra: () => ipcRenderer.invoke('skins:get-vanilla-elytra'),
    remove: (username) => ipcRenderer.invoke('skins:remove', username),
    uploadToMojang: (mcAccessToken, skinData, variant) => ipcRenderer.invoke('skins:upload-to-mojang', { mcAccessToken, skinData, variant }),
    setActiveCape: (capeId, mcAccessToken) => ipcRenderer.invoke('skins:set-active-cape', { capeId, mcAccessToken }),
    getHd: (username) => ipcRenderer.invoke('skins:get-hd', username),
    setHdFromFile: (offlineUser, filePath, skinModel) => ipcRenderer.invoke('skins:set-hd-from-file', { offlineUser, filePath, skinModel }),
    toggleHd: (enabled, username) => ipcRenderer.invoke('skins:toggle-hd', { enabled, username }),
    removeHd: (username) => ipcRenderer.invoke('skins:remove-hd', username),
    installCslMod: (options) => ipcRenderer.invoke('skins:install-csl-mod', options)
  },

  // ==========================================
  // SISTEMA DE EXPORTACIÓN / IMPORTACIÓN .shubapack
  // ==========================================
  packs: {
    export: (options) => ipcRenderer.invoke('packs:export', options),
    import: (options) => ipcRenderer.invoke('packs:import', options),
    selectExportPath: (suggestedName) => ipcRenderer.invoke('packs:select-export-path', suggestedName),
    selectImportFile: () => ipcRenderer.invoke('packs:select-import-file')
  },

  // ==========================================
  // DISCORD RICH PRESENCE (RPC)
  // ==========================================
  discord: {
    getStatus: () => ipcRenderer.invoke('discord:get-status'),
    setEnabled: (enabled) => ipcRenderer.invoke('discord:set-enabled', enabled),
    updateView: (viewName) => ipcRenderer.invoke('discord:update-view', viewName),
    setParty: (options) => ipcRenderer.invoke('discord:set-party', options),
    clearParty: () => ipcRenderer.invoke('discord:clear-party'),
    getParty: () => ipcRenderer.invoke('discord:get-party')
  },

  // ==========================================
  // CATÁLOGO PRIVADO DE MODS CUSTOM (GITHUB)
  // ==========================================
  githubMods: {
    fetch: (force) => ipcRenderer.invoke('github-mods:fetch', force),
    install: (options) => ipcRenderer.invoke('github-mods:install', options),
    selectFiles: () => ipcRenderer.invoke('github-mods:select-files'),
    upload: (filePaths) => ipcRenderer.invoke('github-mods:upload', filePaths),
    getRepo: () => ipcRenderer.invoke('github-mods:get-repo'),
    setRepo: (repo) => ipcRenderer.invoke('github-mods:set-repo', repo),
    extractIcon: (params) => ipcRenderer.invoke('github-mods:extract-icon', params),
    getIcon: (fileName) => ipcRenderer.invoke('github-mods:get-icon', fileName)
  },

  // ==========================================
  // SINCRONIZADOR DE PERFILES Y MODPACKS (1-CLIC)
  // ==========================================
  sync: {
    publish: (options) => ipcRenderer.invoke('sync:publish-profile', options),
    listShared: () => ipcRenderer.invoke('sync:list-shared'),
    getShared: (slug) => ipcRenderer.invoke('sync:get-shared', slug),
    apply: (options) => ipcRenderer.invoke('sync:apply', options)
  },

  // ==========================================
  // SHADERS Y RESOURCE PACKS INSTALADOS
  // ==========================================
  instancePacks: {
    list: (params) => ipcRenderer.invoke('packs:list', params),
    delete: (params) => ipcRenderer.invoke('packs:delete', params),
    openFolder: (params) => ipcRenderer.invoke('packs:open-folder', params)
  },

  // ==========================================
  // GESTOR DE MUNDOS (SAVES), BACKUPS Y QUICKPLAY
  // ==========================================
  worlds: {
    list: (instancePath) => ipcRenderer.invoke('worlds:list', instancePath),
    backup: (params) => ipcRenderer.invoke('worlds:backup', params),
    listBackups: (params) => ipcRenderer.invoke('worlds:list-backups', params),
    restoreBackup: (params) => ipcRenderer.invoke('worlds:restore-backup', params),
    deleteBackup: (params) => ipcRenderer.invoke('worlds:delete-backup', params),
    backupAll: (instancePath) => ipcRenderer.invoke('worlds:backup-all', instancePath),
    openFolder: (params) => ipcRenderer.invoke('worlds:open-folder', params)
  },

  // ==========================================
  // SERVIDORES DEDICADOS LOCALES (HOST LOCAL)
  // ==========================================
  servers: {
    list: () => ipcRenderer.invoke('servers:list'),
    get: (id) => ipcRenderer.invoke('servers:get', id),
    getMcVersions: (options) => ipcRenderer.invoke('servers:get-mc-versions', options),
    create: (options) => ipcRenderer.invoke('servers:create', options),
    importDialog: () => ipcRenderer.invoke('servers:import-dialog'),
    import: (sourceDir) => ipcRenderer.invoke('servers:import', sourceDir),
    start: (id) => ipcRenderer.invoke('servers:start', id),
    stop: (id) => ipcRenderer.invoke('servers:stop', id),
    sendCommand: (id, command) => ipcRenderer.invoke('servers:send-command', { id, command }),
    getProperties: (id) => ipcRenderer.invoke('servers:get-properties', id),
    saveProperties: (id, properties) => ipcRenderer.invoke('servers:save-properties', { id, properties }),
    syncMods: (id, instancePath, copyConfigs) => ipcRenderer.invoke('servers:sync-mods', { id, instancePath, copyConfigs }),
    selectExportZip: (serverName) => ipcRenderer.invoke('servers:select-export-zip', serverName),
    exportPack: (id, outputPath) => ipcRenderer.invoke('servers:export-pack', { id, outputPath }),
    delete: (id, deleteFiles) => ipcRenderer.invoke('servers:delete', { id, deleteFiles }),
    openFolder: (id) => ipcRenderer.invoke('servers:open-folder', id),
    cleanClientMods: (id) => ipcRenderer.invoke('servers:clean-client-mods', id)
  },

  // ==========================================
  // GALERÍA DE CAPTURAS DE PANTALLA
  // ==========================================
  screenshots: {
    list: (options) => ipcRenderer.invoke('screenshots:list', options),
    copyToClipboard: (filePath) => ipcRenderer.invoke('screenshots:copy', filePath),
    showInFolder: (filePath) => ipcRenderer.invoke('screenshots:show-folder', filePath),
    delete: (filePath) => ipcRenderer.invoke('screenshots:delete', filePath),
    openFolder: (instanceId) => ipcRenderer.invoke('screenshots:open-folder', instanceId)
  },

  // ==========================================
  // UTILIDADES HUD / VANILLA+
  // ==========================================
  hud: {
    getState: (instanceDir) => ipcRenderer.invoke('hud:get-state', { instanceDir }),
    setOption: (instanceDir, optionKey, value) => ipcRenderer.invoke('hud:set-option', { instanceDir, optionKey, value }),
    toggleMod: (profileId, modType, enable) => ipcRenderer.invoke('hud:toggle-mod', { profileId, modType, enable })
  },

  // ==========================================
  // DIÁLOGOS NATIVOS Y CONFIRMACIONES
  // ==========================================
  dialog: {
    confirm: (options) => ipcRenderer.invoke('dialog:confirm', options)
  },

  // ==========================================
  // SISTEMA Y VENTANA
  // ==========================================
  system: {
    getInfo: () => ipcRenderer.invoke('system:get-info'),
    getVersions: (options) => ipcRenderer.invoke('system:get-versions', options),
    openExternal: (url) => ipcRenderer.invoke('system:open-external', url),
    cleanMemory: () => ipcRenderer.invoke('system:clean-memory'),
    showNotification: (options) => ipcRenderer.invoke('system:show-notification', options),
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close')
  },

  // ==========================================
  // LIMPIADOR INTELIGENTE DE BASURA Y LOGS
  // ==========================================
  cleaner: {
    scan: (instancePath) => ipcRenderer.invoke('cleaner:scan', instancePath),
    clean: (instancePath) => ipcRenderer.invoke('cleaner:clean', instancePath)
  },

  // ==========================================
  // CAPTURADOR DE CLIPS REPLAY (F9)
  // ==========================================
  clips: {
    saveClip: (instancePath, buffer, ext) => ipcRenderer.invoke('clips:save', instancePath, buffer, ext),
    setShortcutActive: (active) => ipcRenderer.invoke('clips:set-shortcut-active', active)
  },

  // ==========================================
  // SHUBACLIENT IN-GAME UI (Menú 3D, Wardrobe, Social, Host World)
  // ==========================================
  client: {
    getStatus: () => ipcRenderer.invoke('client:get-status'),
    extractAndPatch: () => ipcRenderer.invoke('client:extract-and-patch')
  },

  // ==========================================
  // SHUBACORE PRO: COMPARTIR E IMPORTAR POR CÓDIGO
  // ==========================================
  codeSharer: {
    exportCode: (profileId) => ipcRenderer.invoke('profile:export-code', profileId),
    importCode: (options) => ipcRenderer.invoke('profile:import-code', options),
    getManifest: (code) => ipcRenderer.invoke('profile:get-manifest', code)
  },

  // ==========================================
  // SHUBACORE PRO: ANUNCIOS Y CHANGELOGS EN VIVO
  // ==========================================
  news: {
    getFeed: (force) => ipcRenderer.invoke('news:get-feed', force)
  },

  // ==========================================
  // SHUBACORE PRO: AUTO-OPTIMIZADOR DE HARDWARE
  // ==========================================
  hardware: {
    getSpecs: () => ipcRenderer.invoke('hardware:get-specs'),
    autoOptimize: (options) => ipcRenderer.invoke('hardware:auto-optimize', options)
  },

  // ==========================================
  // AUTO-ACTUALIZADOR DEL LAUNCHER
  // ==========================================
  updater: {
    check: () => ipcRenderer.invoke('updater:check'),
    quitAndInstall: () => ipcRenderer.invoke('updater:quit-and-install'),
    getVersion: () => ipcRenderer.invoke('updater:get-version')
  },

  // ==========================================
  // PLAYIT.GG: TÚNEL LAN P2P
  // ==========================================
  playit: {
    start: (options) => ipcRenderer.invoke('playit:start', options),
    stop: () => ipcRenderer.invoke('playit:stop'),
    getStatus: () => ipcRenderer.invoke('playit:get-status')
  },

  // ==========================================
  // SERVER MONITOR: WIDGET DE ESTADO EN VIVO
  // ==========================================
  serverMonitor: {
    ping: (options) => ipcRenderer.invoke('server-monitor:ping', options),
    setTarget: (options) => ipcRenderer.invoke('server-monitor:set-target', options),
    getStatus: () => ipcRenderer.invoke('server-monitor:get-status')
  },

  // ==========================================
  // SPLASH SCREEN: PANTALLA DE CARGA NATIVA
  // ==========================================
  splash: {
    inject: (options) => ipcRenderer.invoke('splash:inject', options),
    remove: (options) => ipcRenderer.invoke('splash:remove', options)
  },

  // ==========================================
  // CONTROLLER AGENT & PUENTE NATIVO WIN32 PARA MANDOS
  // ==========================================
  controller: {
    getStatus: () => ipcRenderer.invoke('controller:get-status'),
    ensure: () => ipcRenderer.invoke('controller:ensure'),
    getMap: (params) => ipcRenderer.invoke('controller:get-map', params),
    saveMap: (params) => ipcRenderer.invoke('controller:save-map', params),
    resetMap: (params) => ipcRenderer.invoke('controller:reset-map', params),
    getDefaultMap: () => ipcRenderer.invoke('controller:get-default-map'),
    getActions: () => ipcRenderer.invoke('controller:get-actions'),
    getBridgeStatus: () => ipcRenderer.invoke('controller:bridge-status'),
    startBridge: (params) => ipcRenderer.invoke('controller:bridge-start', params),
    stopBridge: () => ipcRenderer.invoke('controller:bridge-stop'),
    sendGamepadFrame: (frameData) => ipcRenderer.send('controller:send-gamepad-frame', frameData),
    testInjection: (params) => ipcRenderer.invoke('controller:test-injection', params)
  },

  // ==========================================
  // PERSONALIZACIÓN DE INTERFAZ / FONDO PERSONALIZADO
  // ==========================================
  customBg: {
    select: () => ipcRenderer.invoke('custom-bg:select'),
    get: () => ipcRenderer.invoke('custom-bg:get'),
    setSettings: (settings) => ipcRenderer.invoke('custom-bg:set-settings', settings),
    reset: () => ipcRenderer.invoke('custom-bg:reset')
  },

  // ==========================================
  // MÓDULO MINECRAFT BEDROCK EDITION (WINDOWS)
  // ==========================================
  bedrock: {
    getInfo: () => ipcRenderer.invoke('bedrock:get-info'),
    isInstalled: () => ipcRenderer.invoke('bedrock:is-installed'),
    launch: (options) => ipcRenderer.invoke('bedrock:launch', options),
    openStore: () => ipcRenderer.invoke('bedrock:open-store'),
    openStoreInstall: () => ipcRenderer.invoke('bedrock:open-store-install'),
    openStoreDownloads: () => ipcRenderer.invoke('bedrock:open-store-downloads'),
    checkInstallStatus: () => ipcRenderer.invoke('bedrock:check-install-status'),
    getAddons: (instancePath) => ipcRenderer.invoke('bedrock:get-addons', instancePath),
    importAddon: (sourceFilePath, instancePath, syncToMojang) => ipcRenderer.invoke('bedrock:import-addon', { sourceFilePath, instancePath, syncToMojang }),
    openComMojang: () => ipcRenderer.invoke('bedrock:open-com-mojang'),
    openNative: (filePath) => ipcRenderer.invoke('bedrock:open-native', filePath),
    selectAddonDialog: () => ipcRenderer.invoke('bedrock:select-addon-dialog')
  },

  // ==========================================
  // CRASH DOCTOR (DIAGNÓSTICO INTELIGENTE)
  // ==========================================
  crash: {
    diagnose: (instancePath, context) => ipcRenderer.invoke('crash:diagnose', instancePath, context),
    disableMod: (fileName, instancePath) => ipcRenderer.invoke('crash:disable-mod', fileName, instancePath),
    enableMod: (disabledFileName, instancePath) => ipcRenderer.invoke('crash:enable-mod', disabledFileName, instancePath)
  },

  // ==========================================
  // PUNTOS DE RESTAURACIÓN (SNAPSHOTS)
  // ==========================================
  snapshots: {
    list: (instancePath) => ipcRenderer.invoke('snapshots:list', instancePath),
    create: (options, instancePath) => ipcRenderer.invoke('snapshots:create', options, instancePath),
    restore: (snapshotId, instancePath) => ipcRenderer.invoke('snapshots:restore', snapshotId, instancePath),
    delete: (snapshotId, instancePath) => ipcRenderer.invoke('snapshots:delete', snapshotId, instancePath)
  },

  // ==========================================
  // LIBRETA DE COORDENADAS Y NOTAS
  // ==========================================
  notebook: {
    getNotes: (instancePath) => ipcRenderer.invoke('notebook:get-notes', instancePath),
    addNote: (noteData, instancePath) => ipcRenderer.invoke('notebook:add-note', noteData, instancePath),
    updateNote: (noteId, updates, instancePath) => ipcRenderer.invoke('notebook:update-note', noteId, updates, instancePath),
    deleteNote: (noteId, instancePath) => ipcRenderer.invoke('notebook:delete-note', noteId, instancePath)
  },

  // ==========================================
  // PRESETS GRÁFICOS (POTATO / BALANCED / ULTRA)
  // ==========================================
  presets: {
    getAll: () => ipcRenderer.invoke('presets:get-all'),
    getCurrent: (instancePath) => ipcRenderer.invoke('presets:get-current', instancePath),
    apply: (presetKey, instancePath) => ipcRenderer.invoke('presets:apply', presetKey, instancePath)
  },

  // ==========================================
  // SHUBABADGES (MEDALLAS Y HITOS)
  // ==========================================
  badges: {
    getAll: (playTimeSeconds, currentModsCount, context) => ipcRenderer.invoke('badges:get-all', playTimeSeconds, currentModsCount, context),
    unlock: (badgeId) => ipcRenderer.invoke('badges:unlock', badgeId),
    getEquipped: () => ipcRenderer.invoke('badges:get-equipped'),
    setEquipped: (badgeIds) => ipcRenderer.invoke('badges:set-equipped', badgeIds),
    toggleEquip: (badgeId) => ipcRenderer.invoke('badges:toggle-equip', badgeId)
  },

  // ==========================================
  // EVENTOS Y REGISTROS EN TIEMPO REAL
  // ==========================================
  events: {
    on: (channel, callback) => {
      if (VALID_RECEIVE_CHANNELS.includes(channel)) {
        const subscription = (event, ...args) => callback(...args);
        ipcRenderer.on(channel, subscription);
        return () => ipcRenderer.removeListener(channel, subscription);
      }
      return () => {};
    },
    removeAll: (channel) => {
      if (VALID_RECEIVE_CHANNELS.includes(channel)) {
        ipcRenderer.removeAllListeners(channel);
      }
    }
  }
});
