// Function to end an incident, undoing its measures, by the given moderator (the bot, if it ended by itself)
export default async (incident, { moderator }) => {

    // Aborts if it already ended
    if (incident.status !== 'active') return incident;

    // Stores the translations and the guild
    const locale = client.locale.lib.antiRaid;
    const guild = client.baseGuild;

    // If the invites were paused, resumes them
    if (incident.invitesPaused) {
        try { await guild.setIncidentActions({ invitesDisabledUntil: null }); }
        catch (error) { logger.warn(`The invites of the server could not be resumed: ${error.message}`); };
    };

    // If the verification level was raised, and it was not changed later, restores the previous one
    if (incident.raisedVerificationLevel && guild.verificationLevel === incident.raisedVerificationLevel) {
        try { await guild.setVerificationLevel(incident.previousVerificationLevel, locale.auditReasons.ended); }
        catch (error) { logger.warn(`The verification level of the server could not be restored: ${error.message}`); };
    };

    // Marks it as ended, and saves it
    incident.status = 'ended';
    incident.endedById = moderator.id;
    incident.endedTimestamp = Date.now();
    await incident.save();

    // Updates its message, and sends its records
    await client.functions.antiRaid.updateCard(incident);
    if (incident.waveDetected) await client.functions.antiRaid.sendRecord('raidEnded', incident);
    if (incident.kind === 'lockdown') await client.functions.antiRaid.sendRecord('lockdownEnded', incident);

    // Returns the incident
    return incident;
};
