// Function to end an incident, undoing its measures, by the given moderator (the bot, if it ended by itself)
export default async (incident, { moderator }) => {

    // Aborts if it already ended
    if (incident.status !== 'active') return incident;

    // Stores the translations
    const locale = client.locale.lib.antiRaid;

    // Stores the guild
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

    // Marks it as ended
    incident.status = 'ended';

    // Stores who ended it
    incident.endedById = moderator.id;

    // Stores when it ended
    incident.endedTimestamp = Date.now();

    // Saves it
    await incident.save();

    // Updates its message
    await client.functions.antiRaid.updateCard(incident);

    // Sends the record of the end of the wave, if one was detected
    if (incident.waveDetected) await client.functions.antiRaid.sendRecord('raidEnded', incident);

    // Sends the record of the end of the lockdown, if it was one
    if (incident.kind === 'lockdown') await client.functions.antiRaid.sendRecord('lockdownEnded', incident);

    // Returns the incident
    return incident;
};
