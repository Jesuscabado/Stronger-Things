// Misma lectura que parseSpeedFeet en server/src/socket/combatRules.js
export const parseSpeedFeet = (speed) => {
    const list = (Array.isArray(speed) ? speed : [speed]).filter(v => v !== undefined && v !== null).map(String);
    const walk = list.find(s => /^\s*(walk|caminar|andar|\d)/i.test(s)) ?? list[0];
    const match = walk?.match(/\d+/);
    return match ? Number(match[0]) : 30;
};
