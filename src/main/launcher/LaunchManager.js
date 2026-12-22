/**
 * ShubaCore - Launch Manager
 * Developed by SHUBATECH
 * Core game execution engine using minecraft-launcher-core (MCLC)
 * Supports isolated instances, native headless NeoForge/Forge/Fabric, Java 21, and Close-on-Launch
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { app } = require('electron');
const { Client } = require('minecraft-launcher-core');
const Handler = require('minecraft-launcher-core/components/handler');
const { getConfigManager } = require('../config/ConfigManager');
const { getAuthManager } = require('../auth/AuthManager');
const { getProfileManager } = require('../profiles/ProfileManager');
const { getSupabaseManager } = require('../supabase/SupabaseManager');
const { JVMOptimizer } = require('../jvm/JVMOptimizer');
const { ModloaderResolver } = require('./ModloaderResolver');
const CrashInspector = require('./CrashInspector');
const { defaultLogger: logger } = require('../utils/logger');

// FILTRO ESTRICTO DE LIBRERÍAS INCOMPATIBLES (ARM64, X86, LINUX, OSX, MACOS)
// Evita que DLLs de 32 bits o ARM64 entren al classpath o sobreescriban natives/ en Windows x64
function isLibraryIncompatible(libName = '', libPath = '') {
  const name = String(libName || '').toLowerCase();
  const p = String(libPath || '').toLowerCase();
  if (
    name.includes('arm64') || name.includes('x86') ||
    p.includes('arm64') || p.includes('x86') ||
    name.includes('linux') || name.includes('macos') || name.includes('osx') ||
    p.includes('linux') || p.includes('macos') || p.includes('osx')
  ) {
    return true;
  }
  return false;
}

// Interceptar parseRule de MCLC para descartar dependencias de plataformas ajenas o no-x64
const origParseRule = Handler.prototype.parseRule;
Handler.prototype.parseRule = function(lib) {
  const libName = lib.name || '';
  const libPath = lib.downloads?.artifact?.path || '';
  if (isLibraryIncompatible(libName, libPath)) {
    return true; // true = regla rechazada, libreria omitida
  }
  return origParseRule.call(this, lib);
};

// Función auxiliar para descartar banderas incompatibles (-Xmx, -Xms y cualquier -javaagent:)
function stripIncompatibleJvmFlags(argsArray) {
  if (!Array.isArray(argsArray)) return argsArray;
  return argsArray.filter((arg) => {
    if (typeof arg === 'string') {
      if (arg.startsWith('-Xmx') || arg.startsWith('-Xms')) return false;
      if (arg.startsWith('-javaagent:') || arg.startsWith('-javaagent') || arg.includes('agent.jar')) return false;
      return true;
    }
    if (arg && typeof arg === 'object' && arg.value) {
      if (typeof arg.value === 'string') {
        if (arg.value.startsWith('-Xmx') || arg.value.startsWith('-Xms')) return false;
        if (arg.value.startsWith('-javaagent:') || arg.value.startsWith('-javaagent') || arg.value.includes('agent.jar')) return false;
        return true;
      }
      if (Array.isArray(arg.value)) {
        arg.value = arg.value.filter((v) => typeof v !== 'string' || (!v.startsWith('-Xmx') && !v.startsWith('-Xms') && !v.startsWith('-javaagent') && !v.includes('agent.jar')));
        return arg.value.length > 0;
      }
    }
    return true;
  });
}
const stripMemoryFlags = stripIncompatibleJvmFlags;

// Interceptar getVersion de MCLC para depurar las librerías cargadas desde el JSON de versión y eliminar -Xmx/-Xms y -javaagent por defecto
const origGetVersion = Handler.prototype.getVersion;
Handler.prototype.getVersion = async function() {
  const ver = await origGetVersion.call(this);
  if (ver) {
    if (Array.isArray(ver.libraries)) {
      ver.libraries = ver.libraries.filter((lib) => {
        const libName = lib.name || '';
        const libPath = lib.downloads?.artifact?.path || '';
        return !isLibraryIncompatible(libName, libPath);
      });
    }
    if (ver.arguments) {
      if (Array.isArray(ver.arguments.jvm)) {
        ver.arguments.jvm = stripIncompatibleJvmFlags(ver.arguments.jvm);
      }
      if (Array.isArray(ver.arguments['default-user-jvm'])) {
        ver.arguments['default-user-jvm'] = stripIncompatibleJvmFlags(ver.arguments['default-user-jvm']);
      }
    }
  }
  return ver;
};

// Interceptar getClasses de MCLC para garantizar que NINGÚN .jar incompatible entre al classpath (-cp)
const origGetClasses = Handler.prototype.getClasses;
Handler.prototype.getClasses = async function(classJson) {
  if (classJson && Array.isArray(classJson.libraries)) {
    classJson.libraries = classJson.libraries.filter((lib) => {
      const libName = lib.name || '';
      const libPath = lib.downloads?.artifact?.path || '';
      return !isLibraryIncompatible(libName, libPath);
    });
  }
  const classes = await origGetClasses.call(this, classJson);
  return classes.filter((filePath) => !isLibraryIncompatible(filePath, filePath));
};

// Interceptar getNatives de MCLC para respetar el directorio de nativos saneado
const origGetNatives = Handler.prototype.getNatives;
Handler.prototype.getNatives = async function() {
  if (this.options?.overrides?.natives) {
    return this.options.overrides.natives;
  }
  return origGetNatives.call(this);
};

// Interceptar startMinecraft de MCLC para filtrar args finales antes del spawn de javaw.exe
const origStartMinecraft = Client.prototype.startMinecraft;
Client.prototype.startMinecraft = function(launchArguments) {
  let finalArgs = Array.isArray(launchArguments) ? [...launchArguments] : [];

  // 1. REQUISITO OBLIGATORIO: Prohibir skin-agent / controller-agent antes del spawn, pero permitir authlib-injector y shuba-hd-agent
  finalArgs = finalArgs.filter((arg) => typeof arg === 'string' && (arg.includes('authlib-injector') || arg.includes('shuba-hd-agent') || (!arg.includes('-javaagent:') && !arg.includes('skin-agent') && !arg.includes('agent.jar'))));

  // 2. REQUISITO OBLIGATORIO: Descartar banderas --add-opens y --add-modules en Vanilla (permitir --add-exports=java.base/jdk.internal.misc=ALL-UNNAMED requerido por MC 26.x / Java 25)
  const isVanilla = this.options?.loader === 'vanilla' || (!this.options?.version?.custom && !this.options?.forge && this.options?.loader !== 'neoforge');
  if (isVanilla) {
    const cleaned = [];
    for (let i = 0; i < finalArgs.length; i++) {
      const arg = finalArgs[i];
      if (typeof arg === 'string') {
        if (arg === '--add-opens' || arg === '--add-modules') {
          i++; // Omitir el valor asociado
          continue;
        }
        if (arg === '--add-exports') {
          const nextVal = finalArgs[i + 1];
          if (typeof nextVal === 'string' && nextVal.includes('jdk.internal.misc')) {
            cleaned.push(arg, nextVal);
            i++;
            continue;
          }
          i++;
          continue;
        }
        if (arg.startsWith('--add-opens=') || arg.startsWith('--add-modules=')) {
          continue;
        }
        if (arg.startsWith('--add-exports=') && !arg.includes('jdk.internal.misc')) {
          continue;
        }
      }
      cleaned.push(arg);
    }
    finalArgs = cleaned;
  }

  // 3. REQUISITO OBLIGATORIO: Dejar UN SOLO par de -Xms y -Xmx
  let seenXms = false;
  let seenXmx = false;
  const deduped = [];
  for (const arg of finalArgs) {
    if (typeof arg === 'string') {
      if (arg.startsWith('-Xms')) {
        if (seenXms) continue;
        seenXms = true;
      } else if (arg.startsWith('-Xmx')) {
        if (seenXmx) continue;
        seenXmx = true;
      }
    }
    deduped.push(arg);
  }
  finalArgs = deduped;

  return origStartMinecraft.call(this, finalArgs);
};

class LaunchManager {
  constructor() {
    this.configManager = getConfigManager();
    this.authManager = getAuthManager();
    this.profileManager = getProfileManager();
    this.supabaseManager = getSupabaseManager();
    this.runningProcesses = new Map(); // key: sessionId -> { sessionId, pid, child, instanceId, instanceName, username, accountMode, startTime }
    this.isLaunching = false;
    this.hasGameStarted = false;
    this.eventListeners = new Set();
    this.currentLogStream = null;
    this.lastLogPath = null;
    this.lastInstancePath = null;
    this.recentLogsBuffer = [];
    this.pendingLogBatch = [];
    this.logFlushTimer = null;
    this.controllerBridgeTimer = null;
    this.crashInspector = new CrashInspector();
  }

  get activeProcess() {
    if (!this.runningProcesses || !(this.runningProcesses instanceof Map) || this.runningProcesses.size === 0) return null;
    return Array.from(this.runningProcesses.values())[0]?.child || null;
  }

  getRunningProcesses() {
    if (!this.runningProcesses || !(this.runningProcesses instanceof Map)) {
      this.runningProcesses = new Map();
    }
    return Array.from(this.runningProcesses.values()).map((s) => ({
      sessionId: s.sessionId,
      pid: s.pid,
      instanceId: s.instanceId,
      instanceName: s.instanceName,
      username: s.username,
      accountMode: s.accountMode,
      startTime: s.startTime
    }));
  }

  getRunningCount() {
    if (!this.runningProcesses || !(this.runningProcesses instanceof Map)) {
      return 0;
    }
    return this.runningProcesses.size;
  }

  getRecentLogs() {
    return [...this.recentLogsBuffer];
  }

  onEvent(callback) {
    this.eventListeners.add(callback);
    return () => this.eventListeners.delete(callback);
  }

  _emit(eventName, data) {
    for (const listener of this.eventListeners) {
      try {
        listener(eventName, data);
      } catch (err) {
        logger.error(`Error en listener de evento ${eventName}:`, err);
      }
    }
  }

  /**
   * Lanza la instancia del perfil activo o el especificado
   */
  async launch(overrideOptions = {}) {
    if (this.isLaunching) {
      throw new Error('Ya hay un proceso de lanzamiento en curso.');
    }

    this.isLaunching = true;
    this.hasGameStarted = false;
    this._emit('launch:status', { state: 'initializing', message: 'Inicializando motor ShubaCore...' });

    try {
      // 1. Validar autenticación activa y auto-renovar tokens si es necesario
      if (this.authManager && typeof this.authManager.ensureValidSession === 'function') {
        try {
          await this.authManager.ensureValidSession();
        } catch (authErr) {
          logger.warn(`[LaunchManager] Aviso al validar sesión previa: ${authErr.message}`);
        }
      }
      let auth = this.authManager ? this.authManager.getMCLCAuth() : null;
      const currentAccount = this.authManager ? this.authManager.getCurrentAccount() : null;

      // REQUISITO 2: Soporte Offline (No-Premium) y Multicuenta sin errores 401 ni bloqueos
      const isOfflineAccount = !currentAccount ||
        (currentAccount.type !== 'msa' && currentAccount.type !== 'premium') ||
        !auth ||
        !auth.access_token ||
        typeof auth.access_token !== 'string' ||
        auth.access_token.startsWith('offline_');

      let skinModel = 'classic';

      if (isOfflineAccount) {
        const playerName = (auth && auth.name) || (currentAccount && (currentAccount.username || currentAccount.name)) || 'Jugador';
        try {
          const { getSkinManager } = require('../skins/SkinManager');
          const skinMgr = getSkinManager();
          const hdInfo = skinMgr.getHdSkin(playerName);
          const skinInfo = skinMgr.getCurrentSkinInfo(playerName);
          skinModel = (hdInfo && hdInfo.enabled && hdInfo.skinModel)
            ? hdInfo.skinModel
            : (skinInfo?.skinModel || currentAccount?.skinModel || 'classic');
        } catch (_) {
          skinModel = currentAccount?.skinModel || 'classic';
        }

        const { generateOfflineUUIDForModel } = require('../auth/OfflineAuth');
        const offlineUuid = generateOfflineUUIDForModel(playerName, skinModel);

        auth = {
          access_token: '0',
          client_token: offlineUuid.replace(/-/g, ''),
          uuid: offlineUuid,
          name: playerName,
          user_properties: '{}',
          meta: {
            type: 'legacy',
            xuid: '0',
            clientId: '0',
            demo: false
          }
        };
        logger.info(`⚡ [LaunchManager] [Modo Offline] Jugador: "${playerName}" (${skinModel}) | UUID adaptado: ${offlineUuid} | Token: 0 | UserType: legacy`);
      } else {
        logger.info(`Jugador autenticado (Premium): ${auth.name} (${(currentAccount.type || 'msa').toUpperCase()})`);
      }

      // 2. Obtener el perfil de instancia activa
      const activeProfile = this.profileManager.getActive();
      if (!activeProfile) {
        throw new Error('No se encontró ningún perfil configurado para lanzar.');
      }

      const isBedrock = (activeProfile.edition === 'bedrock') ||
                        (activeProfile.loader && activeProfile.loader.toLowerCase() === 'bedrock') ||
                        (overrideOptions.edition === 'bedrock') ||
                        (overrideOptions.loader && overrideOptions.loader.toLowerCase() === 'bedrock');

      if (isBedrock) {
        logger.info(`[LaunchManager] Perfil Bedrock detectado: "${activeProfile.name}". Desviando a BedrockManager...`);
        const { getBedrockManager } = require('../bedrock/BedrockManager');
        const bedrockManager = getBedrockManager();

        this._emit('launch:status', { state: 'launching', message: 'Iniciando Minecraft Bedrock en Windows...' });
        const launchResult = await bedrockManager.launch({
          serverAddress: overrideOptions.serverAddress,
          serverName: overrideOptions.serverName || activeProfile.name,
          dryRun: Boolean(overrideOptions.dryRun || process.env.NODE_ENV === 'test')
        });

        this.isLaunching = false;

        if (!launchResult.success) {
          this._emit('launch:error', { error: launchResult.error, notInstalled: launchResult.notInstalled, storeUrl: launchResult.storeUrl });
          return launchResult;
        }

        this.hasGameStarted = true;
        const sessionId = `bedrock_${activeProfile.id}_${Date.now()}`;
        const sessionInfo = {
          sessionId,
          pid: 'UWP',
          instanceId: activeProfile.id,
          instanceName: activeProfile.name,
          username: 'BedrockUser',
          accountMode: 'microsoft',
          isBedrock: true,
          startTime: Date.now()
        };
        if (!this.runningProcesses || !(this.runningProcesses instanceof Map)) {
          this.runningProcesses = new Map();
        }
        this.runningProcesses.set(sessionId, sessionInfo);

        try {
          this.profileManager.updateProfile(activeProfile.id, { lastPlayed: new Date().toISOString() });
        } catch (_) {}

        try {
          if (this.discordManager && typeof this.discordManager.setPlaying === 'function') {
            this.discordManager.setPlaying({
              profileName: activeProfile.name,
              mcVersion: activeProfile.mcVersion || 'Bedrock Edition',
              loader: 'Bedrock',
              activeModsCount: activeProfile.modsCount || 0
            });
          }
        } catch (_) {}

        this._emit('launch:started', {
          sessionId,
          isBedrock: true,
          profile: activeProfile.name,
          username: 'BedrockUser',
          pid: 'UWP',
          runningCount: this.runningProcesses.size
        });
        this._emit('launch:game-ready', {
          sessionId,
          isBedrock: true,
          profile: activeProfile.name,
          runningCount: this.runningProcesses.size
        });
        this._emit('game:sessions-changed', {
          runningCount: this.runningProcesses.size,
          sessions: this.getRunningProcesses()
        });

        this._monitorBedrockProcess(sessionId, activeProfile.name);

        return { success: true, isBedrock: true, sessionId };
      }

      const mcVersion = overrideOptions.mcVersion || activeProfile.mcVersion || '1.21.1';
      const loader = (overrideOptions.loader || activeProfile.loader || 'neoforge').toLowerCase();
      const loaderVersion = overrideOptions.loaderVersion || activeProfile.loaderVersion || '';

      const sharedRoot = this.configManager.getInstanceDirectory(); // Raíz compartida (.shubacore)
      const instancePath = overrideOptions.instancePath || this.profileManager.getInstancePath(activeProfile.id);

      logger.info(`Perfil a lanzar: "${activeProfile.name}" [ID: ${activeProfile.id}]`);
      logger.info(`Versión: Minecraft ${mcVersion} | Loader: ${loader.toUpperCase()} (${loaderVersion || 'Auto'})`);
      logger.info(`Directorio de juego aislado: ${instancePath}`);

      // REQUISITO 3: Asegurar existencia de la subcarpeta /mods de la instancia
      const instanceModsDir = path.join(instancePath, 'mods');
      if (!fs.existsSync(instanceModsDir)) {
        fs.mkdirSync(instanceModsDir, { recursive: true });
        logger.info(`[LaunchManager] Creada subcarpeta /mods para la instancia: ${instanceModsDir}`);
      }

      // Si la carpeta /mods del perfil no tiene .jar pero hay mods en la raíz compartida (.shubacore/mods),
      // copiar automáticamente los mods y sincronizar mods-lock.json para que NeoForge los detecte y cargue
      const sharedModsDir = path.join(sharedRoot, 'mods');
      if (fs.existsSync(sharedModsDir)) {
        const localJars = fs.readdirSync(instanceModsDir).filter((f) => f.toLowerCase().endsWith('.jar'));
        if (localJars.length === 0) {
          const sharedJars = fs.readdirSync(sharedModsDir).filter((f) => f.toLowerCase().endsWith('.jar'));
          if (sharedJars.length > 0) {
            logger.info(`[LaunchManager] Sincronizando ${sharedJars.length} mods desde la raíz hacia "${activeProfile.name}" (/mods)...`);
            for (const jFile of sharedJars) {
              const src = path.join(sharedModsDir, jFile);
              const dst = path.join(instanceModsDir, jFile);
              if (!fs.existsSync(dst)) {
                fs.copyFileSync(src, dst);
              }
            }
            const sharedLock = path.join(sharedRoot, 'mods-lock.json');
            const instanceLock = path.join(instancePath, 'mods-lock.json');
            if (fs.existsSync(sharedLock) && !fs.existsSync(instanceLock)) {
              fs.copyFileSync(sharedLock, instanceLock);
            }
          }
        }
      }

      // Detección de incompatibilidad: si el perfil es Vanilla pero contiene mods instalados
      if (loader === 'vanilla' && fs.existsSync(instanceModsDir)) {
        const localJars = fs.readdirSync(instanceModsDir).filter((f) => f.toLowerCase().endsWith('.jar'));
        if (localJars.length > 0) {
          logger.warn(`[LaunchManager] ⚠️ ¡ATENCIÓN! La instancia "${activeProfile.name}" contiene ${localJars.length} mods en su carpeta /mods, pero su loader es "Vanilla". Minecraft Vanilla ignorará estos mods. Cambia el loader a NeoForge o Fabric para cargarlos.`);
        }
      }

      // 3. Detectar y resolver Java oficial compatible (según perfil o automático por versión de Minecraft)
      const { JavaManager } = require('../jvm/JavaManager');
      this._emit('launch:status', { state: 'resolving_java', message: `Resolviendo runtime de Java para Minecraft ${mcVersion}...` });

      const javaResult = await JavaManager.resolveJavaForLaunch({
        profile: activeProfile,
        overrideOptions,
        globalConfig: this.configManager.getAll(),
        mcVersion,
        sharedRoot,
        onProgress: (prog) => {
          this._emit('launch:progress', prog);
        }
      });

      const resolvedJavaPath = javaResult.path;
      const resolvedJavaMajor = javaResult.majorVersion;
      logger.info(`⚡ [LaunchManager] Java resuelto para MC ${mcVersion}: "${resolvedJavaPath}" (Java ${resolvedJavaMajor}, ${javaResult.vendor || 'OpenJDK'})`);

      // 4. Preparar Modloader en modo nativo/headless (evita forgewrapper defectuoso en NeoForge)
      this._emit('launch:status', {
        state: 'preparing_loader',
        message: `Preparando ${loader.toUpperCase()} ${loaderVersion}...`
      });

      const loaderPrep = await ModloaderResolver.prepareLoader({
        mcRoot: sharedRoot,
        mcVersion,
        loader,
        loaderVersion,
        javaPath: resolvedJavaPath,
        onProgress: (prog) => {
          this._emit('launch:progress', {
            type: prog.type,
            percent: prog.percent,
            message: prog.message
          });
        }
      });

      // 5. Configurar Flags JVM de alto rendimiento
      const memoryMin = overrideOptions.ramMin || overrideOptions.memoryMin || activeProfile.ramMin || activeProfile.memoryMin || this.configManager.get('memory.min', '2G');
      const memoryMax = overrideOptions.ramMax || overrideOptions.memoryMax || activeProfile.ramMax || activeProfile.memoryMax || this.configManager.get('memory.max', '8G');
      const rawCustomJvmArgs = overrideOptions.customJvmArgs || activeProfile.customJvmArgs || this.configManager.get('performance.customJvmArgs', '');
      const customJvmArgs = typeof rawCustomJvmArgs === 'string'
        ? rawCustomJvmArgs.split(/\s+/).filter(a => !a.startsWith('-javaagent:') && !a.startsWith('-javaagent') && !a.includes('agent.jar')).join(' ')
        : '';

      const jvmFlags = JVMOptimizer.buildJvmArguments({
        majorVersion: resolvedJavaMajor,
        memoryMin,
        memoryMax,
        ramMin: memoryMin,
        ramMax: memoryMax,
        customJvmArgs
      });

      // 5b. Extraer e inyectar argumentos JVM del JSON de NeoForge/Forge + flags de reflexión obligatorias
      const customVersionName = loaderPrep.customVersionName;
      let parsedLoaderJvmArgs = [];

      // Saneamiento proactivo del version.json en disco para eliminar -Xmx/-Xms duplicados antes de MCLC
      try {
        const targetVersionName = customVersionName || mcVersion;
        const versionJsonPath = path.join(sharedRoot, 'versions', targetVersionName, `${targetVersionName}.json`);
        if (fs.existsSync(versionJsonPath)) {
          const vJson = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
          let vModified = false;
          if (vJson.arguments) {
            if (Array.isArray(vJson.arguments.jvm)) {
              const beforeLen = vJson.arguments.jvm.length;
              vJson.arguments.jvm = stripIncompatibleJvmFlags(vJson.arguments.jvm);
              if (vJson.arguments.jvm.length !== beforeLen) vModified = true;
            }
            if (Array.isArray(vJson.arguments['default-user-jvm'])) {
              const beforeLen = vJson.arguments['default-user-jvm'].length;
              vJson.arguments['default-user-jvm'] = stripIncompatibleJvmFlags(vJson.arguments['default-user-jvm']);
              if (vJson.arguments['default-user-jvm'].length !== beforeLen) vModified = true;
            }
          }
          if (vModified) {
            fs.writeFileSync(versionJsonPath, JSON.stringify(vJson, null, 2), 'utf8');
            logger.info(`[LaunchManager] Version JSON ${targetVersionName}.json saneado en disco (eliminadas flags -Xmx/-Xms del manifiesto).`);
          }
        }
      } catch (cleanErr) {
        logger.warn(`[LaunchManager] Aviso al sanear version JSON en disco: ${cleanErr.message}`);
      }

      if (customVersionName) {
        // REQUISITOS 1 y 2: Unificar pares de flags JVM y vaciar arguments.jvm en disco para MCLC
        parsedLoaderJvmArgs = ModloaderResolver.sanitizeAndUnifyJvmArgs({
          mcRoot: sharedRoot,
          customVersionName
        });
        parsedLoaderJvmArgs = parsedLoaderJvmArgs.filter((a) => typeof a === 'string' && !a.startsWith('-Xmx') && !a.startsWith('-Xms') && !a.startsWith('-javaagent:') && !a.startsWith('-javaagent'));
        logger.info(`[NeoForge JVM] Inyectados ${parsedLoaderJvmArgs.length} argumentos JVM unificados desde ${customVersionName}.json`);
      }

      // REQUISITO 3: NO agregar flags --add-opens ni --add-exports cuando la instancia sea vanilla
      const isVanilla = loader === 'vanilla' || (!customVersionName && loader !== 'neoforge' && loader !== 'forge');
      const mandatoryReflectionFlags = isVanilla ? [] : [
        '--add-opens=java.base/java.lang.invoke=ALL-UNNAMED',
        '--add-opens=java.base/java.nio=ALL-UNNAMED',
        '--add-opens=java.base/java.lang=ALL-UNNAMED',
        '--add-opens=java.base/java.util=ALL-UNNAMED',
        '--add-opens=java.base/java.util.jar=ALL-UNNAMED',
        '--add-exports=java.base/sun.security.util=ALL-UNNAMED',
        '--add-exports=jdk.naming.dns/com.sun.jndi.dns=java.naming',
        '--enable-native-access=ALL-UNNAMED'
      ];

      // Combinar todas las flags evitando duplicados y preservando estrictamente la RAM de ShubaCore
      const finalJvmArgs = [];
      const seenArgs = new Set();
      const allArgsToInject = [...jvmFlags, ...parsedLoaderJvmArgs, ...mandatoryReflectionFlags];

      for (const a of allArgsToInject) {
        if (a && typeof a === 'string') {
          // Descartar flags de memoria que no provengan directamente de jvmFlags de ShubaCore
          if ((a.startsWith('-Xmx') || a.startsWith('-Xms')) && !jvmFlags.includes(a)) {
            continue;
          }
          // PROHIBIDO cualquier -javaagent: en los argumentos JVM (elimina crash 3221225477)
          if (a.includes('-javaagent:') || a.includes('skin-agent') || a.includes('controller-agent') || a.includes('agent.jar')) {
            continue;
          }
          if (!seenArgs.has(a)) {
            seenArgs.add(a);
            finalJvmArgs.push(a);
          }
        }
      }

      // 5c. Asegurar archivo controller-map.json en la instancia para el puente Win32
      try {
        const { getControllerMapManager } = require('../controller/ControllerMapManager');
        getControllerMapManager().ensureMappingFile(instancePath);
      } catch (_) {}

      // 5d. Solo inicializar options.txt si no existe en la instancia (evita reescribir y duplicar vanilla en cada arranque)
      try {
        const optsFile = path.join(instancePath, 'options.txt');
        if (!fs.existsSync(optsFile)) {
          const { getHudOptionsManager } = require('../hud/HudOptionsManager');
          getHudOptionsManager().prepareInstanceOptions(instancePath);
        }
      } catch (optErr) {
        logger.warn(`[LaunchManager] Aviso preparando options.txt inicial: ${optErr.message}`);
      }

      // 5e. REQUISITO 1: Purga total de <instanceDir>/natives/ y extracción exclusiva de nativos x64
      const instanceNativesDir = this._prepareCleanNatives(instancePath, sharedRoot, mcVersion, customVersionName);

      // 5f. REQUISITO 2: Verificar integridad de assets (evitar crash de lwjgl_freetype con unifont) y asegurar es_es.json
      await this._verifyAndFixAssets(sharedRoot, mcVersion, customVersionName);

      // Inyectar rutas limpias de nativos en las flags de Java (reemplazando cualquier ruta anterior)
      let cleanedJvmArgs = finalJvmArgs.filter((arg) => !arg.startsWith('-Djava.library.path=') && !arg.startsWith('-Dorg.lwjgl.librarypath='));

      // REQUISITO 3: Quitar -Xmx y -Xms de cleanedJvmArgs para que MCLC no duplique la RAM (dejar sólo el par de opts.memory)
      cleanedJvmArgs = cleanedJvmArgs.filter((arg) => !arg.startsWith('-Xmx') && !arg.startsWith('-Xms'));

      // Descartar -XX:+DisableExplicitGC (rompe la liberación de búferes directos LWJGL/OpenGL y causa crashes 0xC0000005)
      cleanedJvmArgs = cleanedJvmArgs.filter((arg) => typeof arg === 'string' && arg !== '-XX:+DisableExplicitGC');

      // Parche de controladores gráficos Intel/NVIDIA oficial de Prism Launcher / Mojang (MCL-767)
      if (process.platform === 'win32' && !cleanedJvmArgs.some((a) => typeof a === 'string' && a.startsWith('-XX:HeapDumpPath='))) {
        cleanedJvmArgs.push('-XX:HeapDumpPath=MojangTricksIntelDriversForPerformance_javaw.exe_minecraft.exe.heapdump');
      }

      // Si la instancia es Vanilla, descartar banderas --add-opens y --add-modules (preservar jdk.internal.misc para Java 25 / MC 26.x)
      if (isVanilla) {
        cleanedJvmArgs = cleanedJvmArgs.filter((arg) => typeof arg === 'string' && !arg.startsWith('--add-opens') && (!arg.startsWith('--add-exports') || arg.includes('jdk.internal.misc')) && !arg.startsWith('--add-modules'));
      }

      // Banderas oficiales de Mojang para MC 26.x / Java 25 (evita crash nativo 0xC0000005 en stack frames nativos SDL/OpenGL)
      if (resolvedJavaMajor >= 25) {
        if (!cleanedJvmArgs.some((a) => typeof a === 'string' && a.startsWith('-XX:StackShadowPages='))) {
          cleanedJvmArgs.push('-XX:StackShadowPages=32');
        }
        if (!cleanedJvmArgs.some((a) => typeof a === 'string' && a.includes('jdk.internal.misc'))) {
          cleanedJvmArgs.push('--add-exports=java.base/jdk.internal.misc=ALL-UNNAMED');
        }
      }

      // Filtrar flags exclusivas de JPMS / NeoForge (--module-path y ALL-MODULE-PATH) si el loader es Fabric, Quilt o Vanilla
      if (loader === 'fabric' || loader === 'quilt' || loader === 'vanilla') {
        cleanedJvmArgs = cleanedJvmArgs.filter((arg) => {
          if (typeof arg !== 'string') return false;
          const trimmed = arg.trim();
          if (trimmed.startsWith('--module-path') || trimmed === '-p' || trimmed.startsWith('-p=')) return false;
          if (trimmed.includes('ALL-MODULE-PATH')) return false;
          return true;
        });
      }

      // REQUISITO ESTRICTO: Prohibido cualquier agente corrupto u obsoleto (skin-agent.jar o controller-agent)
      cleanedJvmArgs = cleanedJvmArgs.filter((arg) => {
        if (typeof arg !== 'string') return false;
        const trimmed = arg.trim();
        if (trimmed.includes('skin-agent') || trimmed.includes('controller-agent') || trimmed.includes('agent.jar')) return false;
        return true;
      });

      // Sistema oficial de Skins No-Premium & Skins HD Vanilla sin mods (Authlib-Injector v1.2.8)
      const authlibInjectorPath = path.join(sharedRoot, 'runtime', 'authlib-injector.jar');
      const srcInjectorPath = path.join(__dirname, '..', 'runtime', 'authlib-injector.jar');
      if (!fs.existsSync(authlibInjectorPath) && fs.existsSync(srcInjectorPath)) {
        try {
          fs.mkdirSync(path.dirname(authlibInjectorPath), { recursive: true });
          fs.copyFileSync(srcInjectorPath, authlibInjectorPath);
        } catch (_) {}
      }

      let hdSkinEnabled = false;
      try {
        const { getSkinManager } = require('../skins/SkinManager');
        const pName = auth?.name || (currentAccount && (currentAccount.username || currentAccount.name)) || 'Jugador';
        const hdInfo = getSkinManager().getHdSkin(pName);
        hdSkinEnabled = Boolean(hdInfo && hdInfo.enabled && hdInfo.buffer);
      } catch (_) {}

      if (fs.existsSync(authlibInjectorPath) && hdSkinEnabled) {
        const { getHdSkinServer } = require('../skins/HdSkinServer');
        const hdServer = getHdSkinServer();
        const pName = auth?.name || (currentAccount && (currentAccount.username || currentAccount.name)) || 'Jugador';
        hdServer.setActivePlayer(pName, auth?.uuid);
        const hdBaseUrl = await hdServer.start().catch(() => null);
        if (hdBaseUrl) {
          cleanedJvmArgs.push(`-javaagent:${authlibInjectorPath}=${hdBaseUrl}yggdrasil`);
          const hdAgentPath = path.join(sharedRoot, 'runtime', 'shuba-hd-agent.jar');
          const srcHdAgentPath = path.join(__dirname, '..', 'runtime', 'shuba-hd-agent.jar');
          if (fs.existsSync(srcHdAgentPath)) {
            try {
              fs.mkdirSync(path.dirname(hdAgentPath), { recursive: true });
              fs.copyFileSync(srcHdAgentPath, hdAgentPath);
            } catch (_) {}
          }
          if (fs.existsSync(hdAgentPath)) {
            cleanedJvmArgs.push(`-javaagent:${hdAgentPath}`);
          }
          logger.info(`[LaunchManager] ⚡ Skin HD Vanilla sin mods activa vía Yggdrasil local + shuba-hd-agent (${hdBaseUrl}yggdrasil)`);
        }
      } else if (fs.existsSync(authlibInjectorPath) && isOfflineAccount) {
        cleanedJvmArgs.push(`-javaagent:${authlibInjectorPath}=https://account.ely.by/api/authlib-injector`);
        logger.info(`[LaunchManager] ⚡ Sistema de Skins No-Premium activo (Ely.by / Authlib-Injector): ${authlibInjectorPath}`);
      } else if (isOfflineAccount) {
        // En cuentas Offline sin agente, desactivar llamadas a APIs oficiales de Mojang
        cleanedJvmArgs.push(
          '-Dminecraft.api.env=custom',
          '-Dminecraft.api.auth.host=http://127.0.0.1:0',
          '-Dminecraft.api.account.host=http://127.0.0.1:0',
          '-Dminecraft.api.services.host=http://127.0.0.1:0'
        );
      }

      // REQUISITO 3: Diagnóstico de crash HotSpot VM (hs_err_pid)
      const hsErrPattern = path.join(instancePath, 'hs_err_pid%p.log');
      cleanedJvmArgs.unshift(`-XX:ErrorFile=${hsErrPattern}`);
      cleanedJvmArgs.push(`-Djava.library.path=${instanceNativesDir}`);
      cleanedJvmArgs.push(`-Dorg.lwjgl.librarypath=${instanceNativesDir}`);

      // Estabilidad de memoria off-heap (OpenGL / Sodium / OpenAL / RTX) y timeouts de red HTTP
      if (!cleanedJvmArgs.some((a) => typeof a === 'string' && a.startsWith('-XX:MaxDirectMemorySize='))) {
        cleanedJvmArgs.push('-XX:MaxDirectMemorySize=1G');
      }
      if (!cleanedJvmArgs.some((a) => typeof a === 'string' && a.startsWith('-Dsun.net.client.defaultConnectTimeout='))) {
        cleanedJvmArgs.push('-Dsun.net.client.defaultConnectTimeout=5000');
        cleanedJvmArgs.push('-Dsun.net.client.defaultReadTimeout=10000');
      }


      logger.info(`Flags JVM completas aplicadas (Java ${resolvedJavaMajor}):\n${cleanedJvmArgs.join(' ')}`);

      // 6. Configurar opciones completas de MCLC
      const customLaunchArgs = [...(overrideOptions.customLaunchArgs || [])];

      // REQUISITO 3: Entrada directa al mundo con QuickPlay sólo si el usuario especificó un mundo real (evitar flags vacíos)
      if (typeof overrideOptions.quickPlaySingleplayer === 'string' && overrideOptions.quickPlaySingleplayer.trim().length > 0) {
        customLaunchArgs.push('--quickPlaySingleplayer', overrideOptions.quickPlaySingleplayer.trim());
        logger.info(`⚡ [QuickPlay] Lanzando con entrada directa al mundo: "${overrideOptions.quickPlaySingleplayer.trim()}"`);
      }

      // Soporte QuickPlay para multijugador / servidores dedicados locales
      if (typeof overrideOptions.quickPlayMultiplayer === 'string' && overrideOptions.quickPlayMultiplayer.trim().length > 0) {
        customLaunchArgs.push('--quickPlayMultiplayer', overrideOptions.quickPlayMultiplayer.trim());
        logger.info(`⚡ [QuickPlay] Lanzando con entrada directa al servidor: "${overrideOptions.quickPlayMultiplayer.trim()}"`);
      }

      // Silenciar telemetría y llamadas de cuenta en modo offline pasando --userProperties {}
      if (isOfflineAccount) {
        if (!customLaunchArgs.includes('--userProperties')) {
          customLaunchArgs.push('--userProperties', '{}');
        }
      }

      // REQUISITO 1: detached: true obligatorio tanto en opts como en overrides para evitar que Windows mate Java
      const mclcOptions = {
        clientPackage: null,
        authorization: auth,
        root: sharedRoot, // Carpeta compartida con libraries, versions y assets
        javaPath: resolvedJavaPath,
        version: {
          number: mcVersion,
          type: 'release',
          custom: customVersionName || undefined
        },
        memory: {
          min: memoryMin,
          max: memoryMax
        },
        detached: true,
        customArgs: cleanedJvmArgs,
        customLaunchArgs,
        overrides: {
          cwd: instancePath, // Forzar CWD en el directorio de la instancia (evita desvíos a la raíz)
          gameDirectory: instancePath, // Aísla /mods, /config y /saves en la carpeta de la instancia (inyecta --gameDir automáticamente)
          natives: instanceNativesDir, // Directorio de nativos 64-bit limpio y saneado
          detached: true
        }
      };

      // 6b. Configurar registro físico en disco (logs/launcher-output.log)
      const instanceLogsDir = path.join(instancePath, 'logs');
      if (!fs.existsSync(instanceLogsDir)) {
        fs.mkdirSync(instanceLogsDir, { recursive: true });
      }

      const launcherLogFile = path.join(instanceLogsDir, 'launcher-output.log');
      this.lastLogPath = launcherLogFile;
      this.lastInstancePath = instancePath;

      logger.info(`[SHUBACORE ENGINE] Iniciando sesión: Perfil "${activeProfile.name}", MC ${mcVersion} (${loader}), RAM: ${memoryMin}-${memoryMax}`);

      // REQUISITO 2: ShubaCore Engine - Inyección de variables de entorno de compatibilidad para GPU
      process.env.SHIM_MCCOMPAT = '0x800000001';

      const isEngineEnabled = activeProfile.shubaEngine !== false && overrideOptions.shubaEngine !== false;
      if (isEngineEnabled && loader !== 'vanilla') {
        logger.info('⚡ [SHUBACORE ENGINE] Aceleración de motor activa.');
      }

      // REQUISITO: Parcheo en vivo desactivado permanentemente para evitar roturas de UI y crasheos
      // Los mods se instalan limpia y directamente desde el catálogo oficial de GitHub (Landa6543/ShubaCore-Mods)
      // ClientModPatcher live injection eliminado.
      const isShubaClientEnabled = false;

      // REQUISITO: Purgar mods de ModernFix en Fabric/Quilt para prevenir ClassTweakerFormatException (namespace official vs intermediary)
      // Y sanear dependencias de ShubaHost Fabric para que nunca requiera obligatoriamente Fabric API
      if (loader === 'fabric' || loader === 'quilt') {
        try {
          const mDir = path.join(instancePath, 'mods');
          if (fs.existsSync(mDir)) {
            const mFiles = fs.readdirSync(mDir);
            const AdmZip = require('adm-zip');
            for (const f of mFiles) {
              // 1. Desactivar ModernFix en Fabric moderno (provoca ClassTweakerFormatException de inmediato)
              if (/modernfix/i.test(f)) {
                try {
                  fs.unlinkSync(path.join(mDir, f));
                  logger.info(`[LaunchManager] ✅ Purgado mod incompatible ${f} en Fabric ${mcVersion} para prevenir ClassTweakerFormatException.`);
                } catch (_) {}
              }

              // 2. Sanear ShubaHost Fabric para que nunca exija Fabric API si no está instalada
              if (/^shubahost-fabric.*\.jar$/i.test(f)) {
                try {
                  const shubaJarPath = path.join(mDir, f);
                  const sZip = new AdmZip(shubaJarPath);
                  const fmjEntry = sZip.getEntry('fabric.mod.json');
                  const clientEntry = sZip.getEntry('link/e4mc/fabric/E4mcClientFabric.class');
                  if (fmjEntry) {
                    const fmj = JSON.parse(fmjEntry.getData().toString('utf8'));
                    let modified = false;
                    if (fmj.depends) {
                      if (fmj.depends['fabric']) {
                        delete fmj.depends['fabric'];
                        modified = true;
                      }
                      if (fmj.depends['fabric-api']) {
                        delete fmj.depends['fabric-api'];
                        modified = true;
                      }
                    }
                    if (modified) {
                      sZip.updateFile('fabric.mod.json', Buffer.from(JSON.stringify(fmj, null, 2), 'utf8'));
                      sZip.writeZip(shubaJarPath);
                      logger.info(`[LaunchManager] ✅ ShubaHost Fabric saneado exitosamente: eliminado requisito forzado de Fabric API.`);
                    }
                  }
                } catch (shubaErr) {
                  logger.warn(`[LaunchManager] Aviso al sanear ShubaHost Fabric: ${shubaErr.message}`);
                }
              }
            }
          }
        } catch (_) {}
      }


      // REQUISITO: Garantizar compatibilidad estricta de loader (evitar que un JAR de Forge crashee Fabric)
      if (loader === 'fabric' || loader === 'quilt') {
        try {
          const mDir = path.join(instancePath, 'mods');
          if (fs.existsSync(mDir)) {
            const mFiles = fs.readdirSync(mDir);
            for (const f of mFiles) {
              const lowerF = f.toLowerCase();
              if (lowerF.includes('-forge-') || lowerF.endsWith('-forge.jar')) {
                try {
                  fs.unlinkSync(path.join(mDir, f));
                  logger.info(`[LaunchManager] ✅ Eliminado mod incompatible de Forge en perfil Fabric: ${f}`);
                } catch (_) {}
              }
            }
          }
        } catch (_) {}
      }

      // REQUISITO 1: BORRAR skin-agent.jar DEL DISCO SI EXISTE
      try {
        const badAgentFiles = [
          path.join(sharedRoot, 'runtime', 'skin-agent.jar'),
          path.join(sharedRoot, 'skin-agent.jar'),
          'C:\\Users\\soybe\\AppData\\Roaming\\.shubacore\\runtime\\skin-agent.jar'
        ];
        for (const f of badAgentFiles) {
          if (fs.existsSync(f)) {
            try {
              fs.rmSync(f, { force: true });
              logger.info(`[LaunchManager] ✅ skin-agent.jar eliminado de: ${f}`);
            } catch (_) {}
          }
        }
      } catch (_) {}

      // Purgar archivos temporales de bloqueo (.lock/.tmp) y packs obsoletos (ShubaCoreSplash) en la instancia
      try {
        const rpDir = path.join(instancePath, 'resourcepacks');
        fs.rmSync(path.join(rpDir, 'ShubaCoreSplash'), { recursive: true, force: true });
        fs.rmSync(path.join(rpDir, 'ShubaCoreSplash.zip'), { force: true });

        const instanceFiles = fs.readdirSync(instancePath);
        for (const f of instanceFiles) {
          if (f.endsWith('.lock') || f === '.lock' || f.endsWith('.tmp')) {
            try { fs.rmSync(path.join(instancePath, f), { force: true, recursive: true }); } catch (_) {}
          }
        }
      } catch (_) {}

      // Inyección automática del Resource Pack nativo ShubaSkinOverride y puente HD CustomSkinLoader antes de lanzar el juego
      try {
        const { getSkinManager } = require('../skins/SkinManager');
        const { getHdSkinServer } = require('../skins/HdSkinServer');
        const skinMgr = getSkinManager();
        const playerName = auth?.name || (currentAccount && (currentAccount.username || currentAccount.name)) || 'Jugador';
        const mcVer = mcVersion || (activeProfile && activeProfile.mcVersion) || '1.21.1';
        if (hdSkinEnabled || isOfflineAccount) {
          const skinRes = await skinMgr.injectSkinResourcePack({
            instancePath,
            username: playerName,
            mcVersion: mcVer,
            skinModel: (typeof skinModel !== 'undefined' ? skinModel : 'classic')
          });
          if (skinRes && skinRes.applied) {
            logger.info(`[LaunchManager] ✅ Skin nativa inyectada para "${playerName}" en ${instancePath}`);
          }
        } else {
          skinMgr.removeSkinResourcePack(instancePath);
          logger.info(`[LaunchManager] Cuenta Premium sin Skin HD: ShubaSkinOverride desactivado para usar Mojang oficial sin pisar skins de otros jugadores.`);
        }

        // Iniciar servidor local CustomSkinAPI para Skins HD (128x128+) y configurar CustomSkinLoader si hay modloader
        const loaderLower = String(activeProfile?.loader || '').toLowerCase();
        if (['fabric', 'forge', 'neoforge', 'quilt'].includes(loaderLower)) {
          const hdServer = getHdSkinServer();
          const hdBaseUrl = await hdServer.start().catch(() => null);
          if (hdBaseUrl) {
            skinMgr.configureCustomSkinLoader(instancePath, hdBaseUrl);
          }
        }
      } catch (skinInjErr) {
        logger.warn(`[LaunchManager] Aviso al inyectar skin pack: ${skinInjErr.message}`);
      }

      // 7. ShubaCore Pro - Memoria Standby: solo bajo demanda manual para no purgar el working-set de javaw.exe/OpenGL
      // (Previene crashes 0xC0000005 durante el arranque y carga de texturas)

      // 8. Sincronizar puente de amigos para ShubaHost in-game (shubacore-friends.json)
      try {
        const shubaUser = this.authManager?.getShubaCoreAccount?.();
        const sbManager = this.supabaseManager || getSupabaseManager();
        if (shubaUser?.id && sbManager) {
          const friends = (await sbManager.getFriends(shubaUser.id).catch(() => [])) || [];
          const bridgeData = {
            currentUser: shubaUser.username || auth.name,
            userId: shubaUser.id,
            activeProfile: activeProfile.name,
            friends: (friends || []).map(f => ({
              username: f.username,
              displayName: f.displayName || f.username,
              status: f.status || 'offline'
            }))
          };
          const jsonStr = JSON.stringify(bridgeData, null, 2);
          fs.writeFileSync(path.join(instancePath, 'shubacore-friends.json'), jsonStr, 'utf8');

          const userHome = require('os').homedir();
          const dotShuba = path.join(userHome, '.shubacore');
          if (!fs.existsSync(dotShuba)) fs.mkdirSync(dotShuba, { recursive: true });
          fs.writeFileSync(path.join(dotShuba, 'active-friends.json'), jsonStr, 'utf8');
          fs.writeFileSync(path.join(dotShuba, 'shubacore-friends.json'), jsonStr, 'utf8');

          const appDataRoaming = process.env.APPDATA || path.join(userHome, 'AppData', 'Roaming');
          const roamingShuba = path.join(appDataRoaming, '.shubacore');
          if (!fs.existsSync(roamingShuba)) fs.mkdirSync(roamingShuba, { recursive: true });
          fs.writeFileSync(path.join(roamingShuba, 'active-friends.json'), jsonStr, 'utf8');
          fs.writeFileSync(path.join(roamingShuba, 'shubacore-friends.json'), jsonStr, 'utf8');

          logger.info(`[LaunchManager] Puente in-game sincronizado: ${bridgeData.friends.length} amigo(s) para ShubaHost.`);
        }
      } catch (bridgeErr) {
        logger.debug(`[LaunchManager] Sync bridge amigos omitido: ${bridgeErr.message}`);
      }

      // 9. Enlazar eventos de logs y lanzamiento para este proceso
      const sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
      const clientLauncher = new Client();

      this._bindSessionMclcEvents(clientLauncher, sessionId, activeProfile.name);
      this._emit('launch:status', { state: 'launching_game', message: 'Iniciando proceso de Minecraft...' });

      const gameProcess = await clientLauncher.launch(mclcOptions);

      const sessionInfo = {
        sessionId,
        pid: gameProcess.pid,
        child: gameProcess,
        instanceId: activeProfile.id,
        instanceName: activeProfile.name,
        instancePath,
        username: auth.name,
        accountMode: currentAccount?.type || (this.authManager?.isPremium?.() ? 'microsoft' : 'offline'),
        startTime: Date.now()
      };
      if (!this.runningProcesses || !(this.runningProcesses instanceof Map)) {
        this.runningProcesses = new Map();
      }
      this.runningProcesses.set(sessionId, sessionInfo);
      this.isLaunching = false;

      // REQUISITO 2: Cero manipulación de prioridad ni sondas HWND durante inicialización Vulkan
      // Registrar timestamp de último juego en el perfil
      this.profileManager.updateProfile(activeProfile.id, { lastPlayed: new Date().toISOString() });

      logger.info(`[LaunchManager] Proceso de Minecraft (${activeProfile.name} - ${auth.name}) iniciado exitosamente con PID: ${gameProcess.pid} [Sesión: ${sessionId}]. Sesiones activas: ${this.runningProcesses.size}`);
      this._emit('launch:started', {
        sessionId,
        pid: gameProcess.pid,
        profile: activeProfile.name,
        username: auth.name,
        accountMode: sessionInfo.accountMode,
        runningCount: this.runningProcesses.size
      });
      this._emit('game:sessions-changed', {
        runningCount: this.runningProcesses.size,
        sessions: this.getRunningProcesses()
      });

      this._monitorGameProcess(gameProcess, clientLauncher, sessionId, activeProfile.name);

      return {
        success: true,
        sessionId,
        pid: gameProcess.pid,
        profile: activeProfile.name,
        username: auth.name
      };
    } catch (err) {
      this.isLaunching = false;
      const errorMsg = err?.stack || err?.message || String(err);
      logger.error('Error crítico durante el lanzamiento:\n' + errorMsg);
      this._emit('launch:error', { error: err?.message || errorMsg });
      throw err;
    }
  }

  _bindSessionMclcEvents(clientLauncher, sessionId, profileName) {
    if (!this.logFlushTimer) {
      this.logFlushTimer = setInterval(() => {
        if (this.pendingLogBatch.length > 0) {
          const batch = this.pendingLogBatch.splice(0, this.pendingLogBatch.length);
          this._emit('launch:log-batch', batch);
        }
      }, 500);
    }

    clientLauncher.on('debug', (e) => {
      let text = typeof e === 'string' ? e : String(e);
      if (text.includes('Launching with arguments')) {
        const idx = text.indexOf('Launching with arguments');
        const prefix = text.substring(0, idx + 'Launching with arguments'.length);
        const argsStr = text.substring(idx + 'Launching with arguments'.length).trim();
        let tokens = argsStr.split(/\s+/).filter((a) => !a.includes('-javaagent:') && !a.includes('skin-agent') && !a.includes('agent.jar'));
        if (text.includes('net.minecraft.client.main.Main') && !text.includes('cpw.mods') && !text.includes('neoforge') && !text.includes('forge')) {
          tokens = tokens.filter((a) => !a.startsWith('--add-opens') && !a.startsWith('--add-exports'));
        }
        let seenMs = false;
        let seenMx = false;
        const dedupedTokens = [];
        for (const tk of tokens) {
          if (tk.startsWith('-Xms')) {
            if (seenMs) continue;
            seenMs = true;
          } else if (tk.startsWith('-Xmx')) {
            if (seenMx) continue;
            seenMx = true;
          }
          dedupedTokens.push(tk);
        }
        text = `${prefix}: ${dedupedTokens.join(' ')}`;
      }
      this._emit('launch:debug', text);
    });

    clientLauncher.on('data', (e) => {
      const rawText = typeof e === 'string' ? e : e.toString();
      const lines = rawText.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;

        // Comprobar si la ventana del juego ya está lista
        this._checkGameStartedLog(line, sessionId, profileName);

        // Detectar si el jugador abrió un servidor LAN con ShubaHost / e4mc
        this._checkShubaHostServer(line, sessionId, profileName);

        // Detectar si se ejecutó una invitación in-game con ShubaHost (/shubahost invite o /invite)
        this._checkInGameInvite(line, sessionId, profileName);

        // Almacenar en buffer circular en memoria (máximo 2000 líneas)
        this.recentLogsBuffer.push(line);
        if (this.recentLogsBuffer.length > 2000) {
          this.recentLogsBuffer.shift();
        }

        // Acumular en el lote para emisión diferida
        this.pendingLogBatch.push(line);
      }
    });

    clientLauncher.on('progress', (e) => {
      this._emit('launch:progress', e);
    });

    clientLauncher.on('download-status', (e) => {
      this._emit('launch:download-status', e);
    });
  }

  _checkGameStartedLog(line, sessionId, profileName) {
    if (this.hasGameStarted) return;

    // Detectar que el juego está listo en el menú principal
    // PROHIBIDO disparar durante creación de atlas/texturas o swapchain Vulkan en la GPU
    const isReady =
      line.includes('Sound engine started') ||
      line.includes('Narrator library for') ||
      line.includes('Backend library: LWJGL') ||
      line.includes('Setting user:');

    if (isReady) {
      this._handleGameWindowReady(sessionId, profileName);
    }
  }

  _checkShubaHostServer(line, sessionId, profileName) {
    const match = line.match(/(?:Domain assigned:|\[ShubaHost\](?:\s+Servidor activo en:|\s+Hosted at:))\s*([a-zA-Z0-9.\-_:]+)/i);
    if (match && match[1]) {
      const serverAddress = match[1].trim();
      this.activeHostServer = serverAddress;
      this.activeHostProfile = profileName;
      logger.info(`🌐 [ShubaHost] Servidor LAN público activo detectado: "${serverAddress}"`);
      this._emit('shubahost:hosted', {
        sessionId,
        profile: profileName,
        server: serverAddress
      });
    }
  }

  _checkInGameInvite(line, sessionId, profileName) {
    const match = line.match(/(?:\[ShubaHost\]\s+\[Invite\]|\[ShubaClient\]\s+\[Invite\]|(?:\/invite|!invite)\s+)\s*([a-zA-Z0-9_]{3,24})/i);
    if (match && match[1]) {
      const targetFriend = match[1].trim();
      const serverAddress = this.activeHostServer || '';
      logger.info(`🎮 [ShubaHost] Invitación in-game detectada para amigo "${targetFriend}" (servidor: "${serverAddress}")`);
      this._emit('shubahost:in-game-invite', {
        sessionId,
        profile: profileName,
        targetFriend,
        server: serverAddress
      });
    }
  }

  _handleGameWindowReady(sessionId, profileName) {
    if (this.hasGameStarted) return;
    this.hasGameStarted = true;

    logger.info('===========================================================');
    logger.info(`¡La ventana de Minecraft (${profileName || 'Sesión'}) se ha creado y el juego está listo!`);
    logger.info('===========================================================');

    // Retrasar el inicio de ControllerBridge 15 segundos tras abrir la ventana para no interferir con Vulkan, Swapchain y fuentes
    if (process.platform === 'win32') {
      if (this.controllerBridgeTimer) {
        clearTimeout(this.controllerBridgeTimer);
        this.controllerBridgeTimer = null;
      }
      logger.info('[Mando] Esperando 15 segundos a que Minecraft estabilice swapchain Vulkan y texturas antes de activar el mando...');
      this.controllerBridgeTimer = setTimeout(() => {
        if (this.runningProcesses.has(sessionId)) {
          try {
            const { getControllerBridge } = require('../controller/ControllerBridge');
            const session = this.runningProcesses.get(sessionId);
            const pid = session?.pid;
            const instPath = session?.instancePath || this.lastInstancePath;
            getControllerBridge().start(instPath, pid);
            logger.info(`[Mando] Puente XInput/Gamepad activo para Minecraft (PID: ${pid || 'auto'}) tras 15s de estabilización`);
          } catch (bridgeErr) {
            logger.warn(`[LaunchManager] Aviso al iniciar puente de mandos Win32: ${bridgeErr.message}`);
          }
        }
      }, 15000);
    }

    // Emitir evento para que ipcHandlers / main.js oculte la ventana y congele interfaz
    this._emit('launch:game-ready', {
      sessionId,
      profile: profileName,
      timestamp: Date.now(),
      runningCount: this.runningProcesses.size
    });
  }

  _monitorGameProcess(gameProcess, clientLauncher, sessionId, profileName) {
    if (gameProcess && gameProcess.stderr) {
      gameProcess.stderr.on('data', (data) => {
        const raw = typeof data === 'string' ? data : data.toString();
        const lines = raw.split(/\r?\n/);
        for (const line of lines) {
          if (!line.trim()) continue;
          this.recentLogsBuffer.push(line);
          if (this.recentLogsBuffer.length > 2000) {
            this.recentLogsBuffer.shift();
          }
          this.pendingLogBatch.push(line);
        }
      });
    }

    const fallbackTimer = setTimeout(() => {
      if (this.runningProcesses.has(sessionId)) {
        logger.info(`Tiempo de espera cumplido: la sesión ${sessionId} está activa y estable.`);
        this._handleGameWindowReady(sessionId, profileName);
      }
    }, 35000);

    const handleSessionClose = (code) => {
      clearTimeout(fallbackTimer);
      if (this.controllerBridgeTimer) {
        clearTimeout(this.controllerBridgeTimer);
        this.controllerBridgeTimer = null;
      }
      if (!this.runningProcesses.has(sessionId)) return;

      const session = this.runningProcesses.get(sessionId);
      const instancePath = session?.instancePath || this.lastInstancePath;
      const instanceName = session?.instanceName || 'Minecraft';
      const instanceId = session?.instanceId;

      // REQUISITO 3: Diagnosticar crash nativo (3221225477 / 0xC0000005) inspeccionando hs_err_pid
      let crashDiagnosis = null;
      if (code === 3221225477 || code === -1073741819 || code !== 0) {
        this._checkAndReportHsErr(instancePath, code);

        try {
          crashDiagnosis = this.crashInspector.analyzeCrash(instancePath, {
            code,
            instanceName,
            instanceId
          });
          if (crashDiagnosis && crashDiagnosis.hasCrash) {
            logger.warn(`[LaunchManager] Crash Doctor detectó fallo: ${crashDiagnosis.title} (${crashDiagnosis.errorType})`);
            this._emit('launch:crashed', {
              sessionId,
              instanceId,
              instanceName,
              instancePath,
              code,
              diagnosis: crashDiagnosis
            });
          }
        } catch (diagErr) {
          logger.warn('[LaunchManager] Error en análisis de crash:', diagErr);
        }
      }

      // Acumular tiempo de juego en el perfil de ShubaCore
      if (session?.startTime) {
        const elapsedSec = Math.max(1, Math.round((Date.now() - session.startTime) / 1000));
        try {
          const shubaAcc = this.authManager?.getShubaCoreAccount?.();
          if (shubaAcc?.id && this.authManager?.supabaseManager) {
            this.authManager.supabaseManager.addPlayTime(shubaAcc.id, elapsedSec).catch(() => {});
          }
        } catch (_) {}
      }

      this.runningProcesses.delete(sessionId);
      logger.info(`[LaunchManager] Sesión ${sessionId} (PID ${gameProcess.pid}) finalizada con código: ${code}. Sesiones activas restantes: ${this.runningProcesses.size}`);

      if (this.runningProcesses.size === 0) {
        this.hasGameStarted = false;
        this.activeHostServer = null;
        this.activeHostProfile = null;
        if (this.logFlushTimer) {
          clearInterval(this.logFlushTimer);
          this.logFlushTimer = null;
        }
        if (this.pendingLogBatch.length > 0) {
          const batch = this.pendingLogBatch.splice(0, this.pendingLogBatch.length);
          this._emit('launch:log-batch', batch);
        }
        try {
          const { getControllerBridge } = require('../controller/ControllerBridge');
          getControllerBridge().stop();
          logger.info('[Mando] Puente de mando detenido');
        } catch (_) {}
      }

      this._emit('launch:close', {
        sessionId,
        pid: gameProcess.pid,
        code,
        instanceId,
        instanceName,
        instancePath,
        crashDiagnosis,
        runningCount: this.runningProcesses.size
      });
      this._emit('game:sessions-changed', {
        runningCount: this.runningProcesses.size,
        sessions: this.getRunningProcesses()
      });
    };

    gameProcess.on('exit', (code) => handleSessionClose(code));
    clientLauncher.on('close', (code) => handleSessionClose(code));
  }

  _monitorBedrockProcess(sessionId, profileName) {
    if (this._bedrockPollTimer) {
      clearInterval(this._bedrockPollTimer);
      this._bedrockPollTimer = null;
    }

    this._bedrockPollTimer = setInterval(() => {
      try {
        const { exec } = require('child_process');
        exec('tasklist /FI "IMAGENAME eq Minecraft.Windows.exe" /NH', (err, stdout) => {
          if (err || !stdout || !stdout.includes('Minecraft.Windows.exe')) {
            if (this._bedrockPollTimer) {
              clearInterval(this._bedrockPollTimer);
              this._bedrockPollTimer = null;
            }
            if (!this.runningProcesses || !(this.runningProcesses instanceof Map)) {
              this.runningProcesses = new Map();
            }
            if (this.runningProcesses.has(sessionId)) {
              this.runningProcesses.delete(sessionId);
              if (this.runningProcesses.size === 0) {
                this.hasGameStarted = false;
              }
              logger.info(`[LaunchManager] Minecraft Bedrock ("${profileName}") ha finalizado.`);
              this._emit('launch:close', {
                sessionId,
                pid: 'UWP',
                code: 0,
                runningCount: this.runningProcesses.size
              });
              this._emit('game:sessions-changed', {
                runningCount: this.runningProcesses.size,
                sessions: this.getRunningProcesses()
              });
              if (this.discordManager && typeof this.discordManager.clearPlaying === 'function' && this.runningProcesses.size === 0) {
                this.discordManager.clearPlaying();
              }
            }
          }
        });
      } catch (_) {
        if (this._bedrockPollTimer) {
          clearInterval(this._bedrockPollTimer);
          this._bedrockPollTimer = null;
        }
      }
    }, 2500);
  }

  killSession(sessionId) {
    if (this.controllerBridgeTimer) {
      clearTimeout(this.controllerBridgeTimer);
      this.controllerBridgeTimer = null;
    }
    const session = this.runningProcesses.get(sessionId);
    if (!session) return false;

    logger.warn(`[LaunchManager] Interrumpiendo sesión ${sessionId} (PID: ${session.pid})...`);
    try {
      if (session.isBedrock) {
        const { exec } = require('child_process');
        exec('taskkill /im Minecraft.Windows.exe /f');
      } else if (process.platform === 'win32' && session.pid) {
        const { exec } = require('child_process');
        exec(`taskkill /pid ${session.pid} /f /t`);
      } else if (session.child) {
        session.child.kill('SIGKILL');
      }
    } catch (err) {
      logger.error(`Error al terminar proceso PID ${session.pid}:`, err);
    }

    this.runningProcesses.delete(sessionId);
    if (this.runningProcesses.size === 0) {
      this.hasGameStarted = false;
    }

    this._emit('launch:close', {
      sessionId,
      pid: session.pid,
      code: -1,
      runningCount: this.runningProcesses.size
    });
    this._emit('game:sessions-changed', {
      runningCount: this.runningProcesses.size,
      sessions: this.getRunningProcesses()
    });
    return true;
  }

  killAll() {
    logger.warn(`[LaunchManager] Cerrando todas las sesiones de Minecraft activas (${this.runningProcesses.size})...`);
    for (const [sessionId, session] of this.runningProcesses.entries()) {
      try {
        if (session.isBedrock) {
          const { exec } = require('child_process');
          exec('taskkill /im Minecraft.Windows.exe /f');
        } else if (process.platform === 'win32' && session.pid) {
          const { exec } = require('child_process');
          exec(`taskkill /pid ${session.pid} /f /t`);
        } else if (session.child) {
          session.child.kill('SIGKILL');
        }
      } catch (_) {}
    }

    this.runningProcesses.clear();
    this.hasGameStarted = false;
    this.isLaunching = false;

    if (this.logFlushTimer) {
      clearInterval(this.logFlushTimer);
      this.logFlushTimer = null;
    }

    this._emit('launch:close', { code: -1, runningCount: 0 });
    this._emit('game:sessions-changed', { runningCount: 0, sessions: [] });
    return true;
  }

  abort() {
    this.isLaunching = false;
    return this.killAll();
  }

  _openPathSafely(targetPath) {
    try {
      const electron = require('electron');
      if (electron && electron.shell && typeof electron.shell.openPath === 'function') {
        electron.shell.openPath(targetPath);
        return;
      }
    } catch (_) {}

    try {
      const { exec } = require('child_process');
      if (process.platform === 'win32') {
        exec(`start "" "${targetPath}"`);
      } else if (process.platform === 'darwin') {
        exec(`open "${targetPath}"`);
      } else {
        exec(`xdg-open "${targetPath}"`);
      }
    } catch (_) {}
  }

  openLatestLog(instancePath = null) {
    const targetInstance = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    const logsDir = path.join(targetInstance, 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    const latestLogPath = path.join(logsDir, 'latest.log');
    const launcherLogPath = path.join(logsDir, 'launcher-output.log');

    if (fs.existsSync(latestLogPath)) {
      this._openPathSafely(latestLogPath);
      return { success: true, path: latestLogPath };
    } else if (fs.existsSync(launcherLogPath)) {
      this._openPathSafely(launcherLogPath);
      return { success: true, path: launcherLogPath };
    } else {
      fs.writeFileSync(launcherLogPath, '[SHUBACORE] No se encontraron logs previos para esta instancia.\n', 'utf8');
      this._openPathSafely(launcherLogPath);
      return { success: true, path: launcherLogPath };
    }
  }

  openLogsFolder(instancePath = null) {
    const targetInstance = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    const logsDir = path.join(targetInstance, 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    this._openPathSafely(logsDir);
    return { success: true, path: logsDir };
  }

  /**
   * Ejecuta el diagnóstico del Crash Doctor sobre la instancia
   */
  diagnoseCrash(instancePath = null, context = {}) {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.analyzeCrash(targetPath, context);
  }

  /**
   * Desactiva un mod conflictivo (.jar -> .jar.disabled)
   */
  disableCulpritMod(instancePath = null, fileName = '') {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.disableMod(targetPath, fileName);
  }

  /**
   * Reactiva un mod (.jar.disabled -> .jar)
   */
  enableCulpritMod(instancePath = null, disabledFileName = '') {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.enableMod(targetPath, disabledFileName);
  }

  /**
   * REQUISITO 3: Inspecciona y reporta en consola el Problematic Frame
   * del volcado hs_err_pid*.log si ocurre una violación de acceso nativa (código 3221225477 / 0xC0000005)
   */
  _checkAndReportHsErr(instancePath, code) {
    try {
      const candidateDirs = [instancePath, this.lastInstancePath, this.sharedRoot, process.cwd()].filter(Boolean);
      let latestFile = null;
      let latestMtime = 0;

      for (const dir of candidateDirs) {
        if (!fs.existsSync(dir)) continue;
        try {
          const files = fs.readdirSync(dir);
          for (const f of files) {
            if (f.startsWith('hs_err_pid') && f.endsWith('.log')) {
              const full = path.join(dir, f);
              const stat = fs.statSync(full);
              if (stat.mtimeMs > latestMtime) {
                latestMtime = stat.mtimeMs;
                latestFile = full;
              }
            }
          }
        } catch (_) {}
      }

      if (!latestFile) {
        logger.warn(`[LaunchManager] No se encontró archivo hs_err_pid*.log en la instancia para el crash ${code}`);
        return;
      }

      const content = fs.readFileSync(latestFile, 'utf8');
      const lines = content.split(/\r?\n/);
      const crashReportLines = [];
      let capturing = false;

      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (l.includes('EXCEPTION_ACCESS_VIOLATION') || l.includes('SIGSEGV') || l.includes('fatal error has been detected')) {
          capturing = true;
        }
        if (capturing) {
          crashReportLines.push(l);
          if (l.includes('Problematic frame:')) {
            if (lines[i + 1]) crashReportLines.push(lines[i + 1]);
            if (lines[i + 2] && lines[i + 2].startsWith('#')) crashReportLines.push(lines[i + 2]);
            break;
          }
          if (crashReportLines.length > 25) break;
        }
      }

      if (crashReportLines.length > 0) {
        logger.error(`[DIAGNÓSTICO CRASH JVM] Volcado de error nativo detectado (${path.basename(latestFile)}):`);
        this._emit('launch:debug', `==================== DETECCIÓN DE CRASH NATIVO (${path.basename(latestFile)}) ====================`);
        for (const cl of crashReportLines) {
          const cleanLine = cl.replace(/^#\s?/, '').trim();
          if (cleanLine) {
            logger.error(`[Crash Frame] ${cleanLine}`);
            this._emit('launch:debug', `[Crash Frame] ${cleanLine}`);
          }
        }
        this._emit('launch:debug', `===================================================================================`);
      }
    } catch (err) {
      logger.warn(`[LaunchManager] Aviso leyendo hs_err_pid: ${err.message}`);
    }
  }

  openCrashReports(instancePath = null) {
    const targetInstance = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    const crashDir = path.join(targetInstance, 'crash-reports');
    const logsDir = path.join(targetInstance, 'logs');

    if (fs.existsSync(crashDir)) {
      this._openPathSafely(crashDir);
      return { success: true, path: crashDir };
    }
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    this._openPathSafely(logsDir);
    return { success: true, path: logsDir };
  }

  /**
   * Ejecuta el diagnóstico del Crash Doctor sobre la instancia
   */
  diagnoseCrash(instancePath = null, context = {}) {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.analyzeCrash(targetPath, context);
  }

  /**
   * Desactiva un mod conflictivo (.jar -> .jar.disabled)
   */
  disableCulpritMod(instancePath = null, fileName = '') {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.disableMod(targetPath, fileName);
  }

  /**
   * Reactiva un mod (.jar.disabled -> .jar)
   */
  enableCulpritMod(instancePath = null, disabledFileName = '') {
    const targetPath = instancePath || this.lastInstancePath || this.profileManager.getActiveInstancePath();
    return this.crashInspector.enableMod(targetPath, disabledFileName);
  }

  /**
   * REQUISITO 1: Purga total de <instanceDir>/natives/ y extracción exclusiva
   * de los .jar nativos oficiales de 64 bits para la versión de Minecraft lanzada.
   * Compatible con estructuras anidadas de LWJGL 3.3/3.4 (windows/x64/...) y alias FreeType/SDL/OpenAL.
   */
  _prepareCleanNatives(instancePath, sharedRoot, mcVersion = null, customVersionName = null) {
    const instanceNativesDir = path.join(instancePath, 'natives');
    if (fs.existsSync(instanceNativesDir)) {
      try {
        fs.rmSync(instanceNativesDir, { recursive: true, force: true });
      } catch (rmErr) {
        logger.warn(`[LaunchManager] Aviso limpiando natives/: ${rmErr.message}`);
      }
    }
    fs.mkdirSync(instanceNativesDir, { recursive: true });

    const librariesRoot = path.join(sharedRoot, 'libraries');
    if (!fs.existsSync(librariesRoot)) {
      return instanceNativesDir;
    }

    const AdmZip = require('adm-zip');
    const targetJars = new Set();

    // 1. Resolver librerías nativas exactas desde el JSON de la versión
    const targetVersion = customVersionName || mcVersion;
    if (targetVersion) {
      const versionsToCheck = [targetVersion];
      const verJsonPath = path.join(sharedRoot, 'versions', targetVersion, `${targetVersion}.json`);
      if (fs.existsSync(verJsonPath)) {
        try {
          const vData = JSON.parse(fs.readFileSync(verJsonPath, 'utf8'));
          if (vData.inheritsFrom && !versionsToCheck.includes(vData.inheritsFrom)) {
            versionsToCheck.push(vData.inheritsFrom);
          }
        } catch (_) {}
      }

      for (const vName of versionsToCheck) {
        const vFile = path.join(sharedRoot, 'versions', vName, `${vName}.json`);
        if (!fs.existsSync(vFile)) continue;
        try {
          const vJson = JSON.parse(fs.readFileSync(vFile, 'utf8'));
          if (Array.isArray(vJson.libraries)) {
            for (const lib of vJson.libraries) {
              const libName = (lib.name || '').toLowerCase();
              if (libName.includes('arm64') || libName.includes('x86')) continue;

              const relPath =
                lib.downloads?.artifact?.path ||
                lib.downloads?.classifiers?.['natives-windows']?.path ||
                lib.downloads?.classifiers?.['natives-windows-64']?.path;

              if (relPath && (libName.includes('natives-windows') || relPath.includes('natives-windows'))) {
                const fullJar = path.join(librariesRoot, relPath);
                if (fs.existsSync(fullJar)) {
                  targetJars.add(fullJar);
                }
              }
            }
          }
        } catch (_) {}
      }
    }

    // 2. Si no se encontraron librerías desde el JSON, o como refuerzo, buscar nativos x64 en librariesRoot
    if (targetJars.size === 0) {
      const findNativeJars = (dir) => {
        let results = [];
        try {
          const entries = fs.readdirSync(dir, { withFileTypes: true });
          for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              results = results.concat(findNativeJars(full));
            } else if (entry.isFile()) {
              const lowerName = entry.name.toLowerCase();
              if (lowerName.endsWith('-natives-windows.jar') && !lowerName.includes('arm64') && !lowerName.includes('x86')) {
                results.push(full);
              }
            }
          }
        } catch (_) {}
        return results;
      };
      const found = findNativeJars(librariesRoot);
      for (const j of found) targetJars.add(j);
    }

    logger.info(`[LaunchManager] Extrayendo DLLs de ${targetJars.size} jars de nativos oficiales 64-bit Windows en: ${instanceNativesDir}`);

    let extractedCount = 0;
    for (const jarPath of targetJars) {
      try {
        const zip = new AdmZip(jarPath);
        const zipEntries = zip.getEntries();
        for (const zEntry of zipEntries) {
          if (zEntry.isDirectory) continue;
          const entryNameLower = zEntry.entryName.toLowerCase();
          if (!entryNameLower.endsWith('.dll')) continue;
          if (entryNameLower.includes('arm64') || entryNameLower.includes('x86') || entryNameLower.includes('ia32')) continue;

          const baseName = path.basename(zEntry.entryName);
          const dest = path.join(instanceNativesDir, baseName);
          const data = zEntry.getData();

          // Dos jars distintos con la misma DLL se pisan en la carpeta plana: avisar para detectar mezclas de versiones
          if (fs.existsSync(dest)) {
            logger.warn(`[LaunchManager] DLL duplicada "${baseName}" desde ${path.basename(jarPath)}: sobrescribe la anterior`);
          }
          fs.writeFileSync(dest, data);
          extractedCount++;

          // Alias de compatibilidad: solo se crean si el nombre no existe, nunca sobrescriben una DLL real
          const writeAliasIfMissing = (aliasName) => {
            const aliasPath = path.join(instanceNativesDir, aliasName);
            if (!fs.existsSync(aliasPath)) fs.writeFileSync(aliasPath, data);
          };
          const lowerBase = baseName.toLowerCase();
          if (lowerBase === 'sdl3.dll') {
            writeAliasIfMissing('lwjgl_sdl.dll');
          } else if (lowerBase === 'openal.dll') {
            writeAliasIfMissing('OpenAL32.dll');
            writeAliasIfMissing('OpenAL64.dll');
          }
        }
      } catch (zipErr) {
        logger.warn(`[LaunchManager] Aviso extrayendo nativos de ${path.basename(jarPath)}: ${zipErr.message}`);
      }
    }

    logger.info(`[LaunchManager] ✅ Extracción de nativos completada: ${extractedCount} DLLs activas en ${instanceNativesDir}`);
    return instanceNativesDir;
  }

  /**
   * REQUISITO 2: Verifica la integridad de tamaño y descarga de todos los assets
   * en <userData>/assets/indexes/<assetIndexId>.json para evitar crashes en lwjgl_freetype.dll (unifont).
   * Si algún objeto tiene tamaño 0 o distinto a assetObj.size, lo re-descarga de Mojang.
   */
  async _verifyAndFixAssets(sharedRoot, mcVersion, customVersionName) {
    try {
      const assetDir = path.join(sharedRoot, 'assets');
      const indexesDir = path.join(assetDir, 'indexes');
      const objectsDir = path.join(assetDir, 'objects');

      if (!fs.existsSync(indexesDir)) fs.mkdirSync(indexesDir, { recursive: true });
      if (!fs.existsSync(objectsDir)) fs.mkdirSync(objectsDir, { recursive: true });

      // 1. Localizar el assetIndexId desde el archivo de versión
      let assetIndexId = null;
      let assetIndexUrl = null;
      const targetVersion = customVersionName || mcVersion;
      const vJsonPath = path.join(sharedRoot, 'versions', targetVersion, `${targetVersion}.json`);
      if (fs.existsSync(vJsonPath)) {
        try {
          const vData = JSON.parse(fs.readFileSync(vJsonPath, 'utf8'));
          if (vData.assetIndex) {
            assetIndexId = vData.assetIndex.id;
            assetIndexUrl = vData.assetIndex.url;
          } else if (vData.assets) {
            assetIndexId = vData.assets;
          }
        } catch (_) {}
      }

      if (!assetIndexId) assetIndexId = mcVersion;

      let indexFile = path.join(indexesDir, `${assetIndexId}.json`);
      if (!fs.existsSync(indexFile)) {
        indexFile = path.join(indexesDir, `${mcVersion}.json`);
      }
      if (!fs.existsSync(indexFile)) {
        const indexFiles = fs.readdirSync(indexesDir).filter((f) => f.endsWith('.json'));
        if (indexFiles.length > 0) {
          indexFile = path.join(indexesDir, indexFiles[0]);
        }
      }

      // Si el índice no existe en disco pero tenemos su URL oficial, descargarlo
      if (!fs.existsSync(indexFile) && assetIndexUrl) {
        try {
          logger.info(`[LaunchManager] Descargando assetIndex (${assetIndexId}) desde: ${assetIndexUrl}`);
          const https = require('https');
          const indexDir = path.dirname(indexFile);
          if (!fs.existsSync(indexDir)) fs.mkdirSync(indexDir, { recursive: true });
          await new Promise((resolve) => {
            const file = fs.createWriteStream(indexFile);
            https.get(assetIndexUrl, (res) => {
              if (res.statusCode !== 200) return resolve();
              res.pipe(file);
              file.on('finish', () => file.close(resolve));
            }).on('error', () => resolve());
          });
        } catch (_) {}
      }

      // Si es modloader con nombre custom (ej. NeoForge), clonar el índice para que MCLC lo encuentre
      if (customVersionName && fs.existsSync(indexFile)) {
        const customIndexTarget = path.join(indexesDir, `${customVersionName}.json`);
        if (!fs.existsSync(customIndexTarget)) {
          try {
            fs.copyFileSync(indexFile, customIndexTarget);
          } catch (_) {}
        }
      }

      if (!fs.existsSync(indexFile)) {
        logger.warn(`[LaunchManager] No se pudo verificar assets: indexFile no encontrado en ${indexesDir}`);
        return;
      }

      const indexData = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
      const objects = indexData.objects || {};
      const toDownload = [];

      // 2. Comprobar existencia, tamaño exacto y SHA-1 estricto (especialmente en fuentes/unifont o > 1MB)
      for (const [name, obj] of Object.entries(objects)) {
        if (!obj || !obj.hash || typeof obj.size !== 'number') continue;
        const hash = obj.hash;
        const expectedSize = obj.size;
        const prefix = hash.substring(0, 2);
        const objDir = path.join(objectsDir, prefix);
        const objPath = path.join(objDir, hash);
        const isFontOrLarge = name.includes('font') || name.includes('unifont') || expectedSize > 1048576;

        let needsDownload = false;
        try {
          if (!fs.existsSync(objPath)) {
            needsDownload = true;
          } else {
            const stat = fs.statSync(objPath);
            if (stat.size !== expectedSize || stat.size === 0) {
              needsDownload = true;
            } else if (isFontOrLarge) {
              // Verificación estricta de hash SHA-1 para paquetes de fuentes y archivos mayores a 1MB
              const fileBuf = fs.readFileSync(objPath);
              const calculatedHash = crypto.createHash('sha1').update(fileBuf).digest('hex');
              if (calculatedHash.toLowerCase() !== hash.toLowerCase()) {
                logger.warn(`[LaunchManager] ⚠️ Asset corrupto (SHA-1 incorrecto): "${name}" (${calculatedHash} !== ${hash}). Re-descargando.`);
                needsDownload = true;
              }
            }
          }
        } catch (_) {
          needsDownload = true;
        }

        if (needsDownload) {
          try { fs.rmSync(objPath, { force: true }); } catch (_) {}
          toDownload.push({ name, hash, expectedSize, prefix, objDir, objPath, isFontOrLarge });
        }
      }

      // Asegurar específicamente que el idioma español exista en la lista de descarga si falta
      const esLangObj = objects['minecraft/lang/es_es.json'];
      if (esLangObj && esLangObj.hash) {
        const esHash = esLangObj.hash;
        const esPrefix = esHash.substring(0, 2);
        const esPath = path.join(objectsDir, esPrefix, esHash);
        const isLarge = esLangObj.size > 1048576;
        try {
          const s = fs.statSync(esPath);
          if (s.size === 0 || s.size !== esLangObj.size) {
            if (!toDownload.some((d) => d.hash === esHash)) {
              toDownload.push({ name: 'minecraft/lang/es_es.json', hash: esHash, expectedSize: esLangObj.size, prefix: esPrefix, objDir: path.join(objectsDir, esPrefix), objPath: esPath, isFontOrLarge: isLarge });
            }
          }
        } catch (_) {
          if (!toDownload.some((d) => d.hash === esHash)) {
            toDownload.push({ name: 'minecraft/lang/es_es.json', hash: esHash, expectedSize: esLangObj.size, prefix: esPrefix, objDir: path.join(objectsDir, esPrefix), objPath: esPath, isFontOrLarge: isLarge });
          }
        }
      }

      if (toDownload.length === 0) {
        logger.info(`[LaunchManager] ✅ Integridad de assets verificada: ${Object.keys(objects).length} objetos 100% íntegros (evitado crash freetype).`);
        return;
      }

      logger.info(`[LaunchManager] ⚠️ Se detectaron ${toDownload.length} assets faltantes o corruptos (tamaño 0 / distinto). Descargando...`);

      // 3. Descarga concurrente (pool de 10) desde https://resources.download.minecraft.net/
      const https = require('https');
      const downloadOne = (item) => {
        return new Promise((resolve) => {
          if (!fs.existsSync(item.objDir)) {
            try { fs.mkdirSync(item.objDir, { recursive: true }); } catch (_) {}
          }
          const url = `https://resources.download.minecraft.net/${item.prefix}/${item.hash}`;
          const file = fs.createWriteStream(item.objPath);
          const req = https.get(url, (res) => {
            if (res.statusCode !== 200) {
              try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
              return resolve(false);
            }
            res.pipe(file);
            file.on('finish', () => {
              file.close(() => {
                try {
                  const s = fs.statSync(item.objPath);
                  if (s.size !== item.expectedSize) {
                    try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
                    return resolve(false);
                  }
                  if (item.isFontOrLarge) {
                    const dlBuf = fs.readFileSync(item.objPath);
                    const dlHash = crypto.createHash('sha1').update(dlBuf).digest('hex');
                    if (dlHash.toLowerCase() !== item.hash.toLowerCase()) {
                      try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
                      return resolve(false);
                    }
                  }
                  resolve(true);
                } catch (_) {
                  try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
                  resolve(false);
                }
              });
            });
          });
          req.on('error', () => {
            try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
            resolve(false);
          });
          req.setTimeout(15000, () => {
            req.destroy();
            try { fs.rmSync(item.objPath, { force: true }); } catch (_) {}
            resolve(false);
          });
        });
      };

      const concurrency = 10;
      let currentIndex = 0;
      let repaired = 0;

      const workers = Array(concurrency).fill(null).map(async () => {
        while (currentIndex < toDownload.length) {
          const item = toDownload[currentIndex++];
          const ok = await downloadOne(item);
          if (ok) repaired++;
        }
      });

      await Promise.all(workers);
      logger.info(`[LaunchManager] ✅ Reparación de assets completada: ${repaired}/${toDownload.length} descargados exitosamente.`);
    } catch (err) {
      logger.warn(`[LaunchManager] Aviso durante verificación de assets: ${err.message}`);
    }
  }

  async _ensureLanguageAssets(sharedRoot, mcVersion, customVersionName) {
    return this._verifyAndFixAssets(sharedRoot, mcVersion, customVersionName);
  }

  getStatus() {
    return {
      isLaunching: this.isLaunching,
      isRunning: this.runningProcesses.size > 0,
      runningCount: this.runningProcesses.size,
      sessions: this.getRunningProcesses(),
      pid: this.runningProcesses.size > 0 ? Array.from(this.runningProcesses.values())[0].pid : null,
      hasGameStarted: this.hasGameStarted
    };
  }
}

let launchManagerInstance = null;
function getLaunchManager() {
  if (!launchManagerInstance) {
    launchManagerInstance = new LaunchManager();
  }
  return launchManagerInstance;
}

module.exports = {
  LaunchManager,
  getLaunchManager
};
