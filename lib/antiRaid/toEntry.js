// Function to generate the entry of a member that joined during an incident, with the details used to filter the accounts
export default (member) => ({
    userId: member.id,
    joinedTimestamp: member.joinedTimestamp || Date.now(),
    createdTimestamp: member.user.createdTimestamp,
    hasAvatar: !!member.user.avatar
});
