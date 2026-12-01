// Function to mark as deleted the reported messages that no longer exist, updating the messages of their reports
export default async (messageIds) => {

    // Looks for the reports of the messages that are not marked as deleted yet, and aborts if there are none
    const reports = await client.functions.db.getData('report', null, { 'message.id': { $in: messageIds }, 'message.deletedTimestamp': null }) || [];
    if (reports.length === 0) return;

    // Marks the messages as deleted
    for (const report of reports) await client.functions.db.setData('report', report.reportId, { 'message.deletedTimestamp': Date.now() });

    // Waits a moment, in case the message was deleted from the report and its sanction is still being saved, so the updated report is shown
    await new Promise(resolve => setTimeout(resolve, 2000));

    // For each of the reports
    for (const report of reports) {

        // Updates the message of the report, with the updated data (only if the message still exists, so the old reports are not sent again)
        const updatedReport = await client.functions.db.getData('report', report.reportId);
        if (updatedReport) await client.functions.reports.updateCard(updatedReport, { editOnly: true });
    };
};
