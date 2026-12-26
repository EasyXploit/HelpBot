// Function to check the active incident (executed at intervals), which ends it when it has to, and renews the pause of the invites before Discord resumes them
export default async () => {

    // Looks for the active incident
    const incident = await client.functions.antiRaid.getActiveIncident();

    // Aborts if there is none
    if (!incident) return;

    // Stores the settings of the system
    const config = await client.functions.db.getConfig('moderation.antiRaid');

    // Stores the status of the moderation module
    const moduleEnabled = await client.functions.db.getConfig('system.modules.moderation');

    // Stores the current moment
    const now = Date.now();

    // Stores whether the wave (if one was detected) is over, as enough time passed since it was last going on
    const calm = !incident.waveDetected || now - incident.lastWaveTimestamp >= config.calmMinutes * 60000;

    // Declares whether it has to end
    let shouldEnd;

    // Stores whether it has to end, which happens when the moderation module is disabled, when a wave is over (or its detection was disabled), or when a lockdown reaches its end and the waves are over
    if (!moduleEnabled) shouldEnd = true;
    else if (incident.kind === 'raid') shouldEnd = !config.enabled || calm;
    else shouldEnd = !!incident.endsTimestamp && now >= incident.endsTimestamp && calm;

    // If it has to end, ends it
    if (shouldEnd) return await client.functions.antiRaid.endIncident(incident, { moderator: client.user });

    // If the invites are paused and the pause ends in less than an hour, renews it for 24 hours more
    if (incident.invitesPaused && incident.invitesPausedUntil - now < 3600000) {

        try {

            // Calculates the new end of the pause
            const until = now + 86340000;

            // Renews the pause
            await client.baseGuild.setIncidentActions({ invitesDisabledUntil: until });

            // Stores its new end
            incident.invitesPausedUntil = until;

            // Saves the incident
            await incident.save();

        } catch (error) {

            // Warns through the console
            logger.warn(`The pause of the invites of the server could not be renewed: ${error.message}`);
        };
    };
};
