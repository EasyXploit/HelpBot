// Migration that replaces the setting that removed the roles of the previous rewards with a setting for each role of the rewards
export async function up(db) {

    // Stores the collection of the configurations and the current leveling configuration
    const configs = db.collection('configs');
    const leveling = await configs.findOne({ docType: 'leveling' });

    // Aborts if there is no leveling configuration (it will be generated with the default values)
    if (!leveling) return;

    // Stores the rewards, keeping all their roles only if the roles of the previous rewards were not removed (by default, they were)
    const keepAll = leveling.removePreviousRewards === false;
    const rewards = (leveling.rewards || []).map(reward => ({ ...reward, keptRoles: keepAll ? [...(reward.roles || [])] : [] }));

    // Stores the rewards and deletes the old setting
    await configs.updateOne({ docType: 'leveling' }, { $set: { rewards: rewards }, $unset: { removePreviousRewards: '' } });
};

// Restores the previous setting, which only keeps the roles of the previous rewards if all of them were kept
export async function down(db) {

    // Stores the collection of the configurations and the current leveling configuration
    const configs = db.collection('configs');
    const leveling = await configs.findOne({ docType: 'leveling' });

    // Aborts if there is no leveling configuration
    if (!leveling) return;

    // Stores whether all the roles of the rewards were kept
    const rewards = leveling.rewards || [];
    const keepAll = rewards.length > 0 && rewards.every(reward => (reward.roles || []).every(role => (reward.keptRoles || []).includes(role)));

    // Restores the old setting and deletes the setting of each role
    await configs.updateOne({ docType: 'leveling' }, { $set: { removePreviousRewards: !keepAll, rewards: rewards.map(({ keptRoles, ...reward }) => reward) } });
};
