/**
 * ShubaCore - IPC Handlers Registration
 * Developed by SHUBATECH
 * Connects the Electron Main Process with the Preload Bridge securely
 */

const { app, ipcMain, dialog, shell, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { getConfigManager } = require('../config/ConfigManager');
const { getAuthManager } = require('../auth/AuthManager');
const { getProfileManager } = require('../profiles/ProfileManager');
const { getLaunchManager } = require('../launcher/LaunchManager');
const { getModManager } = require('../mods/ModManager');
const { getSkinManager } = require('../skins/SkinManager');
const { getPackPorter } = require('../packs/PackPorter');
const { JVMOptimizer } = require('../jvm/JVMOptimizer');
const { JavaManager } = require('../jvm/JavaManager');
const { LoaderVersionResolver } = require('../launcher/LoaderVersionResolver');
const { getDiscordManager } = require('../discord/DiscordManager');
const { getGitHubModsManager } = require('../github/GitHubModsManager');
const { getProfileSyncManager } = require('../sync/ProfileSyncManager');
const { getInstancePacksManager } = require('../packs/InstancePacksManager');
const { getWorldManager } = require('../worlds/WorldManager');
const { getServerManager } = require('../servers/ServerManager');
const { getScreenshotsManager } = require('../screenshots/ScreenshotsManager');
const { getHudOptionsManager } = require('../hud/HudOptionsManager');
const { getCustomModIconExtractor } = require('../github/CustomModIconExtractor');
const { getProfileCodeSharer } = require('../sync/ProfileCodeSharer');
const { getDiscordPresence } = require('../discord/DiscordPresence');
const { getSmartJVM } = require('../jvm/SmartJVM');
const { getNewsManager } = require('../news/NewsManager');
const { getHardwareOptimizer } = require('../hardware/HardwareOptimizer');
const { getMemoryCleaner } = require('../system/MemoryCleaner');
const { getPlayItManager } = require('../tunnel/PlayItManager');
const { getServerMonitor } = require('../servers/ServerMonitor');
const { getControllerAgentManager } = require('../controller/ControllerAgentManager');
const { getControllerMapManager } = require('../controller/ControllerMapManager');
const { getControllerBridge } = require('../controller/ControllerBridge');
const { getDiskCleanerManager } = require('../system/DiskCleanerManager');
const { getSupabaseManager } = require('../supabase/SupabaseManager');
const { getSnapshotManager } = require('../snapshots/SnapshotManager');
const { getNotebookManager } = require('../notebook/NotebookManager');
const { getGraphicPresetsManager } = require('../presets/GraphicPresetsManager');
const { getBadgesManager } = require('../badges/BadgesManager');
const { defaultLogger: logger } = require('../utils/logger');

function registerIpcHandlers(mainWindow) {
  const configManager = getConfigManager();
  const authManager = getAuthManager();
  const supabaseManager = getSupabaseManager();
  const profileManager = getProfileManager();
  const launchManager = getLaunchManager();
  const snapshotManager = getSnapshotManager();
  const notebookManager = getNotebookManager();
  const graphicPresetsManager = getGraphicPresetsManager();
  const badgesManager = getBadgesManager();
  const modManager = getModManager();
  const skinManager = getSkinManager();
  const packPorter = getPackPorter();
  const discordManager = getDiscordManager();
  const githubModsManager = getGitHubModsManager();
  const profileSyncManager = getProfileSyncManager();
  const instancePacksManager = getInstancePacksManager();
  const worldManager = getWorldManager();
  const serverManager = getServerManager();
  serverManager.setMainWindow(mainWindow);
  const screenshotsManager = getScreenshotsManager();
  const hudOptionsManager = getHudOptionsManager();
  const customModIconExtractor = getCustomModIconExtractor();
  const profileCodeSharer = getProfileCodeSharer();
  const discordPresence = getDiscordPresence();
  const smartJvm = getSmartJVM();
  const newsManager = getNewsManager();
  const hardwareOptimizer = getHardwareOptimizer();
  const memoryCleaner = getMemoryCleaner();
  const playItManager = getPlayItManager();
  const serverMonitor = getServerMonitor();
  serverMonitor.setMainWindow(mainWindow);

  // Reenviar eventos de PlayIt al renderer
  playItManager.on('status', (state) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      try { mainWindow.webContents.send('playit:status', state); } catch (_) {}
    }
  });
  playItManager.on('claim-url', (claimUrl) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      try { mainWindow.webContents.send('playit:claim-url', claimUrl); } catch (_) {}
    }
  });
  playItManager.on('tunnel-ready', (address) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      try { mainWindow.webContents.send('playit:tunnel-ready', address); } catch (_) {}
    }
  });

  // Estado de visibilidad de la pestaña de consola para evitar IPC flood y backpressure
  let isConsoleTabVisible = false;

  // Suscribir eventos del LaunchManager para retransmitirlos a la ventana del renderer
  launchManager.onEvent((eventName, data) => {
    // Comportamiento del Launcher al Iniciar el Juego (launchBehavior: 'hide' | 'keep' | 'close')
    const launchBehavior = configManager.get('performance.launchBehavior', 'hide');

    if (eventName === 'shubahost:hosted') {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('shubahost:hosted', data);
      }
    }

    if (eventName === 'shubahost:in-game-invite') {
      const shubaUser = authManager.getShubaCoreAccount();
      if (shubaUser?.id && data.targetFriend) {
        supabaseManager.getUserProfile(data.targetFriend).then(async (prof) => {
          if (prof?.id) {
            const activeProf = profileManager.getActiveProfile();
            const invRes = await supabaseManager.createGameInvite(shubaUser.id, {
              guestId: prof.id,
              worldName: data.profile || activeProf?.name || 'Mundo ShubaCore',
              mcVersion: activeProf?.gameVersion || '26.3',
              loader: activeProf?.loader || 'fabric',
              serverAddress: data.server || launchManager.activeHostServer
            });
            if (invRes?.success && mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('shubahost:invite-sent', {
                target: prof.username,
                server: data.server
              });
            }
          }
        }).catch((err) => {
          logger.warn(`[ShubaHost] Error al enviar invitación in-game: ${err.message}`);
        });
      }
    }

    if (eventName === 'launch:game-ready') {
      if (launchBehavior === 'hide') {
        if (mainWindow && !mainWindow.isDestroyed()) {
          logger.info('⚡ [RENDIMIENTO MÁXIMO] Modo Rendimiento ("hide"): ShubaCore congelado y oculto en segundo plano (0.0% CPU / 0% GPU). Discord RPC y logs continúan activos.');
          try {
            mainWindow.webContents.setBackgroundThrottling(true);
            mainWindow.webContents.send('app:freeze-ui', true);
          } catch (_) {}
          mainWindow.hide();
        }
      } else if (launchBehavior === 'close') {
        logger.info('[SHUBATECH] launchBehavior="close": Esperando 4 segundos a que Minecraft despegue para cerrar el launcher...');
        setTimeout(() => {
          try {
            app.quit();
          } catch (_) {
            process.exit(0);
          }
        }, 4000);
      } else if (launchBehavior === 'keep') {
        logger.info('[SHUBATECH] launchBehavior="keep": Manteniendo la ventana del launcher abierta durante la partida.');
      }
    } else if (eventName === 'launch:close') {
      const remainingSessions = launchManager.getRunningCount();
      if (remainingSessions === 0) {
        // Restablecer presencia de ShubaCore a 'online' sin partida
        try {
          const session = authManager._readSessionFile?.();
          if (session && session.shubacoreAccount && session.shubacoreAccount.id) {
            authManager.supabaseManager?.updatePresence(session.shubacoreAccount.id, 'online', null).catch(() => {});
          }
        } catch (_) {}

        if (launchBehavior === 'hide' || launchBehavior === 'keep') {
          if (mainWindow && !mainWindow.isDestroyed()) {
            logger.info('[SHUBATECH] Todas las sesiones de Minecraft han finalizado. Descongelando y restaurando ventana de ShubaCore.');
            try {
              mainWindow.webContents.send('app:freeze-ui', false);
            } catch (_) {}
            mainWindow.show();
            mainWindow.focus();
          }
        } else if (launchBehavior === 'close') {
          logger.info('[SHUBATECH] Proceso de Minecraft cerrado. Cerrando launcher completamente ("close").');
          try {
            app.quit();
          } catch (_) {
            process.exit(0);
          }
        }
      } else {
        logger.info(`[SHUBATECH] Una sesión de Minecraft ha finalizado. Quedan ${remainingSessions} sesión(es) activa(s).`);
      }
    } else if (eventName === 'shubahost:hosted') {
      try {
        const session = authManager._readSessionFile?.();
        if (session && session.shubacoreAccount && session.shubacoreAccount.id) {
          const activeProf = profileManager.getActive();
          authManager.supabaseManager?.updatePresence(session.shubacoreAccount.id, 'playing', {
            server: data.server,
            worldName: activeProf?.name || 'Mundo LAN',
            mc: activeProf?.mcVersion || '',
            loader: activeProf?.loader || ''
          }).catch(e => logger.warn('[ShubaHost] Error al publicar presencia en Supabase:', e));
        }
      } catch (err) {
        logger.warn('[ShubaHost] Error al gestionar evento shubahost:hosted:', err);
      }
    }

    // Filtrar estrictamente la transmisión de logs:
    // NUNCA enviar si la ventana está oculta, o si el usuario no está en la pestaña Consola
    if (eventName === 'launch:log-batch') {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && isConsoleTabVisible) {
        mainWindow.webContents.send('launch:log-batch', data);
      }
      return;
    }

    // Descartar logs individuales obsoletos para evitar saturar el canal IPC
    if (eventName === 'launch:log' || eventName === 'game-log') {
      return;
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(eventName, data);
    }
  });

  // Retransmitir logs del backend al frontend
  logger.subscribe((entry) => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
      if (entry.level === 'ERROR' || isConsoleTabVisible) {
        mainWindow.webContents.send('app:log', entry);
      }
    }
  });

  // ==========================================
  // SISTEMA DE PERFILES E INSTANCIAS AISLADAS
  // ==========================================
  ipcMain.handle('profiles:get-all', async () => {
    return profileManager.getAll();
  });

  ipcMain.handle('profiles:get-active', async () => {
    return profileManager.getActive();
  });

  ipcMain.handle('profiles:set-active', async (event, id) => {
    try {
      const active = profileManager.setActive(id);
      discordManager.refreshActivity();
      return { success: true, profile: active };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profiles:create', async (event, data) => {
    try {
      const created = profileManager.createProfile(data);
      return { success: true, profile: created };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profiles:update', async (event, { id, partial }) => {
    try {
      const updated = profileManager.updateProfile(id, partial);
      return { success: true, profile: updated };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profiles:delete', async (event, id) => {
    try {
      if (launchManager && typeof launchManager.getRunningProcesses === 'function') {
        const running = launchManager.getRunningProcesses();
        for (const sess of running) {
          if (sess.instanceId === id) {
            logger.warn(`[profiles:delete] Deteniendo proceso Minecraft PID ${sess.pid} antes de eliminar.`);
            launchManager.killSession(sess.sessionId);
          }
        }
      }
      profileManager.deleteProfile(id);
      return { success: true, all: profileManager.getAll() };
    } catch (err) {
      logger.error(`Error en profiles:delete IPC para ${id}:`, err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profiles:open-folder', async (event, id) => {
    try {
      const folderPath = id ? profileManager.getInstancePath(id) : profileManager.getActiveInstancePath();
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }
      await shell.openPath(folderPath);
      return { success: true, path: folderPath };
    } catch (err) {
      logger.error('Error al abrir carpeta de instancia:', err);
      return { success: false, error: err.message };
    }
  });

  // Diálogo nativo universal de confirmación (nunca bloqueado por Chromium)
  ipcMain.handle('dialog:confirm', async (event, { message, title = 'Confirmar acción', type = 'question', confirmText = 'Eliminar', cancelText = 'Cancelar' } = {}) => {
    try {
      const parentWin = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : null;
      const res = await dialog.showMessageBox(parentWin, {
        type,
        buttons: [confirmText, cancelText],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
        title: title || 'Confirmar',
        message: message || '¿Estás seguro de realizar esta acción?'
      });
      return res.response === 0;
    } catch (err) {
      logger.error('Error en dialog:confirm IPC:', err);
      return false;
    }
  });

  ipcMain.handle('profiles:select-icon-dialog', async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: 'Seleccionar Icono para la Instancia',
        filters: [
          { name: 'Imágenes (.png, .jpg, .webp)', extensions: ['png', 'jpg', 'jpeg', 'webp'] }
        ],
        properties: ['openFile']
      });

      if (canceled || filePaths.length === 0) {
        return { canceled: true };
      }

      const filePath = filePaths[0];
      const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'png';
      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : (ext === 'webp' ? 'image/webp' : 'image/png');
      const base64Data = fs.readFileSync(filePath).toString('base64');
      const dataUrl = `data:${mime};base64,${base64Data}`;

      try {
        profileManager.saveCustomIcon(dataUrl);
      } catch (_) {}

      return {
        canceled: false,
        filePath,
        dataUrl
      };
    } catch (err) {
      logger.error('Error al seleccionar icono de instancia:', err);
      return { canceled: true, error: err.message };
    }
  });

  ipcMain.handle('profiles:get-icon-history', async () => {
    try {
      return profileManager.getIconHistory();
    } catch (err) {
      logger.error('Error en profiles:get-icon-history IPC:', err);
      return [];
    }
  });

  ipcMain.handle('profiles:save-custom-icon', async (event, dataUrl) => {
    try {
      return profileManager.saveCustomIcon(dataUrl);
    } catch (err) {
      logger.error('Error en profiles:save-custom-icon IPC:', err);
      return null;
    }
  });

  ipcMain.handle('system:open-external', async (event, url) => {
    try {
      if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
        await shell.openExternal(url);
        return { success: true };
      }
      return { success: false, error: 'URL inválida' };
    } catch (err) {
      logger.error('Error al abrir URL externa:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // VERSIONES EXACTAS DE MOD LOADERS (API EN VIVO)
  // ==========================================
  ipcMain.handle('loaders:get-versions', async (event, { loader, mcVersion }) => {
    try {
      return await LoaderVersionResolver.getAvailableLoaderVersions(loader, mcVersion);
    } catch (err) {
      logger.error('Error en loaders:get-versions IPC:', err);
      return ['latest'];
    }
  });

  // ==========================================
  // CONFIGURACIÓN Y PERSISTENCIA
  // ==========================================
  ipcMain.handle('config:get', async () => {
    return configManager.getAll();
  });

  ipcMain.handle('config:get-key', async (event, keyPath, defaultValue) => {
    return configManager.get(keyPath, defaultValue);
  });

  ipcMain.handle('config:set', async (event, keyPath, value) => {
    const success = configManager.set(keyPath, value);
    return { success, config: configManager.getAll() };
  });

  ipcMain.handle('config:update', async (event, partial) => {
    const success = configManager.update(partial);
    return { success, config: configManager.getAll() };
  });

  ipcMain.handle('config:select-directory', async (event, defaultPath) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar carpeta de la instancia de ShubaCore',
      defaultPath: defaultPath || configManager.getInstanceDirectory(),
      properties: ['openDirectory', 'createDirectory']
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const selectedPath = result.filePaths[0];
      configManager.set('instance.path', selectedPath);
      return { canceled: false, path: selectedPath };
    }
    return { canceled: true };
  });

  ipcMain.handle('config:select-java', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar ejecutable de Java (javaw.exe / java.exe)',
      properties: ['openFile'],
      filters: [
        { name: 'Ejecutables de Java', extensions: ['exe', ''] },
        { name: 'Todos los archivos', extensions: ['*'] }
      ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const selectedJava = result.filePaths[0];
      configManager.set('performance.javaPath', selectedJava);
      return { canceled: false, path: selectedJava };
    }
    return { canceled: true };
  });

  // ==========================================
  // AUTENTICACIÓN HÍBRIDA & SESIÓN PERSISTENTE
  // ==========================================
  ipcMain.handle('get-saved-session', async () => {
    return await authManager.getSavedSession();
  });

  ipcMain.handle('auth:get-saved-session', async () => {
    return await authManager.getSavedSession();
  });

  ipcMain.handle('auth:set-active-mode', async (event, mode) => {
    return authManager.setActiveMode(mode);
  });

  ipcMain.handle('auth:refresh-ms-token', async (event, force) => {
    return await authManager.refreshMicrosoftSession(force);
  });

  ipcMain.handle('auth:get-current', async () => {
    return authManager.getCurrentAccount();
  });

  ipcMain.handle('auth:login-offline', async (event, username) => {
    return authManager.loginOffline(username);
  });

  ipcMain.handle('auth:ms-device-code', async () => {
    return await authManager.requestDeviceCode();
  });

  ipcMain.handle('auth:ms-poll', async (event, { deviceCode, interval }) => {
    return await authManager.pollAndCompleteMicrosoftLogin(deviceCode, interval);
  });

  ipcMain.handle('auth:ms-cancel', async () => {
    return authManager.cancelDeviceCode();
  });

  ipcMain.handle('auth:login-microsoft', async () => {
    const codeRes = await authManager.requestDeviceCode();
    if (!codeRes.success) return codeRes;
    return await authManager.pollAndCompleteMicrosoftLogin(codeRes.deviceCode, codeRes.interval);
  });

  ipcMain.handle('auth:logout', async () => {
    return authManager.logout();
  });

  ipcMain.handle('auth:get-ms-account', async () => {
    return authManager.getMicrosoftAccount();
  });

  ipcMain.handle('auth:switch-account', async (event, uuid) => {
    return authManager.switchAccount(uuid);
  });

  ipcMain.handle('auth:logout-ms', async (event, uuid) => {
    return authManager.logoutMicrosoft(uuid);
  });

  // ==========================================
  // AUTENTICACIÓN SHUBACORE NETWORK (SUPABASE)
  // ==========================================
  ipcMain.handle('auth:register-shubacore', async (event, { username, password }) => {
    return await authManager.registerShubaCore(username, password);
  });

  ipcMain.handle('auth:login-shubacore', async (event, { username, password }) => {
    return await authManager.loginShubaCore(username, password);
  });

  ipcMain.handle('auth:logout-shubacore', async () => {
    return await authManager.logoutShubaCore();
  });

  ipcMain.handle('auth:get-shubacore-account', async () => {
    return authManager.getShubaCoreAccount();
  });

  ipcMain.handle('auth:link-shubacore-ms', async () => {
    return await authManager.linkShubaCoreMicrosoft();
  });

  ipcMain.handle('auth:unlink-shubacore-ms', async () => {
    return await authManager.unlinkShubaCoreMicrosoft();
  });

  ipcMain.handle('auth:link-shubacore-offline', async (event, offlineUsername) => {
    return await authManager.linkShubaCoreOffline(offlineUsername);
  });

  ipcMain.handle('auth:set-shubacore-launch-mode', async (event, mode) => {
    return authManager.setShubaCoreLaunchMode(mode);
  });

  // ==========================================
  // SISTEMA DE AMIGOS Y PRESENCIA (SHUBACORE SOCIAL)
  // ==========================================
  ipcMain.handle('friends:search', async (event, query) => {
    const shubaUser = authManager.getShubaCoreAccount();
    return await supabaseManager.searchUsers(query, shubaUser?.id);
  });

  ipcMain.handle('friends:send-request', async (event, targetUsername) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.sendFriendRequest(shubaUser.id, targetUsername);
  });

  ipcMain.handle('friends:get-list', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return [];
    return await supabaseManager.getFriends(shubaUser.id);
  });

  ipcMain.handle('friends:get-pending', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { incoming: [], outgoing: [] };
    return await supabaseManager.getPendingRequests(shubaUser.id);
  });

  ipcMain.handle('friends:accept-request', async (event, requestId) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.acceptFriendRequest(requestId, shubaUser.id);
  });

  ipcMain.handle('friends:reject-request', async (event, requestId) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.rejectOrCancelRequest(requestId, shubaUser.id);
  });

  ipcMain.handle('friends:remove', async (event, friendId) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.removeFriend(shubaUser.id, friendId);
  });

  ipcMain.handle('friends:get-community-users', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    return await supabaseManager.getCommunityUsers(shubaUser?.id);
  });

  ipcMain.handle('friends:get-user-profile', async (event, userIdOrUsername) => {
    return await supabaseManager.getUserProfile(userIdOrUsername);
  });

  ipcMain.handle('friends:update-social-profile', async (event, updates) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    const res = await supabaseManager.updateUserProfile(shubaUser.id, updates);
    if (res?.success && res.profile?.skinUrl) {
      if (shubaUser) shubaUser.skinUrl = res.profile.skinUrl;
    }
    return res;
  });

  ipcMain.handle('friends:create-game-invite', async (event, inviteData) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    const activeProfile = profileManager.getActiveProfile();
    const serverAddress = inviteData?.serverAddress || launchManager.activeHostServer;
    if (!serverAddress) {
      return { success: false, error: 'No se detectó un servidor activo de ShubaHost/LAN para compartir.' };
    }
    return await supabaseManager.createGameInvite(shubaUser.id, {
      guestId: inviteData.guestId,
      guestUsername: inviteData.guestUsername,
      worldName: inviteData.worldName || activeProfile?.name || 'Mundo ShubaCore',
      mcVersion: inviteData.mcVersion || activeProfile?.gameVersion || '26.3',
      loader: inviteData.loader || activeProfile?.loader || 'fabric',
      serverAddress
    });
  });

  ipcMain.handle('friends:get-game-invites', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return [];
    return await supabaseManager.getPendingGameInvites(shubaUser.id);
  });

  ipcMain.handle('friends:respond-game-invite', async (event, { inviteId, accept }) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.respondGameInvite(inviteId, shubaUser.id, accept);
  });

  ipcMain.handle('friends:accept-and-join-invite', async (event, inviteId) => {
    try {
      const shubaUser = authManager.getShubaCoreAccount();
      if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };

      const invites = await supabaseManager.getPendingGameInvites(shubaUser.id);
      const invite = invites.find(i => i.id === inviteId);
      if (!invite) return { success: false, error: 'Invitación no encontrada o ya expirada.' };

      // Responder como aceptada en Supabase
      await supabaseManager.respondGameInvite(inviteId, shubaUser.id, true);

      const targetMc = invite.mcVersion || '26.3';
      const targetLoader = (invite.loader || 'fabric').toLowerCase();

      // 1. Buscar si ya existe una instancia local compatible
      const allProfiles = (profileManager.getAllProfiles ? profileManager.getAllProfiles() : profileManager.getAll()?.profiles) || [];
      let bestProfile = allProfiles.find(p => (p.mcVersion === targetMc || p.gameVersion === targetMc) && ((p.loader || '').toLowerCase() === targetLoader));
      if (!bestProfile) {
        bestProfile = allProfiles.find(p => p.mcVersion === targetMc || p.gameVersion === targetMc);
      }

      // 2. Si no existe, crear automáticamente la instancia compatible
      if (!bestProfile) {
        const hostName = invite.host?.displayName || invite.host?.username || 'Amigo';
        const newInstName = `Partida con ${hostName} (${targetMc})`;
        logger.info(`[ShubaCore Join] Creando instancia compatible con el host: "${newInstName}" (MC ${targetMc} ${targetLoader})...`);

        if (targetMc === '26.3' && targetLoader === 'fabric') {
          const { getModManager } = require('../mods/ModManager');
          const modMgr = getModManager();
          await modMgr.installOfficialShubaClientModpack(newInstName);
          bestProfile = (profileManager.getAllProfiles ? profileManager.getAllProfiles() : profileManager.getAll()?.profiles)?.find(p => p.name === newInstName);
        } else {
          const createRes = profileManager.createProfile({
            name: newInstName,
            mcVersion: targetMc,
            gameVersion: targetMc,
            loader: targetLoader
          });
          bestProfile = createRes?.profile || profileManager.getActive();
        }
      }

      if (bestProfile && bestProfile.id) {
        if (typeof profileManager.setActive === 'function') {
          profileManager.setActive(bestProfile.id);
        } else if (typeof profileManager.setActiveProfile === 'function') {
          profileManager.setActiveProfile(bestProfile.id);
        }
      }

      // 3. Iniciar Minecraft con QuickPlay directo a la IP de la partida del anfitrión
      const activeProf = profileManager.getActive() || bestProfile;
      const config = configManager.getAll();
      const launchRes = await launchManager.launch({
        instancePath: activeProf?.instancePath || null,
        mcVersion: activeProf?.mcVersion || activeProf?.gameVersion || targetMc,
        loader: activeProf?.loader || targetLoader,
        memoryMin: config.java?.minRam || '2G',
        memoryMax: config.java?.maxRam || '8G',
        quickPlayMultiplayer: invite.serverAddress
      });

      return {
        success: launchRes?.success !== false,
        profile: activeProf,
        serverAddress: invite.serverAddress,
        error: launchRes?.error
      };
    } catch (joinErr) {
      logger.error('[ShubaCore Join] Error al unirse a la partida:', joinErr);
      return {
        success: false,
        error: joinErr.message
      };
    }
  });

  // ==========================================
  // CHAT DIRECTO Y MENSAJERÍA (SHUBACORE SOCIAL)
  // ==========================================
  ipcMain.handle('chat:send-message', async (event, { targetFriendId, content }) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false, error: 'Debes iniciar sesión en ShubaCore Network.' };
    return await supabaseManager.sendDirectMessage(shubaUser.id, targetFriendId, content);
  });

  ipcMain.handle('chat:get-conversation', async (event, friendId) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return [];
    return await supabaseManager.getConversation(shubaUser.id, friendId);
  });

  ipcMain.handle('chat:mark-as-read', async (event, friendId) => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false };
    return await supabaseManager.markMessagesAsRead(shubaUser.id, friendId);
  });

  ipcMain.handle('chat:get-unread-count', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return {};
    return await supabaseManager.getUnreadMessageCount(shubaUser.id);
  });

  // ==========================================
  // REALTIME SOCIAL Y PRESENCIA
  // ==========================================
  let activeSocialRealtimeChannel = null;

  ipcMain.handle('social:start-realtime', async () => {
    const shubaUser = authManager.getShubaCoreAccount();
    if (!shubaUser?.id) return { success: false };

    if (activeSocialRealtimeChannel) {
      try { activeSocialRealtimeChannel.unsubscribe(); } catch (_) {}
      activeSocialRealtimeChannel = null;
    }

    activeSocialRealtimeChannel = supabaseManager.subscribeRealtime(shubaUser.id, (update) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('social:realtime-update', update);
      }
    });

    return { success: Boolean(activeSocialRealtimeChannel) };
  });

  ipcMain.handle('social:stop-realtime', async () => {
    if (activeSocialRealtimeChannel) {
      try { activeSocialRealtimeChannel.unsubscribe(); } catch (_) {}
      activeSocialRealtimeChannel = null;
    }
    return { success: true };
  });

  // ==========================================
  // NOTIFICACIONES DE ESCRITORIO (WINDOWS TOASTS)
  // ==========================================
  ipcMain.handle('system:show-notification', async (event, { title, body, icon, action, payload }) => {
    try {
      const { Notification } = require('electron');
      if (!Notification.isSupported()) return { success: false, reason: 'unsupported' };

      const defaultIcon = path.join(__dirname, '../../../logo.png');
      const iconPath = icon || (fs.existsSync(defaultIcon) ? defaultIcon : undefined);

      const notif = new Notification({
        title: title || 'ShubaCore',
        body: body || '',
        icon: iconPath,
        silent: false
      });

      if (action) {
        notif.on('click', () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
            mainWindow.webContents.send('notification:clicked', { action, payload });
          }
        });
      }

      notif.show();
      return { success: true };
    } catch (err) {
      logger.warn('[Notification] Error al mostrar notificación:', err.message);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // DETECCIÓN Y OPTIMIZACIÓN JVM / GESTOR RUNTIMES
  // ==========================================
  ipcMain.handle('jvm:detect', async (event, customJavaPath, targetMcVersion) => {
    return await JVMOptimizer.detectJava(
      customJavaPath || configManager.get('performance.javaPath', null),
      targetMcVersion || '1.21.1'
    );
  });

  ipcMain.handle('jvm:get-recommended-args', async (event, options) => {
    return JVMOptimizer.buildJvmArguments(options);
  });

  ipcMain.handle('jvm:scan-installed', async () => {
    try {
      const sharedRoot = configManager.get('launcher.gameDirectory', path.join(process.env.APPDATA || '', '.shubacore'));
      return await JavaManager.scanInstalledJavas(sharedRoot);
    } catch (err) {
      logger.error('Error al escanear versiones de Java:', err);
      return [];
    }
  });

  ipcMain.handle('jvm:install', async (event, majorVersion) => {
    try {
      const sharedRoot = configManager.get('launcher.gameDirectory', path.join(process.env.APPDATA || '', '.shubacore'));
      const result = await JavaManager.downloadAndInstallJava(Number(majorVersion), sharedRoot, (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('jvm:download-progress', progress);
        }
      });
      return result;
    } catch (err) {
      logger.error(`Error al instalar Java ${majorVersion}:`, err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('jvm:get-required-version', async (event, mcVersion) => {
    try {
      const sharedRoot = configManager.get('launcher.gameDirectory', path.join(process.env.APPDATA || '', '.shubacore'));
      return JavaManager.getRequiredJavaForMinecraft(mcVersion, sharedRoot);
    } catch (err) {
      return { majorVersion: 21, reason: 'heuristic' };
    }
  });

  // ==========================================
  // MOTOR DE LANZAMIENTO (MCLC)
  // ==========================================
  ipcMain.handle('launcher:launch', async (event, options) => {
    try {
      return await launchManager.launch(options);
    } catch (err) {
      const errorMsg = err?.stack || err?.message || String(err);
      logger.error('Error en launcher:launch IPC:\n' + errorMsg);
      return { success: false, error: err?.message || errorMsg };
    }
  });

  ipcMain.handle('launcher:abort', async () => {
    return { success: launchManager.abort() };
  });

  ipcMain.handle('launcher:get-status', async () => {
    return launchManager.getStatus();
  });

  ipcMain.handle('launcher:get-running', async () => {
    return launchManager.getRunningProcesses();
  });

  ipcMain.handle('launcher:kill-all', async () => {
    return { success: launchManager.killAll() };
  });

  ipcMain.handle('launcher:kill-session', async (event, sessionId) => {
    return { success: launchManager.killSession(sessionId) };
  });

  ipcMain.handle('launcher:open-latest-log', async (event, instancePath) => {
    try {
      return launchManager.openLatestLog(instancePath);
    } catch (err) {
      logger.error('Error al abrir latest.log:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('launcher:open-logs-folder', async (event, instancePath) => {
    try {
      return launchManager.openLogsFolder(instancePath);
    } catch (err) {
      logger.error('Error al abrir carpeta de logs:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('launcher:open-crash-reports', async (event, instancePath) => {
    try {
      return launchManager.openCrashReports(instancePath);
    } catch (err) {
      logger.error('Error al abrir crash reports:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.on('launcher:set-console-visibility', (event, visible) => {
    isConsoleTabVisible = !!visible;
  });

  ipcMain.handle('launcher:get-recent-logs', async () => {
    return launchManager.getRecentLogs();
  });

  // ==========================================
  // GESTOR DE MODS DUAL (CurseForge + Modrinth)
  // Opera sobre la instancia activa del perfil
  // ==========================================
  ipcMain.handle('mods:search', async (event, options) => {
    try {
      return await modManager.searchMods(options);
    } catch (err) {
      logger.error('Error en mods:search IPC:', err);
      return [];
    }
  });

  ipcMain.handle('mods:download', async (event, options) => {
    try {
      const targetInstance = options.instancePath || profileManager.getActiveInstancePath();
      const result = await modManager.downloadMod({ ...options, instancePath: targetInstance }, new Set());
      return { success: true, mod: result };
    } catch (err) {
      logger.error('Error en mods:download IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:list-installed', async (event, instancePath) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      await new Promise((r) => setImmediate(r));
      return modManager.scanAndSyncMods(targetInstance);
    } catch (err) {
      logger.error('Error en mods:list-installed IPC:', err);
      return [];
    }
  });

  ipcMain.handle('mods:toggle', async (event, { fileName, enabled, instancePath }) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      const allMods = modManager.toggleMod(fileName, enabled, targetInstance);
      return { success: true, mods: allMods };
    } catch (err) {
      logger.error('Error en mods:toggle IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:delete', async (event, { fileName, instancePath }) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      const allMods = modManager.deleteMod(fileName, targetInstance);
      return { success: true, mods: allMods };
    } catch (err) {
      logger.error('Error en mods:delete IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:install-performance-pack', async (event, options = {}) => {
    try {
      const targetInstance = options.instancePath || profileManager.getActiveInstancePath();
      const res = await modManager.installPerformancePack({
        ...options,
        instancePath: targetInstance,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('mods:performance-pack-progress', progress);
          }
        }
      });
      return res;
    } catch (err) {
      logger.error('Error en mods:install-performance-pack IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:search-modpacks', async (event, options) => {
    try {
      return await modManager.searchModpacks(options);
    } catch (err) {
      logger.error('Error en mods:search-modpacks IPC:', err);
      return [];
    }
  });

  ipcMain.handle('mods:install-modpack-file', async (event, options = {}) => {
    try {
      const targetInstance = options.createProfile ? null : (options.instancePath || null);
      return await modManager.installModpackFile({
        ...options,
        instancePath: targetInstance,
        createProfile: options.createProfile || !targetInstance,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('mods:modpack-progress', progress);
          }
        }
      });
    } catch (err) {
      logger.error('Error en mods:install-modpack-file IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:select-modpack-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar archivo de modpack (CurseForge .zip / Modrinth .mrpack)',
      properties: ['openFile'],
      filters: [
        { name: 'Modpacks (CurseForge .zip / Modrinth .mrpack)', extensions: ['zip', 'mrpack'] },
        { name: 'CurseForge Modpack (.zip)', extensions: ['zip'] },
        { name: 'Modrinth Modpack (.mrpack)', extensions: ['mrpack'] },
        { name: 'Todos los archivos (*.*)', extensions: ['*'] }
      ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
      return { canceled: false, path: result.filePaths[0] };
    }
    return { canceled: true };
  });

  // ==========================================
  // EXPLORADOR TOTAL MULTI-CATEGORÍA CON PAGINACIÓN
  // Mods, Modpacks, Texturas (Resourcepacks) y Shaders
  // ==========================================
  ipcMain.handle('content:search', async (event, options) => {
    try {
      return await modManager.searchContent(options);
    } catch (err) {
      logger.error('Error en content:search IPC:', err);
      return {
        results: [],
        totalCount: 0,
        currentPage: options?.page || 1,
        pageSize: options?.pageSize || 20,
        totalPages: 1,
        hasMore: false,
        error: err.message
      };
    }
  });

  ipcMain.handle('content:download', async (event, options) => {
    try {
      const targetInstance = options.instancePath || profileManager.getActiveInstancePath();
      const result = await modManager.downloadContent({
        ...options,
        instancePath: targetInstance,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('content:download-progress', progress);
            if (progress && (progress.type === 'modpack_file' || progress.type === 'cf_modpack_file' || progress.type === 'modpack_download')) {
              mainWindow.webContents.send('mods:modpack-progress', progress);
            }
          }
        }
      });
      return { success: true, ...result, item: result };
    } catch (err) {
      logger.error('Error en content:download IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // DETALLE DE MODS, VERSIONES EXACTAS Y ACTUALIZACIONES
  // ==========================================
  ipcMain.handle('mods:get-project-details', async (event, options) => {
    try {
      return await modManager.getProjectDetails(options);
    } catch (err) {
      logger.error('Error en mods:get-project-details IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:get-server-pack-url', async (event, { projectId, serverPackFileId }) => {
    try {
      const apiKey = modManager._getCurseForgeKey();
      const sRes = await fetch(`https://api.curseforge.com/v1/mods/${projectId}/files/${serverPackFileId}`, {
        headers: { 'x-api-key': apiKey, Accept: 'application/json', 'User-Agent': 'SHUBATECH/ShubaCore-Launcher/1.0.0 (contact@shubatech.com)' }
      });
      if (sRes.ok) {
        const sData = (await sRes.json()).data;
        if (sData) {
          let sUrl = sData.downloadUrl;
          if (!sUrl && sData.id && sData.fileName) {
            sUrl = modManager._buildCurseForgeEdgeUrl(sData.id, sData.fileName);
          }
          return { success: true, downloadUrl: sUrl, fileName: sData.fileName };
        }
      }
      return { success: false, error: 'No se pudo obtener URL del paquete de servidor' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:install-version', async (event, options) => {
    try {
      const targetInstance = options.instancePath || profileManager.getActiveInstancePath();
      return await modManager.installModVersion({
        ...options,
        instancePath: targetInstance,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('mods:install-version-progress', progress);
          }
        }
      });
    } catch (err) {
      logger.error('Error en mods:install-version IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:check-updates', async (event, options = {}) => {
    try {
      const activeProf = profileManager.getActiveProfile ? profileManager.getActiveProfile() : (profileManager.getActive ? profileManager.getActive() : null);
      const targetInstance = options.instancePath || (activeProf ? activeProf.instancePath : profileManager.getActiveInstancePath());
      const mcVer = options.mcVersion || (activeProf ? activeProf.mcVersion : '1.21.1');
      const loader = options.loader || (activeProf ? activeProf.loader : 'neoforge');
      const channel = options.channel || 'release';
      return await modManager.checkForModUpdates(targetInstance, mcVer, loader, channel);
    } catch (err) {
      logger.error('Error en mods:check-updates IPC:', err);
      return { updates: [], count: 0, error: err.message };
    }
  });

  ipcMain.handle('mods:update-all', async (event, options = {}) => {
    try {
      const activeProf = profileManager.getActiveProfile ? profileManager.getActiveProfile() : (profileManager.getActive ? profileManager.getActive() : null);
      const targetInstance = options.instancePath || (activeProf ? activeProf.instancePath : profileManager.getActiveInstancePath());
      const mcVer = options.mcVersion || (activeProf ? activeProf.mcVersion : '1.21.1');
      const loader = options.loader || (activeProf ? activeProf.loader : 'neoforge');
      const channel = options.channel || 'release';
      return await modManager.updateAllMods({
        ...options,
        channel,
        instancePath: targetInstance,
        mcVersion: mcVer,
        loader,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('mods:update-progress', progress);
          }
        }
      });
    } catch (err) {
      logger.error('Error en mods:update-all IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:resolve-icons', async (event, instancePath) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      return await modManager.resolveMissingModIcons(targetInstance);
    } catch (err) {
      logger.error('Error en mods:resolve-icons IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('mods:purge-duplicates', async (event, instancePath) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      return modManager.purgeDuplicateMods(targetInstance);
    } catch (err) {
      logger.error('Error en mods:purge-duplicates IPC:', err);
      return { success: false, error: err.message, purgedCount: 0, removedFiles: [] };
    }
  });

  ipcMain.handle('mods:open-folder', async (event, instancePath) => {
    try {
      const targetInstance = instancePath || profileManager.getActiveInstancePath();
      const modsFolder = path.join(targetInstance, 'mods');
      if (!fs.existsSync(modsFolder)) {
        fs.mkdirSync(modsFolder, { recursive: true });
      }
      await shell.openPath(modsFolder);
      return { success: true, path: modsFolder };
    } catch (err) {
      logger.error('Error al abrir carpeta de mods:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SISTEMA DE SKINS OFFLINE (NO-PREMIUM) - 100% VANILLA
  // ==========================================
  ipcMain.handle('skins:get', async (event, username) => {
    try {
      return skinManager.getSkin(username);
    } catch (err) {
      logger.error('Error en skins:get IPC:', err);
      return { exists: false, error: err.message };
    }
  });

  ipcMain.handle('skins:get-account-profile', async (event, { username, mcAccessToken }) => {
    try {
      let token = mcAccessToken;
      try {
        await authManager.ensureValidSession();
        const sess = authManager._readSessionFile();
        if (sess && sess.microsoftAccount && sess.microsoftAccount.mcAccessToken) token = sess.microsoftAccount.mcAccessToken;
      } catch (e) { /* usa el token recibido */ }
      return await skinManager.getAccountProfile(username, token);
    } catch (err) {
      return { success: false, skin: null, capes: [], error: err.message };
    }
  });

  // Íconos oficiales de loaders (Modrinth: GET /v2/tag/loader devuelve el SVG de cada loader)
  ipcMain.handle('app:get-loader-icons', async () => {
    try {
      const res = await fetch('https://api.modrinth.com/v2/tag/loader', {
        headers: { 'User-Agent': 'SHUBATECH/ShubaCore/1.1.0' }
      });
      if (!res.ok) return { success: false, error: `HTTP ${res.status}` };
      const list = await res.json();
      const icons = {};
      for (const l of Array.isArray(list) ? list : []) {
        if (['fabric', 'forge', 'neoforge', 'quilt'].includes(l.name) && typeof l.icon === 'string' && l.icon.includes('<svg')) {
          icons[l.name] = l.icon;
        }
      }
      return { success: Object.keys(icons).length > 0, icons };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:get-default-skins', async () => {
    try {
      return { success: true, skins: skinManager.getDefaultSkins() };
    } catch (err) {
      return { success: false, skins: [], error: err.message };
    }
  });

  ipcMain.handle('skins:get-vanilla-elytra', async () => {
    try {
      const dataUrl = skinManager.getVanillaElytraTexture();
      return { success: Boolean(dataUrl), dataUrl };
    } catch (err) {
      return { success: false, dataUrl: null, error: err.message };
    }
  });

  ipcMain.handle('skins:fetch-mojang-preview', async (event, username) => {
    try {
      const mojangInfo = await skinManager.fetchMojangSkin(username);
      return {
        success: true,
        username: mojangInfo.officialName,
        uuid: mojangInfo.formattedUuid,
        model: mojangInfo.skinModel,
        dataUrl: mojangInfo.dataUrl
      };
    } catch (err) {
      logger.warn(`Error al consultar preview de Mojang para "${username}":`, err.message);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:set-from-username', async (event, { offlineUser, mojangUser, skinModel }) => {
    try {
      const skinData = await skinManager.setSkinFromMojang(offlineUser, mojangUser, skinModel);
      try {
        const activePath = profileManager.getActiveInstancePath();
        const activeProfile = profileManager.getActiveProfile();
        const mcVersion = activeProfile?.mcVersion || '1.21.1';
        if (activePath && fs.existsSync(activePath)) {
          await skinManager.injectSkinResourcePack({ instancePath: activePath, username: offlineUser, mcVersion, skinModel: skinData.skinModel });
        }
      } catch (applyErr) {
        logger.warn('No se pudo aplicar Resource Pack automáticamente a la instancia:', applyErr.message);
      }
      return { success: true, skin: skinData };
    } catch (err) {
      logger.error('Error en skins:set-from-username IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:set-from-file', async (event, { offlineUser, filePath, skinModel, skinData }) => {
    try {
      const source = filePath || skinData;
      const resultData = await skinManager.setSkinFromFile(offlineUser, source, skinModel);
      try {
        const activePath = profileManager.getActiveInstancePath();
        const activeProfile = profileManager.getActiveProfile();
        const mcVersion = activeProfile?.mcVersion || '1.21.1';
        if (activePath && fs.existsSync(activePath)) {
          await skinManager.injectSkinResourcePack({ instancePath: activePath, username: offlineUser, mcVersion, skinModel: resultData.skinModel });
        }
      } catch (applyErr) {
        logger.warn('No se pudo aplicar Resource Pack automáticamente a la instancia:', applyErr.message);
      }
      return { success: true, skin: resultData };
    } catch (err) {
      logger.error('Error en skins:set-from-file IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:set-model', async (event, { skinModel }) => {
    try {
      const res = skinManager.setSkinModel(skinModel);
      try {
        const activePath = profileManager.getActiveInstancePath();
        const activeProfile = profileManager.getActiveProfile();
        const mcVersion = activeProfile?.mcVersion || '1.21.1';
        const activeUser = authManager.getActivePlayerUsername ? await authManager.getActivePlayerUsername() : 'Jugador';
        if (activePath && fs.existsSync(activePath)) {
          await skinManager.injectSkinResourcePack({ instancePath: activePath, username: activeUser, mcVersion, skinModel });
        }
      } catch (applyErr) {
        logger.debug('Aviso al refrescar pack tras cambio de modelo:', applyErr.message);
      }
      return res;
    } catch (err) {
      logger.error('Error en skins:set-model IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:select-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar archivo de Skin (PNG de 64x64 o 64x32)',
      properties: ['openFile'],
      filters: [
        { name: 'Skins de Minecraft (*.png)', extensions: ['png'] }
      ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const selected = result.filePaths[0];
      let dataUrl = null;
      try {
        const buf = fs.readFileSync(selected);
        dataUrl = `data:image/png;base64,${buf.toString('base64')}`;
      } catch (_) {}
      return {
        canceled: false,
        path: selected,
        name: path.basename(selected),
        dataUrl
      };
    }
    return { canceled: true };
  });

  ipcMain.handle('skins:remove', async (event, username) => {
    try {
      const removed = skinManager.removeSkin(username);
      return { success: removed };
    } catch (err) {
      logger.error('Error en skins:remove IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:upload-to-mojang', async (event, { mcAccessToken, skinData, variant }) => {
    try {
      return await skinManager.uploadSkinToMojang(mcAccessToken, skinData, variant);
    } catch (err) {
      logger.error('Error en skins:upload-to-mojang IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:set-active-cape', async (event, { capeId, mcAccessToken }) => {
    try {
      let token = mcAccessToken;
      if (!token) {
        const msAccount = authManager.getMicrosoftAccount();
        token = msAccount?.mcAccessToken;
      }
      return await skinManager.setActiveCape(token, capeId);
    } catch (err) {
      logger.error('Error en skins:set-active-cape IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // --- SKINS HD (128x128+) & CUSTOMSKINLOADER ---
  ipcMain.handle('skins:get-hd', async (event, username) => {
    try {
      const targetUser = username || authManager.getCurrentUser()?.username || 'Jugador';
      const info = skinManager.getHdSkin(targetUser);
      return {
        success: true,
        enabled: info.enabled,
        username: info.username,
        skinModel: info.skinModel,
        width: info.width,
        height: info.height,
        dataUrl: info.dataUrl
      };
    } catch (err) {
      logger.error('Error en skins:get-hd IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:set-hd-from-file', async (event, { offlineUser, filePath, skinModel }) => {
    try {
      const targetUser = offlineUser || authManager.getCurrentUser()?.username || 'Jugador';
      const res = await skinManager.setHdSkinFromFile(targetUser, filePath, skinModel);
      try {
        const activePath = profileManager.getActiveInstancePath();
        const activeProf = profileManager.getActive();
        const mcVersion = activeProf?.mcVersion || '1.21.1';
        if (activePath) {
          await skinManager.injectSkinResourcePack({
            instancePath: activePath,
            username: targetUser,
            mcVersion,
            skinModel: res.skinModel
          });
        }
      } catch (_) {}
      return res;
    } catch (err) {
      logger.error('Error en skins:set-hd-from-file IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:toggle-hd', async (event, { enabled, username }) => {
    try {
      const targetUser = username || authManager.getCurrentUser()?.username || 'Jugador';
      const info = skinManager.setHdSkinEnabled(enabled, targetUser);
      try {
        const activePath = profileManager.getActiveInstancePath();
        const activeProf = profileManager.getActive();
        if (activePath) {
          await skinManager.injectSkinResourcePack({
            instancePath: activePath,
            username: targetUser,
            mcVersion: activeProf?.mcVersion || '1.21.1',
            skinModel: info.skinModel
          });
        }
      } catch (_) {}
      return { success: true, ...info, buffer: undefined };
    } catch (err) {
      logger.error('Error en skins:toggle-hd IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:remove-hd', async (event, username) => {
    try {
      const targetUser = username || authManager.getCurrentUser()?.username || 'Jugador';
      return skinManager.removeHdSkin(targetUser);
    } catch (err) {
      logger.error('Error en skins:remove-hd IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('skins:install-csl-mod', async (event, { instancePath, mcVersion, loader } = {}) => {
    try {
      const activeProf = profileManager.getActive();
      const targetInst = instancePath || profileManager.getActiveInstancePath();
      const targetMc = mcVersion || activeProf?.mcVersion || '1.21.1';
      const targetLoader = String(loader || activeProf?.loader || 'fabric').toLowerCase();
      if (!targetInst) throw new Error('No hay una instancia activa.');
      if (!['fabric', 'forge', 'neoforge', 'quilt'].includes(targetLoader)) {
        throw new Error(`Tu instancia actual (${targetLoader || 'vanilla'}) necesita Fabric, Forge o NeoForge para cargar mods HD en multijugador.`);
      }

      const searchRes = await modManager.searchCatalog({
        query: 'customskinloader',
        mcVersion: targetMc,
        loader: targetLoader,
        projectType: 'mods',
        limit: 5
      });
      const hit = (searchRes?.results || []).find((m) => String(m.slug || m.name || '').toLowerCase().includes('customskinloader'))
        || (searchRes?.results || [])[0];
      if (!hit || !hit.projectId) {
        throw new Error(`No se encontró CustomSkinLoader compatible con MC ${targetMc} (${targetLoader}) en Modrinth/CurseForge.`);
      }

      const versions = await modManager.getModVersions(hit.projectId, hit.source || 'modrinth', {
        mcVersion: targetMc,
        loader: targetLoader
      });
      const latest = Array.isArray(versions) && versions[0] ? versions[0] : null;
      if (!latest) {
        throw new Error(`No hay versión compatible de CustomSkinLoader para MC ${targetMc} (${targetLoader}).`);
      }

      const installRes = await modManager.installModVersion({
        projectId: hit.projectId,
        source: hit.source || 'modrinth',
        fileId: latest.fileId || latest.id,
        downloadUrl: latest.downloadUrl,
        fileName: latest.fileName,
        displayName: hit.name || 'CustomSkinLoader',
        versionNumber: latest.versionNumber,
        instancePath: targetInst,
        mcVersion: targetMc,
        loader: targetLoader
      });

      const { getHdSkinServer } = require('../skins/HdSkinServer');
      const hdBaseUrl = await getHdSkinServer().start().catch(() => null);
      if (hdBaseUrl) {
        skinManager.configureCustomSkinLoader(targetInst, hdBaseUrl);
      }

      return { success: true, mod: installRes, version: latest.versionNumber, loader: targetLoader, mcVersion: targetMc };
    } catch (err) {
      logger.error('Error en skins:install-csl-mod IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SISTEMA DE EXPORTACIÓN / IMPORTACIÓN .shubapack
  // ==========================================
  ipcMain.handle('packs:export', async (event, { profileId, outputPath }) => {
    try {
      const result = await packPorter.exportPack({
        profileId,
        outputPath,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('packs:export-progress', progress);
          }
        }
      });
      return { success: true, ...result };
    } catch (err) {
      logger.error('Error en packs:export IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('packs:import', async (event, { packFilePath, customName }) => {
    try {
      const result = await packPorter.importPack({
        packFilePath,
        customName,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('packs:import-progress', progress);
          }
        }
      });
      return result;
    } catch (err) {
      logger.error('Error en packs:import IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('packs:select-export-path', async (event, suggestedName) => {
    const defaultFileName = suggestedName
      ? `${suggestedName.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.shubapack`
      : 'perfil_shubacore.shubapack';

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar Paquete de Perfil (.shubapack)',
      defaultPath: defaultFileName,
      filters: [
        { name: 'Paquete ShubaCore (*.shubapack)', extensions: ['shubapack'] }
      ]
    });

    if (!result.canceled && result.filePath) {
      return { canceled: false, path: result.filePath };
    }
    return { canceled: true };
  });

  ipcMain.handle('packs:select-import-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Importar Paquete de Perfil ShubaCore (.shubapack)',
      properties: ['openFile'],
      filters: [
        { name: 'Paquetes ShubaCore (*.shubapack)', extensions: ['shubapack'] }
      ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
      return { canceled: false, path: result.filePaths[0] };
    }
    return { canceled: true };
  });

  // ==========================================
  // INFORMACIÓN DEL SISTEMA Y VERSIONES DE MC (CRONOLÓGICO: 26.X HASTA 1.0 + SNAPSHOTS)
  // ==========================================
  ipcMain.handle('system:get-versions', async (event, opts = {}) => {
    const includeSnapshots = !!opts?.includeSnapshots;
    const detailed = !!opts?.detailed;
    const list = [];

    try {
      const response = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json', {
        headers: { 'User-Agent': 'SHUBATECH/ShubaCore/1.1.0' }
      });
      if (response.ok) {
        const data = await response.json();
        const rawVersions = (data.versions || [])
          .filter((v) => {
            if (typeof v.id !== 'string') return false;
            if (includeSnapshots) {
              return v.type === 'release' || v.type === 'snapshot';
            }
            return v.type === 'release';
          })
          .sort((a, b) => new Date(b.releaseTime) - new Date(a.releaseTime));

        if (detailed) {
          return rawVersions.map((v) => ({
            id: v.id,
            type: v.type,
            releaseTime: v.releaseTime
          }));
        }

        const ids = rawVersions.map((v) => v.id);
        for (const r of ids) {
          if (!list.includes(r)) list.push(r);
        }
        if (list.length > 0) return list;
      }
    } catch (err) {
      logger.warn('No se pudo obtener el manifiesto de Mojang online. Usando lista predeterminada:', err.message);
    }

    // 2. Incluir versiones ya instaladas físicamente en <sharedRoot>/versions/
    try {
      const sharedRoot = configManager.get('launcher.gameDirectory', path.join(process.env.APPDATA || '', '.shubacore'));
      const versDir = path.join(sharedRoot, 'versions');
      if (fs.existsSync(versDir)) {
        const dirs = fs.readdirSync(versDir, { withFileTypes: true });
        for (const d of dirs) {
          if (d.isDirectory()) {
            const jsonFile = path.join(versDir, d.name, `${d.name}.json`);
            if (fs.existsSync(jsonFile) && !list.includes(d.name)) {
              list.push(d.name);
            }
          }
        }
      }
    } catch (_) {}

    const defaults = [
      '26.3', '26.2', '26.1.2', '26.1.1', '26.1',
      '1.21.11', '1.21.10', '1.21.9', '1.21.8', '1.21.7', '1.21.6', '1.21.5',
      '1.21.4', '1.21.3', '1.21.2', '1.21.1', '1.21',
      '1.20.6', '1.20.5', '1.20.4', '1.20.3', '1.20.2', '1.20.1', '1.20',
      '1.19.4', '1.19.3', '1.19.2', '1.19.1', '1.19',
      '1.18.2', '1.18.1', '1.18',
      '1.17.1', '1.17',
      '1.16.5', '1.16.4', '1.16.3', '1.16.2', '1.16.1', '1.16',
      '1.15.2', '1.15.1', '1.15',
      '1.14.4', '1.14.3', '1.14.2', '1.14.1', '1.14',
      '1.13.2', '1.13.1', '1.13',
      '1.12.2', '1.12.1', '1.12',
      '1.11.2', '1.11',
      '1.10.2', '1.10',
      '1.9.4', '1.9',
      '1.8.9', '1.8.8', '1.8',
      '1.7.10'
    ];
    if (includeSnapshots) {
      defaults.unshift('26.4-snapshot-8');
    }
    for (const d of defaults) {
      if (!list.includes(d)) list.push(d);
    }
    if (detailed) {
      return list.map((id) => ({
        id,
        type: id.includes('snapshot') ? 'snapshot' : 'release',
        releaseTime: new Date().toISOString()
      }));
    }
    return list;
  });

  ipcMain.handle('system:get-info', async () => {
    return {
      brand: 'SHUBATECH',
      product: 'ShubaCore',
      version: '1.1.0',
      electron: process.versions.electron,
      node: process.versions.node,
      platform: process.platform,
      arch: process.arch,
      totalMemoryGb: (os.totalmem() / (1024 ** 3)).toFixed(1),
      freeMemoryGb: (os.freemem() / (1024 ** 3)).toFixed(1),
      cpuCount: os.cpus().length,
      cpuModel: os.cpus()[0] ? os.cpus()[0].model : 'Desconocido'
    };
  });

  // ==========================================
  // DISCORD RICH PRESENCE (RPC)
  // ==========================================
  ipcMain.handle('discord:get-status', async () => {
    return discordManager.getStatus();
  });

  ipcMain.handle('discord:set-enabled', async (event, enabled) => {
    discordManager.setEnabled(enabled);
    return discordManager.getStatus();
  });

  ipcMain.handle('discord:update-view', async (event, viewName) => {
    discordManager.setMenuActivity(viewName);
    return { success: true };
  });

  // ==========================================
  // CATÁLOGO PRIVADO DE MODS CUSTOM (GITHUB)
  // ==========================================
  ipcMain.handle('github-mods:fetch', async (event, force) => {
    try {
      return await githubModsManager.fetchCustomMods(force);
    } catch (err) {
      logger.error('Error en github-mods:fetch IPC:', err);
      return [];
    }
  });

  ipcMain.handle('github-mods:install', async (event, options) => {
    try {
      const targetInstance = options.instancePath || profileManager.getActiveInstancePath();
      return await githubModsManager.downloadCustomMod({
        ...options,
        instancePath: targetInstance,
        onProgress: (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('github-mods:download-progress', progress);
          }
        }
      });
    } catch (err) {
      logger.error('Error en github-mods:install IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('github-mods:get-repo', async () => {
    return githubModsManager.getRepoInfo();
  });

  ipcMain.handle('github-mods:set-repo', async (event, { owner, repo, token }) => {
    return githubModsManager.setRepoInfo(owner, repo, token);
  });

  ipcMain.handle('github-mods:select-files', async () => {
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Seleccionar Mods Custom (.jar) para Subir a GitHub',
        filters: [{ name: 'Minecraft Mods (.jar)', extensions: ['jar'] }],
        properties: ['openFile', 'multiSelections']
      });
      if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
        return { canceled: true, filePaths: [] };
      }
      return { canceled: false, filePaths: res.filePaths };
    } catch (err) {
      logger.error('Error en github-mods:select-files IPC:', err);
      return { canceled: true, error: err.message };
    }
  });

  ipcMain.handle('github-mods:upload', async (event, filePaths) => {
    try {
      return await githubModsManager.uploadCustomMods({
        filePaths,
        onProgress: (p) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('github-mods:upload-progress', p);
          }
        }
      });
    } catch (err) {
      logger.error('Error en github-mods:upload IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SINCRONIZADOR DE MODPACKS / PERFILES (1-CLIC SYNC)
  // ==========================================
  ipcMain.handle('sync:publish-profile', async (event, args) => {
    try {
      const profileId = args?.profileId || args?.id || null;
      const options = args?.options || args || {};
      return await profileSyncManager.publishProfile(profileId, options);
    } catch (err) {
      logger.error('Error en sync:publish-profile IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('sync:list-shared', async () => {
    try {
      return await profileSyncManager.listSharedProfiles();
    } catch (err) {
      logger.error('Error en sync:list-shared IPC:', err);
      return [];
    }
  });

  ipcMain.handle('sync:get-shared', async (event, slug) => {
    try {
      return await profileSyncManager.getSharedProfile(slug);
    } catch (err) {
      logger.error('Error en sync:get-shared IPC:', err);
      return { error: err.message };
    }
  });

  ipcMain.handle('sync:apply', async (event, args) => {
    try {
      const profileId = args?.profileId || null;
      const slugOrManifest = args?.slugOrManifest || args?.slug || args?.manifest;
      return await profileSyncManager.syncProfileToInstance(profileId, slugOrManifest, (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('sync:progress', progress);
        }
      });
    } catch (err) {
      logger.error('Error en sync:apply IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // GESTOR DE SHADERS Y RESOURCE PACKS INSTALADOS
  // ==========================================
  ipcMain.handle('packs:list', async (event, { instancePath, type }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await instancePacksManager.listPacks(inst, type);
    } catch (err) {
      logger.error('Error en packs:list IPC:', err);
      return [];
    }
  });

  ipcMain.handle('packs:delete', async (event, { instancePath, type, fileName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await instancePacksManager.deletePack(inst, type, fileName);
    } catch (err) {
      logger.error('Error en packs:delete IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('packs:open-folder', async (event, { instancePath, type }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await instancePacksManager.openPacksFolder(inst, type);
    } catch (err) {
      logger.error('Error en packs:open-folder IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // GESTOR DE MUNDOS (SAVES), BACKUPS Y QUICKPLAY
  // ==========================================
  ipcMain.handle('worlds:list', async (event, instancePath) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.listWorlds(inst);
    } catch (err) {
      logger.error('Error en worlds:list IPC:', err);
      return [];
    }
  });

  ipcMain.handle('worlds:backup', async (event, { instancePath, folderName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.createBackup(inst, folderName);
    } catch (err) {
      logger.error('Error en worlds:backup IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('worlds:list-backups', async (event, { instancePath, folderName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.listBackups(inst, folderName);
    } catch (err) {
      logger.error('Error en worlds:list-backups IPC:', err);
      return [];
    }
  });

  ipcMain.handle('worlds:restore-backup', async (event, { instancePath, backupFileName, targetFolderName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.restoreBackup(inst, backupFileName, targetFolderName);
    } catch (err) {
      logger.error('Error en worlds:restore-backup IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('worlds:delete-backup', async (event, { instancePath, backupFileName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.deleteBackup(inst, backupFileName);
    } catch (err) {
      logger.error('Error en worlds:delete-backup IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('worlds:backup-all', async (event, instancePath) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.backupAllWorlds(inst);
    } catch (err) {
      logger.error('Error en worlds:backup-all IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('worlds:open-folder', async (event, { instancePath, folderName }) => {
    try {
      const inst = instancePath || profileManager.getActiveInstancePath();
      return await worldManager.openWorldFolder(inst, folderName);
    } catch (err) {
      logger.error('Error en worlds:open-folder IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SERVIDORES DEDICADOS LOCALES (HOST LOCAL)
  // ==========================================
  ipcMain.handle('servers:list', async () => {
    try {
      return await serverManager.listServers();
    } catch (err) {
      logger.error('Error en servers:list IPC:', err);
      return [];
    }
  });

  ipcMain.handle('servers:get', async (event, id) => {
    try {
      return await serverManager.getServer(id);
    } catch (err) {
      logger.error('Error en servers:get IPC:', err);
      return null;
    }
  });

  ipcMain.handle('servers:create', async (event, options) => {
    try {
      return await serverManager.createServer(options);
    } catch (err) {
      logger.error('Error en servers:create IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:start', async (event, id) => {
    try {
      return await serverManager.startServer(id);
    } catch (err) {
      logger.error('Error en servers:start IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:stop', async (event, id) => {
    try {
      return await serverManager.stopServer(id);
    } catch (err) {
      logger.error('Error en servers:stop IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:send-command', async (event, { id, command }) => {
    try {
      return await serverManager.sendCommand(id, command);
    } catch (err) {
      logger.error('Error en servers:send-command IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:get-properties', async (event, id) => {
    try {
      return await serverManager.getProperties(id);
    } catch (err) {
      logger.error('Error en servers:get-properties IPC:', err);
      return {};
    }
  });

  ipcMain.handle('servers:save-properties', async (event, { id, properties }) => {
    try {
      return await serverManager.saveProperties(id, properties);
    } catch (err) {
      logger.error('Error en servers:save-properties IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:sync-mods', async (event, { id, instancePath, copyConfigs }) => {
    try {
      return await serverManager.syncModsFromInstance(id, instancePath, { copyConfigs });
    } catch (err) {
      logger.error('Error en servers:sync-mods IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:select-export-zip', async (event, serverName) => {
    const defaultName = `${(serverName || 'Servidor').replace(/[^a-zA-Z0-9_-]/g, '_')}_ServerPack.zip`;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar Pack Completo para Servidor Externo',
      defaultPath: defaultName,
      filters: [{ name: 'Archivo ZIP (.zip)', extensions: ['zip'] }]
    });
    if (res.canceled || !res.filePath) return null;
    return res.filePath;
  });

  ipcMain.handle('servers:export-pack', async (event, { id, outputPath }) => {
    try {
      return await serverManager.exportServerPack(id, outputPath);
    } catch (err) {
      logger.error('Error en servers:export-pack IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:delete', async (event, { id, deleteFiles }) => {
    try {
      return await serverManager.deleteServer(id, deleteFiles);
    } catch (err) {
      logger.error('Error en servers:delete IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:open-folder', async (event, id) => {
    try {
      return await serverManager.openFolder(id);
    } catch (err) {
      logger.error('Error en servers:open-folder IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:get-mc-versions', async (event, opts = {}) => {
    try {
      const { ServerInstaller } = require('../servers/ServerInstaller');
      return await ServerInstaller.getAvailableMinecraftVersions(opts);
    } catch (err) {
      logger.error('Error en servers:get-mc-versions IPC:', err);
      return ['26.3', '1.21.4', '1.21.1', '1.20.4', '1.20.1', '1.19.2', '1.18.2', '1.16.5', '1.12.2', '1.7.10'];
    }
  });

  ipcMain.handle('servers:import-dialog', async () => {
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Seleccionar Carpeta de Servidor Existente',
        properties: ['openDirectory']
      });
      if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
        return { canceled: true };
      }
      const sourceDir = res.filePaths[0];
      return await serverManager.importServer(sourceDir);
    } catch (err) {
      logger.error('Error en servers:import-dialog IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:import', async (event, sourceDir) => {
    try {
      return await serverManager.importServer(sourceDir);
    } catch (err) {
      logger.error('Error en servers:import IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('servers:clean-client-mods', async (event, id) => {
    try {
      return await serverManager.cleanClientMods(id);
    } catch (err) {
      logger.error('Error en servers:clean-client-mods IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // GALERÍA DE CAPTURAS DE PANTALLA (SCREENSHOTS)
  // ==========================================
  ipcMain.handle('screenshots:list', async (event, options) => {
    try {
      return screenshotsManager.listScreenshots(options);
    } catch (err) {
      logger.error('Error en screenshots:list IPC:', err);
      return [];
    }
  });

  ipcMain.handle('screenshots:copy', async (event, filePath) => {
    try {
      return screenshotsManager.copyToClipboard(filePath);
    } catch (err) {
      logger.error('Error en screenshots:copy IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('screenshots:show-folder', async (event, filePath) => {
    try {
      return screenshotsManager.showInFolder(filePath);
    } catch (err) {
      logger.error('Error en screenshots:show-folder IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('screenshots:delete', async (event, filePath) => {
    try {
      return screenshotsManager.deleteScreenshot(filePath);
    } catch (err) {
      logger.error('Error en screenshots:delete IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('screenshots:open-folder', async (event, instanceId) => {
    try {
      return screenshotsManager.openFolder(instanceId);
    } catch (err) {
      logger.error('Error en screenshots:open-folder IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // UTILIDADES HUD / OPTIMIZACIONES NATIVAS (OPTIONS.TXT)
  // ==========================================
  ipcMain.handle('hud:get-state', async (event, { instanceDir }) => {
    try {
      const options = hudOptionsManager.readOptions(instanceDir);
      return { success: true, options };
    } catch (err) {
      logger.error('Error en hud:get-state IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('hud:set-option', async (event, { instanceDir, optionKey, value }) => {
    try {
      return hudOptionsManager.setOption(instanceDir, optionKey, value);
    } catch (err) {
      logger.error('Error en hud:set-option IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('hud:toggle-mod', async () => {
    return {
      success: false,
      error: 'Las descargas automáticas de mods han sido desactivadas para proteger la estabilidad de la instancia.'
    };
  });

  // ==========================================
  // SHUBACORE PRO: 1. EXTRACTOR DE ÍCONOS DE MODS (JAR / GITHUB)
  // ==========================================
  ipcMain.handle('github-mods:extract-icon', async (event, params = {}) => {
    try {
      const { jarPath, fileName, url, token } = typeof params === 'string' ? { fileName: params } : params;
      if (url) {
        return await customModIconExtractor.extractFromRemoteUrl(url, fileName, token);
      }
      return customModIconExtractor.extractIcon(jarPath, fileName);
    } catch (err) {
      logger.error('Error en github-mods:extract-icon IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('github-mods:get-icon', async (event, fileName) => {
    try {
      const iconBase64 = customModIconExtractor.getIconDataUrl(fileName);
      return { success: true, iconBase64 };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 2. COMPARTIR E IMPORTAR POR CÓDIGO CORTO
  // ==========================================
  ipcMain.handle('profile:export-code', async (event, profileId) => {
    try {
      return await profileCodeSharer.exportProfileToCode(profileId);
    } catch (err) {
      logger.error('Error en profile:export-code IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profile:import-code', async (event, { code, customName }) => {
    try {
      const onProgress = (prog) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('sync:code-progress', prog);
        }
      };
      return await profileCodeSharer.importProfileFromCode({ code, customName, onProgress });
    } catch (err) {
      logger.error('Error en profile:import-code IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profile:get-manifest', async (event, code) => {
    try {
      const manifest = await profileCodeSharer.fetchManifestByCode(code);
      return { success: true, manifest };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 3. DISCORD RICH PRESENCE AVANZADO (PARTY / JOIN)
  // ==========================================
  ipcMain.handle('discord:set-party', async (event, options) => {
    try {
      return await discordPresence.setPartyActivity(options || {});
    } catch (err) {
      logger.error('Error en discord:set-party IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('discord:clear-party', async () => {
    try {
      return await discordPresence.clearPartyActivity();
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('discord:get-party', async () => {
    try {
      return { success: true, party: discordPresence.getPartyState() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 4. SMART JVM (DESCARGA SILENCIOSA & AUTO-TUNING)
  // ==========================================
  ipcMain.handle('jvm:smart-ensure-java', async (event, { gameVersion }) => {
    try {
      const onProgress = (prog) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('jvm:smart-progress', prog);
        }
      };
      return await smartJvm.ensureJavaForInstance({ gameVersion, onProgress });
    } catch (err) {
      logger.error('Error en jvm:smart-ensure-java IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('jvm:smart-auto-tune', async (event, options = {}) => {
    try {
      return smartJvm.getAutoTunedJVMFlags(options);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 5. TABLÓN DE ANUNCIOS Y CHANGELOGS EN VIVO
  // ==========================================
  ipcMain.handle('news:get-feed', async (event, force = false) => {
    try {
      const items = await newsManager.fetchNews(force);
      return { success: true, news: items };
    } catch (err) {
      logger.error('Error en news:get-feed IPC:', err);
      return { success: false, error: err.message, news: [] };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 6. AUTO-OPTIMIZADOR DE HARDWARE
  // ==========================================
  ipcMain.handle('hardware:get-specs', async () => {
    try {
      const specs = hardwareOptimizer.getSpecs();
      return { success: true, specs };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('hardware:auto-optimize', async (event, { instanceDir, forceTier } = {}) => {
    try {
      let targetDir = instanceDir;
      if (!targetDir) {
        const active = profileManager.getActive();
        if (active) targetDir = profileManager.getInstancePath(active.id);
      }
      return hardwareOptimizer.optimizeInstanceOptions(targetDir, forceTier);
    } catch (err) {
      logger.error('Error en hardware:auto-optimize IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACORE PRO: 7. LIMPIEZA DE MEMORIA STANDBY
  // ==========================================
  ipcMain.handle('system:clean-memory', async () => {
    try {
      return await memoryCleaner.cleanStandbyMemory();
    } catch (err) {
      logger.error('Error en system:clean-memory IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // PLAYIT.GG: TÚNEL LAN P2P
  // ==========================================
  ipcMain.handle('playit:start', async (event, options = {}) => {
    try {
      const onProgress = (prog) => {
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
          mainWindow.webContents.send('playit:progress', prog);
        }
      };
      return await playItManager.startTunnel({ ...options, onProgress });
    } catch (err) {
      logger.error('Error en playit:start IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('playit:stop', async () => {
    try {
      return await playItManager.stopTunnel();
    } catch (err) {
      logger.error('Error en playit:stop IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('playit:get-status', async () => {
    try {
      return { success: true, state: playItManager.getStatus(), isInstalled: playItManager.isBinaryInstalled() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SERVER MONITOR: WIDGET DE ESTADO EN VIVO
  // ==========================================
  ipcMain.handle('server-monitor:ping', async (event, { host, port, timeoutMs } = {}) => {
    try {
      return await serverMonitor.pingServer(host, port, timeoutMs);
    } catch (err) {
      logger.error('Error en server-monitor:ping IPC:', err);
      return { online: false, error: err.message, players: { online: 0, max: 0 }, motd: 'Error de conexión' };
    }
  });

  ipcMain.handle('server-monitor:set-target', async (event, { host, port } = {}) => {
    try {
      return await serverMonitor.setTargetServer(host, port);
    } catch (err) {
      logger.error('Error en server-monitor:set-target IPC:', err);
      return { online: false, error: err.message };
    }
  });

  ipcMain.handle('server-monitor:get-status', async () => {
    try {
      return {
        success: true,
        target: serverMonitor.getTarget(),
        lastResult: serverMonitor.getLastResult()
      };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SPLASH SCREEN: PANTALLA DE CARGA PERSONALIZADA (ELIMINADA DEFINITIVAMENTE)
  // ==========================================
  ipcMain.handle('splash:inject', async () => ({ applied: false, disabled: true, purged: true }));
  ipcMain.handle('splash:remove', async () => true);

  // ==========================================
  // CONTROLLER AGENT: SOPORTE NATIVO PARA MANDOS (JVM AGENT)
  // ==========================================
  ipcMain.handle('controller:get-status', async () => {
    try {
      const agentMgr = getControllerAgentManager();
      return {
        success: true,
        isInstalled: agentMgr.isAgentInstalled(),
        path: agentMgr.getAgentPath()
      };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:ensure', async () => {
    try {
      const agentMgr = getControllerAgentManager();
      const agentPath = agentMgr.ensureAgentJar();
      return { success: true, path: agentPath };
    } catch (err) {
      logger.error('Error en controller:ensure IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:get-map', async (_event, params) => {
    try {
      const mapMgr = getControllerMapManager();
      const instanceDir = params?.instanceDir;
      const map = mapMgr.getMapping(instanceDir);
      return { success: true, map };
    } catch (err) {
      logger.error('Error en controller:get-map IPC:', err);
      return { success: false, error: err.message, map: getControllerMapManager().getDefaultMapping() };
    }
  });

  ipcMain.handle('controller:save-map', async (_event, params) => {
    try {
      const mapMgr = getControllerMapManager();
      const instanceDir = params?.instanceDir;
      const mapData = params?.mapData;
      const saved = mapMgr.saveMapping(instanceDir, mapData);
      return { success: true, map: saved };
    } catch (err) {
      logger.error('Error en controller:save-map IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:reset-map', async (_event, params) => {
    try {
      const mapMgr = getControllerMapManager();
      const instanceDir = params?.instanceDir;
      const map = mapMgr.resetToDefault(instanceDir);
      return { success: true, map };
    } catch (err) {
      logger.error('Error en controller:reset-map IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:get-default-map', async () => {
    try {
      const mapMgr = getControllerMapManager();
      return { success: true, map: mapMgr.getDefaultMapping() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:get-actions', async () => {
    try {
      const mapMgr = getControllerMapManager();
      return { success: true, actions: mapMgr.getAvailableActions() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:bridge-status', async () => {
    try {
      const bridge = getControllerBridge();
      return { success: true, ...bridge.getStatus() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:bridge-start', async (_event, params) => {
    try {
      const bridge = getControllerBridge();
      const started = bridge.start(params?.instanceDir, params?.targetPid || 0);
      return { success: started };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('controller:bridge-stop', async () => {
    try {
      const bridge = getControllerBridge();
      bridge.stop();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.on('controller:send-gamepad-frame', (_event, frameData) => {
    try {
      const bridge = getControllerBridge();
      bridge.sendGamepadFrame(frameData);
    } catch (_) {}
  });

  ipcMain.handle('controller:test-injection', async (_event, params) => {
    try {
      const bridge = getControllerBridge();
      const duration = params?.duration || 5000;
      return await bridge.testInjection(duration);
    } catch (err) {
      logger.error('Error en controller:test-injection IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // LIMPIADOR DE BASURA Y LOGS (DISK CLEANER)
  // ==========================================
  ipcMain.handle('cleaner:scan', async (_event, instancePath) => {
    try {
      const cleaner = getDiskCleanerManager();
      return cleaner.scan(instancePath || null);
    } catch (err) {
      logger.error('Error en cleaner:scan IPC:', err);
      return { success: false, error: err.message, totalFiles: 0, totalBytes: 0, totalFormatted: '0 MB', items: [] };
    }
  });

  ipcMain.handle('cleaner:clean', async (_event, instancePath) => {
    try {
      const cleaner = getDiskCleanerManager();
      return cleaner.clean(instancePath || null);
    } catch (err) {
      logger.error('Error en cleaner:clean IPC:', err);
      return { success: false, error: err.message, cleanedFiles: 0, freedBytes: 0, freedFormatted: '0 MB' };
    }
  });

  // ==========================================
  // CAPTURADOR DE CLIPS REPLAY (F9)
  // ==========================================
  ipcMain.handle('clips:save', async (_event, instancePath, bufferData, extension) => {
    try {
      const scManager = getScreenshotsManager();
      const buf = Buffer.isBuffer(bufferData) ? bufferData : Buffer.from(bufferData);
      return scManager.saveClip(instancePath, buf, extension || 'webm');
    } catch (err) {
      logger.error('Error en clips:save IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('clips:set-shortcut-active', async (_event, active) => {
    try {
      const { globalShortcut } = require('electron');
      if (active) {
        if (!globalShortcut.isRegistered('F9')) {
          const registered = globalShortcut.register('F9', () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('clips:shortcut-triggered');
            }
          });
          logger.info(`[Clips] Registro de atajo global F9: ${registered ? 'Activo' : 'Fallo'}`);
        }
      } else {
        if (globalShortcut.isRegistered('F9')) {
          globalShortcut.unregister('F9');
          logger.info('[Clips] Atajo global F9 desactivado.');
        }
      }
      return { success: true };
    } catch (err) {
      logger.warn('[Clips] Advertencia al configurar atajo F9:', err.message);
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBACLIENT IN-GAME UI (Menú 3D, Wardrobe, Social, Host World)
  // ==========================================
  ipcMain.handle('client:get-status', async () => {
    try {
      const { getClientModPatcher } = require('../client/ClientModPatcher');
      const patcher = getClientModPatcher();
      const discovery = patcher.findOneClientInstallation();
      const runtimeDir = patcher.getRuntimeClientModsDir();
      const customJar = path.join(runtimeDir, 'shubaclient-custom.jar');
      const isCustomReady = fs.existsSync(customJar);
      return {
        installed: discovery.found,
        sourcePath: discovery.sourcePath,
        baseJar: discovery.baseJar,
        customReady: isCustomReady,
        customPath: isCustomReady ? customJar : null,
        companionsCount: discovery.companionJars.length,
        optCount: discovery.optJars.length
      };
    } catch (err) {
      logger.error('Error en client:get-status IPC:', err);
      return { installed: false, error: err.message };
    }
  });

  ipcMain.handle('client:extract-and-patch', async () => {
    try {
      const { getClientModPatcher } = require('../client/ClientModPatcher');
      const patcher = getClientModPatcher();
      const res = patcher.ensureShubaClientReady();
      return { success: true, ...res };
    } catch (err) {
      logger.error('Error en client:extract-and-patch IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.on('window:minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window:maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    }
  });

  ipcMain.on('window:close', () => {
    if (mainWindow) mainWindow.close();
  });

  // ==========================================
  // FONDO PERSONALIZADO DE LA INTERFAZ
  // ==========================================
  const customBgDir = (app && typeof app.getPath === 'function')
    ? path.join(app.getPath('userData'), 'custom-bg')
    : path.join(configManager.getInstanceDirectory(), 'custom-bg');
  if (!fs.existsSync(customBgDir)) {
    try { fs.mkdirSync(customBgDir, { recursive: true }); } catch (_) {}
  }

  ipcMain.handle('custom-bg:select', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Seleccionar Imagen o GIF de Fondo',
        properties: ['openFile'],
        filters: [
          { name: 'Imágenes y GIFs (*.png, *.jpg, *.jpeg, *.webp, *.gif)', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }
        ]
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const srcPath = result.filePaths[0];
      const ext = path.extname(srcPath).toLowerCase() || '.png';
      const targetFileName = `background${ext}`;
      const targetPath = path.join(customBgDir, targetFileName);

      // Limpiar archivos anteriores en customBgDir
      try {
        const existingFiles = fs.readdirSync(customBgDir);
        for (const f of existingFiles) {
          try { fs.rmSync(path.join(customBgDir, f), { force: true }); } catch (_) {}
        }
      } catch (_) {}

      fs.copyFileSync(srcPath, targetPath);

      const fileBuffer = fs.readFileSync(targetPath);
      const mime = ext === '.gif' ? 'image/gif' : (ext === '.webp' ? 'image/webp' : (ext === '.png' ? 'image/png' : 'image/jpeg'));
      const dataUrl = `data:${mime};base64,${fileBuffer.toString('base64')}`;

      const prevConfig = configManager.get('customBg') || {};
      const newConfig = {
        enabled: true,
        fileName: targetFileName,
        opacity: typeof prevConfig.opacity === 'number' ? prevConfig.opacity : 50,
        blur: typeof prevConfig.blur === 'number' ? prevConfig.blur : 0,
        originalName: path.basename(srcPath)
      };
      configManager.set('customBg', newConfig);

      return {
        canceled: false,
        success: true,
        customBg: {
          ...newConfig,
          dataUrl
        }
      };
    } catch (err) {
      logger.error('Error en custom-bg:select IPC:', err);
      return { canceled: true, success: false, error: err.message };
    }
  });

  ipcMain.handle('custom-bg:get', async () => {
    try {
      const bgConfig = configManager.get('customBg') || { enabled: false, opacity: 50, blur: 0 };
      if (!bgConfig.enabled || !bgConfig.fileName) {
        return { enabled: false, opacity: bgConfig.opacity ?? 50, blur: bgConfig.blur ?? 0 };
      }

      const filePath = path.join(customBgDir, bgConfig.fileName);
      if (!fs.existsSync(filePath)) {
        return { enabled: false, opacity: bgConfig.opacity ?? 50, blur: bgConfig.blur ?? 0 };
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = ext === '.gif' ? 'image/gif' : (ext === '.webp' ? 'image/webp' : (ext === '.png' ? 'image/png' : 'image/jpeg'));
      const fileBuffer = fs.readFileSync(filePath);
      const dataUrl = `data:${mime};base64,${fileBuffer.toString('base64')}`;

      return {
        enabled: true,
        opacity: bgConfig.opacity ?? 50,
        blur: bgConfig.blur ?? 0,
        fileName: bgConfig.fileName,
        originalName: bgConfig.originalName || bgConfig.fileName,
        dataUrl
      };
    } catch (err) {
      logger.error('Error en custom-bg:get IPC:', err);
      return { enabled: false, error: err.message };
    }
  });

  ipcMain.handle('custom-bg:set-settings', async (event, settings = {}) => {
    try {
      const bgConfig = configManager.get('customBg') || {};
      if (typeof settings.opacity === 'number') bgConfig.opacity = Math.max(0, Math.min(90, settings.opacity));
      if (typeof settings.blur === 'number') bgConfig.blur = Math.max(0, Math.min(20, settings.blur));
      if (typeof settings.enabled === 'boolean') bgConfig.enabled = settings.enabled;
      configManager.set('customBg', bgConfig);
      return { success: true, customBg: bgConfig };
    } catch (err) {
      logger.error('Error en custom-bg:set-settings IPC:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('custom-bg:reset', async () => {
    try {
      try {
        const files = fs.readdirSync(customBgDir);
        for (const f of files) {
          try { fs.rmSync(path.join(customBgDir, f), { force: true }); } catch (_) {}
        }
      } catch (_) {}
      configManager.set('customBg', { enabled: false, opacity: 50, blur: 0, fileName: null });
      return { success: true };
    } catch (err) {
      logger.error('Error en custom-bg:reset IPC:', err);
      return { success: false, error: err.message };
    }
  });

  // Sincronización proactiva de presencia en inicio
  setTimeout(() => {
    try {
      const session = authManager._readSessionFile?.();
      if (session && session.shubacoreAccount && session.shubacoreAccount.id) {
        if (launchManager.getRunningCount() === 0) {
          authManager.supabaseManager?.updatePresence(session.shubacoreAccount.id, 'online', null).catch(() => {});
        }
      }
    } catch (_) {}
  }, 3000);

  // Heartbeat de presencia periódica de ShubaCore (cada 40s) para evitar estados colgados
  setInterval(() => {
    try {
      const session = authManager._readSessionFile?.();
      if (session && session.shubacoreAccount && session.shubacoreAccount.id) {
        if (launchManager.getRunningCount() === 0) {
          authManager.supabaseManager?.updatePresence(session.shubacoreAccount.id, 'online', null).catch(() => {});
        } else if (launchManager.activeHostServer) {
          const activeProf = profileManager.getActive();
          authManager.supabaseManager?.updatePresence(session.shubacoreAccount.id, 'playing', {
            server: launchManager.activeHostServer,
            worldName: activeProf?.name || 'Mundo LAN',
            mc: activeProf?.mcVersion || '',
            loader: activeProf?.loader || ''
          }).catch(() => {});
        }
      }
    } catch (_) {}
  }, 40000);

  // ==========================================
  // MÓDULO MINECRAFT BEDROCK EDITION (WINDOWS)
  // ==========================================
  const { getBedrockManager } = require('../bedrock/BedrockManager');
  const bedrockManager = getBedrockManager();

  ipcMain.handle('bedrock:get-info', async () => {
    return bedrockManager.getBedrockInfo();
  });

  ipcMain.handle('bedrock:is-installed', async () => {
    return { installed: bedrockManager.isInstalled() };
  });

  ipcMain.handle('bedrock:launch', async (event, options) => {
    return await bedrockManager.launch(options || {});
  });

  ipcMain.handle('bedrock:open-store', async () => {
    return await bedrockManager.openStore();
  });

  ipcMain.handle('bedrock:open-store-install', async () => {
    return await bedrockManager.openStoreInstall();
  });

  ipcMain.handle('bedrock:open-store-downloads', async () => {
    return await bedrockManager.openStoreDownloads();
  });

  ipcMain.handle('bedrock:check-install-status', async () => {
    return await bedrockManager.checkInstallStatus();
  });

  ipcMain.handle('bedrock:get-addons', async (event, instancePath) => {
    return bedrockManager.getInstalledAddons(instancePath);
  });

  ipcMain.handle('bedrock:import-addon', async (event, payload = {}) => {
    try {
      const { sourceFilePath, instancePath, syncToMojang } = payload;
      const res = await bedrockManager.importAddonFile(sourceFilePath, instancePath, syncToMojang);
      return { success: true, ...res };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('bedrock:open-com-mojang', async () => {
    const mojangPath = bedrockManager.getComMojangPath();
    if (mojangPath && fs.existsSync(mojangPath)) {
      await shell.openPath(mojangPath);
      return { success: true, path: mojangPath };
    }
    return { success: false, error: 'No se encontró la carpeta com.mojang oficial de Bedrock.' };
  });

  ipcMain.handle('bedrock:open-native', async (event, filePath) => {
    try {
      await bedrockManager.openWithNativeBedrock(filePath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('bedrock:select-addon-dialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar Add-on de Minecraft Bedrock',
      filters: [
        { name: 'Bedrock Add-ons y Packs (*.mcpack, *.mcaddon, *.mcworld)', extensions: ['mcpack', 'mcaddon', 'mcworld', 'zip'] },
        { name: 'Todos los archivos', extensions: ['*'] }
      ],
      properties: ['openFile']
    });
    if (result.canceled || !result.filePaths.length) return { canceled: true };
    return { canceled: false, filePath: result.filePaths[0] };
  });

  // ==========================================
  // CRASH DOCTOR (DIAGNÓSTICO INTELIGENTE)
  // ==========================================
  ipcMain.handle('crash:diagnose', async (event, instancePath, context) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return launchManager.diagnoseCrash(p, context || {});
    } catch (err) {
      return { hasCrash: false, error: err.message };
    }
  });

  ipcMain.handle('crash:disable-mod', async (event, fileName, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      const res = launchManager.disableCulpritMod(p, fileName);
      if (res.success) {
        badgesManager.unlockBadge('crash_doctor_fix');
      }
      return res;
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('crash:enable-mod', async (event, disabledFileName, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return launchManager.enableCulpritMod(p, disabledFileName);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // PUNTOS DE RESTAURACIÓN (SNAPSHOTS)
  // ==========================================
  ipcMain.handle('snapshots:list', async (event, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return snapshotManager.listSnapshots(p);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('snapshots:create', async (event, options, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      const res = await snapshotManager.createSnapshot(p, options || {});
      if (res.success) {
        badgesManager.unlockBadge('snapshot_created');
      }
      return res;
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snapshots:restore', async (event, snapshotId, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return await snapshotManager.restoreSnapshot(p, snapshotId);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snapshots:delete', async (event, snapshotId, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return snapshotManager.deleteSnapshot(p, snapshotId);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // LIBRETA DE COORDENADAS Y NOTAS DEL MUNDO
  // ==========================================
  ipcMain.handle('notebook:get-notes', async (event, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return notebookManager.getNotes(p);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('notebook:add-note', async (event, noteData, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return notebookManager.addNote(p, noteData);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('notebook:update-note', async (event, noteId, updates, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return notebookManager.updateNote(p, noteId, updates);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('notebook:delete-note', async (event, noteId, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return notebookManager.deleteNote(p, noteId);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // PRESETS GRÁFICOS (POTATO / BALANCED / ULTRA)
  // ==========================================
  ipcMain.handle('presets:get-all', async () => {
    return graphicPresetsManager.getAvailablePresets();
  });

  ipcMain.handle('presets:get-current', async (event, instancePath) => {
    const p = instancePath || profileManager.getActiveInstancePath();
    return graphicPresetsManager.getCurrentPreset(p);
  });

  ipcMain.handle('presets:apply', async (event, presetKey, instancePath) => {
    try {
      const p = instancePath || profileManager.getActiveInstancePath();
      return graphicPresetsManager.applyPreset(p, presetKey);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // ==========================================
  // SHUBABADGES (MEDALLAS Y HITOS REALES)
  // ==========================================
  ipcMain.handle('badges:get-all', async (event, playTimeSeconds, currentModsCount, context) => {
    try {
      let sec = Number(playTimeSeconds) || 0;
      let createdAt = context?.createdAt || null;
      const shubaAcc = authManager?.getShubaCoreAccount ? authManager.getShubaCoreAccount() : null;
      const msAcc = authManager?.getMicrosoftAccount ? authManager.getMicrosoftAccount() : null;
      const currentAcc = authManager?.getCurrentAccount ? authManager.getCurrentAccount() : null;

      const combinedUsernames = [
        context?.username,
        shubaAcc?.username,
        shubaAcc?.name,
        shubaAcc?.displayName,
        msAcc?.username,
        msAcc?.name,
        msAcc?.msGamertag,
        currentAcc?.username,
        currentAcc?.name,
        currentAcc?.shubaUsername,
        currentAcc?.offlineUsername
      ].filter(Boolean).map(u => String(u).toLowerCase());

      const isOwner = combinedUsernames.some(u => 
        u === 'landeralo' || u === 'landaalo' || u === 'shubacore' ||
        u.includes('landeralo') || u.includes('landaalo') || u.includes('shubacore') || u.includes('chubacorp') || u.includes('shubacorp')
      );

      const allProfiles = profileManager ? (profileManager.getAllProfiles ? profileManager.getAllProfiles() : (profileManager.getAll()?.profiles || [])) : [];
      const distinctModpacks = Array.isArray(allProfiles) ? allProfiles.length : 1;

      if (!sec) {
        if (shubaAcc?.id) {
          try {
            const profilePromise = supabaseManager.getUserProfile ? supabaseManager.getUserProfile(shubaAcc.id) : Promise.resolve(null);
            const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 1200));
            const profileRes = await Promise.race([profilePromise, timeoutPromise]);
            if (profileRes) {
              sec = profileRes.playTimeSeconds || profileRes.play_time_seconds || 0;
              createdAt = profileRes.createdAt || profileRes.created_at || null;
            }
          } catch (_) {}
        }
        if (!sec && Array.isArray(allProfiles) && allProfiles.length > 0) {
          sec = allProfiles.reduce((acc, p) => acc + (p.playTimeSeconds || p.playTime || 0), 0);
        }
      }

      const badges = badgesManager.getBadgesWithProgress(sec || 0, Number(currentModsCount) || 0, {
        createdAt,
        username: shubaAcc?.username || msAcc?.username || currentAcc?.name || 'LanderAlo',
        isOwner,
        modpacksCount: distinctModpacks,
        ...(context || {})
      });

      if (!Array.isArray(badges) || badges.length === 0) {
        return badgesManager.getBadgesWithProgress(sec || 0, 0, { isOwner: true, username: 'LanderAlo' });
      }

      return badges;
    } catch (err) {
      logger.error('[Badges] Error en badges:get-all:', err);
      try {
        return badgesManager.getBadgesWithProgress(0, 0, { isOwner: true, username: 'LanderAlo' });
      } catch (_) {
        return [];
      }
    }
  });

  ipcMain.handle('badges:unlock', async (event, badgeId) => {
    try {
      return badgesManager.unlockBadge(badgeId);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('badges:get-equipped', async () => {
    try {
      return badgesManager.getEquippedBadges();
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle('badges:set-equipped', async (event, badgeIds) => {
    try {
      return badgesManager.setEquippedBadges(badgeIds);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('badges:toggle-equip', async (event, badgeId) => {
    try {
      return badgesManager.toggleEquipBadge(badgeId);
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  logger.info('Canales IPC registrados con éxito (incluyendo Perfiles, Bedrock y Versiones de Loaders).');
}

module.exports = { registerIpcHandlers };
