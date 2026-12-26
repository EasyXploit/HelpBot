// Function to start an incident ("raid" when a wave of accounts is detected, or "lockdown" when it is started with the command), applying its measures, and returns it
export default async (kind, { moderator, reason, duration, members = [], waveJoins = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.antiRaid;

    // Stores the settings of the system
    const config = await client.functions.db.getConfig('moderation.antiRaid');

    // Stores the guild
    const guild = client.baseGuild;

    // Stores the current moment
    const now = Date.now();

    // Creates the incident in the database
    const incident = await client.functions.db.genData('raid', {
        raidId: await client.functions.utils.generateSid(),
        kind: kind,
        startedById: moderator.id,
        reason: reason || null,
        startedTimestamp: now,
        endsTimestamp: duration ? now + duration : null,
        waveDetected: kind === 'raid',
        waveJoins: waveJoins,
        lastWaveTimestamp: kind === 'raid' ? now : null,
        members: members.map(member => client.functions.antiRaid.toEntry(member))
    });

    // Stores the reason shown in the audit registry for the measures
    const auditReason = kind === 'raid' ? locale.auditReasons.raid : (reason || locale.auditReasons.lockdown);

    // If the invites have to be paused
    if (config.pauseInvites) {

        try {

            // Calculates the end of the pause (Discord only allows it for up to 24 hours, so it is renewed while the incident lasts)
            const until = now + 86340000;

            // Pauses them
            await guild.setIncidentActions({ invitesDisabledUntil: until });

            // Stores that they are paused
            incident.invitesPaused = true;

            // Stores the end of the pause
            incident.invitesPausedUntil = until;

        } catch (error) {

            // Warns through the console
            logger.warn(`The invites of the server could not be paused: ${error.message}`);
        };
    };

    // If the verification level has to be raised, and it is lower than the configured one
    if (config.raiseVerification && guild.verificationLevel < config.verificationLevel) {

        try {

            // Stores the previous level, so it can be restored
            const previousLevel = guild.verificationLevel;

            // Raises it
            await guild.setVerificationLevel(config.verificationLevel, auditReason);

            // Stores the previous level in the incident
            incident.previousVerificationLevel = previousLevel;

            // Stores the raised level in the incident
            incident.raisedVerificationLevel = config.verificationLevel;

        } catch (error) {

            // Warns through the console
            logger.warn(`The verification level of the server could not be raised: ${error.message}`);
        };
    };

    // Saves the measures applied
    await incident.save();

    // Sends its message to the channel of the system
    await client.functions.antiRaid.updateCard(incident, { mention: true });

    // Sends its record
    await client.functions.antiRaid.sendRecord(kind === 'raid' ? 'raidDetected' : 'lockdownStarted', incident);

    // Returns the incident
    return incident;
};
