const { getFastGroup, getSlowGroup } = require("./config.js");

function wrapGroup(group = []) {
    return (group || []).map(p => ({
        provider: p.provider,
        model: p.model,
        exhausted: false,

        // IMPORTANT: DO NOT wrap clients again
        keys: (p.keys || []).map(client => ({
            client,              // already a ready client
            exhausted: false
        }))
    }));
}

const state = {
    fast: wrapGroup(getFastGroup()),
    slow: wrapGroup(getSlowGroup()),
    fastIndex: 0,
    slowIndex: 0
};

function resetAll() {
    state.fast = wrapGroup(getFastGroup());
    state.slow = wrapGroup(getSlowGroup());
    state.fastIndex = 0;
    state.slowIndex = 0;
}

module.exports = {
    state,
    resetAll
};