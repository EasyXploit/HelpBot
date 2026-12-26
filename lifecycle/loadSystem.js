exports.run = async (locale) => {

    try {

        //Notifica el inicio de la carga del sistema
        console.log(`\n - ${locale.loadingSystem} ...\n`);

        //Carga en memoria de los recursos de la guild necesarios para el bot
        const loadGuildSettings = new Promise(async (resolve, reject) => {

            //Almacena la guild base en memoria
            client.homeGuild = await client.guilds.cache.get(client.config.dynamic.homeGuild);

            //Carga cada una de las claves del objeto de config. main
            const mainConfigs = Object.keys(client.config.main);

            //Para cada una de las claves de configuración
            for (let index = 0; index < mainConfigs.length; index++) {

                //Almacena la configuración
                const config = mainConfigs[index];

                //Comprueba de qué forma tiene que cargar cada configuración
                if (config.toLowerCase().includes('channel') && !config.toLowerCase().includes('channels')) { //Si es config. de canal

                    try {

                        //Busca el canal y lo carga en memoria
                        client[config] = await client.channels.fetch(client.config.main[config]);

                        //Notifica la resolución positiva de la carga
                        console.log(` - [OK] [${config}] -> ${locale.configLoaded}`);

                    } catch (error) {

                        //Notifica la resolución negativa de la carga
                        console.log(` - [ERROR] [${config}] -> ${locale.configNotLoaded}`);
                    };
                    
                } else { //Sino

                    //Ignora si se trata de la config del idioma por defecto
                    if (config === 'locale') continue;

                    //Carga el objeto de config en memoria
                    client[config] = client.config.main[config];
                };

                //Resuelve la promesa una vez acabado
                if (index === mainConfigs.length -1) resolve();
            };

            //Corrige el tamaño del historial de mensajes si es necesario (el sistema antiflood funciona mediante este historial)
            if (client.config.main.messageHistorySize < 5) client.config.main.messageHistorySize = 5; 
        });
        
        //Cuando se carguen en memoria todos los recursos
        await loadGuildSettings.then(async () => {

            //Notifica que la carga se ha completado
            console.log(`\n - [OK] ${locale.guildConfigLoaded}.`);

            //Crea un objeto para almacenar todas las funciones globales
            client.functions = {};

            //Por cada uno de los tipos de función global
            for (const functionType of await client.fs.readdirSync('./functions/')) {

                //Crea el objeto en el cliente para la categoría
                client.functions[functionType] = {};

                //Por cada función de dicha categoría
                for (const functionFile of await client.fs.readdirSync(`./functions/${functionType}/`)) {

                    //Almacena la extensión del archivo
                    const fileExtension = functionFile.split('.').pop();

                    //Almacena la ruta al fichero
                    const path = `../functions/${functionType}/${functionFile}`;

                    //Carga la función de ejecución de cada archivo, en función del cargador de módulos a emplear (CommonJS o ESM)
                    client.functions[functionType][functionFile.split('.').shift()] = fileExtension === 'mjs' ? await import(path) : await require(path);
                };
            };

            //Muestra el resultado de la carga de funciones
            console.log(` - [OK] ${locale.functionsLoaded}.`);
            
            try {

                //Carga todos los miembros de la guild en caché (una sola vez, ya que Discord limita esta petición a 1 cada 30 segundos)
                await client.homeGuild.members.fetch();

                //Notifica la correcta carga de la caché de miembros
                console.log(` - [OK] ${locale.membersCacheLoaded}.`);

            } catch (error) {

                //Notifica la resolución negativa de la carga
                console.log(` - [ERROR] ${await client.functions.utilities.parseLocale.run(locale.membersCacheNotLoaded, { seconds: 30 })}.`);

                //Reintenta la carga una vez pasado el límite de Discord
                setTimeout(() => client.homeGuild.members.fetch().catch(() => {}), 30000);
            };

            //Carga los customEmojis en el cliente
            await require('./loadEmojis.js').run(client);

            //Carga de comandos en memoria
            await require('./loadCommands.js').run(client);

            //Carga la presencia del bot
            await client.user.setPresence({
                status: client.config.presence.status,
                activities: [{
                    name: client.config.presence.membersCount ? `${await client.functions.utilities.parseLocale.run(client.locale.lifecycle.loadIntervals.presence.name, { memberCount: client.homeGuild.members.cache.filter(member => !member.user.bot).size })} | ${client.config.presence.name}` : client.config.presence.name,
                    type: client.config.presence.type
                }]
            });

            //Notifica la correcta carga de la presencia
            console.log(` - [OK] ${locale.presenceLoaded}.`);

            //Carga los scripts que funcionan a intervalos
            await require('./loadIntervals.js').run(client);

            //Carga los temporizadores configurados
            await require('./loadTimers.js').run(client);

            //Carga los estados de voz (si se su monitorización)
            if (client.config.leveling.rewardVoice) {

                //Almacena la caché de los estados de voz
                let voiceStates = client.homeGuild.voiceStates.cache;

                //Para cada estado de voz
                voiceStates.forEach(async voiceState => {

                    //Almacena el miembro, si lo encuentra
                    const member = await client.functions.utilities.fetch.run('member', voiceState.id);
                    if (!member) return;

                    //Comprueba si en el canal no se puede ganar XP
                    if (member.user.bot || (voiceState.guild.afkChannelId && voiceState.channelId === voiceState.guild.afkChannelId)) {
                        if (client.usersVoiceStates[voiceState.id]) {

                            //Borra el registro del miembro que ha dejado el canal de voz
                            delete client.usersVoiceStates[voiceState.id];
                        };
                        return;
                    };

                    //Crea el objeto de estado de voz
                    if (client.usersVoiceStates[voiceState.id]) client.usersVoiceStates[voiceState.id].channelId = voiceState.channelId
                    else  {
                        client.usersVoiceStates[voiceState.id] = {
                            guild: voiceState.guild.id,
                            channelID: voiceState.channelId,
                            lastXpReward: Date.now()
                        };
                    };
                });

                //Notifica la correcta carga de los estados de voz
                console.log(` - [OK] ${locale.voiceStatesLoaded}.`);
            };

            //Notifica la correcta carga del bot
            console.log(`\n 》${await client.functions.utilities.parseLocale.run(locale.loadedCorrectly, { botUsername: client.user.username })}.`);

            //Comprueba si ya se ha publicado la versión 9 estable (o una posterior), para avisar de cómo actualizar a ella
            try {

                //Obtiene la última versión estable publicada (GitHub no incluye las betas en esta consulta)
                const response = await fetch('https://api.github.com/repos/EasyXploit/HelpBot/releases/latest', { headers: { 'User-Agent': 'HelpBot', 'Accept': 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });

                //Almacena el número de su versión mayor (o 0, si no se pudo obtener)
                const latestMajor = response.ok ? parseInt(String((await response.json()).tag_name).replace(/^v/, '')) || 0 : 0;

                //Si es la versión 9 o una posterior, avisa de que está disponible y de cómo actualizar a ella
                if (latestMajor >= 9) console.warn(`\n 》${await client.functions.utilities.parseLocale.run(locale.version9Notice, { guideURL: 'https://github.com/EasyXploit/HelpBot/blob/master/docs/getting-started.md#updating-from-version-8' })}\n`);

            } catch (error) {

                //Omite el aviso si no se pudo comprobar (por ejemplo, sin conexión a internet)
            };
        });

    } catch (error) {

        //Envía un mensaje de error a la consola
        console.error(`${new Date().toLocaleString()} ${locale.error}:`, error.stack);
    };
};
