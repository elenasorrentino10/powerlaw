// Exit waterfall for one class of preferred shares and one class of common shares.
// Pure functions: no DOM, no globals. All amounts in the same currency unit.

function check(name, value, min, max = Infinity) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a number between ${min} and ${max}, got ${value}`);
  }
}

/**
 * Split an exit between the preferred investor and the common holders.
 *
 * @param {object} p
 * @param {number} p.exitValue      proceeds available to shareholders at exit
 * @param {number} p.invested       amount the preferred investor put in
 * @param {number} p.ownership      investor's as-converted ownership, 0..1
 * @param {number} p.multiple       liquidation preference multiple (1 = 1x)
 * @param {boolean} p.participating whether the investor also shares in what is left
 * @returns {{preference:number, investor:number, common:number, converted:boolean}}
 */
export function waterfall({ exitValue, invested, ownership, multiple = 1, participating = false }) {
  check('exitValue', exitValue, 0);
  check('invested', invested, 0);
  check('ownership', ownership, 0, 1);
  check('multiple', multiple, 0);

  const preference = multiple * invested;
  const prefPaid = Math.min(preference, exitValue);

  let investor;
  let converted = false;

  if (participating) {
    // Takes the preference first, then its pro-rata share of the remainder.
    investor = prefPaid + ownership * (exitValue - prefPaid);
  } else {
    // Takes the better of the preference or converting to common.
    const asCommon = ownership * exitValue;
    converted = asCommon > prefPaid;
    investor = converted ? asCommon : prefPaid;
  }

  return { preference, investor, common: exitValue - investor, converted };
}

/**
 * Exit value at which a non-participating investor is indifferent between
 * taking the preference and converting: ownership * exit = multiple * invested.
 */
export function conversionPoint({ invested, ownership, multiple = 1 }) {
  check('ownership', ownership, 0, 1);
  if (ownership === 0) return Infinity;
  return (multiple * invested) / ownership;
}
