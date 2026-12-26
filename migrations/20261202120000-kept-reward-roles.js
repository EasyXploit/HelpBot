// Migration that replaces the setting that removed the roles of the previous rewards with a setting for each role of the rewards
export async function up(db) {

    // Stores the collection of the configurations
    const configs = db.collection('configs');

    // Stores the current leveling configuration
    const leveling = await configs.findOne({ docType: 'leveling' });

    // Aborts if there is no leveling configuration (it will be generated with the default values)
    if (!leveling) return;

    // Stores whether all the roles of the rewards are kept, which happens only if the roles of the previous rewards were not removed (by default, they were)
    const keepAll = leveling.removePreviousRewards === false;

    // Stores the rewards, with their kept roles
    const rewards = (leveling.rewards || []).map(reward => ({ ...reward, keptRoles: keepAll ? [...(reward.roles || [])] : [] }));

    // Stores the rewards and deletes the old setting
    await configs.updateOne({ docType: 'leveling' }, { $set: { rewards: rewards }, $unset: { removePreviousRewards: '' } });
};

// Restores the previous setting, which only keeps the roles of the previous rewards if all of them were kept
export async function down(db) {

    // Stores the collection of the configurations
    const configs = db.collection('configs');

    // Stores the current leveling configuration
    const leveling = await configs.findOne({ docType: 'leveling' });

    // Aborts if there is no leveling configuration
    if (!leveling) return;

    // Stores the rewards
    const rewards = leveling.rewards || [];

    // Stores whether all their roles were kept
    const keepAll = rewards.length > 0 && rewards.every(reward => (reward.roles || []).every(role => (reward.keptRoles || []).includes(role)));

    // Restores the old setting and deletes the setting of each role
    await configs.updateOne({ docType: 'leveling' }, { $set: { removePreviousRewards: !keepAll, rewards: rewards.map(({ keptRoles, ...reward }) => reward) } });
};
