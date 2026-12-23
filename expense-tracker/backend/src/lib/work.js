// F16: is this work money? Its own side, else its category's; without either, income is work and spending is personal.
// Same rule in frontend/src/lib/work.js.
const isWork = (t) => t.business ?? t.category?.business ?? t.type === 'INCOME';

module.exports = { isWork };
