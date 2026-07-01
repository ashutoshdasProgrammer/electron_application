const { getFastGroup, getSlowGroup } = require("./config.js");

function wrapGroup(group = []) {
    return group.map(p => ({
        provider: p.provider,
        model: p.model,
        exhausted: false,
        keys: p.keys.map(k => ({
            ref: k,
            usage: 0,
            exhausted: false
        }))
    }));
}

/**
 * SINGLE STATE OBJECT (IMPORTANT FIX)
 */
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