// Function to start an incident ("raid" when a wave of accounts is detected, or "lockdown" when it is started with the command), applying its measures, and returns it
export default async (kind, { moderator, reason, duration, members = [], waveJoins = null } = {}) => {

    // Stores the translations, the settings of the system, the guild and the current moment
    const locale = client.locale.lib.antiRaid;
    const config = await client.functions.db.getConfig('moderation.antiRaid');
    const guild = client.baseGuild;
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

            // Pauses them (Discord only allows it for up to 24 hours, so it is renewed while the incident lasts)
            const until = now + 86340000;
            await guild.setIncidentActions({ invitesDisabledUntil: until });
            incident.invitesPaused = true;
            incident.invitesPausedUntil = until;

        } catch (error) {

            // Warns through the console
            logger.warn(`The invites of the server could not be paused: ${error.message}`);
        };
    };

    // If the verification level has to be raised, and it is lower than the configured one
    if (config.raiseVerification && guild.verificationLevel < config.verificationLevel) {

        try {

            // Raises it, storing the previous one so it can be restored
            const previousLevel = guild.verificationLevel;
            await guild.setVerificationLevel(config.verificationLevel, auditReason);
            incident.previousVerificationLevel = previousLevel;
            incident.raisedVerificationLevel = config.verificationLevel;

        } catch (error) {

            // Warns through the console
            logger.warn(`The verification level of the server could not be raised: ${error.message}`);
        };
    };

    // Saves the measures applied
    await incident.save();

    // Sends its message to the channel of the system, and its record
    await client.functions.antiRaid.updateCard(incident, { mention: true });
    await client.functions.antiRaid.sendRecord(kind === 'raid' ? 'raidDetected' : 'lockdownStarted', incident);

    // Returns the incident
    return incident;
};
